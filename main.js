/* Delirium — machinery that grows on a form. MIT, Brad Stefanov */
import { OnPicture, any, nudge } from './ui/onpicture.js?v=2.10.0';
import { buildParts } from './engine/parts.js?v=2.10.0';
import { HOSTS, libraryHost, meshHost, parseOBJ, parseSTL } from './engine/host.js?v=2.10.0';
import { grow } from './engine/accrete.js?v=2.10.0';
import { PALETTES } from './engine/palette.js?v=2.10.0';
import { createRenderer } from './engine/render.js?v=2.10.0';
import { City, PLACES } from './engine/city.js?v=2.10.0';
import { course } from './engine/path.js?v=2.10.0';
import { Keys } from './ui/keys.js?v=2.10.0';
import { Trip } from './engine/trip.js?v=2.10.0';
import { Sea } from './engine/sea.js?v=2.10.0';
import { DOOR, OPENS, inside, out, carried } from './engine/doors.js?v=2.10.0';
import { Ear } from './engine/sound.js?v=2.10.0';
import { record, pickFormat, saveBlob } from './engine/video.js?v=2.10.0';

const VERSION = '2.10.0', $ = id => document.getElementById(id);
const viewer = $('viewer'), cv = $('cv'), hint = $('hint'), msg = $('msg'), fileIn = $('file');
const coarse = matchMedia('(pointer: coarse)').matches, small = Math.min(screen.width, screen.height) < 700;
let gone = false;      // the browser has taken the graphics card away: that message stays until it is back
const say = (t, ms) => { if (gone) return; msg.textContent = t || ''; msg.hidden = !t; clearTimeout(say.t); say.held = !!(t && ms); if (say.held) say.t = setTimeout(() => { msg.hidden = true; say.held = false; }, ms); };
const gl = cv.getContext('webgl2', { antialias: false, alpha: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
const BKEY = 'Delirium.back', stash = (() => { try { const o = JSON.parse(sessionStorage.getItem(BKEY)); sessionStorage.removeItem(BKEY); return o; } catch { return null; } })();
if (!gl) { say(stash ? 'The graphics card is not back yet. Close this tab, wait a minute and open Delirium again.' : 'Delirium needs WebGL 2, which this browser does not offer.'); throw new Error('no webgl2'); }

/* ── camera: an object on a stand, seen from outside ── */
const HOME = { yaw: .34, pitch: .10, zoom: 1, px: 0, py: 0 };
const cam = { ...HOME }, camNow = cam;
function camera(aspect, cam1, fov1) {
  const cam = cam1 || camNow, fov = fov1 || S.fov, fit = 2.32 / Math.tan(fov * Math.PI / 360) * Math.max(1, 1.02 / aspect), dist = Math.max(1.1, fit / cam.zoom), cp = Math.cos(cam.pitch);
  const f = [Math.sin(cam.yaw) * cp, Math.sin(cam.pitch), Math.cos(cam.yaw) * cp], X = [Math.cos(cam.yaw), 0, -Math.sin(cam.yaw)], Y = [-Math.sin(cam.yaw) * Math.sin(cam.pitch), cp, -Math.cos(cam.yaw) * Math.sin(cam.pitch)];
  const at = [0, 1, 2].map(i => X[i] * cam.px + Y[i] * cam.py + (i === 1 ? .06 : 0));
  return { eye: at.map((v, i) => v + f[i] * dist), at, dist, fov, yaw: cam.yaw };
}

/* ── settings ── */
const CKEY = 'Delirium.confirm';
let dives = [], diveKey = ''; const forms = new Map();
const city = new City(), trip = new Trip(), ear = new Ear(), songIn = Object.assign(document.createElement('input'), { type: 'file', accept: 'audio/*', hidden: true }); document.body.append(songIn); songIn.addEventListener('change', () => { const f = songIn.files[0]; songIn.value = ''; if (f) listen(() => ear.file(f)); });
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
    p('gears', 'Gears', 1, 0, 2), p('pipes', 'Pipes', 1, 0, 2.5), p('greeble', 'Rivets', 1, 0, 3), p('skulls', 'Small skulls', 4, 0, 14, I), p('gizmos', 'Odd gizmos', 1, 0, 3), p('fractals', 'Fractal gizmos', 1, 0, 3), p('spirals', 'Spiral gizmos', 1, 0, 3),
    { id: 'again', label: 'Grow another', run: explicit(k => { k.set('seed', newSeed()); k.commit(); }) },
    { id: 'confirm', label: 'Confirm changes before applying', value: localStorage.getItem(CKEY) !== '0', norand: true, wide: true }] },
  { id: 'structure', title: 'Structure', icon: 'layers', params: [
    p('ribs', 'Ribs & girders', 3, 0, 5, { ...I, ...WD }), p('escher', 'Escher gravity', .6, 0, 1, WD), p('stairs', 'Staircases', 2, 0, 5, I), p('stairW', 'Stair width', 1, .6, 1.6), p('coils', 'Scrolls', 4, 0, 12, I), p('coilSize', 'Scroll size', 1, .5, 2), p('curl', 'Curl width', 1, .75, 1.8), p('chains', 'Chains & cables', 1, 0, 3, WD),
    p('rings', 'Rings', 2, 0, 5, I), p('ringR', 'Ring size', 1, .75, 1.3), p('spheres', 'Spheres', 1, 0, 2.5), p('eyes', 'Extra eyes', 8, 0, 60, I), p('people', 'Figures', 1, 0, 3), p('critters', 'Critters', 1, 0, 3), { id: 'plinth', label: 'Plinth', value: true, norand: true }, { id: 'base', label: 'Base and wheel shape', value: 'auto', options: opt({ auto: 'To suit the form', 0: 'Round', 3: 'Triangle', 4: 'Square', 6: 'Hexagon', 8: 'Octagon' }).sort((a, b) => (b.value === 'auto') - (a.value === 'auto')), wide: true, norand: true }] },
  { id: 'world', title: 'World & travel', icon: 'camera', params: [
    { id: 'place', label: 'World', value: 'stand', options: opt(PLACES), wide: true, norand: true }, { id: 'trip', label: 'Travel', value: 'glide', options: opt({ glide: 'Glide, or ride the coaster', fly: 'Fly', walk: 'Walk' }), wide: true, norand: true },
    p('tspeed', 'Travel speed', 1, 0, 5, { norand: true, wide: true }), p('curl2', 'City curls overhead', .8, 0, 1, { wide: true }), p('hturn', 'Hallway twists', .6, 0, 1, { wide: true }), p('hbend', 'Hallway bends', .6, 0, 1, { wide: true }), p('snakes', 'Snakes in the halls', .5, 0, 1, { wide: true }), { id: 'doors', label: 'Doors to other worlds', value: true, norand: true, wide: true }, { id: 'dolls', label: 'Doll\'s house rooms', value: true, norand: true, wide: true }, { id: 'hflip', label: 'Hallway upside down', value: false, norand: true, wide: true }, p('tfov', 'Travel field of view', 62, 25, 110, { ...I, unit: '°', norand: true, wide: true }),
    { id: 'newcity', label: 'Another city or building', run: explicit(k => { k.set('seed', newSeed()); k.commit(); }) }, { id: 'tstart', label: 'Back to the start', run: () => { trip.reset(); dirty = true; } },
{ id: 'pathopen', label: 'Keyframes: add, edit, play', run: () => keys.open() }] },
  { id: 'mind', title: 'Mind-benders', icon: 'warp', params: [
    p('melt', 'Melt', 0, 0, 1), p('breathe', 'Breathe', 0, 0, 1), p('living', 'Living patterns', 0, 0, 1, WD), p('gaze', 'Eyes follow you', .9, 0, 1, { norand: true, wide: true }), p('slip', 'Gravity slips', 0, 0, 1, WD), p('dial', 'Trip dial', 0, 0, 1, { norand: true, wide: true }), p('smear', 'Smeared time', 0, 0, 1, { norand: true, wide: true }),
    { id: 'lens', label: 'Seen through', value: 'none', options: opt({ none: 'Nothing', kaleido: 'Kaleidoscope', droste: 'Spiral without end', frame: 'Picture in a picture', fold: 'Fractal mirror' }), wide: true, norand: true }, p('lensN', 'Mirrors', 6, 2, 16, I), p('lensSpin', 'Lens turns', .4, -2, 2, WD), p('lensTwist', 'Spiral arms', 1, -3, 3, { ...I, ...WD }),
    p('lensFold', 'Mirror folds', 4, 1, 7, I), p('nest', 'Grows copies of itself', 0, 0, 3, { ...I, norand: true, wide: true }), p('nestK', 'Size of the copies', .42, .25, .5, WD),
    { id: 'morph', label: 'Forms turn into each other', value: false, norand: true, wide: true }, { id: 'dive', label: 'Endless zoom into the eye', value: false, norand: true, wide: true },
    { id: 'song', label: 'Play music', run: () => songIn.click() }, { id: 'mic', label: 'Listen to the room', run: () => listen(() => ear.mic()) }, { id: 'hush', label: 'Stop the music', run: () => { ear.stop(); kit.toast('Music off'); } }, p('beat', 'Moves to the music', 1, 0, 2, { norand: true, wide: true })] },
  { id: 'color', title: 'Color & print', icon: 'color', params: [
    { id: 'palette', label: 'Palette', value: 'lapis', options: opt(Object.fromEntries(Object.entries(PALETTES).map(([k, v]) => [k, v.name]))), wide: true },
    p('poly', 'Many colors', .85, 0, 1, WD), p('tile', 'Ornament', 1, .5, 3), p('fracpat', 'Fractal patterns', .35, 0, 1, WD), p('relief', 'Carving', 1, 0, 3), p('flat', 'Flatness', .55, 0, 1), p('sheen', 'Metal sheen', .5, 0, 2, WD),
    { id: 'mono', label: 'Ink drawing', value: false, norand: true, wide: true }, p('bleed', 'Color bleeds back in', 0, 0, 1, { norand: true, wide: true }), p('ink', 'Ink outline', .9, 0, 1), p('inkW', 'Line width', 1.1, .5, 4, { unit: ' px' }), p('ao', 'Contact shade', 1, 0, 2.5, WD)] },
  { id: 'light', title: 'Light', icon: 'light', params: [
    p('key', 'Key light', 1, 0, 2), p('sunA', 'Direction', -48, -180, 180, { ...I, unit: '°' }), p('sunE', 'Height', 46, 5, 88, { ...I, unit: '°' }), p('soft', 'Soft shadow', .8, 0, 4), p('night', 'Night', 0, 0, 1, { norand: true, wide: true }), p('water', 'Under water', 0, 0, 1, { norand: true, wide: true }), { id: 'sunCam', label: 'Light follows the view', value: true, norand: true, wide: true }] },
  { id: 'back', title: 'Backdrop', icon: 'post', params: [
    { id: 'bg', label: 'Backdrop', value: 'cosmos', options: opt({ cosmos: 'Cosmos', fractal: 'Fractal sky', sun: 'Wheel only', print: 'Medallions', plain: 'Plain' }), wide: true },
    p('halo', 'Wheel', .8, 0, 1), p('bgAmt', 'Strength', .8, 0, 1), { id: 'ownBg', label: 'Own color', value: false, norand: true }, { id: 'bgc', label: 'Color', value: '#0d1a3c', norand: true }, p('haze', 'Haze', .45, 0, 1)] },
  { id: 'finish', title: 'Finish', icon: 'render', params: [
    p('sat', 'Saturation', .92, 0, 2, { norand: true }), p('con', 'Contrast', 1.18, .5, 1.8, { norand: true }), p('tone', 'Brightness', 1, .5, 1.6, { norand: true }), p('vig', 'Vignette', .5, 0, 1, { norand: true }), p('grain', 'Paper grain', .12, 0, 1, { norand: true })] },
  { id: 'view', title: 'View & motion', icon: 'camera', params: [
    { id: 'motion', label: 'Set it in motion', value: false, norand: true, wide: true }, p('movers', 'Figures that move', .75, 0, 1, { norand: true, wide: true }), p('coilMove', 'Scrolls and snakes move', 1, 0, 1, { norand: true, wide: true }), p('speed', 'Speed', 1, .1, 4, { norand: true }), p('spin', 'Turntable', 0, -3, 3, { norand: true }), p('fov', 'Field of view', 24, 8, 70, { ...I, unit: '°', norand: true, wide: true }),
    { id: 'vfront', label: 'Front', run: () => view(0, .06) }, { id: 'vthree', label: 'Three-quarter', run: () => view(HOME.yaw, HOME.pitch) }, { id: 'vside', label: 'Side', run: () => view(Math.PI / 2, .08) }, { id: 'vback', label: 'Back', run: () => view(Math.PI, .08) },
    { id: 'res', label: 'Sharpness', value: small ? '1' : '1.5', options: [{ value: '0.75', label: 'Fast' }, { value: '1', label: 'Normal' }, { value: '1.5', label: 'High' }, { value: '2', label: 'Highest' }], norand: true, wide: true },
    p('vlen', 'Video length', 8, 2, 60, { step: .1, unit: ' s', norand: true, wide: true }), { id: 'vfps', label: 'Frame rate', value: '30', options: [{ value: '30', label: '30 fps' }, { value: '60', label: '60 fps' }], norand: true, wide: true }, { id: 'vturn', label: 'Video makes one full turn', value: true, norand: true, wide: true }] }
];
const GROWS = new Set(['host', 'zup', 'mturn', 'bare', 'seed', 'density', 'depth', 'size', 'gears', 'pipes', 'greeble', 'skulls', 'ribs', 'stairs', 'stairW', 'coils', 'coilSize', 'curl', 'chains', 'rings', 'ringR', 'spheres', 'people', 'plinth', 'escher', 'base', 'eyes', 'gizmos', 'fractals', 'spirals', 'critters']);
const defs = ids => Object.fromEntries(sections.filter(s => ids.includes(s.id)).flatMap(s => s.params).filter(q => q.id && !q.run && !['confirm', 'host', 'seed', 'zup', 'mturn'].includes(q.id)).map(q => [q.id, q.value]));
const GROW0 = defs(['hostSec', 'growth', 'structure']), LOOK0 = defs(['color', 'light', 'back', 'finish', 'mind', 'world']); for (const k of ['trip', 'tspeed', 'tfov', 'beat', 'gaze', 'dial']) delete LOOK0[k];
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
  ['Ink drawing', { host: 'head', seed: 1204, palette: 'lapis', mono: true }],
  ['Color bleeds in', { host: 'eye', seed: 77, palette: 'coral', mono: true, bleed: .5, rings: 3 }],
  ['Porcelain skull', { host: 'skull', seed: 2210, palette: 'winter', density: .8, bare: 1.3 }],
  ['Bronze idol', { host: 'torso', seed: 415, palette: 'bronze', flat: .25, sheen: 1.2, relief: 1.8, poly: .7 }],
  ['Scaffold', { host: 'head', seed: 73, palette: 'verdigris', density: .45, ribs: 5, stairs: 5, chains: 2, pipes: .5, bare: 1.2 }],
  ['Overgrown', { host: 'eye', seed: 99, palette: 'carnival', density: 2, depth: .9, pipes: 2, bare: .8 }],
  ['Delirium City', { place: 'city', seed: 3, palette: 'lapis', motion: true }, { at: 26 }],
  ['Carnival quarter', { place: 'city', seed: 21, palette: 'carnival', motion: true, curl2: 1, tfov: 72 }, { at: 66 }],
  ['Paper city', { place: 'city', seed: 58, palette: 'paper', bg: 'print', bgAmt: .5, flat: .8, sheen: .15, inkW: 1.3, motion: true, curl2: .6 }, { at: 12 }],
  ['Down the tunnel', { place: 'tunnel', seed: 4, palette: 'coral', motion: true, tfov: 78 }, { at: 40 }],
  ['Gravity city', { place: 'city', seed: 12, palette: 'verdigris', slip: .6, curl2: .9, motion: true }, { at: 48, t: 9 }],
  ['Hall of skulls', { place: 'mirrors', host: 'skull', seed: 512, palette: 'winter', density: .7, people: .6, skulls: 2, motion: true }, { at: 6 }],
  ['Hall of eyes', { place: 'mirrors', host: 'eye', seed: 77, palette: 'garden', density: .7, people: .6, living: .5, motion: true }, { at: 25 }],
  ['Into the eye', { host: 'eye', seed: 77, palette: 'lapis', dive: true, motion: true }, { t: 9.6 }],
  ['Shape-shifter', { host: 'skull', seed: 512, palette: 'coral', morph: true, breathe: .3, motion: true }, { t: 14.4 }],
  ['Melting head', { host: 'head', seed: 1204, palette: 'garden', melt: .85, breathe: .7, living: .5, motion: true }, { t: 3 }],
  ['Watchers', { host: 'head', seed: 41, palette: 'winter', eyes: 60, skulls: 0, density: .45, stairs: 1, ribs: 1, rings: 0, coils: 2, gaze: 1, motion: true }, { t: 7 }],
  ['Heads on heads', { host: 'head', seed: 1204, palette: 'lapis', nest: 2, motion: true }, { t: 1.5 }],
  ['Eye of eyes', { host: 'eye', seed: 77, palette: 'coral', nest: 3, nestK: .36, motion: true }, { t: 5.5 }],
  ['Framed forever', { host: 'skull', seed: 512, palette: 'garden', lens: 'frame', motion: true }, { t: 2 }],
  ['Eye snowflake', { host: 'eye', seed: 77, palette: 'lapis', lens: 'fold', living: .4, motion: true }, { t: 12 }],
  ['The long hallway', { place: 'hall', seed: 3, palette: 'lapis', motion: true, tfov: 74 }, { at: 9 }],
  ['Carnival hotel', { place: 'hall', seed: 21, palette: 'carnival', motion: true, tfov: 80, hturn: 1, hbend: .5 }, { at: 28.8 }],
  ['Sleepless corridor', { place: 'hall', seed: 8, palette: 'verdigris', motion: true, tfov: 78, living: .5, slip: .4, hturn: .8 }, { at: 52 }],
  ['Snake hotel', { place: 'hall', seed: 14, palette: 'coral', snakes: 1, motion: true, tfov: 72, hturn: .5 }, { at: 11 }],
  ['Menagerie', { host: 'gateway', seed: 52, palette: 'garden', critters: 3, gizmos: 2.4, density: .8, stairs: 2, ribs: 1, rings: 1, eyes: 12, coils: 5, motion: true }, { t: 4 }],
  ['Fractal eye', { host: 'eye', seed: 85, palette: 'coral', fractals: 3, spirals: 3, density: .5, rings: 1, ribs: 1, skulls: 0 }],
  ['Everything winds', { host: 'scroll', seed: 87, palette: 'carnival', fractals: 0, spirals: 3, density: .55, rings: 1, coils: 10, skulls: 0 }],
  ['Boxes of boxes', { host: 'tesseract', seed: 88, palette: 'lapis', fractals: 3, spirals: 0, density: .5, rings: 1, ribs: 0, skulls: 0 }],
  ['Fractal sky', { host: 'orb', seed: 908, palette: 'lapis', bg: 'fractal', fracpat: 1, bare: 1.5, density: .7, halo: 0, stairs: 2, ribs: 2, rings: 3, motion: true }, { t: 6 }],
  ['Snowflake skull', { host: 'skull', seed: 512, palette: 'winter', fracpat: 1, bare: 1.4, density: .7, hostTile: 2.4, skulls: 3 }],
  ['Carpet of carpets', { place: 'city', seed: 58, palette: 'garden', fracpat: 1, bg: 'fractal', motion: true, tfov: 72 }, { at: 12 }],
  ['Fractal hallway', { place: 'hall', seed: 21, palette: 'lapis', fracpat: 1, motion: true, tfov: 78, hturn: .7 }, { at: 9 }],
  ['Rooms within rooms', { place: 'deep', seed: 11, palette: 'lapis', motion: true, tfov: 76 }, { at: 2.35 }],
  ['Down the rabbit hole', { place: 'deep', seed: 23, palette: 'carnival', fracpat: 1, bg: 'fractal', motion: true, tfov: 88 }, { at: 4.4 }],
  ['Paper boxes', { place: 'deep', seed: 40, palette: 'coral', mono: true, bleed: .3, motion: true, tfov: 80 }, { at: 3.3 }],
  ['Taffy head', { host: 'head', seed: 1204, palette: 'coral', smear: .75, motion: true }, { t: 1.2 }],
  ['Wrung skull', { host: 'skull', seed: 512, palette: 'lapis', smear: .85, fracpat: 1, rings: 3, motion: true }, { t: 1.6 }],
  ['Pyramid of pyramids', { place: 'city', seed: 21, palette: 'lapis', motion: true, tfov: 74 }, { at: 28.5 }],
  ['Whirlpool square', { place: 'city', seed: 3, palette: 'coral', motion: true, tfov: 68 }, { at: 38.5, turn: .5 }],
  ['Midnight carnival', { place: 'fair', seed: 7, palette: 'carnival', night: 1, motion: true, tfov: 74 }, { at: 22 }],
  ['Roller coaster', { place: 'fair', seed: 21, palette: 'coral', motion: true, tfov: 78 }, { at: 42 }],
  ['Sunken city', { place: 'city', seed: 3, palette: 'verdigris', water: 1, motion: true, curl2: .5, tfov: 70 }, { at: 40 }],
  ['City at night', { place: 'city', seed: 21, palette: 'lapis', night: 1, motion: true, tfov: 68 }, { at: 26 }],
  ['Wrong doors', { place: 'hall', seed: 3, palette: 'garden', motion: true, tfov: 80, hturn: .35, hbend: .4 }, { at: 5.3, turn: .55 }],
  ['Doll\'s house', { place: 'hall', seed: 5, palette: 'carnival', motion: true, tfov: 74, hturn: .4, hbend: .4 }, { at: 10.2, turn: -.75 }],
  ['Ink hallway', { place: 'hall', seed: 8, palette: 'coral', mono: true, bleed: .35, motion: true, tfov: 76 }, { at: 20 }],
  ['Octopus garden', { host: 'skull', seed: 512, palette: 'coral', water: 1, coils: 9, coilSize: 1.3, pipes: .5, ribs: 1, rings: 0, critters: 1.6, motion: true }, { t: 6 }],
  ['Head at midnight', { host: 'head', seed: 1204, palette: 'lapis', night: 1, eyes: 24, spheres: 1.8, motion: true }, { t: 2 }],
  ['Folded city', { place: 'city', seed: 21, palette: 'carnival', lens: 'fold', lensFold: 3, motion: true }, { at: 66 }],
  ['Kaleidoscope', { host: 'knot', seed: 35, palette: 'carnival', lens: 'kaleido', lensN: 8, living: .4, motion: true }, { t: 5 }],
  ['Spiral without end', { host: 'eye', seed: 99, palette: 'coral', lens: 'droste', lensTwist: 1, motion: true }, { t: 2 }]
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
  return { ...lookNow(), ...GROW0, seed: newSeed(), host: any(hosts), palette: any(Object.keys(PALETTES)), density: .7 + Math.random() * .8, depth: Math.random(), size: .8 + Math.random() * .4, gears: .5 + Math.random(), pipes: .4 + Math.random() * 1.4, skulls: Math.floor(Math.random() * 8), ribs: 1 + Math.floor(Math.random() * 5), stairs: 1 + Math.floor(Math.random() * 4), rings: Math.floor(Math.random() * 5), coils: Math.floor(Math.random() * 8), coilSize: .8 + Math.random() * .7, fractals: Math.random() * 2.2, spirals: Math.random() * 2.2, escher: Math.random() < .15 ? 0 : .3 + Math.random() * .7, patch: 1 + Math.random() * 1.2, fracpat: Math.random(), bg: any(['cosmos', 'cosmos', 'cosmos', 'fractal']), eyes: Math.floor(Math.random() * 26), melt: Math.random() < .25 ? Math.random() * .6 : 0, breathe: Math.random() < .3 ? Math.random() * .8 : 0, smear: Math.random() < .12 ? .3 + Math.random() * .5 : 0, living: Math.random() < .5 ? .2 + Math.random() * .6 : 0 };
};
/* how far a variation may wander: wide enough to differ, never so far that the form is lost */
const RANGE = { density: [.5, 1.6], depth: [0, 1], size: [.75, 1.35], gears: [.2, 1.9], pipes: [.2, 2], greeble: [.3, 2], skulls: [0, 10, 1], ribs: [0, 5, 1], stairs: [0, 5, 1], coils: [0, 9, 1], coilSize: [.7, 1.7], curl: [.8, 1.6], escher: [0, 1], chains: [0, 2.2], rings: [0, 5, 1], ringR: [.85, 1.25], spheres: [.3, 2], people: [.3, 2], gizmos: [.2, 2], fractals: [.2, 2.4], spirals: [.2, 2.4], critters: [.2, 2], patch: [.6, 3], hostTile: [2, 6], eyes: [0, 30, 1], curl2: [.3, 1], bare: [.6, 1.4], poly: [.5, 1], tile: [.7, 1.8], fracpat: [0, 1], relief: [.4, 2], flat: [.2, .8], sheen: [.1, 1.2], inkW: [.8, 1.8], sunE: [25, 70], halo: [.2, 1] };
function breed(p, s) {
  const v = { ...p }; for (const [k, [lo, hi, st]] of Object.entries(RANGE)) if (Math.random() < .3 + s * .4) v[k] = nudge(v[k], lo, hi, st || .01, s);
  for (const k of ['melt', 'breathe', 'living']) if (p[k] > 0 || Math.random() < s * .35) v[k] = nudge(p[k], 0, k === 'melt' ? .7 : 1, .01, s);
  if (Math.random() < .25 + s * .5) v.seed = newSeed(); if (Math.random() < s * .8) v.palette = any(Object.keys(PALETTES).filter(k => k !== p.palette)); if (Math.random() < s * .2) v.bg = any(['cosmos', 'sun', 'print', 'fractal']); return v;
}

