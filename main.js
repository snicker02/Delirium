/* Delirium — machinery that grows on a form. MIT, Brad Stefanov */
import { OnPicture, any, nudge } from './ui/onpicture.js?v=1.4.0';
import { buildParts } from './engine/parts.js?v=1.4.0';
import { HOSTS, libraryHost, meshHost, parseOBJ, parseSTL } from './engine/host.js?v=1.4.0';
import { grow } from './engine/accrete.js?v=1.4.0';
import { PALETTES } from './engine/palette.js?v=1.4.0';
import { createRenderer } from './engine/render.js?v=1.4.0';
import { record, pickFormat, saveBlob } from './engine/video.js?v=1.4.0';

const VERSION = '1.4.0', $ = id => document.getElementById(id);
const viewer = $('viewer'), cv = $('cv'), hint = $('hint'), msg = $('msg'), fileIn = $('file');
const coarse = matchMedia('(pointer: coarse)').matches, small = Math.min(screen.width, screen.height) < 700;
const say = (t, ms) => { msg.textContent = t || ''; msg.hidden = !t; clearTimeout(say.t); say.held = !!(t && ms); if (say.held) say.t = setTimeout(() => { msg.hidden = true; say.held = false; }, ms); };
const gl = cv.getContext('webgl2', { antialias: false, alpha: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
if (!gl) { say('Delirium needs WebGL 2, which this browser does not offer.'); throw new Error('no webgl2'); }

/* ── camera: an object on a stand, seen from outside ── */
const HOME = { yaw: .34, pitch: .10, zoom: 1, px: 0, py: 0 };
const cam = { ...HOME };
function camera(aspect) {
  const fov = S.fov, fit = 2.32 / Math.tan(fov * Math.PI / 360) * Math.max(1, 1.02 / aspect), dist = Math.max(1.1, fit / cam.zoom), cp = Math.cos(cam.pitch);
  const f = [Math.sin(cam.yaw) * cp, Math.sin(cam.pitch), Math.cos(cam.yaw) * cp], X = [Math.cos(cam.yaw), 0, -Math.sin(cam.yaw)], Y = [-Math.sin(cam.yaw) * Math.sin(cam.pitch), cp, -Math.cos(cam.yaw) * Math.sin(cam.pitch)];
  const at = [0, 1, 2].map(i => X[i] * cam.px + Y[i] * cam.py + (i === 1 ? .06 : 0));
  return { eye: at.map((v, i) => v + f[i] * dist), at, dist, fov, yaw: cam.yaw };
}

/* ── settings ── */
const CKEY = 'Delirium.confirm';
let pending = false, explicitUntil = 0, fieldTouch = 0, needGrow = true, dirty = true, glide = null, n = 0, S = {}, kit, host = null, imported = null, world = null, time = 0, rec = null, busy = false;
const applyBtn = Object.assign(document.createElement('button'), { type: 'button', className: 'ep-apply', textContent: 'Apply', title: 'Grow again with the changed settings (Enter)', hidden: true });
const stopBtn = Object.assign(document.createElement('button'), { type: 'button', className: 'ep-stop', textContent: 'Stop', title: 'Stop recording', hidden: true });
const applyPending = () => { if (!pending) return; pending = false; applyBtn.hidden = true; needGrow = true; };
applyBtn.addEventListener('click', applyPending); stopBtn.addEventListener('click', () => { if (rec) rec.stop = true; });
const touched = e => { const t = e.target; if (!t || !t.closest) return; if (t.closest('.sk-pals, .sk-panel, .sk-strip')) fieldTouch = performance.now(); else if (t.closest('.sk-top, .sk-menu')) fieldTouch = 0; };
['pointerdown', 'pointerup', 'input', 'change', 'wheel', 'keydown'].forEach(k => document.addEventListener(k, touched, { capture: true, passive: true }));
document.addEventListener('pointermove', e => { if (e.buttons) touched(e); }, { capture: true, passive: true });
document.addEventListener('keydown', e => {
  if ((e.ctrlKey || e.metaKey) && /^[zy]$/i.test(e.key)) fieldTouch = 0;
  if (e.key === 'Enter' && pending && !/^(BUTTON|INPUT|TEXTAREA|SELECT)$/.test((e.target || {}).tagName)) applyPending();
}, true);
const explicit = fn => k => { explicitUntil = performance.now() + 600; fn(k); };
const newSeed = () => 1 + Math.floor(Math.random() * 99999);
const look = (name, v) => ({ name, run: explicit(k => { k.setAll({ ...GROW0, ...LOOK0, ...v }); }) });

const p = (id, label, value, min, max, o) => ({ id, label, value, min, max, step: .01, ...o }), I = { int: true, step: 1 }, WD = { wide: true };
const opt = o => Object.entries(o).map(([value, label]) => ({ value, label }));
const sections = [
  { id: 'hostSec', title: 'Host', icon: 'shape', params: [
    { id: 'host', label: 'Form', value: 'head', options: opt({ ...Object.fromEntries(Object.entries(HOSTS).map(([k, h]) => [k, h.label])), mesh: 'My 3D model' }), wide: true, norand: true },
    { id: 'load', label: 'Load OBJ or STL', wide: true, run: () => fileIn.click() },
    { id: 'zup', label: 'Model is Z-up', value: false, norand: true, wide: true },
    p('mturn', 'Turn the model', 0, -180, 180, { ...I, unit: '°', norand: true, wide: true }),
    p('bare', 'Bare window', 1, 0, 1.8, WD), p('patch', 'Patchwork', 1.5, .4, 4), p('hostTile', 'Pattern size', 3.4, 1, 9, WD)] },
  { id: 'growth', title: 'Growth', icon: 'sparkle', params: [
    p('seed', 'Seed', 1204, 1, 99999, { ...I, norand: true }), p('density', 'Density', 1.15, 0, small ? 1.6 : 2.5), p('depth', 'Depth', .5, 0, 1), p('size', 'Part size', 1, .6, 1.6),
    p('gears', 'Gears', 1, 0, 2), p('pipes', 'Pipes', 1, 0, 2.5), p('greeble', 'Rivets', 1, 0, 3), p('skulls', 'Small skulls', 4, 0, 14, I),
    { id: 'again', label: 'Grow another', run: explicit(k => { k.set('seed', newSeed()); k.commit(); }) },
    { id: 'confirm', label: 'Confirm changes before applying', value: localStorage.getItem(CKEY) !== '0', norand: true, wide: true }] },
  { id: 'structure', title: 'Structure', icon: 'layers', params: [
    p('ribs', 'Ribs & girders', 3, 0, 5, { ...I, ...WD }), p('escher', 'Escher gravity', .6, 0, 1, WD), p('stairs', 'Staircases', 2, 0, 5, I), p('stairW', 'Stair width', 1, .6, 1.6), p('coils', 'Scrolls', 4, 0, 12, I), p('coilSize', 'Scroll size', 1, .5, 2), p('curl', 'Curl width', 1, .75, 1.8), p('chains', 'Chains & cables', 1, 0, 3, WD),
    p('rings', 'Rings', 2, 0, 5, I), p('ringR', 'Ring size', 1, .75, 1.3), p('spheres', 'Spheres', 1, 0, 2.5), p('people', 'Figures', 1, 0, 3), { id: 'plinth', label: 'Plinth', value: true, norand: true }, { id: 'base', label: 'Base and wheel shape', value: 'auto', options: opt({ auto: 'To suit the form', 0: 'Round', 3: 'Triangle', 4: 'Square', 6: 'Hexagon', 8: 'Octagon' }).sort((a, b) => (b.value === 'auto') - (a.value === 'auto')), wide: true, norand: true }] },
  { id: 'color', title: 'Color & print', icon: 'color', params: [
    { id: 'palette', label: 'Palette', value: 'lapis', options: opt(Object.fromEntries(Object.entries(PALETTES).map(([k, v]) => [k, v.name]))), wide: true },
    p('poly', 'Many colors', .85, 0, 1, WD), p('tile', 'Ornament', 1, .5, 3), p('relief', 'Carving', 1, 0, 3), p('flat', 'Flatness', .55, 0, 1), p('sheen', 'Metal sheen', .5, 0, 2, WD),
    p('ink', 'Ink outline', .9, 0, 1), p('inkW', 'Line width', 1.1, .5, 4, { unit: ' px' }), p('ao', 'Contact shade', 1, 0, 2.5, WD)] },
  { id: 'light', title: 'Light', icon: 'light', params: [
    p('key', 'Key light', 1, 0, 2), p('sunA', 'Direction', -48, -180, 180, { ...I, unit: '°' }), p('sunE', 'Height', 46, 5, 88, { ...I, unit: '°' }), p('soft', 'Soft shadow', .8, 0, 4), { id: 'sunCam', label: 'Light follows the view', value: true, norand: true, wide: true }] },
  { id: 'back', title: 'Backdrop', icon: 'post', params: [
    { id: 'bg', label: 'Backdrop', value: 'cosmos', options: opt({ cosmos: 'Cosmos', sun: 'Wheel only', print: 'Medallions', plain: 'Plain' }), wide: true },
    p('halo', 'Wheel', .8, 0, 1), p('bgAmt', 'Strength', .8, 0, 1), { id: 'ownBg', label: 'Own color', value: false, norand: true }, { id: 'bgc', label: 'Color', value: '#0d1a3c', norand: true }, p('haze', 'Haze', .45, 0, 1)] },
  { id: 'finish', title: 'Finish', icon: 'render', params: [
    p('sat', 'Saturation', .92, 0, 2, { norand: true }), p('con', 'Contrast', 1.18, .5, 1.8, { norand: true }), p('tone', 'Brightness', 1, .5, 1.6, { norand: true }), p('vig', 'Vignette', .5, 0, 1, { norand: true }), p('grain', 'Paper grain', .12, 0, 1, { norand: true })] },
  { id: 'view', title: 'View & motion', icon: 'camera', params: [
    { id: 'motion', label: 'Set it in motion', value: false, norand: true, wide: true }, p('movers', 'Figures that move', .75, 0, 1, { norand: true, wide: true }), p('coilMove', 'Scrolls grow in and out', 1, 0, 1, { norand: true, wide: true }), p('speed', 'Speed', 1, .1, 4, { norand: true }), p('spin', 'Turntable', 0, -3, 3, { norand: true }), p('fov', 'Field of view', 24, 8, 70, { ...I, unit: '°', norand: true, wide: true }),
    { id: 'vfront', label: 'Front', run: () => view(0, .06) }, { id: 'vthree', label: 'Three-quarter', run: () => view(HOME.yaw, HOME.pitch) }, { id: 'vside', label: 'Side', run: () => view(Math.PI / 2, .08) }, { id: 'vback', label: 'Back', run: () => view(Math.PI, .08) },
    { id: 'res', label: 'Sharpness', value: small ? '1' : '1.5', options: [{ value: '0.75', label: 'Fast' }, { value: '1', label: 'Normal' }, { value: '1.5', label: 'High' }, { value: '2', label: 'Highest' }], norand: true, wide: true },
    p('vlen', 'Video length', 8, 2, 60, { ...I, unit: ' s', norand: true, wide: true }), { id: 'vfps', label: 'Frame rate', value: '30', options: [{ value: '30', label: '30 fps' }, { value: '60', label: '60 fps' }], norand: true, wide: true }, { id: 'vturn', label: 'Video makes one full turn', value: true, norand: true, wide: true }] }
];
const GROWS = new Set(['host', 'zup', 'mturn', 'bare', 'seed', 'density', 'depth', 'size', 'gears', 'pipes', 'greeble', 'skulls', 'ribs', 'stairs', 'stairW', 'coils', 'coilSize', 'curl', 'chains', 'rings', 'ringR', 'spheres', 'people', 'plinth', 'escher', 'base']);
const defs = ids => Object.fromEntries(sections.filter(s => ids.includes(s.id)).flatMap(s => s.params).filter(q => q.id && !q.run && !['confirm', 'host', 'seed', 'zup', 'mturn'].includes(q.id)).map(q => [q.id, q.value]));
const GROW0 = defs(['hostSec', 'growth', 'structure']), LOOK0 = defs(['color', 'light', 'back', 'finish']);
const LOOKS = [
  ['Lapis head', { host: 'head', seed: 1204, palette: 'lapis' }],
  ['Both sides of the stairs', { host: 'gateway', seed: 32, palette: 'carnival', escher: 1, stairs: 5, stairW: 1.15, people: 1.8, rings: 1, ribs: 1, density: .75, coils: 2 }],
  ['Tower of Babel', { host: 'tower', seed: 31, palette: 'bronze', escher: .8, stairs: 4, people: 1.6, rings: 1, ribs: 1, density: 1, coils: 3 }],
  ['Impossible triangle', { host: 'triangle', seed: 34, palette: 'coral', escher: 1, stairs: 3, people: 1.5, rings: 0, ribs: 1, density: .85, coils: 3 }],
  ['Cube in a cube', { host: 'tesseract', seed: 33, palette: 'verdigris', escher: 1, stairs: 3, people: 1.6, rings: 1, ribs: 0, density: .7, coils: 3 }],
  ['Knotwork', { host: 'knot', seed: 35, palette: 'garden', escher: .8, stairs: 2, rings: 0, ribs: 1, density: .85, coils: 6 }],
  ['Open hand', { host: 'hand', seed: 36, palette: 'lapis', escher: .8, stairs: 3, rings: 1, ribs: 2 }],
  ['Scrollwork', { host: 'scroll', seed: 333, palette: 'lapis', coils: 7, coilSize: 1.2, ribs: 1, stairs: 1, rings: 1, density: .9, pipes: .5 }],
  ['The eye', { host: 'eye', seed: 77, palette: 'coral', ribs: 3, stairs: 3, rings: 3 }],
  ['Clockwork skull', { host: 'skull', seed: 512, palette: 'garden', gears: 1.7, skulls: 6 }],
  ['Carnival torso', { host: 'torso', seed: 31, palette: 'carnival', rings: 3, pipes: 1.4 }],
  ['World engine', { host: 'orb', seed: 908, palette: 'verdigris', bare: .7, stairs: 4, ribs: 5, rings: 4, people: 1.6 }],
  ['Old print', { host: 'head', seed: 640, palette: 'paper', bg: 'print', halo: .35, bgAmt: .55, flat: .8, sheen: .15, inkW: 1.5, grain: .4 }],
  ['Porcelain skull', { host: 'skull', seed: 2210, palette: 'winter', density: .8, bare: 1.3 }],
  ['Bronze idol', { host: 'torso', seed: 415, palette: 'bronze', flat: .25, sheen: 1.2, relief: 1.8, poly: .7 }],
  ['Scaffold', { host: 'head', seed: 73, palette: 'verdigris', density: .45, ribs: 5, stairs: 5, chains: 2, pipes: .5, bare: 1.2 }],
  ['Overgrown', { host: 'eye', seed: 99, palette: 'carnival', density: 2, depth: .9, pipes: 2, bare: .8 }]
];
const presets = LOOKS.map(([name, v]) => look(name, v));

const shelfBtn = Object.assign(document.createElement('button'), { type: 'button', hidden: true }); document.body.append(shelfBtn);
if (window.SnickerShelf) window.SnickerShelf.mount({ app: 'Delirium', button: shelfBtn, getImage: () => { const f = Math.min(2, 2048 / Math.max(cv.width, cv.height)); return shot(Math.round(cv.width * f), Math.round(cv.height * f), 24); } });

/* ── Simple · My setup · Full: which settings are on show. Nothing here changes a value ── */
/* ── looks as plain values, for the bar on the picture ── */
const LOOKIDS = ['host', 'seed', ...Object.keys(GROW0), ...Object.keys(LOOK0)];
const lookNow = () => Object.fromEntries(LOOKIDS.map(k => [k, S[k]]));
const adopt = v => explicit(k => { k.setAll(v); })(kit);
const surprise = () => {
  const hosts = Object.keys(HOSTS); if (imported) hosts.push('mesh');
  return { ...lookNow(), ...GROW0, seed: newSeed(), host: any(hosts), palette: any(Object.keys(PALETTES)), density: .7 + Math.random() * .8, depth: Math.random(), size: .8 + Math.random() * .4, gears: .5 + Math.random(), pipes: .4 + Math.random() * 1.4, skulls: Math.floor(Math.random() * 8), ribs: 1 + Math.floor(Math.random() * 5), stairs: 1 + Math.floor(Math.random() * 4), rings: Math.floor(Math.random() * 5), coils: Math.floor(Math.random() * 8), coilSize: .8 + Math.random() * .7, escher: Math.random() < .15 ? 0 : .3 + Math.random() * .7, patch: 1 + Math.random() * 1.2 };
};
/* how far a variation may wander: wide enough to differ, never so far that the form is lost */
const RANGE = { density: [.5, 1.6], depth: [0, 1], size: [.75, 1.35], gears: [.2, 1.9], pipes: [.2, 2], greeble: [.3, 2], skulls: [0, 10, 1], ribs: [0, 5, 1], stairs: [0, 5, 1], coils: [0, 9, 1], coilSize: [.7, 1.7], curl: [.8, 1.6], escher: [0, 1], chains: [0, 2.2], rings: [0, 5, 1], ringR: [.85, 1.25], spheres: [.3, 2], people: [.3, 2], patch: [.6, 3], hostTile: [2, 6], bare: [.6, 1.4], poly: [.5, 1], tile: [.7, 1.8], relief: [.4, 2], flat: [.2, .8], sheen: [.1, 1.2], inkW: [.8, 1.8], sunE: [25, 70], halo: [.2, 1] };
function breed(p, s) {
  const v = { ...p }; for (const [k, [lo, hi, st]] of Object.entries(RANGE)) if (Math.random() < .3 + s * .4) v[k] = nudge(v[k], lo, hi, st || .01, s);
  if (Math.random() < .25 + s * .5) v.seed = newSeed(); if (Math.random() < s * .8) v.palette = any(Object.keys(PALETTES).filter(k => k !== p.palette)); if (Math.random() < s * .2) v.bg = any(['cosmos', 'sun', 'print']); return v;
}

/* ── Simple and My setup: the bar on the picture ── */
const strips = [], strip = (...list) => {   // a row of choices above the bar
  const el = document.createElement('div'); el.className = 'sb-strip'; el.hidden = true; viewer.append(el); strips.push(el);
  list.forEach(([label, fn, key]) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = label; if (key) b.dataset.key = key; b.onclick = () => { el.hidden = true; if (fn) fn(); }; el.append(b); }); return el;
};
const showStrip = el => { const was = el.hidden; hint.classList.remove('on'); strips.forEach(x => { x.hidden = true; }); el.hidden = !was; };
const viewSize = long => { const k = long / Math.max(viewer.clientWidth, viewer.clientHeight); return { w: Math.round(viewer.clientWidth * k / 2) * 2, h: Math.round(viewer.clientHeight * k / 2) * 2 }; };
async function savePicture() {
  const z = viewSize(Math.min(3840, maxSize)); kit.toast('Saving…');
  try { const c = await shot(z.w, z.h, 40), b = await new Promise((ok, no) => c.toBlob(x => x ? ok(x) : no(new Error('the picture is too big for this browser')), 'image/png')); saveBlob(b, 'Delirium.png'); kit.toast('Saved ' + z.w + ' × ' + z.h); }
  catch (e) { kit.toast('Saving did not work: ' + e.message); }
}
const saveStrip = strip(['Save picture', savePicture], ['Save video', () => film('mp4', viewSize(1280))], ['Cancel']);
const shapeStrip = strip(...Object.entries(HOSTS).map(([k, h]) => [h.label, () => adopt({ host: k }), k]), ['Your 3D model', () => imported && S.host !== 'mesh' ? adopt({ host: 'mesh' }) : fileIn.click(), 'mesh']);
let turn = 0;
const pic = new OnPicture({
  version: VERSION, stage: viewer, sure: true, toast: m => kit.toast(m), ready: () => !!R && !rec,
  looks: () => [['', LOOKS.map(([name]) => ({ key: name, name }))]], pick: k => adopt({ ...GROW0, ...LOOK0, ...LOOKS.find(l => l[0] === k)[1] }),
  state: lookNow, adopt, draw: (v, w, h) => sketch(v, w, h, 12), breed, surprise,
  shape: () => { showStrip(shapeStrip); shapeStrip.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.key === S.host)); },
  colors: () => [['', Object.entries(PALETTES).map(([key, q]) => ({ key, name: q.name }))]], color: () => S.palette, pickColor: k => adopt({ palette: k }),
  swatchStart: () => { turn++; }, swatch: (k, c) => { const me = turn; sketch({ ...lookNow(), palette: k }, 240, 150, 10, () => me === turn && pic.colors.isOpen).then(q => { if (q) c.getContext('2d').drawImage(q, 0, 0); }).catch(console.error); },
  moved: () => !glide && (Math.abs(Math.sin((cam.yaw - HOME.yaw) / 2)) > .01 || Math.abs(cam.pitch - HOME.pitch) > .01 || Math.abs(cam.zoom - 1) > .01 || Math.abs(cam.px) + Math.abs(cam.py) > .01), resetView: () => view(HOME.yaw, HOME.pitch),
  playing: () => S.motion, toggle: () => { kit.set('motion', !S.motion); kit.commit(); }
});

