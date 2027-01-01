/* Delirium Darkroom — a photograph of a picture made in Delirium. MIT, Brad Stefanov
   Delirium itself opens the link, in a frame of this page, and lends its shapes and its graphics card (openPhoto in
   main.js, engine/photo.js). This page is the camera: light, lens, backdrop, and saving what comes out. */
import { buildBar, ICON, h } from '../ui/simple.js?v=2.59.0';
const VERSION = '2.59.0', $ = id => document.getElementById(id), viewer = $('viewer'), frame = $('frame'), touch = $('touch'), start = $('start'), box = $('link'), wrong = $('wrong'), state = $('state');
const small = Math.min(screen.width, screen.height) < 700, coarse = matchMedia('(pointer: coarse)').matches, nap = t => new Promise(r => setTimeout(r, t)), clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const opt = o => Object.entries(o).map(([value, label]) => ({ value, label })), p = (id, label, value, o) => ({ id, label, value, min: 0, max: 1, step: .01, wide: true, ...o });
const LIGHT = { auto: 'Whatever suits it', left: 'From the left', right: 'From the right', top: 'From above', back: 'From behind', front: 'From the front' }, BLUR = [[0, 'No blur'], [.25, 'A little blur'], [.45, 'Soft background'], [.8, 'Very soft background']];
const SHAPE = { wide: ['Wide 3:2', 1.5], film: ['Screen 16:9', 16 / 9], square: ['Square', 1], tall: ['Tall 4:5', .8], poster: ['Tall 2:3', 2 / 3], phone: ['Phone 9:16', 9 / 16] }, SIZE = small ? { 540: 'Fast', 720: 'Normal', 1080: 'Sharp' } : { 900: 'Fast', 1500: 'Normal', 2200: 'Sharp' }, CARE = { 120: 'Quick', 400: 'Good', 1500: 'Best' };
const sections = [
  { id: 'pic', title: 'Picture', icon: 'shape', params: [
    { id: 'newlink', label: 'Paste a link', wide: true, run: () => ask() }, { id: 'example', label: 'Try an example', wide: true, run: () => example() }, { id: 'inD', label: 'Open it in Delirium', wide: true, run: () => { if (code) window.open('../#p=' + code, '_blank', 'noopener'); else window.open('../', '_blank', 'noopener'); } },
    { id: 'shape', label: 'Shape', value: innerWidth > innerHeight ? 'wide' : 'tall', options: opt(Object.fromEntries(Object.entries(SHAPE).map(([k, v]) => [k, v[0]]))), wide: true, norand: true },
    { id: 'size', label: 'Size while you look', value: small ? '720' : '1500', options: opt(SIZE), wide: true, norand: true }, { id: 'care', label: 'How long it clears up', value: '400', options: opt(CARE), wide: true, norand: true }] },
  { id: 'light', title: 'Light', icon: 'light', params: [
    { id: 'light', label: 'Main light', value: 'auto', options: opt(LIGHT), wide: true }, p('key', 'Main light strength', 1, { max: 2 }), p('soft', 'Soft shadows', .5), p('warm', 'Warmth', .5), p('fill', 'Light all around', 1, { max: 2 }), p('lamps', 'Lamps and windows', 1, { max: 2 }), p('gloss', 'Shine', 1, { max: 2 })] },
  { id: 'lens', title: 'Lens', icon: 'camera', params: [p('blur', 'Blur', .45), p('closer', 'Closer', 0, { max: .85, norand: true }), { id: 'middle', label: 'Find the focus again', wide: true, run: () => { focus = null; aim(); } }] },
  { id: 'back', title: 'Backdrop', icon: 'post', params: [{ id: 'back', label: 'Behind it', value: 'own', options: opt({ own: 'Its own sky', studio: 'A studio wall' }), wide: true }, p('bokeh', 'Lights in the wall', .5)] },
  { id: 'finish', title: 'Finish', icon: 'render', params: [p('exposure', 'Brightness', 0, { min: -2, max: 2, norand: true }), p('con', 'Contrast', .25, { norand: true }), p('sat', 'Saturation', 1.05, { max: 2, norand: true }), p('bloom', 'Glow', .4, { norand: true }), p('vig', 'Dark corners', .5, { norand: true }), p('grain', 'Film grain', .25, { norand: true })] }
];
const LOOK = ['light', 'key', 'soft', 'warm', 'fill', 'lamps', 'gloss', 'blur', 'closer', 'back', 'bokeh', 'exposure', 'con', 'sat', 'bloom', 'vig', 'grain'];
let kit, code = '', shown = false, focus = null, photo = null, run = 0, saving = null, less = 1, win = null, last = null;
const look = () => ({ ...Object.fromEntries(LOOK.map(k => [k, kit.get(k)])), focus });
const say = (t, k) => { state.hidden = !t; state.firstChild.textContent = t || ''; state.lastElementChild.style.display = k == null ? 'none' : ''; if (k != null) state.querySelector('b').style.width = Math.round(clamp(k, 0, 1) * 100) + '%'; };