/* ── Simple and My setup: the bar on the picture ── */
const strips = [], strip = (...list) => {   // a row of choices above the bar
  const el = document.createElement('div'); el.className = 'sb-strip'; el.hidden = true; viewer.append(el); strips.push(el);
  list.forEach(([label, fn, key]) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = label; if (key) b.dataset.key = key; b.onclick = () => { el.hidden = true; if (fn) fn(); }; el.append(b); }); return el;
};
const showStrip = el => { const was = el.hidden; pic.panel.close(); keys.close(); hint.classList.remove('on'); strips.forEach(x => { x.hidden = true; }); el.hidden = !was; };
const viewSize = long => { const k = long / Math.max(viewer.clientWidth, viewer.clientHeight); return { w: Math.round(viewer.clientWidth * k / 2) * 2, h: Math.round(viewer.clientHeight * k / 2) * 2 }; };
const ZKEY = 'Delirium.save2', fineness = small ? 16 : 40, back = async () => { for (let i = 0; i < 80 && !(R && !gone && !gl.isContextLost()); i++) await new Promise(r => setTimeout(r, 100)); return !!R && !gone && !gl.isContextLost(); };
async function savePicture() {
  let long = Math.min(small ? 2560 : 3840, maxSize), again = false; try { long = Math.min(long, +localStorage.getItem(ZKEY) || long); } catch { /* the usual size */ } kit.toast('Saving…');
  try {
    let z = viewSize(long), c; try { c = await shot(z.w, z.h, fineness); } catch (e) {
      /* the card gave up: once it is back, a smaller picture, now and from here on */
      if (!gl.isContextLost() && !gone && R) throw e; long = Math.max(1080, Math.round(long / 2)); try { localStorage.setItem(ZKEY, long); } catch { /* only this once */ }
      if (!await back()) throw e; again = true; z = viewSize(long); kit.toast('That was too big for this device. Saving a smaller one…'); c = await shot(z.w, z.h, small ? 12 : 24); }
    const b = await new Promise((ok, no) => c.toBlob(x => x ? ok(x) : no(new Error('the picture is too big for this browser')), 'image/png')); saveBlob(b, 'Delirium.png'); kit.toast('Saved ' + z.w + ' × ' + z.h + (again ? ', the size this device has room for' : '')); }
  catch (e) { kit.toast('Saving did not work: ' + e.message); }
}
const saveStrip = strip(['Save picture', savePicture], ['Save video', () => film('mp4', viewSize(1280))], ['Cancel']);
const kindOf = p => p === 'hall' || p === 'fair' || p === 'deep' ? p : 'open', away = () => S.place !== 'stand', put = v => explicit(k => { k.setAll(v); })(kit);
const goTo = place => put({ place, ...(place !== 'stand' ? { motion: true, morph: false, dive: false, nest: 0 } : {}) });
const flip = (id, v) => () => put({ [id]: S[id] > 0 ? 0 : v, motion: true }), lens = v => () => put({ lens: S.lens === v ? 'none' : v, motion: true });
/* key: [name, press, is it on, picture settings for tools/thumbs.mjs] */
const TRIPS = {
  melt: ['Melt', flip('melt', .55), () => S.melt > 0], breathe: ['Breathe', flip('breathe', .7), () => S.breathe > 0], smear: ['Smeared time', () => put({ smear: S.smear > 0 ? 0 : .7, dive: false, motion: true }), () => S.smear > 0], living: ['Living patterns', flip('living', .6), () => S.living > 0], slip: ['Gravity slips', flip('slip', .5), () => S.slip > 0], kaleido: ['Kaleidoscope', lens('kaleido'), () => S.lens === 'kaleido'], droste: ['Endless spiral', lens('droste'), () => S.lens === 'droste'],
  frame: ['Picture in a picture', () => { if (S.lens !== 'frame') time = 0; lens('frame')(); }, () => S.lens === 'frame'], fold: ['Fractal mirror', lens('fold'), () => S.lens === 'fold'], nest: ['Grows itself', () => put({ nest: S.nest ? 0 : 2, morph: false, dive: false, place: 'stand', motion: true }), () => S.nest > 0],
  morph: ['Shape-shift', () => put({ morph: !S.morph, nest: 0, dive: false, place: 'stand', motion: true }), () => S.morph], dive: ['Endless zoom', () => put({ dive: !S.dive, nest: 0, morph: false, place: 'stand', motion: true }), () => S.dive]
}, SOUND = { song: ['Play a song', () => songIn.click(), () => ear.kind === 'file'], mic: ['Listen to the room', () => listen(() => ear.mic()), () => ear.kind === 'mic'], hush: ['Music off', () => ear.stop(), () => false] };
const none = () => { ear.stop(); put({ dial: 0, smear: 0, melt: 0, breathe: 0, living: 0, slip: 0, lens: 'none', morph: false, dive: false, nest: 0 }); };
const tabs = [
  { key: 'world', name: 'World', current: () => S.place, pick: k => k === 'night' || k === 'water' ? put({ [k]: S[k] > 0 ? 0 : 1, ...(k === 'water' ? { motion: true } : {}) }) : k === 'newcity' ? put({ seed: newSeed() }) : ['glide', 'fly', 'walk'].includes(k) ? (put({ trip: k, motion: true }), howTo()) : goTo(k),
    groups: () => [['', Object.entries(PLACES).map(([key, name]) => ({ key, name, file: 'world-' + key }))], ['Travel', [['glide', 'Glide', () => S.place === 'fair' ? 'Ride the coaster' : 'Glide'], ['fly', 'Fly'], ['walk', 'Walk']].map(([key, name, label]) => ({ key, name, label, chip: true, on: () => S.trip === key, show: away, gone: () => key === 'walk' && S.place === 'deep' }))], ['Somewhere new', [{ key: 'newcity', name: 'Another one', chip: true, show: () => GRID.includes(S.place) }]], ['Time of day and water', [{ key: 'night', name: 'Night', chip: true, on: () => S.night > 0 }, { key: 'water', name: 'Under water', chip: true, on: () => S.water > 0 }]]] },
  { key: 'trips', name: 'Trips', pick: k => k === 'none' ? none() : (TRIPS[k] || SOUND[k])[1](),
    groups: () => [['Trip dial', [{ slide: { get: () => S.dial, set: v => { if (v > 0 && !S.motion) kit.set('motion', true); kit.set('dial', v); }, done: () => kit.commit(), ends: ['Calm', 'Gone'] } }]], ['Mix as many as you like', Object.entries(TRIPS).map(([key, [name, , on]]) => ({ key, name, on, file: 'trip-' + key }))], ['Move to music', Object.entries(SOUND).map(([key, [name, , on]]) => ({ key, name, on, chip: true }))], ['', [{ key: 'none', name: 'All trips off', chip: true }]]] },
  { key: 'shape', name: 'Shape', current: () => S.host, pick: k => k === 'mesh' && !(imported && S.host !== 'mesh') ? fileIn.click() : adopt({ host: k, ...(S.place === 'mirrors' ? {} : { place: 'stand' }) }),
    groups: () => [['', Object.entries(HOSTS).map(([key, h]) => ({ key, name: h.label, file: 'shape-' + key }))], ['', [{ key: 'mesh', name: 'Your 3D model', chip: true, on: () => S.host === 'mesh' }]]] },
  { key: 'colors', name: 'Colors', current: () => S.palette, pick: k => k === 'mono' ? put({ mono: !S.mono }) : k === 'fracpat' ? put({ fracpat: S.fracpat > .9 ? .35 : 1 }) : k === 'heaven' ? put({ bg: S.bg === 'fractal' ? 'cosmos' : 'fractal' }) : k === 'bleed' ? put({ mono: true, bleed: S.mono && S.bleed > 0 ? 0 : .5 }) : adopt({ palette: k }), groups: () => [['', Object.entries(PALETTES).map(([key, q]) => ({ key, name: q.name, live: true }))], ['Fractals', [{ key: 'fracpat', name: 'Fractals on everything', chip: true, on: () => S.fracpat > .9 }, { key: 'heaven', name: 'Fractal sky', chip: true, on: () => S.bg === 'fractal' }]], ['Pen and ink', [{ key: 'mono', name: 'Ink drawing', chip: true, on: () => S.mono }, { key: 'bleed', name: 'Color bleeds in', chip: true, on: () => S.mono && S.bleed > 0 }]]],
    shown: list => { const me = ++turn; for (const b of list.querySelectorAll('[data-key]')) if (b.querySelector('canvas')) sketch({ ...lookNow(), palette: b.dataset.key }, 240, 150, 10, () => me === turn && pic.panel.isOpen && pic.panel.tab === 'colors').then(q => { if (q) b.querySelector('canvas').getContext('2d').drawImage(q, 0, 0); }).catch(console.error); } },
  { key: 'video', name: 'Video', pick: k => { if (/^\d+$/.test(k)) put({ vlen: +k }); else ({ edit: () => keys.open(), play: playPath, along: () => filmPath('mp4', viewSize(1280)), now: () => { stopPath(); film('mp4', viewSize(1280)); } })[k](); },
    groups: () => { const n = path.list.length, c = (key, name, on) => ({ key, name, chip: true, on: on || (() => false) }); return [['Your own camera move', [c('edit', n ? 'Edit keyframes (' + n + ')' : 'Make keyframes'), ...(n > 1 ? [c('play', 'Play it', () => !!play), c('along', 'Save it as a video')] : [])]],
      ['Length of the video', [8, 15, 30, 60].map(v => c(String(v), v + ' s', () => S.vlen === v))], ['Or film what is on the picture now', [c('now', 'Save from here')]]]; } }
];
/* ── a camera path: keyframes added along the way, and one smooth move through all of them ──
   times: the share of the time from each to the next, or null for one speed all the way. The whole move lasts as long as Video length says */