/* ── Simple · My setup · Full: what is on show. Nothing here changes a value ── */
const B = pic.btn, ON = 'On the picture';
const levels = {
  simple: ['top.undo', 'top.export', 'bar.looks', 'bar.shape', 'bar.colors', 'bar.more', 'bar.evolve', 'bar.surprise', 'bar.play', 'bar.view'],
  labels: { export: 'Save' }, save: () => showStrip(saveStrip),
  items: [
    { id: 'bar.looks', label: 'Looks', group: ON, tip: 'Every preset as a picture', els: [B.looks] }, { id: 'bar.shape', label: 'Shape', group: ON, tip: 'Head, tower, triangle, knot and more, or your own model', els: [B.shape] },
    { id: 'bar.colors', label: 'Colors', group: ON, tip: 'This one in other colors', els: [B.colors] }, { id: 'bar.more', label: 'More like this', group: ON, tip: 'Eight variations to pick from', els: [B.more] },
    { id: 'bar.evolve', label: 'Evolve', group: ON, tip: 'Change it a little', els: [B.evolve] }, { id: 'bar.surprise', label: 'Surprise me', group: ON, tip: 'A brand-new one', els: [B.surprise] },
    { id: 'bar.play', label: 'Play', group: ON, tip: 'Gears turn, people walk, scrolls grow', els: [B.play] }, { id: 'bar.view', label: 'Reset view', group: ON, tip: 'Shows once you have moved', els: [B.view] }
  ],
  note: false,         // looks and Surprise me set nearly everything, so "hidden but changed" would always be lit
  onChange: () => strips.forEach(x => { x.hidden = true; })
};