/* ── asking for a link ── only the part after #p= is used: where the link points to does not matter */
const codeIn = t => { const m = /#p=([\w-]+)/.exec(t || ''); return m && m[1].length <= 6000 ? m[1] : ''; };
const no = t => { wrong.textContent = t || ''; wrong.hidden = !t; };
function ask(t) { hideStrips(); start.hidden = false; $('back').hidden = !photo; no(t); if (!coarse) { box.focus(); box.select(); } }
start.addEventListener('submit', e => { e.preventDefault(); const c = codeIn(box.value); if (!c) { no(box.value.trim() ? 'That is not a link to a Delirium picture. In Delirium, press Save, then Copy link.' : 'Paste a link first. In Delirium, press Save, then Copy link.'); box.focus(); return; } open(c); });
box.addEventListener('paste', () => setTimeout(() => { const c = codeIn(box.value); if (c) open(c); }));
$('example').addEventListener('click', () => example()); $('back').addEventListener('click', () => { start.hidden = true; });
addEventListener('keydown', e => { if (e.key === 'Escape' && !start.hidden && photo) start.hidden = true; });
addEventListener('hashchange', () => { const c = codeIn(location.hash); if (c && c !== code) open(c); });
const TRY = ['Glass cathedral', 'Tiny planet', 'Lapis head', 'Porcelain skull', 'Paper world', 'Gravity rooms', 'Carnival', 'Library']; let tried = -1;
function example() { open('', true); }

/* ── Delirium, in its frame ── */
const boot = async () => {
  if (win && win.delirium && win.delirium.pic && !win.delirium.lost) return win.delirium; frame.textContent = ''; const f = h('iframe', { title: 'Delirium', src: '../index.html?bare&v=' + VERSION, tabindex: '-1', 'aria-hidden': 'true' }); frame.append(f); win = f.contentWindow;
  for (let i = 0; i < 600; i++) { await nap(50); if (i === 70) say('Opening the picture. The first time takes longer', .05); win = f.contentWindow; if (win.delirium && win.delirium.pic) return win.delirium; } throw new Error('Delirium did not start. This browser may lack WebGL 2.');
};
const dims = (long = +kit.get('size') * less) => { const a = SHAPE[kit.get('shape')][1], k = v => Math.max(64, Math.round(v / 2) * 2); return a >= 1 ? [k(long), k(long / a)] : [k(long * a), k(long)]; };
/* one after the other: a new link waits until the last one has let go of the card */
let queue = Promise.resolve(); const open = (c, any) => { const me = ++run; if (saving) saving.stop = true; no(''); start.hidden = true; return queue = queue.then(() => me === run ? develop(c, any, me) : 0).catch(() => {}); };
async function develop(c, any, me) {
  const old = photo; photo = null; frame.classList.remove('on'); say('Opening the picture', 0);
  try {
    const D = await boot(); if (old) await old.end().catch(() => {}); if (me !== run) return;
    if (any) { const names = D.pic.app.looks().flatMap(g => g[1].map(l => l.key)), L = TRY.filter(n => names.includes(n)), k = L.length ? L : names; let i; do i = Math.floor(Math.random() * k.length); while (i === tried && k.length > 1); tried = i; D.pic.app.pick(k[i]); await nap(60); }
    else { win.location.hash = 'p=' + c; if (!D.openLink()) { code = ''; ask('That link is not complete. Copy it in Delirium again.'); say(''); return; } }
    focus = null; const keep = less; const [w, hh] = dims(), q = await D.openPhoto(w, hh, look(), (k, t) => { if (me === run) say(t || 'Opening the picture', k); }); if (me !== run) { await q.end(); return; }
    code = any ? D.linkNow().split('#p=')[1] : c; history.replaceState(null, '', '#p=' + code); photo = q; last = { c, any }; shown = false; if (old || less !== keep) hint(); work(me);
  } catch (e) { fail(e, c, any, me); }
}
/* a card that gives up gets a fresh start with a smaller picture, twice, before we bother anybody */
function fail(e, c, any, me) {
  console.warn(e); photo = null; if (me !== run) return; const lost = !win || !win.delirium || win.delirium.lost || /ran out of room/.test(e.message); if (lost) { win = null; frame.textContent = ''; }
  if (lost && less > .5) { less *= .7; kit.toast('Trying again with a smaller picture'); setTimeout(() => { if (me === run) open(c || code, any && !code); }, 600); return; } say(''); ask(e.message || 'That did not work. Try another picture.');
}
async function work(me) {
  let seen = 0, t0 = performance.now(), slow = false; const mine = photo;
  while (me === run && photo === mine) {
    if (saving || document.hidden || mine.n >= +kit.get('care') && mine.metered) { if (!saving && mine.metered && mine.n >= +kit.get('care') && shown) { if (seen !== -1) { mine.show(); say('Done', 1); seen = -1; setTimeout(() => { if (photo === mine && seen === -1) say(''); }, 2600); } } await nap(120); continue; }
    try { await mine.work(small ? 60 : 30); } catch (e) { if (me === run && photo === mine) fail(e, last.c, last.any, me); return; }
    if (me !== run || photo !== mine || saving) continue; const now = performance.now();
    if (!mine.metered) { if (!shown) say('Letting the light in', mine.n / 5); if (!slow && small && less === 1 && now - t0 > 14000) { slow = true; less = .7; mine.resize(...dims(), true); } }
    else if (mine.n && (now - seen > (mine.n < 40 ? 160 : 600) || seen === -1)) { mine.show(); seen = now; if (!shown) { shown = true; frame.classList.add('on'); if (!old1) hint(); } say('Clearing up ' + Math.min(99, Math.round(100 * mine.n / +kit.get('care'))) + '%', mine.n / +kit.get('care')); }
    await new Promise(r => { const t = setTimeout(r, 60); requestAnimationFrame(() => { clearTimeout(t); r(); }); });
  }
}
let old1 = false; const hint = () => { if (old1) return; old1 = true; kit.toast((coarse ? 'Tap' : 'Click') + ' what should be sharp. ' + (coarse ? 'Pinch' : 'Scroll') + ' to go closer', 5000); };
let later = 0; const aim = () => { clearTimeout(later); later = setTimeout(() => { if (photo && !saving) photo.set(look()); }, 60); };

/* ── the picture under the pointer ── */
const spot = e => { const b = touch.getBoundingClientRect(), a = photo.W / photo.H, w = Math.min(b.width, b.height * a), hh = w / a; return [(e.clientX - b.left - (b.width - w) / 2) / w, 1 - (e.clientY - b.top - (b.height - hh) / 2) / hh]; };
const fingers = new Map(); let gap = 0, moved = false;
touch.addEventListener('pointerdown', e => { touch.setPointerCapture(e.pointerId); fingers.set(e.pointerId, [e.clientX, e.clientY]); if (fingers.size === 1) moved = false; else { moved = true; gap = dist(); } hideStrips(); });
const dist = () => { const [a, b] = [...fingers.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); }, nearer = k => { kit.set('closer', clamp(1 - (1 - kit.get('closer')) * k, 0, .85)); kit.commit(); };
touch.addEventListener('pointermove', e => { const f = fingers.get(e.pointerId); if (!f) return; if (fingers.size === 1) { if (Math.hypot(e.clientX - f[0], e.clientY - f[1]) > 10) moved = true; return; } fingers.set(e.pointerId, [e.clientX, e.clientY]); if (fingers.size === 2) { const d = dist(); if (Math.abs(d - gap) > 4) { nearer(clamp(gap / d, .8, 1.25)); gap = d; } } });
touch.addEventListener('pointerup', e => { const one = fingers.delete(e.pointerId) && !fingers.size; if (!one || moved || !photo || saving || e.button) return; const s = spot(e); if (s.some(v => v < 0 || v > 1)) return; focus = s; const b = viewer.getBoundingClientRect(), r = $('ring'); r.hidden = true; void r.offsetWidth; r.style.left = e.clientX - b.left + 'px'; r.style.top = e.clientY - b.top + 'px'; r.hidden = false; aim(); });
touch.addEventListener('pointercancel', e => fingers.delete(e.pointerId));
touch.addEventListener('wheel', e => { e.preventDefault(); if (photo && !saving) nearer(Math.exp(clamp(e.deltaY, -120, 120) * .0012)); }, { passive: false });

/* ── saving ── */
const stopBtn = h('button', { type: 'button', class: 'dk-stop', text: 'Save now', title: 'Save it as it is', hidden: true, onclick: () => { if (saving) saving.stop = true; } });
async function render(w, hh, mime, q) {
  const D = photo; if (!D || !shown) throw new Error('There is no photo yet. Paste a link first'); if (saving) throw new Error('One picture is being saved already'); const same = w === D.W && hh === D.H, W0 = D.W, H0 = D.H, one = saving = { stop: false }, want = +kit.get('care'), asked = JSON.stringify(look());
  try {
    await nap(80); if (!same) { stopBtn.hidden = false; D.resize(w, hh, true); while (photo === D && (!D.metered || D.n < want && !(one.stop && D.n >= 4))) { await D.work(80); if (D.metered) { say('Saving ' + Math.round(100 * D.n / want) + '%', D.n / want); if (D.n % 8 === 0) D.show(); } await nap(0); } if (photo !== D) throw new Error('Another picture was opened'); }
    D.show(); const b = await new Promise(r => win.document.getElementById('cv').toBlob(r, mime, q)); if (!b) throw new Error('This browser could not make a file that big'); return new Blob([await b.arrayBuffer()], { type: b.type });
  } finally { stopBtn.hidden = true; say(''); if (!same && photo === D && D.live) { try { D.resize(W0, H0, true); } catch (e) { console.warn(e); } } saving = null; if (photo === D && JSON.stringify(look()) !== asked) aim(); }
}
async function savePicture(long) { hideStrips(); if (!photo) { kit.toast('Paste a link first'); return; } const [w, hh] = long ? dims(long) : [photo.W, photo.H]; try { const b = await render(w, hh, 'image/png'), a = h('a', { download: 'Darkroom.png', href: URL.createObjectURL(b) }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 30000); kit.toast('Picture saved: ' + w + ' × ' + hh); } catch (e) { kit.toast(e.message || 'It could not be saved'); if (/ran out/.test(e.message)) fail(e, last.c, last.any, run); } }

/* ── the plain controls on the picture ── */
Object.assign(ICON, { link: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M8.500 11.500a3.500 3.500 0 005 0l3-3a3.500 3.500 0 00-5-5l-1 1M11.500 8.500a3.500 3.500 0 00-5 0l-3 3a3.500 3.500 0 005 5l1-1"/></svg>', sun: '<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="3.500"/><path d="M10 2v2M10 16v2M2 10h2M16 10h2M4.300 4.300l1.500 1.500M14.200 14.200l1.500 1.500M4.300 15.700l1.500-1.500M14.200 5.800l1.500-1.500"/></svg>', lens: '<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="M10 3l3.500 6M17 10l-7 .5M13.500 16l-3-6M6 15.700l3.500-6M3 10l7-.5M6.500 4l3 6"/></svg>' });
const set = (v, t) => { if (saving) return; kit.setAll(v); if (t) kit.toast(t); }, next = (L, v) => L[(L.indexOf(v) + 1) % L.length];
const { btn: B } = buildBar(viewer, [['link', 'link', 'New link', 'Paste another link from Delirium', () => ask()], ['light', 'sun', 'Light', 'Another side for the light', () => { const k = next(Object.keys(LIGHT), kit.get('light')); set({ light: k }, 'Light: ' + LIGHT[k].toLowerCase()); }],
  ['blur', 'lens', 'Blur', 'More or less blur', () => { const b = kit.get('blur'), i = BLUR.reduce((a, q, j) => Math.abs(q[0] - b) < Math.abs(BLUR[a][0] - b) ? j : a, 0), n = BLUR[(i + 1) % BLUR.length]; set({ blur: n[0] }, n[1]); }], ['wall', 'photo', 'Backdrop', 'Its own sky, or a studio wall', () => { const s = kit.get('back') === 'own'; set({ back: s ? 'studio' : 'own' }, s ? 'A studio wall behind it' : 'Its own sky behind it'); }],
  ['shape', 'flat', 'Shape', 'Wide, square or tall', () => { const k = next(['wide', 'square', 'tall', 'phone'], kit.get('shape')); set({ shape: k }, SHAPE[k][0]); }]]);
const strip = (...L) => { const s = h('div', { class: 'sb-strip', hidden: true }, L.map(([t, f]) => h('button', { type: 'button', text: t, onclick: f }))); viewer.append(s); return s; }, hideStrips = () => { saveStrip.hidden = true; };
const saveStrip = strip(...(small ? [['Save it', () => savePicture()], ['Save larger', () => savePicture(1600)]] : [['Save it', () => savePicture()], ['Large', () => savePicture(3000)], ['Very large', () => savePicture(4500)]]), ['Cancel', () => hideStrips()]);
const ON = 'On the picture', item = (id, label, tip) => ({ id: 'bar.' + id, label, group: ON, tip, els: [B[id]] });
const shelfBtn = h('button', { type: 'button', hidden: true }); document.body.append(shelfBtn);
if (window.SnickerShelf) window.SnickerShelf.mount({ app: 'Delirium Darkroom', button: shelfBtn, getImage: async () => { if (!photo || !shown) throw new Error('There is no photo yet'); photo.show(); const c = win.document.getElementById('cv'), o = document.createElement('canvas'); o.width = c.width; o.height = c.height; o.getContext('2d').drawImage(c, 0, 0); return o; } });
kit = SnickerKit.create({
  app: 'Delirium Darkroom', version: VERSION, viewer,
  about: 'Turns a picture made in Delirium into a photograph. Paste the link that Delirium copies, and light is followed ray by ray through all of its gears, stairs and tiny people, with real shadows, light that bounces from one thing onto the next, and the blur of a real lens. It starts grainy and clears up while you wait.',
  credit: 'Color and ornament inspired by art by Charlie Lakel · Created with help from Claude AI', keys: [['Click', 'Make this spot sharp'], ['Scroll', 'Closer or further away']], sections,
  levels: { simple: ['top.undo', 'top.export', 'bar.link', 'bar.light', 'bar.blur', 'bar.wall', 'bar.shape'], labels: { export: 'Save' }, save: () => { if (!photo) ask('Paste a link first'); else saveStrip.hidden = !saveStrip.hidden; }, note: false, onChange: () => hideStrips(),
    items: [item('link', 'New link', 'Paste another link from Delirium'), item('light', 'Light', 'Another side for the light'), item('blur', 'Blur', 'More or less blur'), item('wall', 'Backdrop', 'Its own sky, or a studio wall'), item('shape', 'Shape', 'Wide, square or tall')] },
  actions: { open: () => ask(), random: () => set({ light: next(Object.keys(LIGHT), kit.get('light')), soft: Math.random(), warm: +(.2 + Math.random() * .7).toFixed(2), blur: +(.2 + Math.random() * .6).toFixed(2), back: Math.random() < .7 ? 'own' : 'studio' }), shelf: window.SnickerShelf ? () => shelfBtn.click() : null },
  export: { maxSize: small ? 2400 : 6000, render },
  onChange(id) { if (id === 'shape' || id === 'size') { if (id === 'size') less = 1; clearTimeout(onChangeT); onChangeT = setTimeout(() => { if (photo && !saving) { focus = null; try { photo.resize(...dims()); photo.set(look()); } catch (e) { fail(e, last.c, last.any, run); } } }, 60); } else if (LOOK.includes(id)) aim(); }
}); let onChangeT = 0;
kit.addTop(stopBtn);
window.darkroom = { kit, open, example, render, codeIn, get photo() { return photo; }, get shown() { return shown; }, get win() { return win; } };
if (codeIn(location.hash)) open(codeIn(location.hash)); else ask();