const PKEY = 'Delirium.path', path = { place: '', seed: 0, list: [], times: null, sel: -1 }; let play = null, way = null, head = null, stamp = 0; const past = [];
try { const o = JSON.parse(localStorage.getItem(PKEY)); if (o && PLACES[o.place] && Array.isArray(o.list) && o.list.every(p => Array.isArray(p.v) && p.v.length === 5 && p.v.every(Number.isFinite))) Object.assign(path, { place: o.place, seed: o.seed, list: o.list, times: Array.isArray(o.times) && o.times.length === o.list.length - 1 && o.times.every(x => x > 0) ? o.times : null }); } catch { /* begin with none */ }
const keep = () => { way = null; stamp++; try { localStorage.setItem(PKEY, JSON.stringify({ ...path, sel: -1 })); } catch { /* full or closed: the path still works until the page is left */ } if (pic.panel.isOpen && pic.panel.tab === 'video') { const L = pic.panel.list, y = L.scrollTop; pic.panel.show('video'); L.scrollTop = y; } keys.sync(); };
const viewNow = () => away() ? [...trip.p, trip.yaw + trip.ly, Math.max(-1.45, Math.min(1.45, trip.pitch + trip.lp))] : [cam.yaw, cam.pitch, Math.log(cam.zoom), cam.px, cam.py];
const look1 = v => { if (away()) { trip.p = v.slice(0, 3); trip.yaw = v[3]; trip.pitch = v[4]; trip.ly = trip.lp = trip.bank = 0; trip.v = [0, 0, 0]; } else { [cam.yaw, cam.pitch, , cam.px, cam.py] = v; cam.zoom = Math.exp(v[2]); glide = null; } dirty = true; };
const samePlace = () => path.place === S.place && (S.place === 'stand' || S.place === 'mirrors' || path.seed === S.seed);
/* to where the path is, with the hands off the wheel */
const toPath = () => { const v = {}; if (path.place !== S.place) v.place = path.place; if (!samePlace()) v.seed = path.seed; if (path.place !== 'stand' && S.trip !== 'fly') v.trip = 'fly'; if (Object.keys(v).length) put({ ...v, ...(v.place && v.place !== 'stand' ? { morph: false, dive: false, nest: 0 } : {}) }); if (away()) { trip.enter(kindOf(S.place)); landed = S.place + S.seed + S.trip; } };
const stopPath = () => { if (play) { play = null; dirty = true; } };
/* until the city stands, what is in the way is not known */
const solid = () => path.place !== 'stand' && !!city.b, wayNow = () => { if (way && way.solid === solid() && way.over === S.hflip) return way; way = course(path.list.map(p => p.v), { times: path.times, ...(path.place === 'stand' ? { space: 0, turn: [0] } : { unit: path.place === 'hall' ? .7 : 2.2, ...(solid() ? { clear: p => city.clear(path.place, path.seed, p, S.hflip), low: p => city.ground(path.place, path.seed, p) + .07 } : {}) }) }); way.solid = solid(); way.over = S.hflip; return way; };
const snap = p => sketch({}, 240, 150, 8).then(c => { if (c) { p.pic = c.toDataURL('image/jpeg', .8); keep(); } }).catch(console.error);
const secs = () => { const n = path.list.length; if (n < 2) return []; const q = wayNow().stops; return q.slice(1).map((v, i) => (v - q[i]) * S.vlen); };
/* before every change */
const mark = () => { stopPath(); past.push({ place: path.place, seed: path.seed, list: path.list.slice(), times: path.times && path.times.slice(), vlen: S.vlen }); if (past.length > 50) past.shift(); };
/* set: the one just typed, which stays exactly as it is while the longest of the others takes up the rounding */
const lasts = (L, set = -1) => { path.times = L; const sum = L.reduce((a, b) => a + b, 0), T = Math.round(sum * 10) / 10; if (L.length > 1) { let k = set === 0 ? 1 : 0; L.forEach((x, i) => { if (i !== set && x > L[k]) k = i; }); L[k] = Math.max(.1, L[k] + T - sum); } if (T !== S.vlen) put({ vlen: Math.max(2, Math.min(60, T)) }); };
function addView() {
  if (rec) return; if (S.place === 'deep') { kit.toast('Keyframes do not work in the Fractal world: it has no end to measure from'); return; } if (S.dive) { kit.toast('Endless zoom moves the camera by itself. Turn it off to use keyframes'); return; } if (away() && !city.b) return;
  if (path.list.length && !samePlace()) { kit.toast('These keyframes are in another place. Press Clear all to begin some here'); keys.open(); return; } if (path.list.length >= 40) { kit.toast('There is room for 40 keyframes'); return; }
  const n = path.list.length, s = path.times ? secs() : null; let i = n; if (path.sel >= 0) i = path.sel + 1; else if (head !== null && n > 1) { i = wayNow().stops.findIndex(v => v > head); if (i < 0) i = n; }
  mark(); if (!n) { path.place = S.place; path.seed = S.seed; } const p = { v: viewNow(), pic: '' }; path.list.splice(i, 0, p); path.sel = i; head = null;
  if (s) { if (i === n) lasts([...s, s.reduce((a, b) => a + b, 0) / s.length]); else { s.splice(i - 1, 1, s[i - 1] / 2, s[i - 1] / 2); path.times = s; } } keep(); keys.open(); snap(p); kit.toast('Keyframe ' + (i + 1) + ' added' + (n ? '' : '. Move somewhere else and add another'));
}
function goView(i) { if (rec || !path.list[i]) return; stopPath(); path.sel = i; head = path.list.length > 1 ? wayNow().stops[i] : null; toPath(); look1(path.list[i].v); stamp++; keys.sync(); }
function updateView() { const p = path.list[path.sel]; if (rec || !p) return; if (!samePlace()) { kit.toast('Keyframe ' + (path.sel + 1) + ' is in another place'); return; } mark(); const q = path.list[path.sel] = { v: viewNow(), pic: p.pic }; keep(); snap(q); kit.toast('Keyframe ' + (path.sel + 1) + ' updated'); }
function removeView(i) { if (rec || !path.list[i]) return; const s = path.times ? secs() : null, n = path.list.length; mark(); path.list.splice(i, 1); if (s) { if (n < 3) path.times = null; else if (i === 0) lasts(s.slice(1)); else if (i === n - 1) lasts(s.slice(0, -1)); else { s.splice(i - 1, 2, s[i - 1] + s[i]); path.times = s; } } path.sel = Math.min(i, n - 2); head = null; keep(); if (path.sel >= 0) goView(path.sel); }
function moveView(i, to) { if (rec || !path.list[i] || to < 0 || to >= path.list.length) return; mark(); path.list.splice(to, 0, path.list.splice(i, 1)[0]); path.sel = to; head = null; keep(); }
/* the same view twice: the camera waits there */
function copyView() { const i = path.sel, p = path.list[i]; if (rec || !p || path.list.length >= 40) return; const s = secs(), n = path.list.length; mark(); path.list.splice(i + 1, 0, { ...p, v: p.v.slice() }); path.sel = i + 1; head = null; s.splice(i, 0, 1); if (n > 1) lasts(s); keep(); }
function timeView(i, x) { const s = secs(), rest = s.reduce((a, b) => a + b, 0) - s[i]; if (rec || !(i in s)) return; mark(); s[i] = Math.max(.2, 2 - rest, Math.min(60 - rest, x)); lasts(s, i); head = null; keep(); }
function undoView() { const o = past.pop(); if (!o || rec) return; stopPath(); Object.assign(path, { place: o.place, seed: o.seed, list: o.list, times: o.times, sel: -1 }); head = null; if (S.vlen !== o.vlen) put({ vlen: o.vlen }); keep(); }
function clearPath() { if (rec || !path.list.length) return; mark(); path.list = []; path.times = null; path.sel = -1; head = null; keep(); }
function seekPath(t) { if (rec || path.list.length < 2) return; stopPath(); path.sel = -1; head = t; stamp++; toPath(); look1(wayNow().at(t)); }
const enough = () => { if (path.list.length > 1) return true; kit.toast('Add at least two keyframes first'); return false; };
const settled = async () => { toPath(); if (away() && !city.b) await city.build(R, small, f => say(BUILD() + '… ' + Math.round(f * 100) + '%')).finally(() => say('')); if (wayNow().tight) kit.toast('The path goes through something. Add a keyframe on the way round it', 5000); };
async function playPath() { if (rec) return; if (play) { stopPath(); return; } if (!enough()) return; await settled(); path.sel = -1; stamp++; play = { t: head !== null && head < .995 ? head : 0 }; }
async function filmPath(kind, o) { if (rec || !enough()) return; stopPath(); await settled(); return film(kind, o, wayNow()); }
const off = v => { const n = viewNow(), p = path.list[path.sel]; return !!p && samePlace() && p.v.some((x, i) => Math.abs(x - n[i]) > 1e-3); };
const keys = new Keys(viewer, { list: () => path.list, sel: () => path.sel, secs, total: () => S.vlen, at: () => head !== null ? head : path.sel >= 0 && path.list.length > 1 ? wayNow().stops[path.sel] : null, playing: () => !!play, auto: () => !path.times, changed: off, canUndo: () => past.length > 0, stamp: () => stamp + '|' + S.vlen + '|' + solid(),
  add: addView, pick: goView, update: updateView, remove: removeView, move: moveView, copy: copyView, time: timeView, even: () => { mark(); path.times = null; keep(); }, play: playPath, seek: seekPath, undo: undoView, clear: clearPath, save: () => filmPath('mp4', viewSize(1280)), open: on => { if (on) { pic.panel.close(); strips.forEach(x => { x.hidden = true; }); } else stopPath(); } });