const maxSize = Math.min(small ? 4096 : 8192, gl.getParameter(gl.MAX_TEXTURE_SIZE));
kit = SnickerKit.create({
  app: 'Delirium', version: VERSION, viewer,
  about: 'A fever dream of machinery that grows on a form: gears, pipes, stairs, ribs and rings find its surface, stand up on it and climb it, and every small part is printed with its own ornament and colors. People walk both sides of the stairs, up the walls and round the rings. Choose a head, a tower, a triangle, a knot and more, or load your own OBJ or STL model.',
  credit: 'Color and ornament inspired by art by Charlie Lakel · Created with help from Claude AI',
  keys: [['Drag', 'Turn it'], ['Right-drag, or Shift + drag', 'Move it'], ['Scroll', 'Zoom'], ['Double-click', 'Back to the start view'], ['Space or M', 'Start / stop the motion'], ['G', 'Grow another'], ['Enter', 'Apply changes']],
  sections, presets, levels,
  actions: {
    open: () => fileIn.click(),
    random: () => adopt(surprise()),
    shelf: window.SnickerShelf ? () => shelfBtn.click() : null
  },
  export: { maxSize, render: async (w, h, mime, q) => { const c = await shot(w, h, 40); return new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('This browser could not make a file that big')), mime, q)); },
    extra: [{ label: 'Record video (MP4)', icon: 'render', run: o => film('mp4', o) }, { label: 'Record video (WebM)', icon: 'render', run: o => film('webm', o) }] },
  onChange(id, v) {
    dirty = true;
    if (id === 'confirm') { localStorage.setItem(CKEY, v ? '1' : '0'); if (!v) applyPending(); return; }
    if (id === 'host' && v === 'mesh' && !imported) { say('Load an OBJ or STL file to grow on', 5000); setTimeout(() => { if (kit.get('host') === 'mesh') { kit.set('host', host && host.id !== 'mesh' ? host.id : 'head'); kit.commit(); } fileIn.click(); }, 0); return; }
    if (!GROWS.has(id)) return; if ((id === 'zup' || id === 'mturn') && !imported) return;
    if (id === 'zup' || id === 'mturn') imported.host = null;
    const now = performance.now();
    if (S.confirm && now > explicitUntil && now - fieldTouch < 3000 && id !== 'host') { pending = true; applyBtn.hidden = false; }
    else { pending = false; applyBtn.hidden = true; needGrow = true; }
  }
});
kit.addTop(applyBtn); kit.addTop(stopBtn); S = kit.values;