const keysBtn = Object.assign(document.createElement('button'), { type: 'button', title: 'Keyframes: make your own camera move', innerHTML: '<svg viewBox="0 0 20 20" class="sk-i" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"><path d="M2.500 10h15M5 7l3 3-3 3-3-3zM15 7l3 3-3 3-3-3z"/></svg><span>Keyframes</span>', onclick: () => { keys.isOpen ? keys.close() : keys.open(); } });
let turn = 0;
const pic = new OnPicture({
  version: VERSION, stage: viewer, sure: true, toast: m => kit.toast(m), ready: () => !!R && !rec,
  looks: () => [['On its stand', LOOKS.filter(l => !l[2])], ['Worlds to travel', LOOKS.filter(l => l[2] && l[1].place)], ['Mind-benders', LOOKS.filter(l => l[2] && !l[1].place)]].map(([g, l]) => [g, l.map(([name]) => ({ key: name, name }))]),
  pick: k => { const [, v, o] = LOOKS.find(l => l[0] === k); trip.from = o && o.at || 0; if (v.place) { trip.kind = kindOf(v.place); trip.reset(); landed = ''; trip.from = 0; if (o && o.turn) { trip.ly = o.turn; trip.idle = -4; } } if (v.dive || v.morph || v.nest || v.lens === 'frame') time = 0; adopt({ ...GROW0, ...LOOK0, ...v }); },
  state: lookNow, adopt, draw: (v, w, h) => sketch(v, w, h, 12), breed, surprise,
  tabs,
  moved: () => away() ? S.trip === 'glide' ? Math.abs(trip.ly) + Math.abs(trip.lp) > .3 : trip.idle > 1e9 : !S.dive && !glide && (Math.abs(Math.sin((cam.yaw - HOME.yaw) / 2)) > .01 || Math.abs(cam.pitch - HOME.pitch) > .01 || Math.abs(cam.zoom - 1) > .01 || Math.abs(cam.px) + Math.abs(cam.py) > .01), resetView: () => { if (away()) { trip.ly = trip.lp = 0; dirty = true; } else view(HOME.yaw, HOME.pitch); },
  playing: () => S.motion, toggle: () => { kit.set('motion', !S.motion); kit.commit(); }
});

/* ── Simple · My setup · Full: what is on show. Nothing here changes a value ── */
const B = pic.btn, ON = 'On the picture';
const levels = {
  simple: ['top.undo', 'top.export', 'bar.looks', 'bar.more', 'bar.evolve', 'bar.surprise', 'bar.play', 'bar.view'],
  labels: { export: 'Save' }, save: () => showStrip(saveStrip),
  items: [
    { id: 'bar.looks', label: 'Looks', group: ON, tip: 'Looks, worlds, trips, shapes and colors by their pictures', els: [B.looks] }, { id: 'bar.more', label: 'More like this', group: ON, tip: 'Eight variations to pick from', els: [B.more] },
    { id: 'bar.evolve', label: 'Evolve', group: ON, tip: 'Change it a little', els: [B.evolve] }, { id: 'bar.surprise', label: 'Surprise me', group: ON, tip: 'A brand-new one', els: [B.surprise] },
    { id: 'bar.play', label: 'Play', group: ON, tip: 'Gears turn, people walk, scrolls grow', els: [B.play] }, { id: 'bar.view', label: 'Reset view', group: ON, tip: 'Shows once you have moved', els: [B.view] },
    { id: 'top.keyframes', label: 'Keyframes', group: ON, tip: 'Make your own camera move', els: [keysBtn] }
  ],
  note: false,         // looks and Surprise me set nearly everything, so "hidden but changed" would always be lit
  onChange: () => { strips.forEach(x => { x.hidden = true; }); pic.panel.close(); }
};

const maxSize = Math.min(small ? 4096 : 8192, gl.getParameter(gl.MAX_TEXTURE_SIZE));
kit = SnickerKit.create({
  app: 'Delirium', version: VERSION, viewer,
  about: 'A fever dream of machinery that grows on a form: gears, pipes, stairs, ribs and rings find its surface, stand up on it and climb it, and every small part is printed with its own ornament and colors. People walk both sides of the stairs, up the walls and round the rings. Choose a head, a tower, a triangle, a knot and more, or load your own OBJ or STL model. Then travel through a whole city of them that curls up over your head, wander down a twisting hallway of apartments that never ends, ride a roller coaster through a carnival, step through doors that open onto the wrong place, or melt it, loop it and fall into its eye.',
  credit: 'Color and ornament inspired by art by Charlie Lakel · Created with help from Claude AI',
  keys: [['Drag', 'Turn it'], ['Right-drag, or Shift + drag', 'Move it'], ['Scroll', 'Zoom'], ['Double-click', 'Back to the start view'], ['Space or M', 'Start / stop the motion'], ['G', 'Grow another'], ['Enter', 'Apply changes'], ['W A S D', 'Travel, when flying or walking'], ['Space / C', 'Up / down, when flying'], ['Shift', 'Faster'], ['K', 'Add a keyframe'], ['Delete', 'Remove the chosen keyframe']],
  sections, presets, levels,
  actions: {
    open: () => fileIn.click(),
    random: () => adopt(surprise()),
    shelf: window.SnickerShelf ? () => shelfBtn.click() : null
  },
  export: { maxSize, render: async (w, h, mime, q) => { const c = await shot(w, h, fineness); return new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('This browser could not make a file that big')), mime, q)); },
    extra: [{ label: 'Record video (MP4)', icon: 'render', run: o => film('mp4', o) }, { label: 'Record video (WebM)', icon: 'render', run: o => film('webm', o) }, { label: 'Record the keyframes (MP4)', icon: 'render', run: o => filmPath('mp4', o) }, { label: 'Record the keyframes (WebM)', icon: 'render', run: o => filmPath('webm', o) }] },
  onChange(id, v) {
    dirty = true; if (id === 'place' || id === 'seed') stopPath(); if (id === 'place') arrive(v); if (id === 'trip') landed = '';
    if (id === 'confirm') { localStorage.setItem(CKEY, v ? '1' : '0'); if (!v) applyPending(); return; }
    if (id === 'host' && v === 'mesh' && !imported) { say('Load an OBJ or STL file to grow on', 5000); setTimeout(() => { if (kit.get('host') === 'mesh') { kit.set('host', host && host.id !== 'mesh' ? host.id : 'head'); kit.commit(); } fileIn.click(); }, 0); return; }
    if (!GROWS.has(id)) return; if ((id === 'zup' || id === 'mturn') && !imported) return;
    if (id === 'zup' || id === 'mturn') imported.host = null;
    const now = performance.now();
    if (S.confirm && now > explicitUntil && now - fieldTouch < 3000 && id !== 'host') { pending = true; applyBtn.hidden = false; }
    else { pending = false; applyBtn.hidden = true; needGrow = true; }
  }
});
kit.addTop(keysBtn); kit.addTop(applyBtn); kit.addTop(stopBtn); S = kit.values;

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
viewer.addEventListener('drop', e => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f && /^audio\//.test(f.type)) listen(() => ear.file(f)); else openMesh(f); });

/* ── picture ── */
let onCard = '', R, T = null, ownSea = null, parts = buildParts();
function start() { ownSea = null; city.b = null; city.job = null; city.run = null; dives = []; forms.clear(); R = createRenderer(gl, small); R.setParts(parts); R.shadowSize(small ? 2048 : 4096); T = null; n = 0; onCard = ''; needGrow = true; R.tiles.then(() => { dirty = true; }); }
start();
/* the card can be taken away at any time. Mostly the browser gives it back by itself; if not, the page is opened again just as it was */
let waiting = 0;
cv.addEventListener('webglcontextlost', e => {
  e.preventDefault(); R = null; if (rec) rec.stop = true; cv.style.visibility = 'hidden'; say('Bringing the picture back…'); gone = true; clearTimeout(waiting);
  waiting = setTimeout(() => { const b = Object.assign(document.createElement('button'), { type: 'button', className: 'ep-back', textContent: 'Bring it back', onclick: () => { try { sessionStorage.setItem(BKEY, JSON.stringify({ v: { ...kit.values, ...(S.host === 'mesh' ? { host: 'head' } : {}) }, cam: { ...cam }, p: trip.p, yaw: trip.yaw, pitch: trip.pitch })); } catch { /* starts afresh */ } location.reload(); } }); msg.textContent = 'This device ran out of room for graphics. '; msg.append(b); }, 9000);
});
cv.addEventListener('webglcontextrestored', () => { clearTimeout(waiting); gone = false; cv.style.visibility = ''; say(''); start(); });
const style = () => ({ ...S, sides: S.base === 'auto' ? (host && host.sides) || 0 : +S.base, pal: PALETTES[S.palette], voidc: S.ownBg ? S.bgc : null });
const stats = {};
/* ── what is to be seen at a moment: a grown object, a trip through a place, or a zoom that never ends ── */
function howTo() { if (away()) kit.toast(S.trip === 'glide' ? 'Drag to look around' + (S.doors && S.place !== 'fair' && S.place !== 'mirrors' && S.place !== 'deep' ? ' · ' + (coarse ? 'tap' : 'click') + ' an open door to go through it' : '') : coarse ? 'Drag to look · pinch to go · two fingers to slide · double-tap to keep going' : S.trip === 'fly' || S.place === 'deep' ? 'W A S D to fly · Space / C up and down · drag to look · Shift is faster' : 'W A S D to walk · drag to look · walk through any open door'); }
const listen = async fn => { try { await fn(); put({ motion: true, ...(S.living > 0 ? {} : { living: .35 }) }); kit.toast('Moving to: ' + ear.name); } catch (e) { kit.toast(e.name === 'NotAllowedError' ? 'The microphone was not allowed' : e.message); } };
const BUILD = () => S.place === 'hall' ? 'Building the apartments' : S.place === 'fair' ? 'Building the carnival' : S.place === 'deep' ? 'Building the fractal world' : 'Building the city';
let landed = '';
function arrive(v) { if (crossing) return; if (v !== 'stand') { if (!trip.s) trip.reset(); landed = ''; setTimeout(howTo, 0); } else { trip.s = 0; if (city.b && small) city.free(); } }
/* false until the place is there to be drawn */
function ready(q) {
  if (q.place === 'stand') return true; if (city.b) return true;
  if (!city.job) { say(BUILD() + '… 0%'); city.build(R, small, f => say(BUILD() + '… ' + Math.round(f * 100) + '%')).then(() => { say(''); dirty = true; }).catch(e => { if (e.stale) return; console.error(e); say('The city could not be built: ' + e.message, 7000); }); } return false;
}
const EYES = Object.keys(HOSTS).filter(k => HOSTS[k].eyes.length), IDENT = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
const easeIO = x => x * x * (3 - 2 * x), sat = x => Math.max(0, Math.min(1, x));
/* the next one inside the pupil: three objects with eyes, each found in the eye of the one before */
function diver(q, k) {
  const key = growKey({ ...q, host: '', seed: q.seed }); if (key !== diveKey) { dives.forEach(d => d && d.W.free()); dives = []; diveKey = key; } const n = EYES.length, i = ((k % n) + n) % n, first = Math.max(0, EYES.indexOf(q.host));
  if (!dives[i]) { const id = EYES[(first + i) % n], h = libraryHost(id), g = grow(h, { ...q, seed: q.seed + i, rings: Math.min(q.rings, 1) }); dives[i] = { h, W: R.upload(h, g, q.seed + i) }; } return dives[i];
}
const DIVE = 15;
function divePath(d, s, aspect, fov) {
  const e = d.h.eyes[0], ax = norm3([e[4], e[5], 1]), tn = Math.tan(fov * Math.PI / 360), rp = e[3] * .183, end = .9 * rp / (tn * Math.hypot(1, aspect)), c0 = camera(aspect, { yaw: HOME.yaw, pitch: HOME.pitch, zoom: 1, px: 0, py: 0 }, fov), g = Math.log(end / c0.dist) * s, dist = c0.dist * Math.exp(g);
  const pupil = [0, 1, 2].map(i => e[i] + ax[i] * e[3]), m = easeIO(sat(s * 2.1)), a = easeIO(sat(s * 1.5)), d0 = norm3(c0.eye.map((v, i) => v - c0.at[i])), dir = norm3(d0.map((v, i) => v + (ax[i] - v) * a)), at = c0.at.map((v, i) => v + (pupil[i] - v) * (1 - (1 - m) * dist / c0.dist)), eye = at.map((v, i) => v + dir[i] * dist);
  const f = dir.map(v => -v), X = norm3(cross3(f, [0, 1, 0])), Y = cross3(X, f), q = pupil.map((v, i) => v - eye[i]), z = dot3(q, f);
  return { cam: { eye, at, dist, fov, yaw: HOME.yaw, look: null, scene: { items: [{ W: d.W, M: IDENT }], near: Math.max(.006, Math.min(dist * .4, dist - 2.6 > .04 ? dist - 2.6 : 9)) }, port: [...pupil, rp] }, at: [dot3(q, X) / z / tn / 2, dot3(q, Y) / z / tn / 2, end / z, 0], end };
}
/* one form on its way to the next: the machinery folds away, the form flows, and new machinery grows */
const SHIFT = 16; function shapes(q, t) {
  const L = Object.keys(HOSTS), first = L.indexOf(q.host) < 0 ? 0 : L.indexOf(q.host), nth = k => L[(first + k * 5) % L.length], k = Math.floor(t / SHIFT), u = t / SHIFT - k, key = growKey({ ...q, host: '' });
  const have = k => { const id = key + '#' + k; let w = forms.get(id); if (!w) { const h = libraryHost(nth(k)), g = grow(h, { ...q, host: h.id, seed: q.seed + k }); w = { h, W: R.upload(h, g, q.seed + k), k }; forms.set(id, w); for (const [j, v] of forms) if (forms.size > 3 && v !== w && Math.abs(v.k - k) > 1) { v.W.free(); forms.delete(j); } } return w; };
  const a = have(k); let grown = 1, morph = 0; if (k > 0 && u < .16) grown = easeIO(u / .16); if (u > .62) { grown = 1 - easeIO(sat((u - .62) / .16)); if (!a.next) { a.next = true; const b = have(k + 1), v = a.h.mesh.v, n = v.length / 9, D = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const p0 = [v[i * 9], v[i * 9 + 1], v[i * 9 + 2]]; let p = p0; for (let s = 0; s < 7; s++) { const d = b.h.field.sd(p); if (Math.abs(d) < .004) break; const g = b.h.field.grad(p); p = [p[0] - g[0] * d * .95, p[1] - g[1] * d * .95, p[2] - g[2] * d * .95]; } for (let j = 0; j < 3; j++) D[i * 3 + j] = p[j] - p0[j]; } R.morphTo(a.W, D); } morph = easeIO(sat((u - .78) / .22)); }
  return { a, grown, morph };
}
const SLIP = 13;
const rollAt = (q, t) => { if (!(q.slip > 0)) return q.sway || 0; const u = t * (.35 + q.slip * 1.3) / SLIP, k = Math.floor(u), f = sat((u - k - .72) / .28); return Math.PI / 2 * (k + easeIO(f)) + .05 * Math.sin(t * .5) * q.slip + (q.sway || 0); };
const rolled = (c, a) => { if (!a) return c; const f = norm3(c.at.map((v, i) => v - c.eye[i])), X = norm3(cross3(f, [0, 1, 0])), Y = cross3(X, f); return { ...c, up: [0, 1, 2].map(i => Y[i] * Math.cos(a) + X[i] * Math.sin(a)) }; };
const fineOf = p => (small ? 7 : 1.5) * (p === 'mirrors' ? 1.9 : 1);
function placeScene(q, kind, at, view, over) {
  const more = view.past && !(q.place && q.place !== kind) ? view.past.filter((_, i) => i % 3 === 0 && i).map(e => ({ eye: e.eye, f: e.f, X: e.X, Y: e.Y })) : null, sc = city.scene(kind, { past: more, lean: small, views: [view, ...(more || []).map(e => ({ ...e, fov: view.fov, aspect: view.aspect }))], seed: q.seed, at, view, curl: q.curl2, solo: R.solo, twist: q.hturn, bends: q.hbend, snakes: q.snakes, t: time, water: q.water, doors: q.doors, dolls: q.dolls, over, bob: trip.bob + trip.s * 14, yaw: trip.yaw, ride: kind === q.place && trip.ride ? trip.s : null }), near = 1 - .45 * Math.max(q.night, q.water);
  sc.fog = [sc.fog[0] * (1.5 - q.haze) * near, sc.fog[1] * (1.45 - q.haze) * near, sc.fog[2], 0]; return sc;
}
/* ── wrong doors: the nearest one stands open, and what is behind it is drawn from where it puts the camera ── */
let portal = null, needSolo = false, crossing = false, told = false, portSize = null; const links = {};
function doorway(q, st, c, w, h, n, hq) {
  portal = null; const A = city.nearest(city.doorsNear(q.place, q.seed, trip.p), trip.p); needSolo = !!A && A.to === 'mirrors' && A.dist < 6; if (!A || A.dist > OPENS) return null;
  const e = carried(c.scene.bent, A.R, [A.p[0] - trip.p[0], A.p[1], A.p[2] - trip.p[2]]), l = inside(e.R, c.eye.map((v, i) => v - e.o[i])); portal = { A, e }; if (l[0] > .011) return null;
  const mid = e.o.map((v, i) => v + e.R[1][i] * .37 - c.eye[i]), z = dot3(mid, c.f), tn = Math.tan(c.fov * Math.PI / 360); if (z < -.5 || Math.abs(dot3(mid, c.X)) > z * tn * w / h + 1.3 || Math.abs(dot3(mid, c.Y)) > z * tn + 1.1) return null;
  const B = city.beyond(A, q.seed, links), go = v => out(B.R, inside(e.R, v)), eye = out(B.R, l), f = go(c.f), up = go(c.up), X = norm3(cross3(f, up)), Y = cross3(X, f); eye[1] += B.p[1]; const yaw = Math.atan2(f[0], f[2]), kt = 2 * Math.tan(c.fov * Math.PI / 360);
  const over = B.over ? !q.hflip : B.kind === 'hall' ? !!links.over : false, c2 = { eye, at: eye.map((v, i) => v + f[i]), up, dist: 1, fov: c.fov, yaw, pan: [-yaw / kt, Math.asin(Math.max(-1, Math.min(1, f[1]))) / kt], beatT, beat: ear.low * S.beat, clip: [...B.R[0].map(v => -v), .001] };
  c2.scene = placeScene({ ...q, place: '' }, B.kind, [B.p[0], eye[1], B.p[2]], { eye, f, X, Y, fov: c.fov, aspect: w / h }, over);
  const k = Math.min(1, (small ? 1280 : 2048) / Math.max(w, h)), [pw, ph] = !hq && portSize || [Math.round(w * k), Math.round(h * k)]; c2.pxH = ph; return { tex: R.peek(2, pw, ph, { ...st, fine: fineOf(B.kind) }, c2, time, hq || 1, n), at: [0, 0, 1, 0] };
}
/* from one place to the next without a step in between */
function through(p0) {
  if (!S.doors) return; const A = city.nearest(city.doorsNear(S.place, S.seed, trip.p), trip.p); if (!A) return; const at = p => inside(A.R, p.map((v, i) => v - A.p[i])), a = at(p0), l = at(trip.p);
  if (!(a[0] < -.08 && l[0] >= -.08 && l[0] < .6 && Math.abs(l[2]) < DOOR.w + .02 && l[1] > -.1 && l[1] < DOOR.h)) return;
  const B = city.beyond(A, S.seed, links), go = v => out(B.R, inside(A.R, v)), f = go(trip.dir()), way = S.trip === 'glide' ? 'walk' : S.trip, over = B.over ? !S.hflip : B.kind === 'hall' ? !!links.over : S.hflip;
  links[A.kind] = trip.p.slice(); if (A.kind === 'hall') links.over = S.hflip; trip.p = out(B.R, l).map((v, i) => v + B.p[i]); trip.v = go(trip.v); trip.yaw = Math.atan2(f[0], f[2]); trip.ly = trip.lp = 0; trip.ride = null; trip.kind = kindOf(B.kind); if (trip.goal) trip.goal = { left: .8, dir: B.R[0].map(v => -v) }; landed = B.kind + S.seed + way;
  crossing = true; try { put({ place: B.kind, trip: way, hflip: B.kind === 'hall' ? over : false }); } finally { crossing = false; } if (S.trip === 'walk' && !told) { told = true; howTo(); }
}
/* led to the middle of the door that was clicked, and a few steps beyond */
function led(dt) {
  const g = trip.goal, p = trip.p, step = 1.15 * dt; if (g.left != null) { for (let i = 0; i < 3; i++) p[i] += g.dir[i] * Math.min(step, g.left); g.left -= step; if (g.left <= 0) trip.goal = null; return; }
  const { A } = g, l = inside(A.R, p.map((v, i) => v - A.p[i])), aim = Math.abs(l[2]) > .07 && l[0] > -1.6 || l[0] > -.3 && Math.abs(l[2]) > .03 ? [-.5, .34, 0] : [.3, .34, 0], d = aim.map((v, i) => v - l[i]), L = Math.hypot(...d) || 1, m = d.map(v => v / L * Math.min(L, step)), w = [0, 1, 2].map(i => A.R[0][i] * m[0] + A.R[1][i] * m[1] + A.R[2][i] * m[2]); for (let i = 0; i < 3; i++) p[i] += w[i];
  const to = Math.atan2(A.R[0][0], A.R[0][2]), k = 1 - Math.exp(-dt * 5); trip.yaw += Math.atan2(Math.sin(to - trip.yaw), Math.cos(to - trip.yaw)) * k; trip.pitch *= 1 - k; trip.bank *= 1 - k; g.t = (g.t || 0) + dt; if (g.t > 8) trip.goal = null;
}
/* the open door under the pointer, if there is one */
function knock(x, y) {
  if (!portal || trip.ride || rec) return false; const b = cv.getBoundingClientRect(), c = trip.camera(S.tfov, rollAt(tripped(S, time), time)), tn = Math.tan(c.fov * Math.PI / 360), u = ((x - b.left) / b.width * 2 - 1) * tn * b.width / b.height, v = (1 - (y - b.top) / b.height * 2) * tn, d = [0, 1, 2].map(i => c.f[i] + c.X[i] * u + c.Y[i] * v), { e, A } = portal, l = inside(e.R, c.eye.map((q, i) => q - e.o[i])), m = inside(e.R, d), t = -l[0] / m[0];
  if (!(l[0] < 0 && t > 0) || Math.abs(l[2] + m[2] * t) > DOOR.w || l[1] + m[1] * t < 0 || l[1] + m[1] * t > DOOR.h) return false; trip.yaw += trip.ly; trip.pitch += trip.lp; trip.ly = trip.lp = 0; trip.goal = { A }; dirty = true; return true;
}
/* returns the settings and the camera to draw with. hpx: how tall the picture is */
function moment(q, w, h, n, hq) {
  q = tripped(q, time); const m = instant(q, w, h, n, hq); if (q.smear > 0 && !q.dive && !m.c.past) m.c.past = pastOf(q, m.c); return m;
}
function instant(q, w, h, n, hq) {
  const aspect = w / h, b = S.beat * (ear.on ? 1 : 0), st = { ...q, pal: PALETTES[q.palette], voidc: q.ownBg ? q.bgc : null }; let c;
  if (ear.low + ear.high > .01) { st.melt = Math.min(1, q.melt + ear.high * .16 * S.beat); st.halo = Math.min(1, q.halo * (1 + ear.hit * .5 * S.beat)); st.living = Math.min(1.5, q.living * (1 + ear.mid * S.beat)); }
  if (q.place !== 'stand' && city.b) {
    const deep = q.place === 'deep' ? city.deep : null; if (deep && deep.seed !== q.seed) deep.seek(q.seed, q.seed === S.seed ? trip.s : 2.4); c = deep ? deep.camera(q.tfov, rollAt(q, time), trip.ly, trip.lp) : trip.camera(q.tfov, rollAt(q, time)); if (q.smear > 0) c.past = pastOf(q, c, deep); c.scene = placeScene(q, q.place, trip.p, { eye: c.eye, past: c.past, f: c.f, X: c.X, Y: c.Y, fov: q.tfov, aspect }, q.hflip); st.sides = 0; st.fine = fineOf(q.place); if (q.doors) c.inner = doorway(q, st, c, w, h, n, hq); else portal = null; c.look = c.eye; c.beatT = beatT; c.beat = ear.low * S.beat; return { st, c };
  }
  if (q.dive) {
    const u = time / DIVE, k = Math.floor(u), s = u - k, A = diver(q, k), P = divePath(A, s, aspect, q.fov), B = diver(q, k + 1), C = diver(q, k + 2), at0 = d => divePath(d, 0, aspect, q.fov); c = P.cam; st.sides = 0; st.gaze = 0; c.beatT = beatT;
    if (n === 0) { const H = Math.min(h, 1100), fit = P.at[2] * 1.5, r = fit > .55 ? 1 : fit > .26 ? .5 : fit > .13 ? .25 : .125, h1 = Math.max(48, Math.round(H * r)), m = q.motion ? 3 : 10; const c2 = at0(C); c2.cam.pxH = 200; const inner = R.well(1, Math.round(72 * aspect), 72, st, c2.cam, time, 3), b1 = at0(B); b1.cam.inner = { tex: inner, at: b1.at }; well0 = R.well(0, Math.round(h1 * aspect), h1, st, b1.cam, time, m); }
    c.inner = { tex: well0, at: P.at }; return { st, c };
  }
  st.sides = q.base === 'auto' ? (HOSTS[q.host] && HOSTS[q.host].sides) || 0 : +q.base; c = camera(aspect, null, q.fov);
  if (q.nest) { c = rolled(nested(q, { ...c, aspect }, time), rollAt(q, time)); st.sides = 0; st.fine = small ? 4 : 1.7; c.look = c.eye; c.beatT = beatT; c.beat = ear.low * S.beat; return { st, c }; }
  if (q.morph) { const m = shapes(q, time); c.scene = { items: [{ W: m.a.W, M: IDENT }], morph: m.morph, grown: m.grown }; if (q.base === 'auto') st.sides = 0; }
  c = rolled(c, rollAt(q, time)); c.beatT = beatT; c.beat = ear.low * S.beat;
  if (q.water > 0) { const S1 = city.b ? city.sea : (ownSea ||= new Sea(R)), L = c.scene ? c.scene.items : [{ W: R.solo, M: IDENT }]; S1.around((W, M, p, r, scale, tint) => L.push({ W, M, scale, tint }), time); c.scene = { ...c.scene, items: L }; }
  /* eyes: at the pointer while things move, else straight at you */
  c.look = c.eye; if (point && q.motion && !rec) { const f = norm3(c.at.map((v, i) => v - c.eye[i])), X = norm3(cross3(f, c.up || [0, 1, 0])), Y = cross3(X, f), tn = Math.tan(c.fov * Math.PI / 360), z = c.dist * .55; c.look = c.eye.map((v, i) => v + (f[i] + X[i] * point[0] * tn * aspect + Y[i] * point[1] * tn) * z); c.shy = true; } return { st, c };
}
/* ── the trip dial: one hand on all of it. The first quarter breathes, then time smears and all sways, and at the end the picture folds.
   Slow waves let them take turns, so it never settles, and nothing flashes. What was set by hand stays at least as strong ── */