/* ── your own model ── */
async function openMesh(f) {
  if (!f) return; if (!/\.(obj|stl)$/i.test(f.name)) { say('Delirium opens .obj and .stl models', 5000); return; }
  say('Reading ' + f.name + '…');
  try {
    const raw = /\.obj$/i.test(f.name) ? parseOBJ(await f.text()) : parseSTL(await f.arrayBuffer()); if (raw.idx.length > 6e6) throw new Error('That model has more than 2 million triangles. Simplify it first.');
    if (!raw.idx.length) throw new Error('No triangles found in that file');
    imported = { raw, name: f.name, host: null }; meshOf(); explicitUntil = performance.now() + 600; kit.set('host', 'mesh'); kit.commit(); needGrow = true; pending = false; applyBtn.hidden = true;
    say(''); kit.toast(f.name + ': ' + (raw.idx.length / 3).toLocaleString() + ' triangles');
  } catch (e) { imported = null; if (kit.get('host') === 'mesh') { kit.set('host', 'head'); kit.commit(); } say(e.message || 'That file could not be read', 7000); }
}
const meshOf = () => imported.host || (imported.host = meshHost({ pos: imported.raw.pos, idx: imported.raw.idx.slice() }, imported.name, { zUp: S.zup, turn: S.mturn }));
fileIn.addEventListener('change', () => { openMesh(fileIn.files[0]); fileIn.value = ''; });
viewer.addEventListener('dragover', e => e.preventDefault());
viewer.addEventListener('drop', e => { e.preventDefault(); openMesh(e.dataTransfer.files[0]); });

/* ── picture ── */
let R, T = null, parts = buildParts();
function start() { R = createRenderer(gl); R.setParts(parts); R.shadowSize(small ? 2048 : 4096); T = null; needGrow = true; }
start();
cv.addEventListener('webglcontextlost', e => { e.preventDefault(); R = null; say('Waiting for the graphics card…'); });
cv.addEventListener('webglcontextrestored', () => { say(''); start(); });
const style = () => ({ ...S, sides: S.base === 'auto' ? (host && host.sides) || 0 : +S.base, pal: PALETTES[S.palette], voidc: S.ownBg ? S.bgc : null });
const stats = {};
/* the card holds one grown object. A small picture of another look borrows it for a moment */
let live = '', onCard = ''; const growKey = v => JSON.stringify([...GROWS].map(k => v[k])), hostOf = v => v.host === 'mesh' && imported ? meshOf() : libraryHost(HOSTS[v.host] ? v.host : 'head');
function giveBack() { if (needGrow) regrow(); else if (onCard !== live) { R.setWorld(host, world, grownSeed); onCard = live; dirty = true; } }
let grownSeed = 0;
const sketch = (v, w, h, n, wanted) => hold(async () => {
  if (wanted && !wanted()) return null; if (needGrow) regrow(); const q = { ...S, ...v }, k = growKey(q);
  if (k !== onCard) { if (k === live) giveBack(); else { const o = hostOf(q); R.setWorld(o, grow(o, q), q.seed); onCard = k; } }
  return R.still(w, h, { ...q, pal: PALETTES[q.palette], voidc: q.ownBg ? q.bgc : null }, camera(w / h), time, n);
});
function regrow() {
  const t = performance.now(); needGrow = false; live = onCard = growKey(S); grownSeed = S.seed;
  try { host = hostOf(S); world = grow(host, S); R.setWorld(host, world, S.seed); if (!say.held) say(''); }
  catch (e) { console.error(e); say('That did not grow: ' + e.message, 6000); }
  Object.assign(stats, { parts: world && world.count, tris: R.tris, folk: world && world.folk, actors: world && world.actors, ms: Math.round(performance.now() - t) }); dirty = true;
}
const hold = async fn => { while (busy) await new Promise(r => setTimeout(r, 40)); busy = true; try { return await fn(); } finally { busy = false; dirty = true; } };
function shot(w, h, samples) { return hold(async () => { giveBack(); try { return await R.still(w, h, style(), camera(w / h), time, samples, f => { if (f > 0 && w * h > 4e6) say('Rendering ' + Math.round(f * 100) + '%'); }); } finally { say(''); } }); }