function tripped(q, t) {
  const a = q.dial; if (!(a > 0)) return q; const up = (x, y) => easeIO(sat((a - x) / (y - x))), wave = (s, o) => .5 + .5 * Math.sin(t * s + o), most = (k, v) => Math.max(q[k] || 0, v);
  return { ...q, dial: 0, living: most('living', .9 * up(0, .45)), fracpat: most('fracpat', up(.05, .6)), breathe: most('breathe', .85 * up(.05, .5) * (.65 + .35 * wave(.21, 1))), smear: q.dive ? 0 : most('smear', .85 * up(.2, .75) * (.35 + .65 * wave(.17, 2))), melt: most('melt', .6 * up(.4, .95) * (.25 + .75 * wave(.13, 4.2))),
    sway: (q.sway || 0) + .42 * up(.3, 1) * Math.sin(t * .19), sat: q.sat * (1 + .35 * up(.1, .8)), tfov: Math.min(110, q.tfov + 22 * up(.3, 1) * wave(.15, 0)), curl2: most('curl2', up(.2, .8)), hturn: most('hturn', up(.2, .8)), thru: q.lens === 'none' ? .72 * up(.68, 1) * sat(wave(.11, 5) * 1.7 - .35) : 0 };
}
/* ── smeared time: where the camera was, a moment ago and longer ago, for every height on the picture. All of it swings a little by itself, so that a thing at rest is wrung too ── */
let clock = 0; const trail = [];
const LATE = 2.4; function remember(dt) {
  const D = S.place === 'deep' ? city.deep : null, L = D ? D.trail : trail; if (!(tripped(S, time).smear > 0)) { trail.length = 0; city.deep.trail.length = 0; return false; } clock += dt; const place = S.place + '|' + S.seed, was = trail.at(-1);
  if (D) { const e = L.at(-1); if (e && (e.t > clock || clock - e.t > .5)) L.length = 0; L.push({ t: clock, eye: D.p, f: D.f, up: D.u, ly: trip.ly, lp: trip.lp }); }
  else { const e = away() ? { p: trip.p.slice(), ...(c => ({ f: c.f, up: c.up }))(trip.camera(60, 0)) } : { p: [0, 0, 0], yaw: cam.yaw }; if (was && (was.place !== place || Math.hypot(...was.p.map((v, i) => v - e.p[i])) > .8)) trail.length = 0; trail.push({ t: clock, place, ...e }); }
  while (L.length > 2 && L[1].t < clock - LATE) L.shift(); const a = L[0], b = L.at(-1); return away() ? Math.hypot(...(a.p || a.eye).map((v, i) => v - (b.p || b.eye)[i])) + Math.hypot(...a.f.map((v, i) => v - b.f[i])) > 1e-3 : Math.abs(a.yaw - b.yaw) > 1e-3;
}
function pastOf(q, c, deep) {
  const span = LATE * q.smear, W = .8, swing = (away() && q.place !== 'stand' ? .38 : 1) * Math.min(1, q.smear * 1.3), mine = q.place === S.place && q.seed === S.seed, L = !mine ? [] : deep ? deep.trail : trail.length && trail.at(-1).place === q.place + '|' + q.seed ? trail : [], now = clock, turned = (v, a) => { const c1 = Math.cos(a), s1 = Math.sin(a); return [v[0] * c1 + v[2] * s1, v[1], v[2] * c1 - v[0] * s1]; };
  const when = d => { const t = now - d * span; let i = L.length - 1; while (i > 0 && L[i - 1].t >= t) i--; const b = L[i], a = L[Math.max(0, i - 1)]; return !b ? null : [a, b, b.t > a.t ? sat((t - a.t) / (b.t - a.t)) : 1]; }, mixed = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k), last = L.at(-1), out = [];
  for (let i = 0; i < 10; i++) {
    const d = i / 9, e = when(d), y = swing * (Math.sin(W * (time - d * span)) - Math.sin(W * time)); let k;
    if (deep) { k = e && last ? deep.seen({ eye: mixed(e[0].eye, e[1].eye, e[2]).map((v, j) => v + deep.p[j] - last.eye[j]), f: norm3(mixed(e[0].f, e[1].f, e[2])), up: norm3(mixed(e[0].up, e[1].up, e[2])) }, c.fov, rollAt(q, time), trip.ly, trip.lp) : { ...c }; }
    else if (q.place !== 'stand') {
      k = { ...c }; if (e && last && !trip.ride) { const f = norm3(mixed(e[0].f, e[1].f, e[2])), up = norm3(mixed(e[0].up, e[1].up, e[2])), X = norm3(cross3(f, up)), p = mixed(e[0].p, e[1].p, e[2]).map((v, j) => v - last.p[j]), bent = c.scene && c.scene.bent || (q.place === 'hall' ? (B => city.hall.bent(B))(city.hall.bend(trip.p[2], q.hturn, q.hbend)) : null), r = bent ? carried(bent, [X, cross3(X, f), f.map(v => -v)], [p[0], p[1] + trip.p[1], p[2]]) : { o: [p[0], p[1] + trip.p[1], p[2]], R: [X, cross3(X, f), f.map(v => -v)] }; const g = norm3(r.R[2].map(v => -v)); const u = r.R[1], x = cross3(g, u), ra = rollAt(q, time); k = { eye: r.o, at: r.o.map((v, j) => v + g[j]), up: u.map((v, j) => v * Math.cos(ra) + x[j] * Math.sin(ra)) }; }
    }
    else { const a = (e && last ? (e[0].yaw + (e[1].yaw - e[0].yaw) * e[2]) - last.yaw : 0) + y; out.push({ eye: turned(c.eye, a), at: turned(c.at, a), up: turned(c.up || [0, 1, 0], a) }); continue; }
    /* in a place the view itself swings, from side to side */
    const f = norm3(k.at.map((v, j) => v - k.eye[j])), X = norm3(cross3(f, k.up)), g = f.map((v, j) => v * Math.cos(y) + X[j] * Math.sin(y)), X2 = norm3(cross3(g, k.up)); out.push({ eye: k.eye, at: k.eye.map((v, j) => v + g[j]), up: k.up, f: g, X: X2, Y: cross3(X2, g) });
  } return out;
}
/* the object on itself: four copies bud from its rim and one stands on its crown, and the same again on every copy.
   The climb goes to the one on the crown, and since that looks just like the first, it never ends */
const CLIMB = 13, BUDS = [[.7071, .7071], [-.7071, .7071], [.7071, -.7071], [-.7071, -.7071]]; function nested(q, c0, t) {
  const k = q.nestK, up = 2.12 + 1.8 * k, F = up / (1 - k), u = t / CLIMB, s = u - Math.floor(u), z = Math.pow(k, s), items = [];
  const D = c0.dist * (1.27 + k * .5), dir = norm3(c0.eye.map((v, i) => v - c0.at[i])), at = [c0.at[0], c0.at[1] + .9, c0.at[2]], eye = at.map((v, i) => v + dir[i] * D), f = dir.map(v => -v), X = norm3(cross3(f, [0, 1, 0])), Y = cross3(X, f), tn = Math.tan(c0.fov * Math.PI / 360);
  const put = (o, sc, lv, from) => {
    const d = o.map((v, i) => v - eye[i]), far = Math.hypot(...d), w = dot3(d, f), r = 3 * sc; if (!(w < -r || Math.abs(dot3(d, Y)) - w * tn > r * 1.3 || Math.abs(dot3(d, X)) - w * tn * c0.aspect > r * 1.6)) items.push({ W: R.solo, M: new Float32Array([sc, 0, 0, 0, 0, sc, 0, 0, 0, 0, sc, 0, ...o, 1]), dist: Math.max(.05, far - r * .8), scale: sc, sun: true, even: true, inv: p => p.map((v, i) => (v - o[i]) / sc) });
    if (lv <= 0) return; const last = lv === 1 ? easeIO(sat(s * 1.6)) : 1; if (last < .02) return;      // the smallest ones come up as we climb
    const ks = k * last, a = (2.22 + 2.22 * ks * .82) * sc; BUDS.forEach(([x, y], j) => { if (3 - j !== from) put([o[0] + x * a, o[1] - 1.8 * (1 - ks) * sc, o[2] + y * a], sc * ks, lv - 1, j); }); put([o[0], o[1] + (2.12 + 1.8 * ks) * sc, o[2]], sc * ks, lv - 1, -1);
  };
  put([0, F - (up / k + F) / z, 0], 1 / k / z, q.nest + 1, -1);      // the world grows and the camera stays, so one round ends exactly where the next begins
  return { ...c0, eye, at, dist: D, scene: { items, near: D * .12, far: D * 5, fog: [D * 1.1, D * 2.2, .8, 0], shadow: [0, .6, 0, 4.6] } };
}
const lensOf = (q0, t) => { const q = tripped(q0, t); return q.lens === 'kaleido' ? [1, q.lensN, t * q.lensSpin * .25 + .35, 0] : q.lens === 'droste' ? [2, q.lensTwist, t * q.lensSpin * .55, t * q.lensSpin * .12] : q.lens === 'frame' ? [3, 0, t * q.lensSpin * .25, 0] : q.lens === 'fold' ? [4, q.lensFold, .62 + t * q.lensSpin * .12, 0] : q.thru > .01 ? [1, 6, t * .06 + .35, 0, q.thru] : null; };
let well0 = null, beatT = 0, point = null; const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], norm3 = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };
/* one step of travel */
function travel(dt) {
  if (!away() || !city.b) return false; trip.enter(kindOf(S.place)); const key = S.place + S.seed; if (landed !== key + S.trip) { if (landed && !landed.startsWith(key)) trip.reset(); landed = key + S.trip; if (S.trip === 'walk') { trip.pitch *= .3; } trip.v = [0, 0, 0]; }
  if (S.place === 'deep') {
    const D = city.deep; if (D.seed !== S.seed || Math.abs(D.s - trip.s) > 1e-6) D.seek(S.seed, trip.s); let any = true;
    if (S.trip === 'glide') { D.yaw = null; trip.idle += dt; if (trip.idle > 2.2) { const k = Math.exp(-dt * 1.1); trip.ly = Math.atan2(Math.sin(trip.ly), Math.cos(trip.ly)) * k; trip.lp *= k; } if (S.motion && dt) D.glide(dt, S.tspeed * 1.05 * (1 + ear.low * .8 * S.beat)); else any = Math.abs(trip.ly) + Math.abs(trip.lp) > 1e-3 && trip.idle > 2.2; }
    else { trip.ly = trip.lp = 0; any = !!D.fly(trip, dt, Math.max(.2, S.tspeed)); } trip.s = D.s; return any;
  }
  if (trip.goal) { const p0 = trip.p.slice(); led(dt); through(p0); return true; }
  if (S.trip === 'glide') { const rt = city.route(S.place, S.seed); if (!S.motion) { const l = trip.ly + trip.lp; trip.glide(city, rt, trip.idle > 2.2 ? dt : 0, 0); return Math.abs(l - trip.ly - trip.lp) > 1e-4; } trip.glide(city, rt, dt, S.tspeed * (S.place === 'hall' ? .42 : S.place === 'fair' ? 1 : .95) * (1 + ear.low * .8 * S.beat)); return true; }
  const p0 = trip.p.slice(), any = !!trip.free(city, S.place, S.seed, dt, Math.max(.2, S.tspeed), S.trip === 'walk', S.hflip); if (any) through(p0); return any;
}
/* the card holds one grown object. A small picture of another look borrows it for a moment */
const GRID = ['city', 'tunnel', 'hall', 'fair', 'deep']; let live = ''; const growKey = v => JSON.stringify([...GROWS].map(k => v[k])), hostOf = v => v.host === 'mesh' && imported ? meshOf() : libraryHost(HOSTS[v.host] ? v.host : 'head');
function giveBack() { if (needGrow && GRID.includes(S.place) && world && !needSolo) return; if (needGrow) regrow(); else if (onCard !== live) { R.setWorld(host, world, grownSeed, HOSTS[host.id] && host.id !== 'mesh' ? libraryHost(host.id, 3.4).mesh : null); onCard = live; dirty = true; } }
let grownSeed = 0;
const sketch = (v, w, h, n, wanted) => hold(async () => {
  if (wanted && !wanted()) return null; await R.tiles; giveBack(); const q = { ...S, ...v, dive: false, morph: false, nest: 0 }, k = growKey(q); if (q.place !== 'stand' && !city.b) await city.build(R, small, () => {});
  if (!GRID.includes(q.place) && k !== onCard) { if (k === live) giveBack(); else { const o = hostOf(q); R.setWorld(o, grow(o, q), q.seed); onCard = k; } }
  const m = moment(q, w, h, 0, 5); return R.still(w, h, m.st, m.c, time, n, null, lensOf(q, time));
});
function regrow() {
  const t = performance.now(); needGrow = false; live = onCard = growKey(S); grownSeed = S.seed;
  try { host = hostOf(S); world = grow(host, S); R.setWorld(host, world, S.seed, HOSTS[host.id] && host.id !== 'mesh' ? libraryHost(host.id, 3.4).mesh : null); if (!say.held) say(''); }
  catch (e) { console.error(e); say('That did not grow: ' + e.message, 6000); }
  Object.assign(stats, { parts: world && world.count, tris: R.tris, folk: world && world.folk, actors: world && world.actors, ms: Math.round(performance.now() - t) }); dirty = true;
}
const hold = async fn => { while (busy) await new Promise(r => setTimeout(r, 40)); busy = true; try { return await fn(); } finally { busy = false; dirty = true; } };
function shot(w, h, samples) { return hold(async () => { if (!R) throw new Error('The picture is not back yet'); await R.tiles; if (small) { if (T) { T.free(); T = null; } R.rough(1.7); } giveBack(); if (away() && !city.b) await city.build(R, small, f => say(BUILD() + '… ' + Math.round(f * 100) + '%')); travel(0); const m = moment(S, w, h, 0, Math.min(16, samples)); try { return await R.still(w, h, m.st, m.c, time, samples, f => { if (f > 0 && w * h > 4e6) say('Rendering ' + Math.round(f * 100) + '%'); }, lensOf(S, time)); } finally { say(''); } }); }