async function film(kind, o) {
  if (rec) return; const fmt = pickFormat(kind); if (!fmt) { kit.toast('This browser cannot record ' + kind.toUpperCase()); return; }
  const w = Math.min(3840, o.w) & ~1, h = Math.min(2160 * (o.h > o.w ? 2 : 1), o.h) & ~1, fps = +S.vfps, frames = Math.round(S.vlen * fps), yaw0 = cam.yaw, t0 = time, one = rec = { stop: false };
  await hold(async () => {
    giveBack(); if (T) { T.free(); T = null; } cv.width = w; cv.height = h; cv.classList.add('rec'); stopBtn.hidden = false; const Q = R.targets(w, h);
    try {
      const blob = await record({ canvas: cv, fmt, bitrate: Math.round(Math.min(60e6, w * h * fps * .22)), frames, fps, cancel: one, onProgress: (i, m) => { stopBtn.textContent = 'Stop ' + Math.round(i / m * 100) + '%'; },
        onFrame: i => { if (S.vturn) cam.yaw = yaw0 + i / frames * Math.PI * 2; else cam.yaw = yaw0 + S.spin * .3 * i / fps; time = t0 + (S.motion ? i / fps * S.speed : 0); const K = kind === 'webm' ? 3 : 8, st = style(), c = camera(w / h); for (let k = 0; k < K; k++) R.frame(Q, k, st, c, time, { W: w, H: h, x: 0, y: 0 }); R.present(Q, K, w, h); } });
      saveBlob(blob, 'Delirium.' + fmt.ext); kit.toast(one.stop ? 'Stopped: saved what was recorded' : 'Video saved' + (blob.lateFrames ? ' (it may play slowly: try MP4 or a smaller size)' : ''));
    } catch (e) { kit.toast(e.message || 'Recording did not work'); }
    finally { Q.free(); cam.yaw = yaw0; time = t0; rec = null; stopBtn.hidden = true; stopBtn.textContent = 'Stop'; cv.classList.remove('rec'); resize(); }
  });
}

/* ── the loop: draw while something changes, then gather, then rest ── */
let bw = 0, bh = 0, last = 0, avg = 16, burst = 1; const GATHER = 56;
function resize() { const b = viewer.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2); bw = Math.max(2, Math.round(b.width * d)); bh = Math.max(2, Math.round(b.height * d)); if (!rec && (cv.width !== bw || cv.height !== bh)) { cv.width = bw; cv.height = bh; } dirty = true; }
new ResizeObserver(resize).observe(viewer); resize();
function view(yaw, pitch) { const d = ((yaw - cam.yaw + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI; glide = { t: 0, a: { ...cam }, b: { yaw: cam.yaw + d, pitch, zoom: 1, px: 0, py: 0 } }; }
function tick(now) {
  requestAnimationFrame(tick); const dt = Math.min(.1, (now - last) / 1000 || .016); last = now; if (busy || !R || bw < 3 || pic.grid.isOpen) return;      // the grid covers the picture and needs the card
  giveBack();
  if (glide) { glide.t = Math.min(1, glide.t + dt / .7); const k = glide.t * glide.t * (3 - 2 * glide.t); for (const q in glide.b) cam[q] = glide.a[q] + (glide.b[q] - glide.a[q]) * k; if (glide.t >= 1) glide = null; dirty = true; }
  const moving = S.motion || Math.abs(S.spin) > .001; if (moving) { if (S.motion) time += dt * S.speed; cam.yaw += S.spin * .3 * dt; dirty = true; }
  /* moving pictures get as many samples per frame as the card has time for */
  avg += (dt * 1000 - avg) * .08; if (moving) { if (avg < 19 && burst < 6) { burst += .05; } else if (avg > 24 && burst > 1) burst -= .15; } else burst = 1;
  if (dirty) { n = 0; dirty = false; } if (n >= GATHER) return;
  const q = Math.min(+S.res, 4096 / Math.max(bw, bh)), w = Math.round(bw * q), h = Math.round(bh * q);
  if (!T || T.w !== w || T.h !== h) { if (T) T.free(); T = R.targets(w, h); n = 0; }
  const st = style(), c = camera(bw / bh); for (let k = Math.max(1, Math.floor(burst)); k > 0; k--) { R.frame(T, n, st, c, time, { W: w, H: h, x: 0, y: 0 }); n++; } R.present(T, n, bw, bh);
}

/* ── hands ── */
const ptr = new Map(); let mode = '', moved = 0, tap = { t: 0, x: 0, y: 0 }, g0 = null;
const mid = () => { const a = [...ptr.values()]; return { x: (a[0].x + a[1].x) / 2, y: (a[0].y + a[1].y) / 2, d: Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y) }; };
const pan = (dx, dy) => { const c = camera(bw / bh), k = 2 * c.dist * Math.tan(c.fov * Math.PI / 360) / viewer.clientHeight; cam.px = Math.max(-2.5, Math.min(2.5, cam.px - dx * k)); cam.py = Math.max(-2.5, Math.min(2.5, cam.py + dy * k)); };
const zoom = f => { cam.zoom = Math.max(.45, Math.min(12, cam.zoom * f)); glide = null; dirty = true; };
cv.addEventListener('pointerdown', e => { if (rec) return; cv.setPointerCapture(e.pointerId); ptr.set(e.pointerId, { x: e.clientX, y: e.clientY }); glide = null; if (ptr.size === 1) { mode = e.button === 2 || e.button === 1 || e.shiftKey ? 'pan' : 'turn'; moved = 0; } else if (ptr.size === 2) { mode = 'two'; g0 = mid(); } cv.classList.add('drag'); hint.classList.remove('on'); });
cv.addEventListener('pointermove', e => {
  const o = ptr.get(e.pointerId); if (!o) return; const dx = e.clientX - o.x, dy = e.clientY - o.y; o.x = e.clientX; o.y = e.clientY; moved += Math.abs(dx) + Math.abs(dy);
  if (mode === 'two' && ptr.size >= 2) { const m = mid(); pan(m.x - g0.x, m.y - g0.y); zoom(m.d / Math.max(20, g0.d)); g0 = m; }
  else if (mode === 'pan') pan(dx, dy); else if (mode === 'turn') { const k = 2.6 / viewer.clientHeight / Math.max(1, cam.zoom * .6); cam.yaw -= dx * k * 1.2; cam.pitch = Math.max(-.35, Math.min(1.35, cam.pitch + dy * k)); }
  dirty = true;
});
const up = e => { if (!ptr.delete(e.pointerId)) return; if (e.type === 'pointerup' && !ptr.size && mode === 'turn' && moved < 8) { const t = performance.now(); if (t - tap.t < 320 && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 26) { view(HOME.yaw, HOME.pitch); tap.t = 0; } else tap = { t, x: e.clientX, y: e.clientY }; } if (ptr.size === 1) mode = 'turn'; if (!ptr.size) { mode = ''; cv.classList.remove('drag'); } };
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('contextmenu', e => e.preventDefault());
cv.addEventListener('wheel', e => { e.preventDefault(); zoom(Math.exp(-e.deltaY * (e.deltaMode ? .04 : .0012))); }, { passive: false });
document.addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test((e.target || {}).tagName)) return;
  if (pic.open()) return;
  if (e.key === 'm' || e.key === 'M' || (e.key === ' ' && (e.target || {}).tagName !== 'BUTTON')) { e.preventDefault(); kit.set('motion', !S.motion); kit.commit(); } else if ((e.key === 'g' || e.key === 'G') ) explicit(k => { k.set('seed', newSeed()); k.commit(); })(kit);
  else if (document.activeElement === cv && /^Arrow/.test(e.key)) { e.preventDefault(); cam.yaw += e.key === 'ArrowLeft' ? -.08 : e.key === 'ArrowRight' ? .08 : 0; cam.pitch = Math.max(-.35, Math.min(1.35, cam.pitch + (e.key === 'ArrowUp' ? .06 : e.key === 'ArrowDown' ? -.06 : 0))); dirty = true; }
});
hint.textContent = coarse ? 'Drag to turn · pinch to zoom · two fingers to move' : 'Drag to turn · scroll to zoom · right-drag to move'; hint.classList.add('on'); setTimeout(() => hint.classList.remove('on'), 6000);
window.delirium = { kit, pic, looks: LOOKS, cam, stats, shot, openMesh, version: VERSION, redraw() { dirty = true; }, get settled() { return !needGrow && !dirty && n >= GATHER; }, get samples() { return n; }, get world() { return world; }, get time() { return time; }, set time(t) { time = t; dirty = true; } };
requestAnimationFrame(tick);