const NOROOM = 'This device ran out of room for the video. Try a smaller size.';
async function film(kind, o, along) {
  if (rec) return; const fmt = pickFormat(kind); if (!fmt) { kit.toast('This browser cannot record ' + kind.toUpperCase()); return; }
  const w = Math.min(3840, o.w) & ~1, h = Math.min(2160 * (o.h > o.w ? 2 : 1), o.h) & ~1, fps = +S.vfps, frames = Math.round(S.vlen * fps), yaw0 = cam.yaw, from = viewNow(), t0 = time, one = rec = { stop: false };
  await hold(async () => {
    giveBack(); if (T) { T.free(); T = null; } cv.width = w; cv.height = h; cv.classList.add('rec'); stopBtn.hidden = false; const Q = R.targets(w, h);
    try {
      const blob = await record({ canvas: cv, fmt, bitrate: Math.round(Math.min(60e6, w * h * fps * .22)), frames, fps, cancel: one, onProgress: (i, m) => { stopBtn.textContent = 'Stop ' + Math.round(i / m * 100) + '%'; },
        onFrame: async i => { if (!R) throw new Error(NOROOM); if (along) look1(along.at(i / (frames - 1))); else if (away() || S.dive) ; else if (S.vturn) cam.yaw = yaw0 + i / frames * Math.PI * 2; else cam.yaw = yaw0 + S.spin * .3 * i / fps; time = t0 + (S.motion ? i / fps * S.speed : 0); if (i && !along) travel(1 / fps); remember(i ? 1 / fps : 0); const K = kind === 'webm' ? 3 : 8, { st, c } = moment(S, w, h, 0, K); for (let k = 0; k < K; k++) R.frame(Q, k, st, c, time, { W: w, H: h, x: 0, y: 0 }); R.present(Q, K, w, h, null, lensOf(S, time)); if (small) await R.caughtUp(); if (!R) throw new Error(NOROOM); } });
      saveBlob(blob, 'Delirium.' + fmt.ext); kit.toast(one.stop ? 'Stopped: saved what was recorded' : 'Video saved' + (blob.lateFrames ? ' (it may play slowly: try MP4 or a smaller size)' : ''));
    } catch (e) { kit.toast(e.message || 'Recording did not work'); }
    finally { Q.free(); if (along) look1(from); cam.yaw = yaw0; time = t0; rec = null; stopBtn.hidden = true; stopBtn.textContent = 'Stop'; cv.classList.remove('rec'); resize(); }
  });
}

/* ── the loop: draw while something changes, then gather, then rest ── */
let bw = 0, bh = 0, last = 0, avg = 16, burst = 1, ease = 1; const GATHER = small ? 24 : 56; let easeM = .8, resting = false;      // easeM: how sharp a phone draws while things move
function resize() { const b = cv.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2); bw = Math.max(2, Math.round(b.width * d)); bh = Math.max(2, Math.round(b.height * d)); if (!rec && (cv.width !== bw || cv.height !== bh)) { cv.width = bw; cv.height = bh; } dirty = true; }
new ResizeObserver(resize).observe(cv); resize();
function view(yaw, pitch) { const d = ((yaw - cam.yaw + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI; glide = { t: 0, a: { ...cam }, b: { yaw: cam.yaw + d, pitch, zoom: 1, px: 0, py: 0 } }; }
function tick(now) {
  requestAnimationFrame(tick); if (small && R && !busy && !R.idle()) return; const dt = Math.min(.1, (now - last) / 1000 || .016); last = now; if (busy || !R || bw < 3 || pic.grid.isOpen) return;      // the grid covers the picture and needs the card
  giveBack(); if (!ready(S)) return; ear.hear(dt); if (play) { play.t = Math.min(1, play.t + dt / S.vlen); head = play.t; look1(wayNow().at(play.t)); keys.head(); if (play.t >= 1) { stopPath(); keys.sync(); } } else if (travel(dt)) dirty = true; if (remember(dt)) dirty = true;
  if (glide) { glide.t = Math.min(1, glide.t + dt / .7); const k = glide.t * glide.t * (3 - 2 * glide.t); for (const q in glide.b) cam[q] = glide.a[q] + (glide.b[q] - glide.a[q]) * k; if (glide.t >= 1) glide = null; dirty = true; }
  const moving = S.motion || Math.abs(S.spin) > .001; if (moving) { if (S.motion) { time += dt * S.speed * (1 + ear.mid * .7 * S.beat); beatT += dt * (ear.mid * 2.5 + ear.hit * 3) * S.beat; } cam.yaw += S.spin * .3 * dt; dirty = true; }
  /* moving pictures get as many samples per frame as the card has time for */
  avg += (dt * 1000 - avg) * .08; if (moving) { if (avg < (away() ? 17.6 : 19) && burst < 6) { burst += .05; } else if (avg > (away() ? 18.5 : 24) && burst > 1) burst -= .15; if (away() && avg > 26 && burst <= 1) ease = Math.max(.5, ease - .01); else if (avg < 18 && ease < 1) ease = Math.min(1, ease + .002); } else { burst = 1; if (n > 2) ease = 1; }
  if (small) {
    burst = 1; if (dirty) resting = false; else if (n > 2) resting = true;
    if (!resting && n < 3 && dirty) { if (avg > 30) easeM = Math.max(.5, easeM - .03); else if (avg < 20) easeM = Math.min(1, easeM + .004); }
    ease = resting ? 1 : easeM; R.rough(resting ? 1.7 : 1.7 + (1 - easeM) * 1.4);
  }
  if (dirty) { n = 0; dirty = false; } if (n >= GATHER) return;
  const q = Math.min(+S.res * (Math.round(ease * 8) / 8), 4096 / Math.max(bw, bh)), w = Math.round(bw * q), h = Math.round(bh * q);
  if (!T || T.w !== w || T.h !== h) { if (T) T.free(); T = R.targets(w, h); n = 0; }
  portSize = [w, h]; const { st, c } = moment(S, bw, bh, n); c.pxH = h; for (let k = Math.max(1, Math.floor(burst)); k > 0; k--) { R.frame(T, n, st, c, time, { W: w, H: h, x: 0, y: 0 }); n++; } R.present(T, n, bw, bh, null, lensOf(S, time)); if (small) R.mark();
}

/* ── hands ── */
const ptr = new Map(); let mode = '', moved = 0, tap = { t: 0, x: 0, y: 0 }, g0 = null;
const mid = () => { const a = [...ptr.values()]; return { x: (a[0].x + a[1].x) / 2, y: (a[0].y + a[1].y) / 2, d: Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y) }; };
const pan = (dx, dy) => { const c = camera(bw / bh), k = 2 * c.dist * Math.tan(c.fov * Math.PI / 360) / viewer.clientHeight; cam.px = Math.max(-2.5, Math.min(2.5, cam.px - dx * k)); cam.py = Math.max(-2.5, Math.min(2.5, cam.py + dy * k)); };
const zoom = f => { cam.zoom = Math.max(.45, Math.min(12, cam.zoom * f)); glide = null; dirty = true; };
cv.addEventListener('pointerdown', e => { strips.forEach(x => { x.hidden = true; }); if (rec) return; stopPath(); cv.setPointerCapture(e.pointerId); ptr.set(e.pointerId, { x: e.clientX, y: e.clientY }); glide = null; if (ptr.size === 1) { mode = e.button === 2 || e.button === 1 || e.shiftKey ? 'pan' : 'turn'; moved = 0; } else if (ptr.size === 2) { mode = 'two'; g0 = mid(); } cv.classList.add('drag'); hint.classList.remove('on'); });
cv.addEventListener('pointermove', e => {
  const o = ptr.get(e.pointerId); if (!o) return; const dx = e.clientX - o.x, dy = e.clientY - o.y; o.x = e.clientX; o.y = e.clientY; moved += Math.abs(dx) + Math.abs(dy);
  if (away()) { const k = (S.tfov * Math.PI / 180) / viewer.clientHeight; if (mode === 'two' && ptr.size >= 2) { const m = mid(); trip.push((m.d - g0.d) * .03); trip.slide(-(m.x - g0.x) * .004, (m.y - g0.y) * .004); g0 = m; } else trip.look(dx * k, dy * k, S.trip); dirty = true; return; }
  if (mode === 'two' && ptr.size >= 2) { const m = mid(); pan(m.x - g0.x, m.y - g0.y); zoom(m.d / Math.max(20, g0.d)); g0 = m; }
  else if (mode === 'pan') pan(dx, dy); else if (mode === 'turn') { const k = 2.6 / viewer.clientHeight / Math.max(1, cam.zoom * .6); cam.yaw -= dx * k * 1.2; cam.pitch = Math.max(-.35, Math.min(1.35, cam.pitch + dy * k)); }
  dirty = true;
});
const up = e => { if (!ptr.delete(e.pointerId)) return; if (e.type === 'pointerup' && !ptr.size && mode === 'turn' && moved < 8) { const t = performance.now(); if (away() && knock(e.clientX, e.clientY)) tap.t = 0; else if (t - tap.t < 320 && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 26) { if (away()) { if (S.trip === 'glide') trip.ly = trip.lp = 0; else trip.auto = !trip.auto; } else view(HOME.yaw, HOME.pitch); tap.t = 0; } else tap = { t, x: e.clientX, y: e.clientY }; } if (ptr.size === 1) mode = 'turn'; if (!ptr.size) { mode = ''; cv.classList.remove('drag'); } };
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('contextmenu', e => e.preventDefault());
cv.addEventListener('wheel', e => { e.preventDefault(); if (rec) return; stopPath(); if (away()) { trip.push(-e.deltaY * (e.deltaMode ? .1 : .004)); dirty = true; return; } zoom(Math.exp(-e.deltaY * (e.deltaMode ? .04 : .0012))); }, { passive: false });
document.addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test((e.target || {}).tagName)) return;
  if (pic.open()) return;
  if (rec) return; if (e.key === 'k' || e.key === 'K') { if (!e.repeat) addView(); return; } if (play && /^([wasdqec]|Arrow.*|Escape)$/i.test(e.key)) stopPath();
  if (away() && S.trip !== 'glide' && /^([wasdqec ]|Arrow(Up|Down|Left|Right)|Shift)$/i.test(e.key) && (e.target || {}).tagName !== 'BUTTON') { e.preventDefault(); trip.keys.add(e.key.length === 1 ? e.key.toLowerCase() : e.key); trip.auto = false; trip.goal = null; dirty = true; return; }
  if (e.key === 'm' || e.key === 'M' || (e.key === ' ' && (e.target || {}).tagName !== 'BUTTON')) { e.preventDefault(); kit.set('motion', !S.motion); kit.commit(); } else if ((e.key === 'g' || e.key === 'G') ) explicit(k => { k.set('seed', newSeed()); k.commit(); })(kit);
  else if (document.activeElement === cv && /^Arrow/.test(e.key)) { e.preventDefault(); cam.yaw += e.key === 'ArrowLeft' ? -.08 : e.key === 'ArrowRight' ? .08 : 0; cam.pitch = Math.max(-.35, Math.min(1.35, cam.pitch + (e.key === 'ArrowUp' ? .06 : e.key === 'ArrowDown' ? -.06 : 0))); dirty = true; }
});
document.addEventListener('keyup', e => trip.keys.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key)); addEventListener('blur', () => trip.keys.clear());
cv.addEventListener('pointermove', e => { const b = cv.getBoundingClientRect(); point = [(e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2]; }); cv.addEventListener('pointerleave', () => { point = null; });
hint.textContent = coarse ? 'Drag to turn · pinch to zoom · two fingers to move' : 'Drag to turn · scroll to zoom · right-drag to move'; hint.classList.add('on'); setTimeout(() => hint.classList.remove('on'), 6000);
window.delirium = { get sharp() { return easeM; }, set sharp(v) { easeM = v; }, links, through, knock, get portal() { return portal; }, keys, get head() { return head; }, path, freshPath: keep, get playing() { return play; }, get way() { return wayNow(); }, filmPath, trips: TRIPS, hosts: HOSTS, get render() { return R; }, city, trip, ear, get drawn() { return R.drawn; }, travel, kit, pic, looks: LOOKS, cam, stats, shot, openMesh, version: VERSION, redraw() { dirty = true; }, get settled() { return R && R.woven && (!needGrow || away()) && !dirty && n >= GATHER; }, get samples() { return n; }, get world() { return world; }, tripped: () => tripped(S, time), get time() { return time; }, set time(t) { time = t; dirty = true; } };
if (stash && stash.v) { try { explicit(k => k.setAll(stash.v))(kit); Object.assign(cam, stash.cam); if (away() && stash.p) { trip.enter(kindOf(S.place)); trip.p = stash.p; trip.yaw = stash.yaw; trip.pitch = stash.pitch; landed = S.place + S.seed + S.trip; } } catch (e) { console.warn(e); } }
requestAnimationFrame(tick);
