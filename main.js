/* Delirium — machinery that grows on a form. MIT, Brad Stefanov */
import { OnPicture, any, nudge } from './ui/onpicture.js?v=2.67.0';
import { Self, VIEWS, WHO, orbit, room } from './engine/self.js?v=2.67.0';
import { buildParts } from './engine/parts.js?v=2.67.0';
import { HOSTS, formsFrom, libraryHost, meshHost, parseOBJ, parseSTL } from './engine/host.js?v=2.67.0';
import { Grotto } from './engine/grotto.js?v=2.67.0'; import { Carved } from './engine/carve.js?v=2.67.0';
import { laced, LACES } from './engine/lace.js?v=2.67.0';
import { grow } from './engine/accrete.js?v=2.67.0';
import { PALETTES } from './engine/palette.js?v=2.67.0';
import { CHANGES, CHANGE, halves } from './engine/breaks.js?v=2.67.0';
import { Conductor, BEATCAM, EVERY, onBeats } from './engine/beats.js?v=2.67.0';
import { SPARKLE } from './engine/fireworks.js?v=2.67.0';
import { WEATHER, OPEN, weatherOf } from './engine/weather.js?v=2.67.0';
import { LIGHTS5 } from './engine/ribbons.js?v=2.67.0';
import { FIRES } from './engine/fire.js?v=2.67.0';
import { wordHost, cleaned, MOST } from './engine/words.js?v=2.67.0';
import { paletteOf, drifting } from './engine/iris.js?v=2.67.0';
import { createRenderer } from './engine/render.js?v=2.67.0';
import { faceRing } from './engine/faces.js?v=2.67.0';
import { moments } from './engine/render.js?v=2.67.0';
import { tapeOf } from './engine/tape.js?v=2.67.0';
import { City, PLACES as ALL, KINDS, HEAVY, FORMULA, GLITCH, WEIGHTY, ballAt } from './engine/city.js?v=2.67.0';
import { course } from './engine/path.js?v=2.67.0';
import { journey } from './engine/journey.js?v=2.67.0';
import { deepCourse, isView } from './engine/deep.js?v=2.67.0';
import { NESTS } from './engine/nests.js?v=2.67.0';
import { Keys } from './ui/keys.js?v=2.67.0';
import { Trip } from './engine/trip.js?v=2.67.0';
import { Hunt, HUNTS, LEVELS, reachOf, ledges, onView, dice, packHunt, unpackHunt, clockOf } from './engine/hunt.js?v=2.67.0';
import { HuntUI } from './ui/hunt.js?v=2.67.0';
import { MazeGame, MAZES, sizeOf, packMaze, unpackMaze } from './engine/mazegame.js?v=2.67.0';
import { Escape, DREAMS, MORNING, dreamOf, choose, carry, turn as turned3, packDream, unpackDream } from './engine/escape.js?v=2.67.0';
import { EscapeUI } from './ui/escape.js?v=2.67.0';
import { MazeUI } from './ui/mazegame.js?v=2.67.0';
import { Sea } from './engine/sea.js?v=2.67.0';
import { DOOR, OPENS, inside, out, carried } from './engine/doors.js?v=2.67.0';
import { Ear } from './engine/sound.js?v=2.67.0';
import { Player } from './ui/player.js?v=2.67.0';
import { record, pickFormat, saveBlob } from './engine/video.js?v=2.67.0';
import { sheet, layout, compose, printable } from './engine/poster.js?v=2.67.0';
import { LAYS } from './engine/relief.js?v=2.67.0'; import { PICKS, WAYS as LANDWAYS, RISES, landOf } from './engine/landcity.js?v=2.67.0';
import { Picture } from './engine/picture.js?v=2.67.0';
import { WAYS, TAGS, paired, plan, eyesFor, eyeOf, join } from './engine/stereo.js?v=2.67.0';
import { MATTER, COATS } from './engine/matter.js?v=2.67.0';
import { vrThere, enterVR } from './engine/vr.js?v=2.67.0';
import { Poster } from './ui/poster.js?v=2.67.0';
import { Reel, seedsOf } from './engine/movies.js?v=2.67.0';
import { Movies } from './ui/movies.js?v=2.67.0';
import { pack, unpack, usable } from './engine/link.js?v=2.67.0';

const VERSION = '2.67.0', $ = id => document.getElementById(id);
const viewer = $('viewer'), cv = $('cv'), hint = $('hint'), msg = $('msg'), fileIn = $('file');
const coarse = matchMedia('(pointer: coarse)').matches, small = Math.min(screen.width, screen.height) < 700, PLACES = Object.fromEntries(Object.entries(ALL).filter(([k]) => !small || !HEAVY.includes(k) && !WEIGHTY.includes(k)));
/* the worlds in their groups: what is in none stands alone at the top */
const GROUPED = [['', Object.keys(PLACES).filter(k => !Object.values(KINDS).flat().includes(k))], ...Object.entries(KINDS).map(([name, l]) => [name, l.filter(k => PLACES[k]).sort((a, b) => PLACES[a].localeCompare(PLACES[b], 'en'))])].filter(g => g[1].length);
let gone = false;      // the browser has taken the graphics card away: that message stays until it is back
const loading = window.loading, say = (t, ms) => { if (gone) return; if (t) loading.say(t); msg.textContent = t || ''; msg.hidden = !t; clearTimeout(say.t); say.held = !!(t && ms); if (say.held) say.t = setTimeout(() => { msg.hidden = true; say.held = false; }, ms); };
const gl = cv.getContext('webgl2', { antialias: false, alpha: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
/* ?bare: only the picture, for the Darkroom, which keeps this page in a frame */
const BARE = /[?&]bare\b/.test(location.search); if (BARE) document.documentElement.classList.add('ep-bare');
const BKEY = 'Delirium.back', stash = BARE ? null : (() => { try { const o = JSON.parse(sessionStorage.getItem(BKEY)); sessionStorage.removeItem(BKEY); return o; } catch { return null; } })();
if (!gl) { loading.stop(stash ? 'The graphics card is not back yet. Close this tab, wait a minute and open Delirium again.' : 'Delirium needs WebGL 2, which this browser does not offer.'); say(stash ? 'The graphics card is not back yet. Close this tab, wait a minute and open Delirium again.' : 'Delirium needs WebGL 2, which this browser does not offer.'); throw new Error('no webgl2'); }

/* ── camera: an object on a stand, seen from outside ── */
const HOME = { yaw: .34, pitch: .10, zoom: 1, px: 0, py: 0 };
const cam = { ...HOME }, camNow = cam;
function camera(aspect, cam1, fov1, low) {      // low: a city hangs below, so further back and lower
  const cam = cam1 || camNow, fov = fov1 || S.fov, fit = (low ? 3.42 : 2.32) / Math.tan(fov * Math.PI / 360) * Math.max(1, 1.02 / aspect), dist = Math.max(1.1, fit / cam.zoom), cp = Math.cos(cam.pitch);
  const f = [Math.sin(cam.yaw) * cp, Math.sin(cam.pitch), Math.cos(cam.yaw) * cp], X = [Math.cos(cam.yaw), 0, -Math.sin(cam.yaw)], Y = [-Math.sin(cam.yaw) * Math.sin(cam.pitch), cp, -Math.cos(cam.yaw) * Math.sin(cam.pitch)];
  const at = [0, 1, 2].map(i => X[i] * cam.px + Y[i] * cam.py + (i === 1 ? low ? -.98 : .06 : 0));
  return { eye: at.map((v, i) => v + f[i] * dist), at, dist, fov, yaw: cam.yaw };
}

/* ── light mode ── on, off, or by itself where things run slowly or a video was too much. weary: that has happened here. Kept per
   device, so never part of a link, a look or the Darkroom's picture */
const LKEY = 'Delirium.lite', SONGKEY = 'Delirium.song', VOLKEY = 'Delirium.volume', ONCEKEY = 'Delirium.once', WKEY = 'Delirium.weary', FKEY = 'Delirium.film', memo = (k, d) => { try { return localStorage.getItem(k) || d; } catch { return d; } }, note = (k, v) => { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch { /* only for now */ } };
let weary = !!memo(WKEY), tired = 0, down = +memo(FKEY + '.down', 0) || 0;
function failed() { down = Math.min(3, down + 1); note(FKEY + '.down', String(down)); weary = true; note(WKEY, '1'); }
const lite = () => !BARE && !photo && (S.lite === 'light' || S.lite === 'auto' && weary), lighter = q => lite() ? { ...q, echo: 0, doors: false, nest: Math.min(1, q.nest || 0) } : q;
const fit = () => { if (!R) return; const l = lite(); R.light(l); R.shadowSize((small ? 2048 : 4096) >> (l ? 1 : 0)); if (!small) R.rough(l ? 1.9 : 1); dirty = true; };

/* ── settings ── */
const CKEY = 'Delirium.confirm';
let dives = [], diveKey = ''; const forms = new Map();
const city = new City(), trip = new Trip(), ear = new Ear(), songIn = Object.assign(document.createElement('input'), { type: 'file', accept: 'audio/*', hidden: true }); document.body.append(songIn); songIn.addEventListener('change', () => { const f = songIn.files[0]; songIn.value = ''; if (f) listen(() => ear.file(f), true); });
/* a picture of your own, to travel over (engine/relief.js) */
const mine = new Picture(small ? 1024 : 2048), picIn = Object.assign(document.createElement('input'), { type: 'file', accept: 'image/*', hidden: true }); document.body.append(picIn); picIn.addEventListener('change', () => { const f = picIn.files[0]; picIn.value = ''; if (f) openPicture(f); });
async function openPicture(f) { say('Reading the picture…'); try { const kept = await mine.load(f); say(''); if (S.place !== 'picture') { trip.reset(); landed = ''; } put({ place: 'picture', motion: true, morph: false, dive: false, nest: 0 }); dirty = true; if (pic.panel.isOpen) pic.panel.show(pic.panel.tab); kit.toast(kept ? 'There it is, endless and without a seam. It stays on this device' : 'There it is. This browser has no room to keep it for next time'); } catch (e) { say(e.message || 'That picture could not be read', 7000); } }
const pickPicture = () => picIn.click();
/* the picture on the card, and the land made from it, as the settings ask for it */
/* the land the Landitory city is made of (engine/landcity.js). Land from further away is fetched when it is asked for */
let landModel = null, landNo = 0, landTold = ''; function till(q, still) { const L = city.own.land, model = imported && imported.raw; if (model !== landModel) { landModel = model; L.raw = model ? landOf(model) : null; L.rawId = ++landNo; }
  if (!L.has(q.landpick) && q.landpick !== 'mine') L.fetch(q.landpick, e => { dirty = true; if (e) kit.toast(PICKS[q.landpick] + ' could not be loaded. Check your connection'); });
  if (q.landpick === 'mine' && !L.raw && landTold !== 'none' + landNo && !still) { landTold = 'none' + landNo; kit.toast(model ? 'That model is not flat-topped land, so Columbus stands in for it' : 'Send land from Landitory first: Shelf, then Delirium. Until then this is Columbus', 6000); }
  L.set({ pick: q.landpick, seed: q.seed, way: q.landway, rule: q.landrule, tall: q.landtall, road: q.landroad, size: q.landsize, turn: q.landturn, tip: q.landtip, bore: q.landbore, life: q.landlife, quick: !still && document.body.classList.contains('sk-scrubbing') }); }
let carded = null; function lay(q, still) { if (!R) return; const src = mine.canvas; if (carded !== src) { carded = src; R.picture(src); } city.own.picture.set({ src, id: mine.id, depth: q.rdepth, soft: q.rsoft, dark: q.rdark, size: q.rsize, lies: q.rlies, life: q.rlife, quick: !still && document.body.classList.contains('sk-scrubbing') }); }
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
const LAND0 = { landpick: 'columbus', landway: 'mirror', landrule: 'random', landtall: 1, landroad: .3, landsize: 18, landlife: 1, landturn: 0, landtip: 0, landbore: .6 };
const look = (name, v) => ({ name, run: explicit(k => { k.setAll({ ...GROW0, ...LOOK0, ...(v.place === 'land' ? LAND0 : {}), ...v }); }) });

const p = (id, label, value, min, max, o) => ({ id, label, value, min, max, step: .01, ...o }), I = { int: true, step: 1 }, WD = { wide: true };
const opt = o => Object.entries(o).map(([value, label]) => ({ value, label }));
const PIECES = { 0: 'Few, large ones', 1: 'As usual', 2: 'Many small ones' }, FWAYS = { over: 'Over your head', turns: 'One side, then the other', waves: 'In rolling waves' };
/* the backdrops of skies2.js */
const FARSKY = { aurora: 'Northern lights', swirls: 'Swirling night', peaks: 'Moonlit mountains', panes: 'Stained glass', under: 'Under the sea', gears: 'Clockwork sky', eyes: 'Watching eyes', limit: 'Circle of infinity', opart: 'Op art', groovy: 'Groovy waves' };
const sections = [
  { id: 'hostSec', title: 'Host', icon: 'shape', params: [
    { id: 'host', label: 'Form', value: 'head', options: opt({ ...Object.fromEntries(Object.entries(HOSTS).map(([k, h]) => [k, h.label])), word: 'Your words', mesh: 'My 3D model' }), wide: true, norand: true },
    { id: 'words', label: 'Your words', type: 'text', value: 'DELIRIUM', max: MOST, clean: t => cleaned(t) || 'DELIRIUM', norand: true, wide: true },
    { id: 'load', label: 'Load OBJ or STL', wide: true, run: () => fileIn.click() },
    { id: 'zup', label: 'Model is Z-up', value: false, norand: true, wide: true },
    p('mturn', 'Turn the model', 0, -180, 180, { ...I, unit: '°', norand: true, wide: true }),
    p('bare', 'Bare window', 1, 0, 1.8, WD), p('patch', 'Patchwork', 1.5, .4, 4), p('hostTile', 'Pattern size', 3.4, 1, 9, WD), p('lace', 'Openwork', 0, 0, 1, { norand: true, wide: true }), { id: 'laceK', label: 'Openwork style', value: 'round', options: opt(LACES), norand: true, wide: true }] },
  { id: 'growth', title: 'Growth', icon: 'sparkle', params: [
    p('seed', 'Seed', 1204, 1, 99999, { ...I, norand: true }), p('density', 'Density', 1.15, 0, small ? 1.6 : 2.5), p('depth', 'Depth', .5, 0, 1), p('size', 'Part size', 1, .6, 1.6), p('bold', 'Big, smooth shapes', 0, 0, 1, { ...WD, norand: true }),
    p('gears', 'Gears', 1, 0, 2), p('pipes', 'Pipes', 1, 0, 2.5), p('greeble', 'Rivets', 1, 0, 3), p('skulls', 'Small skulls', 4, 0, 14, I), p('gizmos', 'Odd gizmos', 1, 0, 3), p('fractals', 'Fractal gizmos', 1, 0, 3), p('spirals', 'Spiral gizmos', 1, 0, 3), p('shrooms', 'Mushrooms', 0, 0, 3), p('plants', 'Spiky plants', 0, 0, 3), p('hangs', 'Ornaments & moons', 0, 0, 3, WD), p('globes', 'Wire globes & bottles', 0, 0, 3, { ...WD, norand: true }),
    { id: 'again', label: 'Grow another', run: explicit(k => { k.set('seed', newSeed()); k.commit(); }) },
    { id: 'follow', label: 'Buildings follow Growth and Structure', value: false, norand: true, wide: true },
    { id: 'confirm', label: 'Confirm changes before applying', value: localStorage.getItem(CKEY) !== '0', norand: true, wide: true }] },
  { id: 'structure', title: 'Structure', icon: 'layers', params: [
    p('ribs', 'Ribs & girders', 3, 0, 5, { ...I, ...WD }), p('escher', 'Escher gravity', .6, 0, 1, WD), p('stairs', 'Staircases', 2, 0, 5, I), p('stairW', 'Stair width', 1, .6, 1.6), p('balls', 'Balls on the stairs', 0, 0, 1, { norand: true, wide: true }), p('coils', 'Scrolls', 4, 0, 12, I), p('coilSize', 'Scroll size', 1, .5, 2), p('curl', 'Curl width', 1, .75, 1.8), p('chains', 'Chains & cables', 1, 0, 3, WD),
    p('bands', 'Giant ribbons', 0, 0, 6, { ...I, ...WD, norand: true }), { id: 'bandT', label: 'Ribbon words', type: 'text', value: '', max: MOST, clean: t => cleaned(t), norand: true, wide: true }, { id: 'totem', label: 'Both sides match, like a totem', value: false, norand: true, wide: true }, p('serpents', 'Giant serpents', 0, 0, 5, { ...I, ...WD, norand: true }), p('maws', 'Mouths and feelers', 0, 0, 1, { ...WD, norand: true }), p('pearls', 'Strings of pearls', 0, 0, 1, { ...WD, norand: true }), p('crowds', 'Terraces with crowds', 0, 0, 1, { norand: true, wide: true }), p('balloons', 'Hot-air balloons', 0, 0, 8, { ...I, ...WD }),
    p('rings', 'Rings', 2, 0, 5, I), p('ringR', 'Ring size', 1, .75, 1.3), p('spheres', 'Spheres', 1, 0, 2.5), p('eyes', 'Extra eyes', 8, 0, 60, I), p('people', 'Figures', 1, 0, 3), p('critters', 'Critters', 1, 0, 3), { id: 'plinth', label: 'Plinth', value: true, norand: true }, { id: 'under', label: 'A city hangs below', value: false, norand: true, wide: true }, { id: 'base', label: 'Base and wheel shape', value: 'auto', options: opt({ auto: 'To suit the form', 0: 'Round', 3: 'Triangle', 4: 'Square', 6: 'Hexagon', 8: 'Octagon' }).sort((a, b) => (b.value === 'auto') - (a.value === 'auto')), wide: true, norand: true }] },
  { id: 'world', title: 'World & travel', icon: 'camera', params: [
    { id: 'place', label: 'World', value: 'stand', options: GROUPED.flatMap(([group, l]) => l.map(k => ({ value: k, label: PLACES[k], ...(group ? { group } : {}) }))), wide: true, norand: true }, { id: 'frshape', label: 'Shape of the rooms', value: 'cubes', options: opt(NESTS), wide: true, norand: true }, { id: 'trip', label: 'Travel', value: 'glide', options: opt({ glide: 'Glide, or ride the coaster', fly: 'Fly', walk: 'Walk' }), wide: true, norand: true }, { id: 'tview', label: 'Camera', value: 'eyes', options: opt(VIEWS), wide: true, norand: true }, { id: 'who', label: 'You are', value: 'man', options: opt(WHO), wide: true, norand: true },
    p('tspeed', 'Travel speed', 1, 0, 5, { norand: true, wide: true }), { id: 'inside', label: 'Planet inside out', value: false, norand: true, wide: true }, p('curl2', 'City curls overhead', .8, 0, 1, { wide: true }), ...(small ? [] : [p('fold', 'How much it folds', .6, 0, 1, { norand: true, wide: true }), p('fspeed', 'Folding speed', 1, 0, 3, { norand: true, wide: true })]), { id: 'fpieces', label: 'How many pieces', value: '1', options: opt(PIECES), wide: true, norand: true }, ...(small ? [] : [p('ftwist', 'Folding worlds twist', 0, -1, 1, { norand: true, wide: true }), { id: 'fway', label: 'How the street folds', value: 'over', options: opt(FWAYS), wide: true, norand: true }, p('frise', 'Street rises ahead', 1, 0, 2, { norand: true, wide: true }), p('fwide', 'Kaleidoscope width', 1, .9, 1.7, { norand: true, wide: true })]), p('hturn', 'Hallway twists', .6, 0, 1, { wide: true }), p('hbend', 'Hallway bends', .6, 0, 1, { wide: true }), p('snakes', 'Snakes in the halls', .5, 0, 1, { wide: true }), { id: 'doors', label: 'Doors to other worlds', value: true, norand: true, wide: true }, { id: 'dolls', label: 'Doll\'s house rooms', value: true, norand: true, wide: true }, { id: 'hflip', label: 'Hallway upside down', value: false, norand: true, wide: true }, p('tfov', 'Travel field of view', 62, 25, 110, { ...I, unit: '°', norand: true, wide: true }),
    { id: 'newcity', label: 'Another city or building', wide: true, run: explicit(k => { k.set('seed', newSeed()); k.commit(); }) }, { id: 'tstart', label: 'Back to the start', wide: true, run: () => { trip.reset(); dirty = true; } },
{ id: 'pathopen', label: 'Keyframes: add, edit, play', wide: true, run: () => keys.open() }] },
  ...(small ? [] : [{ id: 'modulus', title: 'Modulus', icon: 'layers', params: [
    p('modangle', 'Angle', 30, 10, 80, { unit: '°', step: .5, norand: true, wide: true }), p('modx', 'Block width (x)', 14, 8, 22, { step: .1, norand: true, wide: true }), p('mody', 'Block depth (y)', 14, 8, 22, { step: .1, norand: true, wide: true }),
    p('modshiftx', 'Shift x', 0, -1, 1, { norand: true }), p('modshifty', 'Shift y', 0, -1, 1, { norand: true }),
    p('modcolor1', 'Color 1', 0, 0, 1, { norand: true }), p('modspeed1', 'Speed 1', .3, -1, 1, { norand: true }), p('modcolor2', 'Color 2', 1, 0, 1, { norand: true }), p('modspeed2', 'Speed 2', 0, -1, 1, { norand: true }), p('modpaint', 'Strength of the colors', .6, 0, 1, { norand: true, wide: true }),
    { id: 'modside', label: 'Mirror cube: you are', value: 'in', options: opt({ in: 'Inside', out: 'Outside' }), wide: true, norand: true }] }]),
  ...(small ? [] : [{ id: 'spherical', title: 'Spherical', icon: 'layers', params: [
    p('sphamt', 'Amount (size of the rings)', 1, .4, 1.4, { norand: true, wide: true }), p('sphexp', 'Exponent', 2, 1.4, 3.5, { norand: true, wide: true }), p('sphinv', 'Invert', 0, 0, 1, { norand: true, wide: true }),
    p('sphball', 'Balls in space', 1, 0, 1.4, { norand: true, wide: true }), p('sphmove', 'Rings breathe', .4, 0, 1, { norand: true, wide: true })] }]),
  { id: 'formula', title: 'Formula', icon: 'layers', params: [
    p('fmdepth', 'Funnel or mountain', .5, -.75, .75, { norand: true, wide: true }), p('fmdish', 'Bowl or dome', 1, -1, 1, { norand: true, wide: true }), p('fmgap', 'Space between the turns', 12, 9, 20, { step: .1, norand: true, wide: true }), p('fmbubble', 'Size of the bubbles', .97, .7, 1, { norand: true, wide: true }),
    p('fmangle', 'Fold angle', 62, 0, 130, { unit: '°', step: .5, norand: true, wide: true }), p('fmturn', 'Twist', 30, -90, 90, { unit: '°', step: .5, norand: true, wide: true }), p('fmcopy', 'Size of the copies', .5, .34, .62, { norand: true, wide: true }), p('fmstep', 'Steps between the tiles', .3, 0, 1, { norand: true, wide: true }),
    p('fmwaves', 'Waves one way', 3, 1, 6, { norand: true, wide: true }), p('fmwaves2', 'Waves the other way', 1.4, 1, 6, { norand: true, wide: true }), p('fmhigh', 'How high they are', .8, 0, 1.5, { norand: true, wide: true }), p('fmpace', 'Speed', 1, 0, 3, { norand: true, wide: true })] },
  { id: 'glitch', title: 'Glitch', icon: 'layers', params: [
    p('glhow', 'How broken', .6, 0, 1, { norand: true, wide: true }), p('glsize', 'Size of the pieces', 1, .5, 2, { norand: true, wide: true }), p('glpace', 'Speed of the glitches', 1, 0, 3, { norand: true, wide: true })] },
  { id: 'maze', title: 'Maze', icon: 'layers', params: [
    p('mzcells', 'Size of the maze', 11, 6, 21, { step: 1, norand: true, wide: true }), p('mzhigh', 'Wall height', .7, .24, 1.4, { norand: true, wide: true }), p('cbside', 'Size of the cube', 5, 3, 8, { step: 1, norand: true, wide: true }), p('cbhigh', 'Height of the walls', .5, .25, .66, { norand: true, wide: true }), p('mztwist', 'How winding it is', .6, 0, 1, { step: .1, norand: true, wide: true })] },
  { id: 'mypic', title: 'Your picture', icon: 'crop', params: [
    { id: 'rpick', label: 'Choose a picture', wide: true, run: pickPicture }, { id: 'rlies', label: 'How it lies', value: 'ground', options: opt(LAYS), wide: true, norand: true },
    p('rdepth', 'Depth', 1, 0, 3, { norand: true }), p('rsoft', 'Smoothness', .35, 0, 1, { norand: true }), p('rsize', 'Size', 8, 4, 16, { step: .1, norand: true }), { id: 'rdark', label: 'Dark parts stand up', value: false, norand: true, wide: true },
    p('rprint', 'Ornament on it', .45, 0, 1, { norand: true, wide: true }), p('rhue', 'In the palette\'s colors', 0, 0, 1, { norand: true, wide: true }), p('rlife', 'Towers and people on it', 1, 0, 2, { norand: true, wide: true }),
    { id: 'rdrop', label: 'Forget my picture', wide: true, run: () => { if (!mine.own) { kit.toast('There is none here'); return; } mine.forget(); dirty = true; kit.toast('Your picture is gone from this device'); } }] },
  { id: 'land', title: 'Landitory city', icon: 'shape', params: [
    { id: 'landpick', label: 'Land', value: 'columbus', options: opt(PICKS), wide: true, norand: true }, { id: 'landway', label: 'Each copy is', value: 'mirror', options: opt(LANDWAYS), wide: true, norand: true }, { id: 'landrule', label: 'Heights', value: 'random', options: opt(RISES), wide: true, norand: true },
    p('landturn', 'Turn the land', 0, -180, 180, { ...I, unit: '°', norand: true, wide: true }), p('landtip', 'Tip it up', 0, 0, 90, { ...I, unit: '°', norand: true, wide: true }), p('landtall', 'How high', 1, .2, 2.5, { norand: true }), p('landroad', 'Street width', .3, .08, .8, { norand: true }), p('landsize', 'Size', 18, 9, 36, { step: .5, norand: true }), p('landbore', 'Tunnels', .6, 0, 1, { norand: true }), p('landlife', 'People and things', 1, 0, 2, { norand: true, wide: true }),
    { id: 'landopen', label: 'Make your own in Landitory', wide: true, run: () => window.open('https://snicker02.github.io/Landitory/', '_blank', 'noopener') }] },
  { id: 'mind', title: 'Mind-benders', icon: 'warp', params: [
    p('melt', 'Melt', 0, 0, 1), p('breathe', 'Breathe', 0, 0, 1), p('living', 'Living patterns', 0, 0, 1, WD), p('gaze', 'Eyes follow you', .9, 0, 1, { norand: true, wide: true }), p('slip', 'Gravity slips', 0, 0, 1, WD), p('dial', 'Trip dial', 0, 0, 1, { norand: true, wide: true }), p('smear', 'Smeared time', 0, 0, 1, { norand: true, wide: true }), p('echo', 'Echo trails', 0, 0, 1, { norand: true, wide: true }), p('faces', 'Faces that follow you', 0, 0, 1, { norand: true, wide: true }),
    { id: 'lens', label: 'Seen through', value: 'none', options: opt({ none: 'Nothing', kaleido: 'Kaleidoscope', droste: 'Spiral without end', frame: 'Picture in a picture', fold: 'Fractal mirror' }), wide: true, norand: true }, p('lensN', 'Mirrors', 6, 2, 16, I), p('lensSpin', 'Lens turns', .4, -2, 2, WD), p('lensTwist', 'Spiral arms', 1, -3, 3, { ...I, ...WD }),
    p('lensFold', 'Mirror folds', 4, 1, 7, I), p('nest', 'Grows copies of itself', 0, 0, 3, { ...I, norand: true, wide: true }), p('nestK', 'Size of the copies', .42, .25, .5, WD),
    { id: 'morph', label: 'Forms turn into each other', value: false, norand: true, wide: true }, { id: 'dive', label: 'Endless zoom into the eye', value: false, norand: true, wide: true }, { id: 'dance', label: 'Everybody dances', value: false, norand: true, wide: true },
    p('shades', 'Shadows come alive', 0, 0, 1, { norand: true, wide: true }), p('giants', 'Growing giants', 0, 0, 1, { norand: true, wide: true }),
] },
  { id: 'color', title: 'Color & print', icon: 'color', params: [
    { id: 'palette', label: 'Palette', value: 'lapis', options: opt(Object.fromEntries(Object.entries(PALETTES).map(([k, v]) => [k, v.name]))), wide: true },
    { id: 'iris', label: 'From Iris', type: 'gradient', value: null, clearTip: 'Back to the palette above', wide: true }, p('deal', 'Iris colors dealt out', 0, 0, 11, { step: 1, wide: true }), p('flow', 'Colors drift', 0, 0, 1, { norand: true, wide: true }),
    p('poly', 'Many colors', .85, 0, 1, WD), p('tile', 'Ornament', 1, .5, 3), p('fracpat', 'Fractal patterns', .35, 0, 1, WD), p('paisley', 'Flowing curls', 0, 0, 1, { norand: true, wide: true }), p('curlS', 'Size of the curls', 1, .35, 2.5, { norand: true, wide: true }), p('marble', 'Marbled paint', 0, 0, 1, { norand: true, wide: true }), p('relief', 'Carving', 1, 0, 3), p('flat', 'Flatness', .55, 0, 1), p('sheen', 'Metal sheen', .5, 0, 2, WD),
    p('glass', 'Cut glass', 0, 0, 1, { norand: true, wide: true }), { id: 'glassOn', label: 'What is glass', value: 'form', options: opt({ form: 'The form', works: 'The machinery', all: 'Everything' }), norand: true, wide: true }, p('glassCut', 'Smaller facets', 1, .4, 3, { norand: true, wide: true }), p('glassThru', 'Ornament shows through', .35, 0, 1, { norand: true, wide: true }),
    { id: 'mat', label: 'Made of', value: 'none', options: opt(MATTER), norand: true, wide: true }, { id: 'matCol', label: 'Colors of it', value: 'many', options: opt({ many: 'Each piece its own', one: 'All the same' }), norand: true, wide: true }, { id: 'matTint', label: 'That color', value: COATS.gold[1], norand: true }, p('matArt', 'Artwork on it', 0, 0, 1, { norand: true }), p('polish', 'Polish', .85, 0, 1, { norand: true }),
    { id: 'mono', label: 'Ink drawing', value: false, norand: true, wide: true }, p('bleed', 'Color bleeds back in', 0, 0, 1, { norand: true, wide: true }), p('ink', 'Ink outline', .9, 0, 1), p('inkW', 'Line width', 1.1, .5, 4, { unit: ' px' }), p('ao', 'Contact shade', 1, 0, 2.5, WD)] },
  { id: 'light', title: 'Light', icon: 'light', params: [
    p('key', 'Key light', 1, 0, 2), p('sunA', 'Direction', -48, -180, 180, { ...I, unit: '°' }), p('sunE', 'Height', 46, 5, 88, { ...I, unit: '°' }), p('soft', 'Soft shadow', .8, 0, 4), p('glow', 'Glow from within', 0, 0, 1, { norand: true, wide: true }), p('night', 'Night', 0, 0, 1, { norand: true, wide: true }), p('flames', 'Flames everywhere', 0, 0, 1, { norand: true, wide: true }), p('fire', 'Dragon breathes fire', 0, 0, 1, { norand: true, wide: true }), { id: 'fireC', label: 'Colors of the fire', value: 'fire', options: opt(FIRES), norand: true, wide: true }, p('swirl', 'Light ribbons', 0, 0, 1, { norand: true, wide: true }), { id: 'swirlC', label: 'Ribbon colors', value: 'neon', options: opt(LIGHTS5), norand: true, wide: true }, p('swirlW', 'Ribbon width', 1, .3, 2.5, { norand: true, wide: true }), p('water', 'Under water', 0, 0, 1, { norand: true, wide: true }), { id: 'weather', label: 'Weather', value: 'none', options: opt(WEATHER), norand: true, wide: true }, p('wamt', 'How much of it', .6, 0, 1, { norand: true, wide: true }), p('fworks', 'Fireworks', 0, 0, 1, { norand: true, wide: true }), { id: 'fwkind', label: 'Kind of fireworks', value: 'all', options: opt(SPARKLE), norand: true, wide: true }, { id: 'fwC', label: 'Colors of the fireworks', value: 'palette', options: opt(LIGHTS5), norand: true, wide: true }, p('fwsize', 'Size of the bursts', 1, .4, 2, { norand: true, wide: true }), p('fwhigh', 'How high they go', 1, .4, 1.4, { norand: true, wide: true }), { id: 'sunCam', label: 'Light follows the view', value: true, norand: true, wide: true }] },
  { id: 'back', title: 'Backdrop', icon: 'post', params: [
    { id: 'bg', label: 'Backdrop', value: 'cosmos', options: opt({ cosmos: 'Cosmos', fractal: 'Fractal sky', vortex: 'Woven vortex', clouds: 'Clouds & waves', web: 'Web of stars', evening: 'Evening sky with planets', space: 'Galaxies & nebulas', ...FARSKY, sun: 'Wheel only', print: 'Medallions', plain: 'Plain' }), wide: true }, { id: 'skyMove', label: 'Backdrop moves', value: true, norand: true, wide: true },
    { id: 'bgMed', label: 'Medallions', value: true, norand: true }, { id: 'bgNet', label: 'Fine pattern', value: true, norand: true }, { id: 'bgDust', label: 'Stardust', value: true, norand: true },
    p('halo', 'Wheel', .8, 0, 1), p('bgAmt', 'Strength', .8, 0, 1), { id: 'ownBg', label: 'Own color', value: false, norand: true }, { id: 'bgc', label: 'Color', value: '#0d1a3c', norand: true }, p('haze', 'Haze', .45, 0, 1), { id: 'carve', label: 'Carved wall all round', value: false, norand: true, wide: true }, { id: 'grotto', label: 'Seen from inside a grotto', value: false, norand: true, wide: true }] },
  { id: 'finish', title: 'Finish', icon: 'render', params: [
    p('vivid', 'Bright, clean color', 0, 0, 1, { norand: true, wide: true }), p('sat', 'Saturation', .92, 0, 2, { norand: true }), p('con', 'Contrast', 1.18, .5, 1.8, { norand: true }), p('tone', 'Brightness', 1, .5, 1.6, { norand: true }), p('vig', 'Vignette', .5, 0, 1, { norand: true }), p('grain', 'Paper grain', .12, 0, 1, { norand: true })] },
  { id: 'stereo', title: '3D & VR', icon: 'layers', params: [
    { id: 's3d', label: 'See it in 3D', value: 'off', options: opt(WAYS), norand: true, wide: true }, p('s3deep', 'Depth', 1, 0, 2.5, { norand: true }), p('s3pop', 'Out of the screen', .3, 0, .9, { norand: true }), p('s3size', 'Size of the pair', 1, .2, 1, { norand: true, wide: true }), { id: 's3swap', label: 'Swap left and right', value: false, norand: true, wide: true },
    { id: 's3full', label: 'Fullscreen: only the picture', wide: true, run: () => onlyPicture() }, { id: 'vrgo', label: 'Enter VR (experimental)', wide: true, run: () => goVR() }, p('vrsize', 'Size of the world in VR', 1, .25, 6, { norand: true, wide: true })] },
  { id: 'music', title: 'Music', icon: 'note', params: [
    { id: 'song', label: 'Choose a song', run: () => songIn.click() }, { id: 'mic', label: 'Listen to the room', run: () => listen(() => ear.mic()) }, { id: 'hush', label: 'Play or stop', run: () => { if (rec) return; if (ear.kind) { ear.stop(); kit.toast(ear.song ? 'Music off. Your song stays' : 'Music off'); } else playSong(); } }, { id: 'songdrop', label: 'Forget this song', run: () => forgetSong() },
    p('beat', 'Moves to the music', 1, 0, 2, { norand: true, wide: true }), p('earlow', 'Bass and drums move it', 1, 0, 2, { norand: true, wide: true }), p('earmid', 'Voices and melody move it', 1, 0, 2, { norand: true, wide: true }), p('earhigh', 'Cymbals and high notes move it', 1, 0, 2, { norand: true, wide: true }),
    { id: 'beatcam', label: 'Camera moves on the beat', value: 'none', options: opt(BEATCAM), norand: true, wide: true }, { id: 'beatevery', label: 'A new move', value: 'auto', options: ['auto', '1', '2', '4', '8'].map(value => ({ value, label: EVERY[value] })), norand: true, wide: true }, p('beatbig', 'How big the moves are', 1, .2, 2, { norand: true, wide: true }), { id: 'keysbeat', label: 'Keyframes arrive on the beat', value: false, norand: true, wide: true },
    { id: 'songAt', label: 'Song in the video', value: memo(SONGKEY, 'now') === 'start' ? 'start' : 'now', options: [{ value: 'now', label: 'From where it is now' }, { value: 'start', label: 'From its beginning' }], norand: true, wide: true }] },
  { id: 'view', title: 'View & motion', icon: 'camera', params: [
    { id: 'motion', label: 'Set it in motion', value: false, norand: true, wide: true }, { id: 'autotour', label: 'Auto tour', run: () => tourOn() }, p('movers', 'Figures that move', .75, 0, 1, { norand: true, wide: true }), p('coilMove', 'Scrolls and snakes move', 1, 0, 1, { norand: true, wide: true }), p('speed', 'Speed', 1, .1, 4, { norand: true }), p('spin', 'Turntable', 0, -3, 3, { norand: true }), p('fov', 'Field of view', 24, 8, 70, { ...I, unit: '°', norand: true, wide: true }),
    { id: 'vfront', label: 'Front', run: () => view(0, .06) }, { id: 'vthree', label: 'Three-quarter', run: () => view(HOME.yaw, HOME.pitch) }, { id: 'vside', label: 'Side', run: () => view(Math.PI / 2, .08) }, { id: 'vback', label: 'Back', run: () => view(Math.PI, .08) },
    { id: 'res', label: 'Sharpness', value: small ? '1' : '1.5', options: [{ value: '0.75', label: 'Fast' }, { value: '1', label: 'Normal' }, { value: '1.5', label: 'High' }, { value: '2', label: 'Highest' }], norand: true, wide: true },
    { id: 'lite', label: 'Light mode', value: memo(LKEY, 'auto'), options: [{ value: 'auto', label: 'Auto: when it runs slowly' }, { value: 'light', label: 'Light: faster, plainer' }, { value: 'full', label: 'Full: everything' }], norand: true, wide: true },
    p('vlen', 'Video length', 8, 2, 60, { step: .1, unit: ' s', norand: true, wide: true }), { id: 'vfps', label: 'Frame rate', value: small ? '24' : '30', options: [{ value: '24', label: '24 fps' }, { value: '30', label: '30 fps' }, { value: '60', label: '60 fps' }], norand: true, wide: true }, { id: 'vturn', label: 'Video makes one full turn', value: true, norand: true, wide: true }, { id: 'batch', label: 'Make up to five movies', wide: true, run: () => openMovies() }] }
];
const GROWS = new Set(['host', 'zup', 'mturn', 'bare', 'seed', 'density', 'depth', 'size', 'gears', 'pipes', 'greeble', 'skulls', 'ribs', 'stairs', 'stairW', 'coils', 'coilSize', 'curl', 'chains', 'rings', 'ringR', 'spheres', 'people', 'plinth', 'escher', 'base', 'eyes', 'gizmos', 'fractals', 'spirals', 'critters', 'words', 'shrooms', 'plants', 'hangs', 'bands', 'bandT', 'totem', 'balloons', 'lace', 'laceK', 'serpents', 'maws', 'pearls', 'crowds', 'bold', 'globes', 'under']);
/* ── what a setting needs ── Whatever does nothing just now is out of sight, and a section with nothing left as well: lacking().
   Find a setting still has them all, says what each one waits for, and a click brings that. Whatever works as soon as something
   else is on (motion, buildings that follow) stays on show, and switches it on when it is moved: edited() */
const FOLLOWS = [...GROWS].filter(k => !['under', 'host', 'zup', 'mturn', 'seed', 'words', 'bandT', 'totem', 'lace', 'laceK'].includes(k)), GROWN = new Set(['city', 'planet', 'tunnel', 'fair', 'hall', 'stairs', 'alice', 'deep', ...HEAVY.filter(k => k !== 'portals'), ...FORMULA, ...GLITCH]), SKY = new Set(['hall', 'alice', 'deep']), SEALED = new Set(['cube', 'funnel', 'blocks', 'bones', 'grove', 'bonework', 'mansion', 'crystal', 'kaleido', 'foam']), FOLDS = HEAVY.filter(k => k !== 'spherical' && k !== 'portals'), PIECED = [...FOLDS, 'portals', 'spiral', 'ramp', 'prisms', 'penrose'], FACED = new Set(['stand', 'city', 'planet', 'tunnel', 'fair', 'hall', 'nave']), DOORED = new Set(['city', 'tunnel', 'hall', 'fair', 'mirrors']);
/* the settings of the worlds made after a formula, and the worlds each is for */
const FORMS = { glhow: GLITCH, glsize: GLITCH, glpace: GLITCH, fmdepth: ['spiral'], fmdish: ['bowl'], fmgap: ['ramp'], fmbubble: ['foam'], fmangle: ['prisms'], fmturn: ['prisms'], fmcopy: ['prisms'], fmstep: ['penrose'], fmwaves: ['singing'], fmwaves2: ['singing'], fmhigh: ['singing'], fmpace: ['foam', 'prisms', 'singing'], mzcells: ['maze'], mzhigh: ['maze'], cbside: ['cubemaze'], cbhigh: ['cubemaze'], mztwist: ['maze', 'cubemaze'] };
/* the most telling one of each world, in three steps, for the simple bar */
const FORMKEY = { ...Object.fromEntries(GLITCH.map(k => [k, ['glhow', 'Broken', [[.6, 'quite a bit'], [1, 'completely'], [.3, 'a little']]]])), spiral: ['fmdepth', 'Shape', [[.5, 'funnel'], [0, 'flat'], [-.5, 'mountain']]], bowl: ['fmdish', 'Shape', [[1, 'bowl'], [0, 'flat'], [-.8, 'dome']]], ramp: ['fmgap', 'Room between the turns', [[12, 'normal'], [16, 'a lot'], [9.5, 'little']]], foam: ['fmbubble', 'Bubbles', [[.97, 'touching'], [.86, 'loose'], [.74, 'small']]], prisms: ['fmangle', 'Crystals', [[62, 'open'], [100, 'hanging'], [20, 'closed']]], penrose: ['fmstep', 'Steps between the tiles', [[.3, 'low'], [.8, 'high'], [0, 'none']]], singing: ['fmhigh', 'Waves', [[.8, 'normal'], [1.4, 'high'], [.3, 'low']]] };
const formStep = () => { const [k, , L] = FORMKEY[S.place]; let b = 0; L.forEach(([v], i) => { if (Math.abs(S[k] - v) < Math.abs(S[k] - L[b][0])) b = i; }); return b; };
const OFLAND = new Set(['landpick', 'landway', 'landrule', 'landtall', 'landroad', 'landsize', 'landlife', 'landturn', 'landtip', 'landbore']);
const OFPIC = new Set(['rpick', 'rdrop', 'rlies', 'rdepth', 'rsoft', 'rsize', 'rdark', 'rprint', 'rhue', 'rlife']);
/* measured, not guessed: every setting was changed in every world, from many places, and these made no difference there */
const IDLE = { gaze: ['orbit', 'moon', 'portals', 'bones', 'forest', 'canyon', 'temple', 'isles', 'pagodas', 'toys', 'music', 'canvas', 'mosaic', 'grove', 'casas', 'land', 'cats', 'bonework', 'mansion', 'maze', 'cubemaze', 'picture'], movers: ['funnel', 'blocks'], coilMove: ['alice', 'deep'], balls: ['portals'], swirl: ['cubes'], soft: ['wave', 'kaleido', 'mobius'], faces: ['nave'], haze: ['toys'] };
const HOME_ONLY = new Set(['nest', 'morph', 'dive', 'grotto', 'carve', 'under', 'halo', 'ownBg', 'bgc', 'spin', 'fov', 'sunCam', 'vturn', 'bandT', 'totem']), HALLS = new Set(['hturn', 'hbend', 'snakes', 'hflip', 'dolls']);
const visit = (place, id, more = {}) => () => { adopt({ place, morph: false, dive: false, nest: 0, ...more }); kit.toast((place === 'stand' ? 'Back on its stand' : PLACES[place]) + ': ' + kit.param(id).def.label + ' works here'); };
/* ── what is printed behind it ── The backdrops of Cosmos' kind are made of layers, each of which can be left out */
const PRINTS = ['bgMed', 'bgNet', 'bgDust'], PRINTED = ['cosmos', 'sun', 'print'];
const behind = k => k === 'halo' ? S.place === 'stand' && S.bg !== 'plain' && S.halo > 0 : k === 'none' ? !['halo', ...PRINTS].some(behind) && (S.bg === 'plain' || PRINTED.includes(S.bg)) : PRINTS.includes(k) ? PRINTED.includes(S.bg) && S[k] && !(k === 'bgDust' && S.bg === 'print') : S.bg === k;
/* one more or one less. When the last one goes, the backdrop is plain, and the layers are whole again for whoever picks Cosmos next */
function print(k) {
  const all = { bgMed: true, bgNet: true, bgDust: true }, halo = S.halo > 0 ? S.halo : .8, bare = { ...all, bg: 'plain', halo };
  if (k === 'none') return behind(k) ? { ...all, bg: 'cosmos', halo } : bare;
  if (k !== 'halo' && !PRINTS.includes(k)) return S.bg === k ? bare : { bg: k, ...(S.bg === 'plain' || FARSKY[k] ? { halo: 0 } : {}) };
  if (k === 'halo' && !PRINTED.includes(S.bg) && S.bg !== 'plain') return { halo: behind(k) ? 0 : halo };
  const on = Object.fromEntries(['halo', ...PRINTS].map(q => [q, behind(q) !== (q === k)])); if (!Object.values(on).some(Boolean)) return bare;
  return { ...on, halo: on.halo ? halo : S.place === 'stand' ? 0 : S.halo, bg: PRINTED.includes(S.bg) && !(k === 'bgDust' && S.bg === 'print') ? S.bg : 'cosmos' };
}
/* whoever cleared the space behind metal or glass wants it to stay that way when the rest changes */
const cleared = p => p.mat !== 'none' && (p.bg === 'plain' || !p.halo || PRINTS.some(k => !p[k])), spared = (p, v) => cleared(p) ? { ...v, bg: p.bg, halo: p.halo } : v;
/* settings that only shape something else: when they work, what they wait for, and what brings it */
const some1 = (k, name, n) => [() => S[k] > 0, name, () => ({ [k]: n })], WAITS = {
  words: [() => S.host === 'word', 'Your words', () => ({ host: 'word', place: S.place === 'mirrors' ? 'mirrors' : 'stand', morph: false, dive: false })],
  laceK: some1('lace', 'Openwork', .7), ringR: some1('rings', 'Rings', 2), bandT: some1('bands', 'Giant ribbons', 2), coilSize: some1('coils', 'Scrolls', 4), curl: some1('coils', 'Scrolls', 4),
  nestK: some1('nest', 'Copies of itself', 2), curlS: some1('paisley', 'Flowing curls', 1), inkW: some1('ink', 'Ink outline', .9),
  glassOn: some1('glass', 'Cut glass', 1), glassCut: some1('glass', 'Cut glass', 1), glassThru: some1('glass', 'Cut glass', 1), swirlC: some1('swirl', 'Light ribbons', .6), swirlW: some1('swirl', 'Light ribbons', .6),
  lensN: [() => S.lens === 'kaleido', 'Kaleidoscope', () => ({ lens: 'kaleido', s3d: 'off' })], lensTwist: [() => S.lens === 'droste', 'Spiral without end', () => ({ lens: 'droste', s3d: 'off' })], lensFold: [() => S.lens === 'fold', 'Fractal mirror', () => ({ lens: 'fold', s3d: 'off' })], lensSpin: [() => S.lens !== 'none', 'Seen through', () => ({ lens: 'kaleido', s3d: 'off' })],
  matCol: [() => S.mat !== 'none' && !S.mono, 'Made of', () => ({ mat: 'metal', mono: false })], matArt: [() => S.mat !== 'none' && !S.mono, 'Made of', () => ({ mat: 'metal', mono: false })], polish: [() => S.mat !== 'none' && !S.mono, 'Made of', () => ({ mat: 'metal', mono: false })], matTint: [() => S.mat !== 'none' && !S.mono && S.matCol === 'one', 'All the same', () => ({ mat: S.mat === 'none' ? 'metal' : S.mat, mono: false, matCol: 'one' })],
  ...Object.fromEntries(['fwkind', 'fwC', 'fwsize', 'fwhigh'].map(k => [k, some1('fworks', 'Fireworks', .7)])),
  ...Object.fromEntries(['beatevery', 'beatbig'].map(k => [k, [() => S.beatcam !== 'none', 'Camera moves on the beat', () => ({ beatcam: 'mix' })]])),
  bleed: [() => S.mono, 'Ink drawing', () => ({ mono: true })], wamt: [() => S.weather !== 'none', 'Weather', () => ({ weather: 'snow', water: 0 })], bgc: [() => S.ownBg, 'Own color', () => ({ ownBg: true })], bgAmt: [() => S.bg !== 'plain', 'A backdrop', () => ({ bg: 'cosmos' })], skyMove: [() => S.bg !== 'plain', 'A backdrop', () => ({ bg: 'cosmos' })],
  fireC: [() => S.flames > 0 || burning() || S.who === 'astro' && S.tview !== 'eyes' && S.place !== 'stand' || ['foundry', 'orbit', 'moon'].includes(S.place), 'Flames', () => ({ flames: .8 })],
  ...Object.fromEntries(['s3deep', 's3pop', 's3swap'].map(k => [k, [() => S.s3d !== 'off', '3D', () => ({ s3d: 'anaglyph', lens: 'none' })]])), s3size: [() => paired(S.s3d), 'A pair', () => ({ s3d: 'cross', lens: 'none', s3size: pairSize('cross') })] };
/* is there a sky in sight, for fireworks? */
const ROOFED = new Set(['toys', 'cubemaze', 'rooms', 'library', 'nave', 'mirrors', 'tunnel', 'disco', 'whirl']), skyOver = q => !(SKY.has(q.place) || SEALED.has(q.place) || ROOFED.has(q.place) || q.place === 'mirrorcube' && q.modside !== 'out' || q.place === 'picture' && q.rlies === 'round' || q.water > 0 || q.place === 'stand' && (q.dive || q.carve && !q.nest));
function lacking(id) {
  if (!kit || !S.place) return null; const at = S.place, stand = at === 'stand', go = (place, tag, tip) => ({ tag: tag + ' ›', short: ({ 'On its stand': 'Stand', 'In a world': 'World', 'Under a sky': 'Sky', 'Your picture': 'Picture' }[tag] || tag) + ' ›', tip: tip || 'only works ' + (place === 'stand' ? 'for the object on its stand' : 'in: ' + PLACES[place]) + '. Click to go there', run: visit(place, id) });
  if (!stand && at !== 'mirrors' && ((FOLLOWS.includes(id) || id === 'coilMove') && !GROWN.has(at) || (id === 'patch' || id === 'hostTile') && !['city', 'planet', 'tunnel', 'fair'].includes(at))) return go('stand', 'On its stand', 'there is nothing of that kind in this world. Click to go back to the object on its stand');
  if (OFLAND.has(id) && at !== 'land') return go('land', 'Landitory city', 'for the city made of real land. Click to go there'); if (id === 'landrule' && S.landpick === 'mine' && city.own.land.raw) return { tag: 'Set in Landitory ›', tip: 'your own land keeps the heights it was made with. Click to go back to Columbus', run: () => put({ landpick: 'columbus' }) };
  if (OFPIC.has(id) && at !== 'picture') return go('picture', 'Your picture', 'for the world made of your own picture. Click to go there'); if (id === 'rdrop' && !mine.own) return { tag: 'Needs a picture ›', tip: 'there is none of yours yet. Click to choose one', run: pickPicture };
  if (stand && S.carve && !S.dive && !S.nest && (id === 'bg' || id === 'bgAmt' || id === 'skyMove' || id === 'halo' || id === 'ownBg' || id === 'bgc')) return { tag: 'Behind the wall ›', short: 'Wall ›', tip: 'the carved wall hides it. Click to take the wall away', run: () => { adopt({ carve: false }); kit.toast('The carved wall is gone'); } };
  if (stand && S.under && (id === 'plinth' || id === 'base')) return { tag: 'City below ›', short: 'City ›', tip: 'the city hangs in its place. Click to put the stand back', run: () => { adopt({ under: false }); kit.toast('Back on its stand'); } };
  if (id === 'follow' && !GROWN.has(at)) return go('city', 'In the city', 'for worlds with buildings. Click to go to the city');
  if (['host', 'load', 'lace', 'laceK'].includes(id) && !stand && at !== 'mirrors') return id === 'load' ? { tag: 'On its stand ›', tip: 'for the object on its stand. Click to choose a file', run: () => fileIn.click() } : go('stand', 'On its stand');
  if (IDLE[id] && IDLE[id].includes(at)) return go('city', 'City', 'makes no difference in this world. Click to go to the city');
  if (id === 'dance' && at === 'disco') return go('city', 'City', 'everybody dances here already. Click to go to the city');
  if ((id === 'bg' || id === 'skyMove' || id === 'bgAmt' || PRINTS.includes(id)) && (at === 'toys' || at === 'mirrorcube' && S.modside !== 'out')) return go('city', 'Under a sky', 'needs open sky. Click to go to the city');
  if (FORMS[id] && !FORMS[id].includes(at)) return go(FORMS[id][0], PLACES[FORMS[id][0]]); if (id === 'frshape' && at !== 'deep') return go('deep', 'Fractal world', 'only works in: Fractal world. Click to go there'); if (HOME_ONLY.has(id) && !stand) return go('stand', 'On its stand'); if (['fold', 'fspeed', 'ftwist'].includes(id) && !FOLDS.includes(at) || id === 'fpieces' && !PIECED.includes(at) || (id === 'fway' || id === 'frise') && at !== 'folding') return go('folding', 'Folding city'); if (id === 'modside' && at !== 'mirrorcube' || id === 'ftwist' && at === 'mirrorcube' && S.modside !== 'out') return at === 'mirrorcube' ? { tag: 'Outside ›', tip: 'turns the cubes you see from the outside. Click to go outside', run: () => put({ modside: 'out' }) } : go('mirrorcube', 'Mirror cube', 'only works in: Mirror cube. Click to go there'); if (['sphamt', 'sphexp', 'sphinv', 'sphball', 'sphmove'].includes(id) && at !== 'spherical') return go('spherical', 'Inside-out city', 'only works in: Inside-out city. Click to go there'); if (id.startsWith('mod') && !['modulus', 'mirrorcube'].includes(at)) return go('modulus', 'Modulus city', 'for Modulus city and the Mirror cube. Click to go to Modulus city'); if (id === 'ftwist' && at === 'modulus') return go('folding', 'Folding city'); if (id === 'fwide' && at !== 'kaleido') return go('kaleido', 'Kaleidoscope city', 'only works in: Kaleidoscope city. Click to go there'); if (HALLS.has(id) && at !== 'hall') return go('hall', 'Apartments'); if (id === 'inside' && at !== 'planet') return go('planet', 'Tiny planet'); if (id === 'curl2' && at !== 'city') return go('city', 'City');
  if ((id === 'tspeed' || id === 'tfov' || id === 'trip' || id === 'tview' || id === 'who' || id === 'tstart' || id === 'newcity') && stand) return go('city', stand ? 'In a world' : 'City', 'for traveling. Click to go to the city');
  if (id === 'who' && S.tview === 'eyes') return { tag: 'Not in sight ›', tip: 'you see through your own eyes. Click to see yourself from behind', run: () => put({ tview: 'behind' }) };
  if (id === 'doors' && !DOORED.has(at)) return go('city', 'City', 'there are none here. Click to go to the city');
  if ((id === 'weather' || id === 'wamt') && !OPEN.has(at) || (id === 'bg' || id === 'skyMove' || id === 'bgAmt' || PRINTS.includes(id)) && (SKY.has(at) || SEALED.has(at) || at === 'picture' && S.rlies === 'round') || (id === 'sunA' || id === 'sunE') && ['cube', 'nave', 'disco', 'funnel', 'blocks', 'kaleido', 'blossom', 'shards', 'mobius', 'cubes', 'wave', 'mirrorcube'].includes(at) || id === 'flat' && at === 'disco') return go('city', 'Under a sky', 'needs open sky. Click to go to the city');
  if (id === 'fworks' && !skyOver(S)) return go('casas', 'Under a sky', 'needs open sky. Click to go to a town under one');
  if (id === 'giants' && !TALL.has(at)) return go('city', 'Open places', 'giants need open space. Click to go to the city'); if (id === 'faces' && !FACED.has(at)) return go('city', 'City', 'there are none in this world. Click to go to the city');
  if (PRINTS.includes(id) && !(id === 'bgDust' ? ['cosmos', 'sun'] : PRINTED).includes(S.bg)) return { tag: 'Cosmos ›', tip: 'part of the Cosmos backdrop. Click to switch to it', run: () => adopt({ bg: 'cosmos' }) };
  if ((id === 'echo' || id === 'doors') && lite()) return { tag: 'Not in Light mode ›', tip: 'left out while Light mode is on. Click to show everything', run: () => { kit.set('lite', 'full'); kit.commit(); kit.toast('Light mode is off'); } };
  if (id === 'balls' && !stand && at !== 'mirrors' && at !== 'clouds' && !(GROWN.has(at) && at !== 'alice')) return go('stairs', 'Staircase', at === 'marbles' ? 'the marbles here roll by themselves. This is for worlds with stairs. Click to go to the endless staircase' : 'there are no stairs of that kind here. Click to go to the endless staircase');
  if (id === 'flames' && at === 'paper') return go('city', 'City', 'paper and fire do not mix: there are no lamps here. Click to go to the city');
  if (id === 'fire' && (S.host !== 'dragon' || !stand)) return { tag: 'Needs the dragon ›', short: 'Dragon ›', tip: 'only the dragon can do that. Click to bring it', run: () => breathe(true) };
  if (id === 'vrsize' && !vrOk) return { tag: 'Needs VR ›', tip: 'for a headset, and none was found', run: () => goVR() };
  if ((id === 'zup' || id === 'mturn') && at === 'land') return go('stand', 'On its stand', 'for the model on its stand. Here it is Turn the land. Click to go back to the stand');
  if ((id === 'zup' || id === 'mturn') && !imported) return { tag: 'Needs a model ›', tip: 'for your own 3D model. Click to load one', run: () => fileIn.click() };
  if (id === 'songdrop' && !ear.song || id === 'hush' && !ear.song && !ear.kind) return { tag: 'Needs a song ›', tip: 'there is no song yet. Click to pick one', run: () => songIn.click() };
  if ((id === 'beat' || HEARD.includes(id)) && !ear.kind) return { tag: 'Needs music ›', tip: ear.song ? 'nothing is playing. Click to play your song' : 'nothing is playing. Click to pick a song', run: () => ear.song ? playSong() : songIn.click() };
  if (id === 'beatcam' && !ear.kind) return { tag: 'Needs music ›', tip: ear.song ? 'nothing is playing. Click to play your song' : 'nothing is playing. Click to pick a song', run: () => ear.song ? playSong() : songIn.click() };
  if (id === 'keysbeat' && !ear.song) return { tag: 'Needs a song ›', tip: 'there is no song yet. Click to pick one', run: () => songIn.click() };
  if (id === 'songAt' && ear.kind !== 'file') return { tag: 'Needs a song ›', tip: ear.song ? 'your song is stopped. Click to play it' : 'no song is playing. Click to pick one', run: () => ear.song ? playSong() : songIn.click() };
  const w = WAITS[id]; if (w && !w[0]()) return { tag: w[1] + ' ›', tip: 'waits for: ' + w[1] + '. Click to switch that on', run: () => adopt(w[2]()) };
  if (id === 'deal' && !S.iris) return { tag: 'Needs Iris ›', tip: 'for a palette made from an Iris gradient. Click to pick one', run: () => iris('irisPick') };
  return null;
}
/* down is another way in every room of the fractal world, so nobody can walk there: the list of ways to travel leaves it out */
for (const e of ['pointerdown', 'focusin']) document.addEventListener(e, ev => { const l = ev.target; if (l && l.tagName === 'SELECT') for (const x of l.options) if (x.textContent === 'Walk') x.hidden = x.disabled = S.place === 'deep'; }, true);
const MOVING = new Set(['fmpace', 'glpace', 'flow', 'skyMove', 'smear', 'slip', 'echo', 'gaze', 'movers', 'coilMove', 'speed', 'tspeed', 'breathe', 'living', 'dance', 'shades', 'giants', 'swirl', 'fire', 'flames', 'balls', 'faces', 'dial', 'lensSpin', 'morph', 'dive', 'nest', 'weather', 'wamt', 'water', 'fworks']);
/* the city rolls up over the traveler and hides the sky: for fireworks it lies flat */
const unrolled = () => S.place === 'city' && S.curl2 > .15 ? { curl2: 0 } : {};
function edited(id, v, was, usual) {
  if (['modangle', 'modx', 'mody', 'modshiftx', 'modshifty'].includes(id)) stayBy({ ...S, [id]: was });
  const o = {}, want = (k, now) => { if (S[k] !== now) o[k] = now; }, stand = S.place === 'stand', off = v === 0 || v === false || v === 'none' || v === null;
  if ((id === 'place' || id === 'trip') && S.place === 'deep' && S.trip === 'walk') want('trip', 'fly');
  if (id === 'host' || id === 'words') { if (id === 'words') want('host', 'word'); if (!stand && S.place !== 'mirrors' && v !== 'mesh') want('place', 'stand'); if (!stand || id === 'words') { want('morph', false); want('dive', false); } }
  if (FOLLOWS.includes(id) && GROWN.has(S.place) && !usual) want('follow', true);
  if (id !== 'host' && id !== 'words' && !off && (!usual || MOVING.has(id) && typeof v !== 'number')) {
    if (id === 'zup' || id === 'mturn') want('host', 'mesh');
    const some = (k, n) => { if (!(S[k] > 0)) o[k] = n; };
    if (id === 'ringR') some('rings', 2); if (id === 'bandT' && v) some('bands', 2); if (id === 'stairW') some('stairs', 2); if (id === 'coilSize' || id === 'curl' || id === 'coilMove') some('coils', 4); if (id === 'inkW') some('ink', .9); if (id === 'movers' || id === 'dance' || id === 'shades' || id === 'giants') some('people', 1); if (id === 'sunA' || id === 'sunE' || id === 'soft') some('key', 1);
    if (id === 'lensN') want('lens', 'kaleido'); if (id === 'lensTwist') want('lens', 'droste'); if (id === 'lensFold') want('lens', 'fold'); if (id === 'lensSpin' && S.lens === 'none') o.lens = 'kaleido';
    if (id === 'nestK') some('nest', 2); if (id === 'nest' || id === 'nestK' || id === 'morph' || id === 'dive') { want('place', 'stand'); for (const k of ['morph', 'dive']) if (k !== id) want(k, false); if (id === 'morph' || id === 'dive') want('nest', 0); }
    /* a lens folds the picture, and then the two eyes no longer fit together */
    if (id === 's3d') { want('lens', 'none'); if (paired(v)) want('s3size', pairSize(v)); } if (['lens', 'lensN', 'lensTwist', 'lensFold', 'lensSpin'].includes(id)) want('s3d', 'off');
    if (['s3deep', 's3pop', 's3swap'].includes(id) && S.s3d === 'off') o.s3d = 'anaglyph'; if (id === 's3size' && !paired(S.s3d)) o.s3d = 'cross';
    if (['matCol', 'matTint', 'matArt', 'polish'].includes(id)) { if (S.mat === 'none') o.mat = 'metal'; want('mono', false); } if (id === 'matTint') want('matCol', 'one'); if (id === 'mat') { want('mono', false); if (S.glass > 0 && S.glassOn === 'all') o.glass = 0; }
    if (id === 'curlS') some('paisley', 1); if (id === 'balls' && stand) some('stairs', 2); if (id === 'carve') { want('place', 'stand'); want('dive', false); want('nest', 0); if (!S.under) want('plinth', false); } if (id === 'under') { want('place', 'stand'); want('dive', false); want('nest', 0); } if (id === 'grotto' && v) { want('place', 'stand'); want('dive', false); want('nest', 0); } if (id === 'laceK') some('lace', .7); if (id === 'fireC' && !WAITS.fireC[0]()) some('flames', .8); if (id === 'fire') { want('host', 'dragon'); want('place', 'stand'); want('morph', false); want('dive', false); want('nest', 0); if (!(S.fire > 0) || S.host !== 'dragon') sideways(); } if (id === 'lace' || id === 'laceK') want('place', 'stand'); if (id === 'swirlC' || id === 'swirlW') some('swirl', .6); if (id === 'glassOn' || id === 'glassCut' || id === 'glassThru') some('glass', 1); if (id.startsWith('glass')) { want('mono', false); if (S.glassOn === 'all') want('mat', 'none'); }
    if (id === 'bleed') want('mono', true); if (id === 'vivid') want('mono', false); if (id === 'bgc') want('ownBg', true); if (id === 'halo' && S.bg === 'print' || (id === 'halo' || id === 'bgAmt' || id === 'skyMove') && S.bg === 'plain') o.bg = 'cosmos';
    if (id === 'fworks' && !(was > 0)) { want('water', 0); Object.assign(o, unrolled()); } if (['fwkind', 'fwC', 'fwsize', 'fwhigh'].includes(id)) some('fworks', .7);
    if (id === 'wamt') { if (S.weather === 'none') o.weather = 'snow'; } if (id === 'weather' || id === 'wamt') { want('water', 0); if (stand) { want('dive', false); want('nest', 0); } }
    if (MOVING.has(id)) want('motion', true);
  }
  const L = Object.keys(o); if (!L.length) return; for (const k of L) kit.set(k, o[k]);
  /* say what came along, but not the things that had to make way */
  const on = L.filter(k => o[k] !== false && o[k] !== 0 && o[k] !== 'none' && o[k] !== 'off' && k !== 's3size'), name = k => k === 'motion' ? 'motion' : k === 'place' ? 'back on its stand' : k === 'follow' ? 'buildings follow these settings' : (d => d.options ? d.options.find(x => String(x.value) === String(o[k])).label : d.label)(kit.param(k).def); if (on.length) kit.toast('Also on now: ' + on.map(name).join(', ')); else if (id === 'fworks' && o.curl2 === 0) kit.toast('The city lies flat now, so that you can see the sky');
}
const defs = ids => Object.fromEntries(sections.filter(s => ids.includes(s.id)).flatMap(s => s.params).filter(q => q.id && !q.run && !['confirm', 'host', 'words', 'seed', 'zup', 'mturn'].includes(q.id)).map(q => [q.id, q.value]));
const GROW0 = defs(['hostSec', 'growth', 'structure']), LOOK0 = defs(['color', 'light', 'back', 'finish', 'mind', 'world', 'modulus', 'spherical', 'formula', 'maze', 'mypic']); for (const k of ['trip', 'tview', 'who', 'tspeed', 'tfov', 'beat', 'gaze', 'dial', 'skyMove']) delete LOOK0[k]; delete GROW0.words;
const LOOKS = [
  ['Clockwork city', { place: 'clockwork', seed: 3, palette: 'lapis', vivid: .6, fold: .8, motion: true, tfov: 88 }, { at: 38 }],
  ['Clockwork by night', { place: 'clockwork', seed: 6, palette: 'bronze', vivid: .7, night: .7, fold: 1, fpieces: '2', motion: true, tfov: 88 }, { at: 32 }],
  ['Slicing city', { place: 'slicing', seed: 3, palette: 'lapis', vivid: .6, fold: .8, motion: true, tfov: 88 }, { at: 38 }],
  ['Sliced thin', { place: 'slicing', seed: 7, palette: 'carnival', vivid: .6, fold: 1, fpieces: '2', ftwist: .5, motion: true, tfov: 88 }, { at: 32 }],
  ['Portal rings', { place: 'portals', seed: 3, palette: 'lapis', vivid: .6, motion: true, tfov: 88 }, { at: 15 }],
  ['Portals at night', { place: 'portals', seed: 5, palette: 'bronze', vivid: .7, night: .7, motion: true, tfov: 88 }, { at: 14 }],
  ['Möbius street', { place: 'mobius', seed: 3, palette: 'lapis', vivid: .6, fold: .8, motion: true, tfov: 88 }, { at: 16 }],
  ['Three twists', { place: 'mobius', seed: 8, palette: 'garden', vivid: .6, fold: 1, fpieces: '2', ftwist: .4, motion: true, tfov: 88 }, { at: 36 }],
  ['Cube city', { place: 'cubes', seed: 3, palette: 'lapis', vivid: .6, fold: .8, motion: true, tfov: 88 }, { at: 56 }],
  ['Cubes at dusk', { place: 'cubes', seed: 9, palette: 'bronze', vivid: .6, night: .5, bg: 'evening', fold: 1, fpieces: '2', motion: true, tfov: 88 }, { at: 20 }],
  ['City wave', { place: 'wave', seed: 3, palette: 'lapis', vivid: .6, fold: .8, motion: true, tfov: 88 }, { at: 66 }],
  ['Breaking wave', { place: 'wave', seed: 7, palette: 'garden', vivid: .6, fold: 1, ftwist: .4, motion: true, tfov: 88 }, { at: 48 }],
  ['Mirror blossom', { place: 'blossom', seed: 3, palette: 'lapis', vivid: .6, fold: .7, motion: true, tfov: 88 }, { at: 6 }],
  ['Modulus city', { place: 'modulus', seed: 3, palette: 'lapis', vivid: .7, motion: true, tfov: 84 }, { at: 44 }],
  ['Modulus squares', { place: 'modulus', seed: 8, palette: 'garden', vivid: .7, modangle: 45, fpieces: '2', modspeed1: 0, motion: true, tfov: 84 }, { at: 104 }],
  ['Inside-out city', { place: 'spherical', seed: 3, palette: 'lapis', vivid: .7, motion: true, tfov: 86 }, { at: 4 }],
  ['Upside-down balls', { place: 'spherical', seed: 7, palette: 'carnival', vivid: .7, sphinv: 1, sphball: 1.3, motion: true, tfov: 88 }, { at: 52 }],
  ['Endless spiral', { place: 'spiral', seed: 3, palette: 'lapis', vivid: .7, motion: true, tfov: 86 }, { at: 4 }],
  ['Carnival spiral', { place: 'spiral', seed: 5, palette: 'carnival', vivid: .7, fpieces: '2', motion: true, tfov: 92 }, { at: 22 }],
  ['Edge of infinity', { place: 'bowl', seed: 3, palette: 'lapis', vivid: .7, motion: true, tfov: 88 }, { at: 4 }],
  ['Infinity by night', { place: 'bowl', seed: 5, palette: 'carnival', vivid: .7, night: .6, motion: true, tfov: 92 }, { at: 31 }],
  ['Spiral ramps', { place: 'ramp', seed: 5, palette: 'garden', vivid: .7, fpieces: '2', motion: true, tfov: 92 }, { at: 26 }],
  ['Bubble cathedral', { place: 'foam', seed: 5, palette: 'coral', vivid: .7, motion: true, tfov: 92 }, { at: 24 }],
  ['Bubbles by night', { place: 'foam', seed: 5, palette: 'garden', vivid: .7, fmbubble: .8, night: .6, motion: true, tfov: 86 }, { at: 8 }],
  ['Crystal winter', { place: 'prisms', seed: 5, palette: 'winter', vivid: .7, fmangle: 100, motion: true, tfov: 92 }, { at: 33 }],
  ['Crystals by night', { place: 'prisms', seed: 8, palette: 'carnival', vivid: .7, night: .7, fpieces: '2', fmturn: -40, motion: true, tfov: 86 }, { at: 12 }],
  ['Never-repeating city', { place: 'penrose', seed: 3, palette: 'lapis', vivid: .7, motion: true, tfov: 86 }, { at: 24 }],
  ['Singing ground', { place: 'singing', seed: 5, palette: 'carnival', vivid: .7, fmwaves: 4, fmwaves2: 2.4, fmhigh: 1.1, motion: true, tfov: 86 }, { at: 12 }],
  ['Inside the mirror cube', { place: 'mirrorcube', seed: 3, palette: 'lapis', vivid: .7, motion: true, tfov: 92 }, { at: 12 }],
  ['Mirror cubes', { place: 'mirrorcube', seed: 5, palette: 'carnival', vivid: .7, modside: 'out', modangle: 45, fold: .8, motion: true, tfov: 84 }, { at: 40 }],
  ['Blossom by night', { place: 'blossom', seed: 8, palette: 'carnival', vivid: .7, night: .7, fold: 1, fpieces: '2', ftwist: .4, motion: true, tfov: 86 }, { at: 20 }],
  ['Shard world', { place: 'shards', seed: 3, palette: 'lapis', vivid: .6, fold: .8, motion: true, tfov: 88 }, { at: 11 }],
  ['Broken mirror', { place: 'shards', seed: 5, palette: 'carnival', vivid: .6, fold: 1, fpieces: '0', motion: true, tfov: 88 }, { at: 14 }],
  ['Corkscrew street', { place: 'folding', seed: 5, palette: 'garden', vivid: .6, fold: .8, fway: 'waves', ftwist: .8, motion: true, tfov: 88 }, { at: 10 }],
  ['Kaleidoscope city', { place: 'kaleido', seed: 3, palette: 'lapis', vivid: .7, motion: true, tfov: 88 }, { at: 6 }],
  ['Kaleidoscope at night', { place: 'kaleido', seed: 8, palette: 'bronze', vivid: .8, night: .7, fold: .9, motion: true, tfov: 92 }, { at: 20 }],
  ['Folding city', { place: 'folding', seed: 3, palette: 'lapis', vivid: .6, fold: 1, motion: true, tfov: 88 }, { at: 6 }],
  ['Folding at dusk', { place: 'folding', seed: 9, palette: 'bronze', vivid: .5, night: .6, bg: 'evening', fold: 1, motion: true, tfov: 88 }, { at: 14 }],
  ['Jewel box', { host: 'head', seed: 1204, palette: 'carnival', carve: true, vivid: .8, bold: .5, plinth: false, rings: 0, halo: 0, density: .6, stairs: 1, ribs: 1, motion: true }, { t: 4 }],
  ['Message in a bottle', { host: 'bottle', seed: 1208, palette: 'coral', carve: true, vivid: .8, globes: 1.2, plinth: false, rings: 0, halo: 0, density: .5, motion: true }, { t: 4 }],
  ['Bottled city', { host: 'bottle', seed: 31, palette: 'lapis', vivid: 1, density: .8, globes: .8, rings: 1, bg: 'evening', motion: true }, { t: 4 }],
  ['City below the whirlpool', { host: 'swirl', seed: 7, palette: 'lapis', under: true, vivid: 1, bg: 'clouds', halo: 0, density: .35, rings: 0, motion: true }, { t: 4 }],
  ['Smooth and round', { host: 'head', seed: 1204, palette: 'garden', bold: 1, vivid: 1, density: .5, rings: 0, stairs: 1, ribs: 0, skulls: 0, motion: true }, { t: 4 }],
  ['Wire globes', { host: 'orb', seed: 908, palette: 'verdigris', globes: 2.4, density: .45, rings: 1, ribs: 0, skulls: 0, vivid: .6, motion: true }, { t: 4 }],
  ['Space walk', { place: 'orbit', seed: 3, palette: 'lapis', vivid: .5, bg: 'space', bgAmt: 1, motion: true, tfov: 82 }, { at: 2.5 }],
  ['Rockets and ringed planets', { place: 'orbit', seed: 9, palette: 'carnival', vivid: .5, bg: 'space', bgAmt: 1, motion: true, tfov: 80 }, { at: 11 }],
  ['Moon base', { place: 'moon', seed: 3, palette: 'lapis', vivid: .5, bg: 'space', bgAmt: 1, motion: true, tfov: 80 }, { at: 2 }],
  ['Night shift on the moon', { place: 'moon', seed: 8, palette: 'ember', night: .6, bg: 'space', bgAmt: 1, motion: true, tfov: 82 }, { at: 15 }],
  ['Adrift among galaxies', { host: 'orb', seed: 77, palette: 'bronze', vivid: .5, bg: 'space', bgAmt: 1, halo: 0, plinth: false, rings: 2, motion: true }, { t: 4 }],
  ['Cube room', { place: 'cube', seed: 3, palette: 'carnival', vivid: .8, motion: true, tfov: 84 }, { at: 2 }],
  ['Toy block city', { place: 'toys', seed: 3, palette: 'carnival', vivid: 1, motion: true, tfov: 70 }, { at: 4 }],
  ['Blocks in winter', { place: 'toys', seed: 12, palette: 'winter', vivid: .7, motion: true, tfov: 78 }, { at: 22 }],
  ['Temple of light', { place: 'temple', seed: 3, palette: 'lapis', vivid: .5, motion: true, tfov: 82 }, { at: .5 }],
  ['Temple at night', { place: 'temple', seed: 5, palette: 'bronze', night: .7, motion: true, tfov: 84 }, { at: 15 }],
  ['Honeycomb islands', { place: 'isles', seed: 3, palette: 'lapis', vivid: .5, motion: true, tfov: 82 }, { at: 2.5 }],
  ['Honeycomb at dusk', { place: 'isles', seed: 7, palette: 'bronze', motion: true, tfov: 84 }, { at: 3 }],
  ['Mosaic park', { place: 'mosaic', seed: 3, palette: 'mosaic', bg: 'evening', vivid: .7, motion: true, tfov: 84 }, { at: .5 }],
  ['Terrace of tiles', { place: 'mosaic', seed: 4, palette: 'carnival', bg: 'clouds', vivid: .8, motion: true, tfov: 84 }, { at: 6.5 }],
  ['Forest cathedral', { place: 'grove', seed: 3, palette: 'mosaic', vivid: .7, motion: true, tfov: 88 }, { at: 1 }],
  ['Night among the pillars', { place: 'grove', seed: 4, palette: 'lapis', night: .7, vivid: .7, motion: true, tfov: 88 }, { at: 4 }],
  ['Landitory city', { place: 'land', seed: 3, palette: 'carnival', vivid: .6, motion: true, tfov: 74 }, { at: 9 }],
  ['Land on edge', { place: 'land', seed: 3, landtip: 90, palette: 'carnival', vivid: .6, motion: true, tfov: 74 }, { at: 32 }],
  ['Turned counties', { place: 'land', landpick: 'pittsburgh', landway: 'both', landrule: 'hills', seed: 8, palette: 'garden', vivid: .6, motion: true, tfov: 74 }, { at: 24 }],
  ['Living houses', { place: 'casas', seed: 3, palette: 'mosaic', bg: 'evening', vivid: .7, motion: true, tfov: 86 }, { at: .5 }],
  ['Sleeping dragons', { place: 'casas', seed: 4, palette: 'mosaic', bg: 'evening', night: .8, vivid: .7, motion: true, tfov: 86 }, { at: 27 }],
  ['Cat kingdom', { place: 'cats', seed: 3, palette: 'catseye', bg: 'aurora', ink: .55, vivid: .7, motion: true, tfov: 84 }, { at: 7.6 }],
  ['Cats by night', { place: 'cats', seed: 3, palette: 'catseye', bg: 'evening', night: .75, ink: .5, vivid: .7, motion: true, tfov: 86 }, { at: 24 }],
  ['Lost in the maze', { place: 'maze', seed: 3, palette: 'mosaic', bg: 'evening', vivid: .7, motion: true, tfov: 84 }, { at: 6 }],
  ['Maze by night', { place: 'maze', seed: 4, palette: 'lapis', bg: 'cosmos', night: .7, vivid: .7, mzcells: 17, motion: true, tfov: 84 }, { at: 114 }],
  ['Garden of low walls', { place: 'maze', seed: 5, palette: 'carnival', bg: 'clouds', mzhigh: .3, vivid: .8, motion: true, tfov: 84 }, { at: 62 }],
  ['Maze on every wall', { place: 'cubemaze', seed: 3, palette: 'carnival', vivid: .7, motion: true, tfov: 88 }, { at: 9 }],
  ['Cube maze at night', { place: 'cubemaze', seed: 5, palette: 'lapis', bg: 'cosmos', night: .8, vivid: .7, motion: true, tfov: 88 }, { at: 20 }],
  ['Painted music', { place: 'canvas', seed: 3, palette: 'studio', bg: 'plain', vivid: .7, motion: true, tfov: 82 }, { at: 1 }],
  ['Circles in the dark', { place: 'canvas', seed: 5, palette: 'neon', bg: 'plain', vivid: .6, motion: true, tfov: 82 }, { at: 7 }],
  ['Broken signal', { place: 'signal', seed: 3, palette: 'lapis', vivid: .6, motion: true, tfov: 86 }, { at: 6 }],
  ['No signal tonight', { place: 'signal', seed: 8, palette: 'bronze', vivid: .8, night: .8, glhow: 1, glsize: .7, motion: true, tfov: 88 }, { at: 31 }],
  ['Copy and paste', { place: 'copies', seed: 3, palette: 'carnival', vivid: .6, glhow: .8, motion: true, tfov: 88 }, { at: 12 }],
  ['Stuck on paste', { place: 'copies', seed: 9, palette: 'garden', vivid: .6, glhow: 1, motion: true, tfov: 90 }, { at: 40 }],
  ['Corrupted city', { place: 'corrupt', seed: 3, palette: 'lapis', vivid: .7, glhow: .8, motion: true, tfov: 86 }, { at: 1 }],
  ['Corrupted by night', { place: 'corrupt', seed: 6, palette: 'carnival', vivid: .8, night: .8, glhow: 1, motion: true, tfov: 88 }, { at: 2 }],
  ['Melting pixels', { place: 'pixels', seed: 3, palette: 'garden', vivid: .7, glhow: .7, motion: true, tfov: 84 }, { at: 8 }],
  ['Big soft pixels', { place: 'pixels', seed: 7, palette: 'coral', vivid: .7, glhow: 1, glsize: 1.6, motion: true, tfov: 86 }, { at: 22 }],
  ['Missing pieces', { place: 'missing', seed: 3, palette: 'lapis', vivid: .7, bg: 'space', motion: true, tfov: 86 }, { at: 8 }],
  ['Still loading', { place: 'missing', seed: 8, palette: 'carnival', vivid: .8, night: .7, bg: 'space', glhow: 1, motion: true, tfov: 88 }, { at: 30 }],
  ['Haunted mansion', { place: 'mansion', seed: 3, palette: 'mansion', vivid: .6, motion: true, tfov: 84 }, { at: 2 }],
  ['The fire is still burning', { place: 'mansion', seed: 4, palette: 'mansion', night: .4, vivid: .6, motion: true, tfov: 86 }, { at: 16.6 }],
  ['Bone and steel', { place: 'bonework', seed: 3, palette: 'bronze', vivid: .7, motion: true, tfov: 84 }, { at: 2 }],
  ['The machine is dreaming', { place: 'bonework', seed: 4, palette: 'verdigris', night: .5, vivid: .7, motion: true, tfov: 84 }, { at: 9 }],
  ['Piano road', { place: 'music', seed: 3, palette: 'carnival', vivid: .8, motion: true, tfov: 82 }, { at: 1 }],
  ['Night concert', { place: 'music', seed: 4, palette: 'bronze', night: .75, bg: 'evening', motion: true, tfov: 82 }, { at: 11 }],
  ['Floating pagodas', { place: 'pagodas', seed: 3, palette: 'lapis', vivid: .5, motion: true, tfov: 82 }, { at: 4 }],
  ['Lanterns in the sky', { place: 'pagodas', seed: 6, palette: 'bronze', night: .8, bg: 'evening', motion: true, tfov: 80 }, { at: 15 }],
  ['Fire-breathing dragon', { host: 'dragon', seed: 43, palette: 'lapis', fire: 1, night: .45, density: .55, stairs: 1, ribs: 1, rings: 0, coils: 3, motion: true }, { t: 4 }],
  ['Whirlpool city', { place: 'whirl', seed: 3, palette: 'lapis', bg: 'evening', motion: true, tfov: 78 }, { at: 13 }],
  ['Streets without end', { place: 'whirl', seed: 5, palette: 'garden', bg: 'evening', motion: true, tfov: 78 }, { at: 44 }],
  ['Crystal vortex', { place: 'crystal', seed: 3, palette: 'lapis', motion: true, tfov: 80 }, { at: 5 }],
  ['Stairway of glass', { place: 'crystal', seed: 3, palette: 'coral', glass: .8, glassOn: 'all', motion: true, tfov: 80 }, { at: 20 }],
  ['Out of the grotto', { host: 'head', seed: 1204, palette: 'coral', grotto: true, bg: 'evening', halo: 0, density: .7, rings: 0 }, { t: 4 }],
  ['Flowing curls', { host: 'head', seed: 1204, palette: 'lapis', paisley: 1, density: .45, rings: 0, stairs: 1, ribs: 1 }],
  ['Lace lantern', { host: 'orb', seed: 908, palette: 'bronze', lace: .8, glow: 1, night: .5, density: .4, rings: 1, stairs: 1, ribs: 0, skulls: 0 }],
  ['Basket of light', { host: 'eye', seed: 77, palette: 'verdigris', lace: .8, laceK: 'woven', glow: .9, night: .4, density: .4, rings: 0, stairs: 1, ribs: 0, skulls: 0 }],
  ['Serpent king', { host: 'torso', seed: 31, palette: 'carnival', serpents: 4, rings: 0, stairs: 1, ribs: 0, density: .6, motion: true }, { t: 4 }],
  ['Teeth and feelers', { host: 'orb', seed: 12, palette: 'coral', maws: 1, density: .35, stairs: 1, rings: 0, ribs: 0, skulls: 0, motion: true }, { t: 6 }],
  ['Web of stars', { host: 'mask', seed: 45, palette: 'lapis', bg: 'web', halo: 0, bgAmt: 1, density: .6, rings: 1, pearls: .6 }],
  ['Strings of pearls', { host: 'orb', seed: 908, palette: 'garden', pearls: 1, bare: .25, density: .22, rings: 1, stairs: 1, ribs: 0, skulls: 1, bg: 'evening' }],
  ['A thousand visitors', { host: 'tower', seed: 31, palette: 'coral', crowds: 1, people: 2, rings: 0, ribs: 0, density: .5, bg: 'evening', motion: true }, { t: 5 }],
  ['Marbled paper', { host: 'skull', seed: 512, palette: 'garden', marble: 1, density: .4, rings: 1, stairs: 1, ribs: 0 }],
  ['Crystal knot', { host: 'knot', seed: 35, palette: 'lapis', density: .2, rings: 0, coils: 3, stairs: 1, ribs: 0, skulls: 0, glass: 1, swirl: .6, night: .3, motion: true }, { t: 5 }],
  ['Ice cube', { host: 'tesseract', seed: 33, palette: 'winter', density: .2, rings: 0, coils: 0, stairs: 1, ribs: 0, skulls: 0, glass: 1, glassOn: 'all', ink: .35, swirl: .5, swirlC: 'ice', night: .6, bg: 'vortex', motion: true }, { t: 9 }],
  ['Golden orbit', { host: 'orb', seed: 908, palette: 'bronze', density: .6, rings: 1, stairs: 2, swirl: .9, swirlC: 'gold', night: .6, motion: true }, { t: 12 }],
  ['Ribbons over the city', { place: 'city', seed: 3, palette: 'lapis', swirl: .9, night: .6, motion: true, tfov: 78 }, { at: 44, t: 5 }],
  ['Over your picture', { place: 'picture', seed: 3, motion: true, tfov: 78 }, { at: 12 }],
  ['Between the pictures', { place: 'picture', rlies: 'round', seed: 3, motion: true, tfov: 88, glow: .35 }, { at: 9 }],
  ['Falling into the light', { place: 'funnel', seed: 3, palette: 'lapis', motion: true, tfov: 82 }, { at: 2 }],
  ['Winding road', { place: 'canyon', seed: 3, palette: 'carnival', motion: true, tfov: 80 }, { at: 21 }],
  ['Mushroom forest', { place: 'forest', seed: 3, palette: 'garden', motion: true, tfov: 80 }, { at: 16 }],
  ['The great wave', { place: 'clouds', seed: 4, palette: 'coral', bg: 'clouds', motion: true, tfov: 80 }, { at: 8 }],
  ['City under a head', { place: 'clouds', seed: 3, palette: 'lapis', motion: true, tfov: 80 }, { at: 6 }],
  ['Halls of coral', { place: 'bones', seed: 3, palette: 'coral', motion: true, tfov: 82 }, { at: 9 }],
  ['Falling blocks', { place: 'blocks', seed: 3, palette: 'coral', motion: true, tfov: 82 }, { at: 13 }],
  ['Mushrooms by night', { place: 'forest', seed: 11, palette: 'coral', night: .8, motion: true, tfov: 80 }, { at: 5 }],
  ['Light inside', { host: 'head', seed: 1204, palette: 'lapis', glow: 1, bg: 'vortex', rings: 1 }],
  ['Mirrored totem', { host: 'mask', seed: 42, palette: 'carnival', totem: true, glow: .45, rings: 1, stairs: 2, coils: 6 }],
  ['Wrapped in words', { host: 'head', seed: 1204, palette: 'lapis', bands: 3, bandT: 'DELIRIUM', rings: 0, density: .9 }],
  ['Ape king', { host: 'ape', seed: 41, palette: 'garden', density: .9, stairs: 3, rings: 1, bg: 'clouds' }],
  ['Winged mask', { host: 'mask', seed: 45, palette: 'coral', density: .75, stairs: 1, ribs: 1, rings: 1, hangs: 1.5 }],
  ['Dragon', { host: 'dragon', seed: 43, palette: 'verdigris', density: .7, stairs: 1, ribs: 1, rings: 0, coils: 6, balloons: 4 }],
  ['Tower in the clouds', { host: 'helter', seed: 44, palette: 'coral', density: .6, stairs: 1, ribs: 0, rings: 0, balloons: 8, bg: 'clouds', people: 1.8, coils: 2 }],
  ['Mushroom head', { host: 'head', seed: 1207, palette: 'garden', shrooms: 3, plants: 2, density: .5, gizmos: .3, fractals: .3, spirals: .3, rings: 0, skulls: 1 }],
  ['Hung with ornaments', { host: 'torso', seed: 31, palette: 'winter', hangs: 3, bands: 1, rings: 1, density: .8, night: .4 }],
  ['Lapis head', { host: 'head', seed: 1204, palette: 'lapis' }],
  ['In your own words', { host: 'word', seed: 1204, palette: 'lapis' }, { t: 4 }],
  ['First snow', { place: 'city', seed: 21, palette: 'winter', weather: 'snow', wamt: .65, motion: true, tfov: 70 }, { at: 26 }],
  ['Rain after dark', { place: 'city', seed: 3, palette: 'lapis', weather: 'rain', wamt: .8, night: .6, motion: true, tfov: 70, curl2: .4 }, { at: 40 }],
  ['Lost in the fog', { place: 'city', seed: 12, palette: 'verdigris', weather: 'fog', wamt: .7, motion: true, tfov: 68, curl2: .5 }, { at: 48 }],
  ['New Year\u2019s Eve', { host: 'word', words: 'HAPPY', seed: 5, palette: 'lapis', fworks: .9, night: .4, bg: 'plain', fov: 30, motion: true }, { t: 4 }],
  ['Fireworks over the city', { place: 'city', seed: 3, palette: 'lapis', curl2: 0, fworks: 1, night: .6, bg: 'evening', motion: true, tfov: 80 }, { at: 30 }],
  ['Autumn tower', { host: 'tower', seed: 31, palette: 'bronze', weather: 'leaves', wamt: .8, stairs: 4, people: 1.6, rings: 1, density: .8, motion: true }, { t: 5 }],
  ['Giant at the tower', { host: 'tower', seed: 31, palette: 'coral', stairs: 4, giants: 1, shades: .8, motion: true }, { t: 14 }],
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
  ['Tiny planet', { place: 'planet', seed: 3, palette: 'lapis', motion: true, tfov: 80 }, { at: 34 }],
  ['World inside out', { place: 'planet', seed: 12, palette: 'coral', inside: true, motion: true, tfov: 96 }, { at: 34 }],
  ['Endless staircase', { place: 'stairs', seed: 3, palette: 'lapis', motion: true, tfov: 76 }, { at: 44 }],
  ['Up and up again', { place: 'stairs', seed: 8, palette: 'carnival', motion: true, tfov: 78, echo: .5 }, { at: 9 }],
  ['Alice hallway', { place: 'alice', seed: 3, palette: 'garden', motion: true, tfov: 78 }, { at: 2.7 }],
  ['The table is laid', { place: 'alice', seed: 5, palette: 'lapis', motion: true, tfov: 74 }, { at: 11.6 }],
  ['Every wall a floor', { place: 'rooms', seed: 3, palette: 'lapis', motion: true, tfov: 82 }, { at: 7 }],
  ['Falling through rooms', { place: 'rooms', seed: 12, palette: 'coral', motion: true, tfov: 90, echo: .4 }, { at: 12.4 }],
  ['Library without end', { place: 'library', seed: 3, palette: 'lapis', motion: true, tfov: 82 }, { at: 0 }],
  ['Down the shaft', { place: 'library', seed: 9, palette: 'bronze', motion: true, tfov: 88, night: .5 }, { at: 3.1 }],
  ['Marble run', { place: 'marbles', seed: 3, palette: 'carnival', motion: true, tfov: 82 }, { at: 5.5 }],
  ['Quicksilver run', { place: 'marbles', seed: 6, palette: 'lapis', motion: true, tfov: 78 }, { at: 14 }],
  ['Balls without end', { place: 'stairs', seed: 5, palette: 'lapis', balls: 1, motion: true }, { at: 6 }],
  ['Mind your step', { host: 'head', seed: 11, palette: 'carnival', balls: 1, stairs: 5, stairW: 1.5, escher: .8, motion: true }, { t: 4, view: [1.6, .06, .55, 0, 0] }],
  ['Heart of the foundry', { place: 'foundry', seed: 3, palette: 'ember', motion: true, tfov: 80 }, { at: 4 }],
  ['The furnace is hungry', { place: 'foundry', seed: 5, palette: 'lapis', motion: true, tfov: 74 }, { at: 11 }],
  ['Neon foundry', { place: 'foundry', seed: 8, palette: 'neon', fireC: 'neon', motion: true, tfov: 82 }, { at: 21 }],
  ['City of torches', { place: 'city', seed: 4, palette: 'lapis', flames: 1, night: .4, motion: true }, { at: 50 }],
  ['Ring of fire', { host: 'skull', seed: 21, palette: 'ember', flames: 1, night: .5, motion: true }, { t: 4 }],
  ['Inside the clock', { place: 'works', seed: 3, palette: 'lapis', motion: true, tfov: 80 }, { at: 13 }],
  ['Brass and pendulums', { place: 'works', seed: 3, palette: 'bronze', motion: true, tfov: 78, sheen: 1 }, { at: 25 }],
  ['Pop-up city', { place: 'paper', seed: 3, palette: 'lapis', motion: true, tfov: 76 }, { at: 24 }],
  ['Paper streets', { place: 'paper', seed: 14, palette: 'coral', motion: true, tfov: 78 }, { at: 40 }],
  ['Windows in bloom', { place: 'nave', seed: 3, palette: 'lapis', motion: true, tfov: 80 }, { at: 8 }],
  ['Glass at midnight', { place: 'nave', seed: 6, palette: 'carnival', motion: true, tfov: 84, night: .8 }, { at: 5 }],
  ['Mirror ball', { place: 'disco', seed: 3, palette: 'carnival', motion: true, tfov: 82 }, { at: 4.6 }],
  ['Upside-down disco', { place: 'disco', seed: 8, palette: 'lapis', slip: .5, motion: true, tfov: 88 }, { at: 12 }],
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
  ['Menger sponge', { place: 'deep', seed: 5, palette: 'lapis', frshape: 'sponge', vivid: .7, motion: true, tfov: 88 }, { at: 3.3 }],
  ['Bubble caves', { place: 'deep', seed: 9, palette: 'carnival', frshape: 'round', vivid: .7, motion: true, tfov: 88 }, { at: 2.35 }],
  ['Corkscrew', { place: 'deep', seed: 14, palette: 'carnival', frshape: 'spiral', vivid: .7, motion: true, tfov: 86 }, { at: 3.3 }],
  ['Snowflake doors', { place: 'deep', seed: 4, palette: 'paper', frshape: 'flakes', motion: true, tfov: 86 }, { at: 2.35 }],
  ['Pyramids in pyramids', { place: 'deep', seed: 7, palette: 'coral', frshape: 'pyramids', vivid: .6, motion: true, tfov: 88 }, { at: 3.3 }],
  ['Down the rabbit hole', { place: 'deep', seed: 23, palette: 'carnival', fracpat: 1, bg: 'fractal', motion: true, tfov: 88 }, { at: 4.4 }],
  ['Paper boxes', { place: 'deep', seed: 40, palette: 'coral', mono: true, bleed: .3, motion: true, tfov: 80 }, { at: 3.3 }],
  ['Dancing on the stairs', { host: 'gateway', seed: 32, palette: 'carnival', dance: true, escher: 1, stairs: 5, stairW: 1.15, people: 3, movers: 1, rings: 1, ribs: 1, density: .75, coils: 2, motion: true }, { t: 6 }],
  ['Echo machine', { host: 'tower', seed: 31, palette: 'bronze', echo: .9, stairs: 5, people: 3, rings: 4, movers: 1, density: .8, motion: true }, { t: 6 }],
  ['Ghosts in the street', { place: 'city', seed: 3, palette: 'garden', echo: 1, night: 1, movers: 1, motion: true, tfov: 70 }, { at: 40 }],
  ['Hall of faces', { place: 'hall', seed: 3, palette: 'carnival', faces: 1, motion: true, tfov: 80, hturn: .3, hbend: .3 }, { at: 4.4, turn: .3 }],
  ['Circle of masks', { host: 'eye', seed: 77, palette: 'coral', faces: .8, motion: true }, { t: 6 }],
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
].filter(l => !l[1].place || PLACES[l[1].place]);
const presets = LOOKS.map(([name, v]) => look(name, v));

const shelfBtn = Object.assign(document.createElement('button'), { type: 'button', hidden: true }); document.body.append(shelfBtn);
if (window.SnickerShelf) window.SnickerShelf.mount({ app: 'Delirium', button: shelfBtn, onModel: fromShelf, getImage: () => { const f = Math.min(2, 2048 / Math.max(cv.width, cv.height)); return shot(Math.round(cv.width * f), Math.round(cv.height * f), 24); } });

/* ── Simple · My setup · Full: which settings are on show. Nothing here changes a value ── */
/* ── looks as plain values, for the bar on the picture ── */
const LOOKIDS = ['host', 'words', 'seed', ...Object.keys(GROW0), ...Object.keys(LOOK0)];
const lookNow = () => Object.fromEntries(LOOKIDS.map(k => [k, S[k]]));
/* the colors in use: one of ours, or made from a gradient out of Iris */
/* colors that drift: `shade` is where they were when the clock read 0, so that a change of speed never makes them jump */
const FLOW = 12; let shade = 0, flowed = 0; const palOf = q => q.flow > 0 ? drifting(q, shade + time * q.flow / FLOW, PALETTES) : q.iris ? paletteOf(q.iris, q.deal) : PALETTES[q.palette];
const adopt = v => explicit(k => { k.setAll(v); })(kit);
const surprise = () => {
  const hosts = Object.keys(HOSTS); if (imported) hosts.push('mesh');
  return spared(S, { ...lookNow(), ...GROW0, seed: newSeed(), host: any(hosts), palette: any(Object.keys(PALETTES)), iris: null, deal: 0, density: .7 + Math.random() * .8, depth: Math.random(), size: .8 + Math.random() * .4, gears: .5 + Math.random(), pipes: .4 + Math.random() * 1.4, skulls: Math.floor(Math.random() * 8), ribs: 1 + Math.floor(Math.random() * 5), stairs: 1 + Math.floor(Math.random() * 4), rings: Math.floor(Math.random() * 5), coils: Math.floor(Math.random() * 8), coilSize: .8 + Math.random() * .7, fractals: Math.random() * 2.2, spirals: Math.random() * 2.2, escher: Math.random() < .15 ? 0 : .3 + Math.random() * .7, patch: 1 + Math.random() * 1.2, fracpat: Math.random(), bg: any(['cosmos', 'cosmos', 'cosmos', 'fractal', 'vortex', 'clouds', 'web', 'evening', 'evening', ...Object.keys(FARSKY)]), paisley: Math.random() < .25 ? .5 + Math.random() * .5 : 0, marble: Math.random() < .12 ? .4 + Math.random() * .6 : 0, lace: Math.random() < .12 ? .5 + Math.random() * .5 : 0, laceK: any(Object.keys(LACES)), serpents: Math.random() < .2 ? 1 + Math.floor(Math.random() * 3) : 0, maws: Math.random() < .15 ? .3 + Math.random() * .6 : 0, pearls: Math.random() < .15 ? .4 + Math.random() * .6 : 0, crowds: Math.random() < .12 ? .4 + Math.random() * .5 : 0, glow: Math.random() < .3 ? .3 + Math.random() * .6 : 0, shrooms: Math.random() < .3 ? .5 + Math.random() * 1.5 : 0, plants: Math.random() < .3 ? .5 + Math.random() * 1.5 : 0, hangs: Math.random() < .3 ? .5 + Math.random() * 1.5 : 0, bands: Math.random() < .2 ? 1 + Math.floor(Math.random() * 3) : 0, balloons: Math.random() < .25 ? 2 + Math.floor(Math.random() * 5) : 0, totem: Math.random() < .12, eyes: Math.floor(Math.random() * 26), melt: Math.random() < .25 ? Math.random() * .6 : 0, breathe: Math.random() < .3 ? Math.random() * .8 : 0, smear: Math.random() < .12 ? .3 + Math.random() * .5 : 0, echo: Math.random() < .15 ? .4 + Math.random() * .5 : 0, faces: 0, fire: Math.random() < .5 ? .6 + Math.random() * .4 : 0, flames: Math.random() < .12 ? .5 + Math.random() * .5 : 0, living: Math.random() < .5 ? .2 + Math.random() * .6 : 0 });
};
/* how far a variation may wander: wide enough to differ, never so far that the form is lost */
const RANGE = { density: [.5, 1.6], depth: [0, 1], size: [.75, 1.35], gears: [.2, 1.9], pipes: [.2, 2], greeble: [.3, 2], skulls: [0, 10, 1], ribs: [0, 5, 1], stairs: [0, 5, 1], coils: [0, 9, 1], coilSize: [.7, 1.7], curl: [.8, 1.6], escher: [0, 1], chains: [0, 2.2], rings: [0, 5, 1], ringR: [.85, 1.25], spheres: [.3, 2], people: [.3, 2], gizmos: [.2, 2], fractals: [.2, 2.4], spirals: [.2, 2.4], critters: [.2, 2], shrooms: [0, 2], plants: [0, 2], hangs: [0, 2], patch: [.6, 3], hostTile: [2, 6], eyes: [0, 30, 1], curl2: [.3, 1], bare: [.6, 1.4], poly: [.5, 1], tile: [.7, 1.8], fracpat: [0, 1], relief: [.4, 2], flat: [.2, .8], sheen: [.1, 1.2], inkW: [.8, 1.8], sunE: [25, 70], halo: [.2, 1] };
function breed(p, s) {
  const v = { ...p }, same = p.place !== 'stand' && p.follow; for (const [k, [lo, hi, st]] of Object.entries(RANGE)) if (Math.random() < .3 + s * .4) v[k] = nudge(v[k], lo, hi, st || .01, s);
  for (const k of ['melt', 'breathe', 'living', 'glow']) if (p[k] > 0 || Math.random() < s * .35) v[k] = nudge(p[k], 0, k === 'melt' ? .7 : 1, .01, s);
  if (Math.random() < .25 + s * .5) v.seed = newSeed(); if (Math.random() < s * .8) if (p.iris) v.deal = Math.floor(Math.random() * 12); else v.palette = any(Object.keys(PALETTES).filter(k => k !== p.palette)); if (Math.random() < s * .2) v.bg = any(['cosmos', 'sun', 'print', 'fractal', 'vortex', 'clouds', 'web', 'evening', 'space', ...Object.keys(FARSKY)]); if (same) for (const k of FOLLOWS) v[k] = p[k]; return spared(p, v);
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
    const b = await new Promise((ok, no) => c.toBlob(x => x ? ok(x) : no(new Error('the picture is too big for this browser')), 'image/png')); saveBlob(b, 'Delirium' + tag3() + '.png'); kit.toast('Saved ' + z.w + ' × ' + z.h + (again ? ', the size this device has room for' : '')); }
  catch (e) { kit.toast('Saving did not work: ' + e.message); }
}
const saveStrip = strip(['Save picture', savePicture], ['Save video', () => film('mp4', filmSize())], ['Perfect loop', () => filmLoop('mp4', filmSize())], ['Poster', () => makePoster()], ['Photo', () => makePhoto()], ['Copy link', () => shareLink()], ['Cancel']);
const TALL = new Set(['stand', 'city', 'planet', 'tunnel', 'fair']), kindOf = p => (['hall', 'fair', 'deep'].includes(p) || city.own[p]) ? p : 'open', away = () => S.place !== 'stand', put = v => explicit(k => { k.setAll(v); })(kit);
const SPACE = new Set(['orbit', 'moon']), goTo = place => put({ place, ...(place === 'deep' && S.trip === 'walk' ? { trip: 'fly' } : {}), ...(place === 'canvas' && S.bg === 'cosmos' ? { bg: 'plain' } : S.place === 'canvas' && place !== 'canvas' && S.bg === 'plain' ? { bg: 'cosmos' } : {}), ...(SPACE.has(place) && S.bg === 'cosmos' ? { bg: 'space' } : SPACE.has(S.place) && !SPACE.has(place) && S.bg === 'space' ? { bg: 'cosmos' } : {}), ...(place !== 'stand' ? { motion: true, morph: false, dive: false, nest: 0 } : {}) });
const flip = (id, v) => () => put({ [id]: S[id] > 0 ? 0 : v, motion: true }), lens = v => () => put({ lens: S.lens === v ? 'none' : v, s3d: 'off', motion: true });
/* key: [name, press, is it on, picture settings for tools/thumbs.mjs] */
const burning = () => S.fire > 0 && S.host === 'dragon' && S.place === 'stand', sideways = () => view(-.52, .06, { zoom: .86, px: .26 });
const breathe = on => { put(on ? { host: 'dragon', place: 'stand', morph: false, dive: false, nest: 0, fire: S.fire > 0 ? S.fire : .8, motion: true } : { fire: 0 }); if (on) sideways(); };
const TRIPS = {
  balls: ['Rolling mirror balls', () => { put({ balls: S.balls > 0 ? 0 : .8, motion: true, ...(S.balls > 0 || S.stairs > 0 ? {} : { stairs: 2 }) }); if (S.balls > 0 && lacking('balls')) kit.toast('They roll down stairs. Try the Endless staircase, the City, or the object on its stand'); }, () => S.balls > 0],
  flames: ['Flames everywhere', () => { put({ flames: S.flames > 0 ? 0 : .8, motion: true }); if (S.flames > 0 && S.place === 'paper') kit.toast('Paper and fire do not mix. Look for the flames in any other world, or on the stand'); }, () => S.flames > 0], fire: ['Dragon fire', () => breathe(!burning()), () => burning()], swirl: ['Light ribbons', () => put({ swirl: S.swirl > 0 ? 0 : .7, motion: true }), () => S.swirl > 0], glass: ['Cut glass', () => put({ glass: S.glass > 0 ? 0 : 1, mono: false }), () => S.glass > 0],
  fworks: ['Fireworks', () => { put({ fworks: S.fworks > 0 ? 0 : .7, motion: true, ...(S.fworks > 0 ? {} : { water: 0, ...unrolled() }) }); if (S.fworks > 0 && !skyOver(S)) kit.toast('Fireworks need open sky. Look for them in a town, or behind the object on its stand'); }, () => S.fworks > 0],
  glow: ['Glow from within', () => put({ glow: S.glow > 0 ? 0 : .7 }), () => S.glow > 0], melt: ['Melt', flip('melt', .55), () => S.melt > 0], breathe: ['Breathe', flip('breathe', .7), () => S.breathe > 0], smear: ['Smeared time', () => put({ smear: S.smear > 0 ? 0 : .7, dive: false, motion: true }), () => S.smear > 0], echo: ['Echo trails', flip('echo', .7), () => S.echo > 0], faces: ['Faces that follow you', () => { put({ faces: S.faces > 0 ? 0 : .8, motion: true }); if (S.faces > 0 && ['mirrors', 'deep'].includes(S.place)) kit.toast('There are none in this world. Look for them in the city, the apartments or on the stand'); }, () => S.faces > 0], living: ['Living patterns', flip('living', .6), () => S.living > 0], slip: ['Gravity slips', flip('slip', .5), () => S.slip > 0], kaleido: ['Kaleidoscope', lens('kaleido'), () => S.lens === 'kaleido'], droste: ['Endless spiral', lens('droste'), () => S.lens === 'droste'],
  frame: ['Picture in a picture', () => { if (S.lens !== 'frame') time = 0; lens('frame')(); }, () => S.lens === 'frame'], fold: ['Fractal mirror', lens('fold'), () => S.lens === 'fold'], nest: ['Grows itself', () => put({ nest: S.nest ? 0 : 2, morph: false, dive: false, place: 'stand', motion: true }), () => S.nest > 0],
  morph: ['Shape-shift', () => put({ morph: !S.morph, nest: 0, dive: false, place: 'stand', motion: true }), () => S.morph], dive: ['Endless zoom', () => put({ dive: !S.dive, nest: 0, morph: false, place: 'stand', motion: true }), () => S.dive], dance: ['Everybody dances', () => put({ dance: !S.dance, motion: true }), () => S.dance], shades: ['Shadows come alive', flip('shades', .8), () => S.shades > 0],
  giants: ['Growing giants', () => { put({ giants: S.giants > 0 ? 0 : .6, motion: true }); if (S.giants > 0 && !TALL.has(S.place)) kit.toast('There is no room for them in here. Look for them in the city, on the tiny planet, at the carnival or on the stand'); }, () => S.giants > 0]
};
const none = () => { ear.stop(); put({ dial: 0, echo: 0, faces: 0, smear: 0, melt: 0, breathe: 0, living: 0, slip: 0, lens: 'none', morph: false, dive: false, nest: 0, dance: false, shades: 0, giants: 0, glow: 0, swirl: 0, fire: 0, flames: 0, balls: 0, glass: 0, fworks: 0 }); };
/* Iris is the gradient workshop beside this app; its library is shared by all of them (shared/gradients.js on the site) */
const iris = async k => {
  const G = window.SnickerGradients; if (!G) { kit.toast('Iris cannot be reached right now'); return; }
  try {
    if (k === 'irisSave') { const P = palOf(S), name = 'Delirium ' + P.name; if (G.list().some(r => r.name === name)) { kit.toast(name + ' is in your Iris library already'); return; } G.saveLut(name, [0, 5, 6, 7, 8, 9, 10, 15, 16, 17, 18, 19, 11].map(i => [1, 3, 5].map(j => parseInt(P.cols[i].slice(j, j + 2), 16))), ['Delirium']); kit.toast('Saved in your Iris library: ' + name); return; }
    const r = k === 'irisPick' ? await G.pick({ title: 'Colors from Iris' }) : await G.random(); if (!r) return; const name = String(r.name || 'Gradient').replace(/_/g, ' ').slice(0, 80);
    adopt({ iris: { name, stops: G.stops(r, 24).map(s => [+(+s.t).toFixed(4), String(s.c).toLowerCase()]) }, deal: 0 }); kit.toast(name + (r.collection ? ', from ' + r.collection : ''));
  } catch (e) { kit.toast('Iris did not answer: ' + e.message); }
};
/* what the object can wear besides: one tap on, one tap off */
const SKIES3 = { heaven: 'fractal', webbed: 'web', evening: 'evening', galaxies: 'space' }, DRESS = { lace: ['Openwork', .7], serpents: ['Serpents', 3], maws: ['Mouths and feelers', .7], pearls: ['Pearls', .7], crowds: ['Great crowds', .8], globes: ['Wire globes and bottles', 1.2], bold: ['Big, smooth shapes', .8], under: ['A city hangs below', true], carve: ['Carved wall all round', true], grotto: ['Seen from a grotto', true] }, WHOLE2 = new Set(['grotto', 'carve', 'under']);
const dress = k => { const on = S[k] ? (WHOLE2.has(k) ? false : 0) : DRESS[k][1]; put({ [k]: on, ...(on ? { ...(S.place === 'mirrors' && k !== 'lace' && !WHOLE2.has(k) ? {} : { place: 'stand' }), ...(WHOLE2.has(k) ? { dive: false, nest: 0 } : {}), ...(k === 'carve' && !S.under ? { plinth: false } : {}) } : k === 'carve' ? { plinth: true } : {}) }); };
/* what of the music moves it most: how much the low, the middle and the high notes count */
const HEARD = ['earlow', 'earmid', 'earhigh'], HEAR = { all: ['Everything', [1, 1, 1]], low: ['Bass and drums', [1.6, .3, .3]], mid: ['Voices and melody', [.3, 1.6, .3]], high: ['Cymbals and high notes', [.3, .3, 1.6]] }, hearing = k => Object.fromEntries(HEARD.map((q, i) => [q, HEAR[k][1][i]]));
/* a song goes into a video when it plays or is paused; one that is stopped stays out of it */
const songChips = () => [['songstart', 'From its beginning', () => ear.kind === 'file' && S.songAt === 'start'], ['songnow', 'From where it is now', () => ear.kind === 'file' && S.songAt === 'now'], ['songout', 'Leave it out', () => ear.kind !== 'file']].map(([key, name, on]) => ({ key, name, on, chip: true, show: () => !!ear.song }));
/* the box with all the controls, once for the panel on the picture and once for Full */
const playerApp = { ear, busy: () => { if (rec) kit.toast('The music waits until the video is done'); return !!rec; }, play: () => playSong(), pick: () => songIn.click(), mic: () => listen(() => ear.mic()), forget: () => forgetSong(), loud: v => { ear.volume(v); note(VOLKEY, v === 1 ? '' : String(v)); }, again: on => { ear.again(on); note(ONCEKEY, on ? '' : '1'); } }, player = new Player(playerApp, true);
ear.gain = () => HEARD.map(k => S[k]); { const v = parseFloat(memo(VOLKEY, '1')); ear.loud = v >= 0 && v <= 1 ? v : 1; ear.loop = memo(ONCEKEY) !== '1'; }
ear.changed = () => { player.sync(); if (kit && kit.syncNeeds) kit.syncNeeds(); if (pic.panel.isOpen && ['music', 'video', 'trips'].includes(pic.panel.tab)) pic.panel.mark(); };
const inVideo = k => { if (rec) return; if (k === 'songout') { if (ear.kind === 'file') ear.stop(); return; } put({ songAt: k === 'songstart' ? 'start' : 'now' }); ear.cueUp(); };
const tabs = [
  { key: 'world', name: 'World', current: () => S.place, pick: k => k.startsWith('j-') ? pic.panel.jump(k.slice(2)) : k.startsWith('n-') ? put({ frshape: k.slice(2) }) : k.startsWith('v-') ? put({ tview: k.slice(2) }) : k.startsWith('me-') ? put({ who: k.slice(3) }) : k.startsWith('w-') ? put({ weather: S.weather === k.slice(2) ? 'none' : k.slice(2), motion: true, ...(S.place === 'stand' ? { dive: false, nest: 0 } : {}) }) : k === 'inside' ? put({ inside: !S.inside }) : k === 'night' || k === 'water' ? put({ [k]: S[k] > 0 ? 0 : 1, ...(k === 'water' ? { motion: true } : {}) }) : k === 'newcity' ? put({ seed: newSeed() }) : k === 'tour' ? tourOn() : ['glide', 'fly', 'walk'].includes(k) ? (put({ trip: k, motion: true }), howTo()) : k === 'landnext' ? put({ landpick: (L => L[(L.indexOf(S.landpick) + 1) % L.length])(Object.keys(PICKS).filter(k => k !== 'mine' || city.own.land.raw)) }) : k.startsWith('lw-') ? put({ landway: k.slice(3) }) : k === 'rpick' ? pickPicture() : k.startsWith('r-') ? put({ rlies: k.slice(2) }) : k === 'foldway' ? put({ fway: { over: 'turns', turns: 'waves', waves: 'over' }[S.fway], motion: true }) : k === 'foldpieces' ? put({ fpieces: String((+S.fpieces + 1) % 3), motion: true }) : k === 'modcut' ? (w => { put({ modangle: S.modangle < 25 ? 30 : S.modangle < 40 ? 45 : S.modangle < 55 ? 60 : 20 }); stayBy(w); })({ ...S }) : k === 'sphsize' ? put({ sphamt: S.sphamt < .8 ? 1 : S.sphamt < 1.2 ? 1.35 : .6 }) : k === 'mzcells' ? put({ mzcells: S.mzcells < 10 ? 11 : S.mzcells < 15 ? 17 : 8 }) : k === 'mzhigh' ? put({ mzhigh: S.mzhigh < .5 ? .7 : S.mzhigh < .9 ? 1.1 : .3 }) : k === 'cbside' ? put({ cbside: S.cbside < 4.5 ? 5 : S.cbside < 6.5 ? 7 : 4 }) : k === 'mztwist' ? put({ mztwist: S.mztwist < .4 ? .6 : S.mztwist < .8 ? 1 : .2 }) : k === 'sphshape' ? put({ sphexp: S.sphexp < 1.8 ? 2 : S.sphexp < 2.5 ? 3 : 1.5 }) : k === 'sphinv' ? put({ sphinv: S.sphinv >= .5 ? 0 : 1 }) : k === 'modout' ? put({ modside: S.modside === 'out' ? 'in' : 'out' }) : k === 'foldtwist' ? put({ ftwist: S.ftwist ? 0 : .6, motion: true }) : k === 'formkey' ? (([id, , L]) => put({ [id]: L[(formStep() + 1) % L.length][0] }))(FORMKEY[S.place]) : k === 'foldmore' ? put({ fold: S.fold >= .9 ? .3 : S.fold >= .45 ? 1 : .6 }) : k === 'rmore' ? put({ rdepth: S.rdepth >= 2 ? .5 : S.rdepth >= 1 ? 2 : 1 }) : (goTo(k), k === 'picture' && !mine.own && pickPicture()),
    groups: () => [['Jump to', [...GROUPED.slice(1).map(([name]) => ({ key: 'j-' + name, name, chip: true, on: () => false })), { key: 'j-Travel', name: 'Travel, camera and weather', chip: true, on: () => false, gone: () => !away() }]], ...GROUPED.flatMap(([name, l]) => [[name, l.map(key => ({ key, name: PLACES[key], file: 'world-' + key }))], ...(l.includes('deep') ? [['Shape of the rooms', Object.entries(NESTS).map(([k, name]) => ({ key: 'n-' + k, name, chip: true, on: () => S.frshape === k, show: () => S.place === 'deep' }))]] : [])]), ['Landitory city', [{ key: 'landnext', name: 'Land', label: () => 'Land: ' + PICKS[S.landpick].split(',')[0], chip: true, on: () => false }, ...Object.entries(LANDWAYS).map(([k, name]) => ({ key: 'lw-' + k, name, chip: true, on: () => S.landway === k }))].map(x => ({ ...x, show: () => S.place === 'land' }))], ['Your picture', [{ key: 'rpick', name: 'Choose a picture', label: () => mine.own ? 'Choose another picture' : 'Choose a picture', chip: true, on: () => false }, ...Object.entries(LAYS).map(([k, name]) => ({ key: 'r-' + k, name, chip: true, on: () => S.rlies === k })), { key: 'rmore', name: 'Depth', label: () => 'Depth: ' + (S.rdepth >= 2 ? 'deep' : S.rdepth >= 1 ? 'normal' : 'gentle'), chip: true, on: () => false }].map(x => ({ ...x, show: () => S.place === 'picture' }))], ['Travel', [['glide', 'Glide', () => S.place === 'fair' ? 'Ride the coaster' : 'Glide'], ['fly', 'Fly'], ['walk', 'Walk']].map(([key, name, label]) => ({ key, name, label, chip: true, on: () => S.trip === key, show: away, gone: () => key === 'walk' && S.place === 'deep' }))], ['See yourself', Object.entries(VIEWS).map(([k, name]) => ({ key: 'v-' + k, name, chip: true, on: () => S.tview === k, show: away }))], ['You are', Object.entries(WHO).map(([k, name]) => ({ key: 'me-' + k, name, chip: true, on: () => S.who === k, show: () => away() && S.tview !== 'eyes' }))], ['Shape of this world', [{ key: 'formkey', name: 'Shape', label: () => FORMKEY[S.place] ? FORMKEY[S.place][1] + ': ' + FORMKEY[S.place][2][formStep()][1] : 'Shape', chip: true, on: () => false, show: () => !!FORMKEY[S.place], gone: () => !FORMKEY[S.place] }, { key: 'foldpieces', name: 'How many pieces', label: () => ['Few pieces', 'Normal pieces', 'Many pieces'][+S.fpieces], chip: true, on: () => false, show: () => !!FORMKEY[S.place], gone: () => !FORMKEY[S.place] || !PIECED.includes(S.place) }, ...[['mzcells', 'Size of the maze', () => 'Maze: ' + (S.mzcells < 10 ? 'small' : S.mzcells < 15 ? 'normal' : 'big')], ['mzhigh', 'Wall height', () => 'Walls: ' + (S.mzhigh < .5 ? 'low' : S.mzhigh < .9 ? 'normal' : 'high')], ['mztwist', 'How winding it is', () => 'Paths: ' + (S.mztwist < .4 ? 'long and straight' : S.mztwist < .8 ? 'normal' : 'winding')]].map(([key, name, label]) => ({ key, name, label, chip: true, on: () => false, gone: () => S.place !== 'maze' && !(S.place === 'cubemaze' && key === 'mztwist') })), { key: 'cbside', name: 'Size of the cube', label: () => 'Cube: ' + (S.cbside < 4.5 ? 'small' : S.cbside < 6.5 ? 'normal' : 'large'), chip: true, on: () => false, gone: () => S.place !== 'cubemaze' }]], ['Folding', [{ key: 'foldmore', name: 'How much it folds', label: () => 'Folds: ' + (S.fold >= .9 ? 'all the way' : S.fold >= .45 ? 'normal' : S.fold > 0 ? 'a little' : 'not at all'), chip: true, on: () => false, gone: () => !FOLDS.includes(S.place) }, { key: 'foldway', name: 'How the street folds', label: () => FWAYS[S.fway], chip: true, on: () => false, gone: () => S.place !== 'folding', show: () => HEAVY.includes(S.place) }, { key: 'foldpieces', name: 'How many pieces', label: () => ['Few pieces', 'Normal pieces', 'Many pieces'][+S.fpieces], chip: true, on: () => false, show: () => PIECED.includes(S.place), gone: () => !PIECED.includes(S.place) || !!FORMKEY[S.place] }, { key: 'foldtwist', name: 'Twist', chip: true, on: () => S.ftwist !== 0, show: () => HEAVY.includes(S.place), gone: () => !FOLDS.includes(S.place) || S.place === 'modulus' || S.place === 'mirrorcube' && S.modside !== 'out' }, { key: 'modcut', name: 'Angle of the blocks', label: () => 'Blocks: ' + Math.round(S.modangle) + '°', chip: true, on: () => false, gone: () => !['modulus', 'mirrorcube'].includes(S.place) }, { key: 'sphsize', name: 'Size of the rings', label: () => 'Rings: ' + (S.sphamt < .8 ? 'small' : S.sphamt < 1.2 ? 'normal' : 'big'), chip: true, on: () => false, gone: () => S.place !== 'spherical' }, { key: 'sphshape', name: 'Exponent', label: () => 'Exponent: ' + +(S.sphexp ?? 2).toFixed(2), chip: true, on: () => false, gone: () => S.place !== 'spherical' }, { key: 'sphinv', name: 'Inverted', chip: true, on: () => S.sphinv >= .5, gone: () => S.place !== 'spherical' }, { key: 'modout', name: 'See the cube from outside', chip: true, on: () => S.modside === 'out', gone: () => S.place !== 'mirrorcube' }]], ['Somewhere new', [{ key: 'inside', name: 'Turn it inside out', chip: true, on: () => S.inside, show: () => S.place === 'planet', gone: () => S.place !== 'planet' }, { key: 'newcity', name: 'Another one', chip: true, show: () => GRID.includes(S.place) }]], ['Time of day and water', [{ key: 'night', name: 'Night', chip: true, on: () => S.night > 0 }, { key: 'water', name: 'Under water', chip: true, on: () => S.water > 0 }]], ['Weather', Object.entries(WEATHER).filter(([k]) => k !== 'none').map(([k, name]) => ({ key: 'w-' + k, name, chip: true, on: () => S.weather === k, show: () => OPEN.has(S.place) && !(S.water > 0) }))], ['Sit back', [{ key: 'tour', name: 'Auto tour of all the worlds', chip: true }]]] },
  { key: 'trips', name: 'Trips', pick: k => k === 'none' ? none() : k === 'music' ? pic.panel.show('music') : TRIPS[k][1](),
    groups: () => [['Trip dial', [{ slide: { get: () => S.dial, set: v => { if (v > 0 && !S.motion) kit.set('motion', true); kit.set('dial', v); }, done: () => kit.commit(), ends: ['Calm', 'Gone'] } }]], ['Mix as many as you like', Object.entries(TRIPS).map(([key, [name, , on]]) => ({ key, name, on, file: 'trip-' + key }))], ['Move to music', [{ key: 'music', name: 'Music controls', label: () => ear.kind === 'file' ? 'Music: ' + (ear.audio.paused ? 'paused' : 'playing') : ear.kind ? 'Music: listening' : 'Music controls', on: () => ear.on, chip: true }]], ['', [{ key: 'none', name: 'All trips off', chip: true }]]] },
  { key: 'shape', name: 'Shape', current: () => S.host, pick: k => k.startsWith('d-') ? dress(k.slice(2)) : k === 'mesh' && !(imported && S.host !== 'mesh') ? fileIn.click() : adopt({ host: k, ...(S.place === 'mirrors' ? {} : { place: 'stand' }) }),
    groups: () => [['Grow it over your own words', [{ write: { get: () => S.host === 'word' ? S.words : '', set: v => { if (cleaned(v)) { adopt({ host: 'word', words: cleaned(v), morph: false, dive: false, ...(S.place === 'mirrors' ? {} : { place: 'stand' }) }); if (S.place === 'stand') view(.14, .07); } }, max: MOST, hint: 'A name or a short word', go: 'Grow' } }]], ['', Object.entries(HOSTS).map(([key, h]) => ({ key, name: h.label, file: 'shape-' + key }))], ['', [{ key: 'mesh', name: 'Your 3D model', chip: true, on: () => S.host === 'mesh' }]], ['Dress it up', Object.entries(DRESS).map(([k, [name]]) => ({ key: 'd-' + k, name, chip: true, on: () => !!S[k] }))]] },
  { key: 'colors', name: 'Colors', current: () => S.iris ? '' : S.palette, pick: k => k.startsWith('b-') ? put(print(k.slice(2))) : k === 'c-many' ? put({ matCol: 'many' }) : k.startsWith('c-') ? put({ matCol: 'one', matTint: COATS[k.slice(2)][1] }) : k.startsWith('m-') ? put({ mat: k.slice(2), ...(k === 'm-none' ? {} : { mono: false, ...(S.glass > 0 && S.glassOn === 'all' ? { glass: 0 } : {}) }) }) : /^iris/.test(k) ? iris(k) : k === 'flow' ? put({ flow: S.flow > 0 ? 0 : .5, motion: true }) : k === 'deal' ? adopt({ deal: (S.deal + 1) % 12 }) : k === 'vivid' ? put({ vivid: S.vivid > 0 ? 0 : 1, ...(S.vivid > 0 ? {} : { mono: false }) }) : k === 'mono' ? put({ mono: !S.mono }) : k === 'fracpat' ? put({ fracpat: S.fracpat > .9 ? .35 : 1 }) : k === 'curls' ? put({ paisley: S.paisley > 0 ? 0 : 1 }) : k === 'marbled' ? put({ marble: S.marble > 0 ? 0 : 1 }) : SKIES3[k] ? put(print(SKIES3[k])) : k === 'bleed' ? put({ mono: true, bleed: S.mono && S.bleed > 0 ? 0 : .5 }) : adopt({ palette: k, iris: null, deal: 0 }), groups: () => [['Made of', Object.entries(MATTER).map(([k, name]) => ({ key: 'm-' + k, name, chip: true, on: () => S.mat === k && (k === 'none' || !S.mono) }))], ['Its color', [{ key: 'c-many', name: 'Different colors', chip: true, on: () => S.matCol === 'many', show: () => S.mat !== 'none' && !S.mono }, ...Object.entries(COATS).map(([k, [name, c]]) => ({ key: 'c-' + k, name, chip: true, on: () => S.matCol === 'one' && S.matTint === c, show: () => S.mat !== 'none' && !S.mono }))]], ['Artwork behind it', [['b-none', 'None', 'none'], ['b-halo', 'Big wheel', 'halo'], ['b-bgMed', 'Medallions', 'bgMed'], ['b-bgNet', 'Fine pattern', 'bgNet'], ['b-bgDust', 'Stardust', 'bgDust'], ['heaven', 'Fractal sky', 'fractal'], ['b-vortex', 'Woven vortex', 'vortex'], ['b-clouds', 'Clouds & waves', 'clouds'], ['webbed', 'Web of stars', 'web'], ['evening', 'Evening sky with planets', 'evening'], ['galaxies', 'Galaxies & nebulas', 'space'], ...Object.entries(FARSKY).map(([k, n]) => ['b-' + k, n, k])].map(([key, name, k]) => ({ key, name, chip: true, on: () => behind(k), show: () => !lacking('bg') && (k !== 'halo' || S.place === 'stand') }))], ['In motion', [{ key: 'flow', name: 'Colors drift slowly', chip: true, on: () => S.flow > 0 }]], ['Any gradient from Iris', [{ key: 'irisPick', name: 'Pick from Iris', label: () => S.iris ? 'Iris: ' + S.iris.name : 'Pick from Iris', chip: true, on: () => !!S.iris }, { key: 'irisAny', name: 'Random from Iris', chip: true, on: () => false }, { key: 'deal', name: 'Deal the colors again', chip: true, on: () => false, gone: () => !S.iris }, { key: 'irisSave', name: 'Save this palette to Iris', chip: true, on: () => false, gone: () => !!S.iris }]], ['', Object.entries(PALETTES).map(([key, q]) => ({ key, name: q.name, live: true }))], ['Light', [{ key: 'vivid', name: 'Bright and clean', chip: true, on: () => S.vivid > 0 }]], ['Ornament', [{ key: 'fracpat', name: 'Fractals on everything', chip: true, on: () => S.fracpat > .9 }, { key: 'curls', name: 'Flowing curls', chip: true, on: () => S.paisley > 0 }, { key: 'marbled', name: 'Marbled paint', chip: true, on: () => S.marble > 0 }]], ['Pen and ink', [{ key: 'mono', name: 'Ink drawing', chip: true, on: () => S.mono }, { key: 'bleed', name: 'Color bleeds in', chip: true, on: () => S.mono && S.bleed > 0 }]]],
    shown: list => { const me = ++turn; for (const b of list.querySelectorAll('[data-key]')) if (b.querySelector('canvas')) sketch({ ...lookNow(), palette: b.dataset.key, iris: null }, 240, 150, 10, () => me === turn && pic.panel.isOpen && pic.panel.tab === 'colors').then(q => { if (q) b.querySelector('canvas').getContext('2d').drawImage(q, 0, 0); }).catch(console.error); } },
  { key: 'music', name: 'Music', pick: k => k === 'dance' ? TRIPS.dance[1]() : k.startsWith('h-') ? put(hearing(k.slice(2))) : k.startsWith('bc-') ? put({ beatcam: k.slice(3) }) : inVideo(k),
    groups: () => [['', [{ el: player.el }]], ['How strongly it moves', [{ slide: { get: () => S.beat / 2, set: v => kit.set('beat', +(v * 2).toFixed(2)), done: () => kit.commit(), ends: ['Not at all', 'A lot'], show: () => !!ear.kind } }]],
      ['It moves most to', Object.entries(HEAR).map(([k, [name]]) => ({ key: 'h-' + k, name, chip: true, on: () => HEARD.every((q, i) => S[q] === HEAR[k][1][i]), show: () => !!ear.kind }))], ['The camera moves on the beat', Object.entries(BEATCAM).map(([k, name]) => ({ key: 'bc-' + k, name, chip: true, on: () => S.beatcam === k, show: () => !!ear.kind }))], ['Your song in the video', songChips()], ['Goes well with it', [{ key: 'dance', name: 'Everybody dances', chip: true, on: TRIPS.dance[2], show: () => S.place !== 'disco' }]]] },
  { key: 'solid', name: '3D', pick: k => k === 'vr' ? goVR() : k === 'full' ? onlyPicture() : k === 'swap' ? put({ s3swap: !S.s3swap }) : to3d(k === S.s3d ? 'off' : k),
    groups: () => { const c = (key, name, o) => ({ key, name, chip: true, on: () => S.s3d === key, ...o }), on = () => S.s3d !== 'off', full = { get: () => +(S.s3deep / 2.5).toFixed(2), set: v => kit.set('s3deep', +(v * 2.5).toFixed(2)), done: () => kit.commit(), ends: ['Shallow', 'Deep'] };
      return [['Without glasses', [c('cross', 'Cross-eyed'), c('parallel', 'Parallel, or a phone viewer')]], ['With red and cyan glasses', [c('anaglyph', 'Anaglyph')]], ['On a 3D television or projector', [c('hsbs', 'Half side by side')]], ['Depth in 3D', [{ slide: full }]], ['', [c('full', 'Fullscreen: only the picture', { on: () => false }), c('swap', 'Swap left and right', { on: () => S.s3swap, show: on })]], ['With a headset', [c('vr', 'Enter VR (experimental)', { on: () => !!vr })]]]; } },
  { key: 'video', name: 'Video', pick: k => { if (/^\d+$/.test(k)) put({ vlen: +k }); else (({ edit: () => keys.open(), play: playPath, along: () => filmPath('mp4', filmSize()), now: () => { stopPath(); film('mp4', filmSize()); }, loop: () => filmLoop('mp4', filmSize()), batch: () => openMovies() })[k] || (() => inVideo(k)))(); },
    groups: () => { const n = path.list.length, c = (key, name, on) => ({ key, name, chip: true, on: on || (() => false) }); return [['Your own camera move', [c('edit', n ? 'Edit keyframes (' + n + ')' : 'Make keyframes'), ...(n > 1 ? [c('play', 'Play it', () => !!play), c('along', 'Save it as a video')] : [])]],
      ['Length of the video', [8, 15, 30, 60].map(v => c(String(v), v + ' s', () => S.vlen === v))], ['Your song in the video', songChips()], ['Or film what is on the picture now', [c('now', 'Save from here'), c('loop', 'Save a perfect loop')]], ['Several at once: watch them, then keep or delete', [c('batch', reel.waiting ? 'Your movies (' + reel.waiting + ' waiting)' : 'Make up to five movies')]]]; } }
];
/* ── a camera path: keyframes added along the way, and one smooth move through all of them ──
   times: the share of the time from each to the next, or null for one speed all the way. The whole move lasts as long as Video length says */
const PKEY = 'Delirium.path', path = { list: [], times: null, sel: -1 }; let play = null, way = null, head = null, stamp = 0; const past = [];
/* every keyframe knows its world. One path from before they did has it once for all */
try { const o = JSON.parse(localStorage.getItem(PKEY)), L = o && Array.isArray(o.list) ? o.list.map(p => ({ ...p, place: p.place || o.place, seed: p.seed ?? o.seed })) : []; if (L.length && L.every(p => PLACES[p.place] && (!p.set || typeof p.set === 'object' && Object.values(p.set).every(Number.isFinite)) && (!p.air || ['fworks', 'fwsize', 'fwhigh'].every(k => Number.isFinite(p.air[k]))) && (p.host == null || typeof p.host === 'string' && (p.words == null || typeof p.words === 'string')) && Number.isFinite(p.seed) && (p.place === 'deep' ? isView(p.v) : Array.isArray(p.v) && p.v.length === 5 && p.v.every(Number.isFinite)))) Object.assign(path, { list: L, times: Array.isArray(o.times) && o.times.length === L.length - 1 && o.times.every(x => x > 0) ? o.times : null }); } catch { /* begin with none */ }
const keep = () => { way = null; tuned = null; stamp++; spare(); try { localStorage.setItem(PKEY, JSON.stringify({ ...path, sel: -1 })); } catch { /* full or closed: the path still works until the page is left */ } if (pic.panel.isOpen && pic.panel.tab === 'video') { const L = pic.panel.list, y = L.scrollTop; pic.panel.show('video'); L.scrollTop = y; } keys.sync(); };
/* in the fractal world a view also says which room it is in */
/* the two worlds that are another place altogether by one setting: a keyframe remembers which it was */
const SIDE = { mirrorcube: 'modside', deep: 'frshape' }, SIDES = Object.values(SIDE);
const deepNow = () => { const D = city.deep.told(S.frshape); if (D.seed !== S.seed || Math.abs(D.s - trip.s) > 1e-6) D.seek(S.seed, trip.s); return D; };
const viewNow = () => S.place === 'deep' ? deepNow().view(trip.ly, trip.lp) : away() ? (city.own[S.place] || {}).sticks && trip.ride ? (f => [...trip.p, Math.atan2(f[0], f[2]), Math.asin(Math.max(-1, Math.min(1, f[1])))])(trip.camera(60, 0).f) : (v => city.own[S.place] && city.own[S.place].base ? city.own[S.place].base(v) : v)([...trip.p, trip.yaw + trip.ly, Math.max(-1.45, Math.min(1.45, trip.pitch + trip.lp + (trip.lift || 0)))]) : [cam.yaw, cam.pitch, Math.log(cam.zoom), cam.px, cam.py];
const look1 = v => { if (S.place === 'deep') { city.deep.told(S.frshape).place(S.seed, v); trip.s = city.deep.s; trip.ly = trip.lp = trip.nudge = 0; trip.v = [0, 0, 0]; } else if (away()) { trip.p = v.slice(0, 3); trip.yaw = v[3]; trip.pitch = v[4]; trip.ly = trip.lp = trip.bank = trip.lift = 0; trip.v = [0, 0, 0]; trip.ride = null; } else { [cam.yaw, cam.pitch, , cam.px, cam.py] = v; cam.zoom = Math.exp(v[2]); glide = null; } dirty = true; };
/* on the stand and in the mirror room there is only the ornament, and that is the one that is grown */
/* in the two worlds on the modulus plan a keyframe also holds the settings of the plan, and they flow from one to the next */
const MODS = ['modangle', 'modx', 'mody', 'modshiftx', 'modshifty', 'modcolor1', 'modspeed1', 'modcolor2', 'modspeed2', 'modpaint', 'fold', 'ftwist', 'sphamt', 'sphexp', 'sphinv', 'sphball', 'sphmove', ...Object.keys(FORMS).filter(k => k !== 'glpace') /* a speed that changes on the way would make the glitches race */], planned = k => k === 'modulus' || k === 'mirrorcube' || k === 'spherical' || k === 'maze' || k === 'cubemaze' || FORMULA.includes(k) || GLITCH.includes(k), kitSet = () => Object.fromEntries(MODS.map(k => [k, kit.get(k)]));
const setOf = p => ({ ...kitSet(), ...p.set }), sideOf = p => SIDE[p.place] ? p.side || (p.place === 'deep' ? 'cubes' : kit.get('modside')) : '', here = () => ({ place: S.place, seed: S.seed, air: airOf(S), ...(LONE(S.place) ? { host: S.host, ...(S.host === 'word' ? { words: S.words } : {}) } : {}), ...(SIDE[S.place] ? { side: S[SIDE[S.place]] } : {}), ...(planned(S.place) ? { set: Object.fromEntries(MODS.map(k => [k, S[k]])) } : {}) });
/* fireworks: a keyframe holds how many there are, and they come and go between two of them. Where all have the same, the setting itself counts */
const AIR = ['fworks', 'fwsize', 'fwhigh'], airOf = q => Object.fromEntries(AIR.map(k => [k, q[k]])), airKit = () => Object.fromEntries(AIR.map(k => [k, kit.get(k)])), airIn = i => { const L = path.list; let j = i; while (j >= 0 && !L[j].air) j--; if (j < 0) j = L.findIndex(p => p.air); return j < 0 ? null : L[j].air; };
const airDiffers = (a, b) => AIR.some(k => Math.abs(a[k] - b[k]) > 1e-4) && (a.fworks > 0 || b.fworks > 0), airVaries = () => { const L = path.list.filter(p => p.air); return L.some(p => airDiffers(p.air, L[0].air)); };
const airAt = t => { if (!airVaries()) return null; const st = wayNow().stops; if (!st || st.length < 2) return airIn(0); let i = 0; while (i < st.length - 2 && t > st[i + 1]) i++; const a = airIn(i), b = airIn(i + 1), f = easeIO(sat((t - st[i]) / (st[i + 1] - st[i] || 1e-6))); return Object.fromEntries(AIR.map(k => [k, k !== 'fworks' && !(a.fworks > 0) ? b[k] : k !== 'fworks' && !(b.fworks > 0) ? a[k] : a[k] + (b[k] - a[k]) * f])); };
const unlike = (a, b) => MODS.some(k => Math.abs(a[k] - b[k]) > 1e-4);
/* the settings at one moment. sets: those of the keyframes, stops: when each comes. Every one goes evenly on to the next and never past it */
const between = (sets, stops, t) => {
  const n = sets.length; if (n < 2) return sets[0]; let i = 0; while (i < n - 2 && t > stops[i + 1]) i++; const h = stops.map((x, j) => Math.max(1e-6, (stops[j + 1] ?? x + 1) - x)), f = sat((t - stops[i]) / h[i]), out = {};
  for (const k of MODS) { const d = j => (sets[j + 1][k] - sets[j][k]) / h[j], m = j => { if (j === 0 || j === n - 1) return 0; const a = d(j - 1), b = d(j); return a * b <= 0 ? 0 : 3 * (h[j - 1] + h[j]) / ((2 * h[j] + h[j - 1]) / a + (h[j] + 2 * h[j - 1]) / b); }, a = sets[i][k], b = sets[i + 1][k], f2 = f * f, f3 = f2 * f; out[k] = a === b ? a : (2 * f3 - 3 * f2 + 1) * a + (f3 - 2 * f2 + f) * h[i] * m(i) + (3 * f2 - 2 * f3) * b + (f3 - f2) * h[i] * m(i + 1); }
  return out;
};
const LONE = k => k === 'stand' || k === 'mirrors', sameWorld = (a, b) => a.place === b.place && (LONE(a.place) || a.seed === b.seed) && sideOf(a) === sideOf(b), samePlace = p => !!p && sameWorld(p, { place: S.place, seed: S.seed, side: S[SIDE[S.place]] });
/* ── on the stand a keyframe also holds the form, or the words, and one melts into the next while the camera goes on ──
   Keyframes from before they did take it from the one before them, and where none has any it is whatever stands there now */
const hasForm = p => !!p && LONE(p.place) && !!p.host && (p.host === 'word' ? !!cleaned(p.words) : p.host === 'mesh' ? !!imported : !!HOSTS[p.host]), formIn = i => { const L = path.list; let j = i; while (j >= 0 && !hasForm(L[j])) j--; if (j < 0) j = L.findIndex(hasForm); return j < 0 ? null : { host: L[j].host, words: L[j].host === 'word' ? cleaned(L[j].words) : kit.get('words') }; };
const formOf = i => formIn(i) || { host: kit.get('host'), words: kit.get('words') }, sameForm = (a, b) => a.host === b.host && (a.host !== 'word' || a.words === b.words), formName = f => f.host === 'word' ? f.words : f.host === 'mesh' ? 'My 3D model' : HOSTS[f.host] ? HOSTS[f.host].label : '';
const formsNow = () => path.list.reduce((L, p, i) => { if (LONE(p.place)) { const f = formOf(i); if (!L.some(g => sameForm(f, g))) L.push(f); } return L; }, []);
/* the forms of the path, grown and ready. The one that stands there anyway is not grown twice */
const grownForms = new Map(), ROOMFOR = small ? 4 : 12, formKey = (f, seed) => growKey({ ...S, host: f.host, words: f.words, seed });
const spare = () => { if (!grownForms.size) return; const o = path.list.find(p => LONE(p.place)), F = formsNow(), K = new Set([S.seed, kit.get('seed'), o && o.seed].flatMap(s => F.map(f => formKey(f, s)))); for (const [k, e] of grownForms) if (!K.has(k) && !(lent && lent.on === k)) { e.W.free(); grownForms.delete(k); } };
const grownAs = (f, seed = S.seed) => {
  const key = formKey(f, seed); if (key === live && onCard === live && R.own) return { f, key, host: lent ? lent.host : host, world: lent ? lent.world : world, W: R.own }; let e = grownForms.get(key); if (e) { grownForms.delete(key); grownForms.set(key, e); return e; }
  spare(); const q = { ...S, host: f.host, words: f.words, seed, lean: small || lite() }, h = hostOf(q), g = grow(h, q); e = { f, key, host: h, world: g, W: R.upload(h, g, seed, farOf(h)) }; grownForms.set(key, e); for (const [k, v] of grownForms) { if (grownForms.size <= ROOMFOR) break; if (v !== e && !(lent && lent.on === k)) { v.W.free(); grownForms.delete(k); } } return e;
};
/* lent: what stood there before, as long as a form of the path is on the stand. Like the world, it is told when the path stops */
let lent = null; const showForm = e => { S.host = e.f.host; S.words = e.f.words; host = e.host; world = e.world; R.lend(e.W); };
const don = e => { if (lent ? lent.on === e.key : e.key === live && sameForm(S, e.f)) return; lent ||= { host, world, f: { host: S.host, words: S.words } }; lent.on = e.key; showForm(e); dirty = true; };
const doff = stay => { if (!lent) return; const o = lent, f = { host: S.host, words: S.words }; lent = null; S.host = kit.get('host'); S.words = kit.get('words'); host = o.host; world = o.world; if (R) R.lend(null); dirty = true; if (stay && sameForm(S, o.f) && !sameForm(S, f)) quietly(() => put({ host: f.host, ...(f.host === 'word' ? { words: f.words } : {}) })); };
/* a look at another form, and the one before again */
const asForm = (e, fn) => { if (!e) return fn(); const was = [S.host, S.words, host, world], W = R.solo; showForm(e); try { return fn(); } finally { [S.host, S.words, host, world] = was; R.lend(W); } };
/* between which two keyframes a moment is, and how far the second has taken over. Two words on top of each other cannot be read, so that is over soon */
const MELT = 1.6, gapAt = t => { const st = wayNow().stops; let i = 0; while (i < st.length - 2 && t >= st[i + 1]) i++; const d = st[i + 1] - st[i] || 1e-6, m = Math.min(1, MELT / (d * S.vlen)) / 2; return { i, f: easeIO(sat(((t - st[i]) / d - Math.max(m, Math.min(1 - m, tuned ? tuned.mids[i] ?? .5 : .5)) + m) / (2 * m))) }; };
/* or they crumble, unwind or blow away: brk is how, how far along, and which way the wind blows, for whatever stands there now */
const PART = 3.2; let brk = null; const howOf = i => { const h = (path.list[i] || {}).how; return CHANGES[h] ? h : 'melt'; };
const formAt = (t, v) => { brk = null; const g = gapAt(t), how = howOf(g.i); if (how !== 'melt' && !sameForm(formOf(g.i), formOf(g.i + 1))) return breakAt(t, v, g.i, CHANGE.indexOf(how)); const { i, f } = g, a = formOf(i), b = formOf(i + 1), one = sameForm(a, b), past = f >= .5; if (one && !lent && sameForm(a, S)) { cast = null; return; } don(grownAs(one || !past ? a : b)); const k = past ? 1 - f : f; cast = one || k <= .002 ? null : { l: { place: S.place, seed: S.seed }, v, f: k, main: v, form: grownAs(past ? a : b) }; };
const breakAt = (t, v, i, kind) => {
  const st = wayNow().stops, d = st[i + 1] - st[i] || 1e-6, m = Math.min(.96, PART / (d * S.vlen)) / 2, c = Math.max(m, Math.min(1 - m, tuned ? tuned.mids[i] ?? .5 : .5)), u = sat(((t - st[i]) / d - c + m) / (2 * m)), h = halves(u), past = u >= .5, a = formOf(i), b = formOf(i + 1), A = [kind, h.a, 1], B = [kind, h.b, -1], f = past ? 1 - h.f : h.f;
  don(grownAs(past ? b : a)); brk = past ? B : A; cast = f <= .002 ? null : { l: { place: S.place, seed: S.seed }, v, f, main: v, form: grownAs(past ? a : b), brk: past ? A : B };
};
/* the path, world by world: { place, seed, a, b } from keyframe a to keyframe b */
const legsNow = () => { const L = []; path.list.forEach((p, i) => { const l = L.at(-1); if (l && sameWorld(l, p)) l.b = i; else L.push({ place: p.place, seed: p.seed, side: sideOf(p), a: i, b: i }); }); const o = L.find(l => LONE(l.place)); for (const l of L) if (o && LONE(l.place)) l.seed = o.seed; return L; };
const quietly = fn => { const was = crossing; crossing = true; try { fn(); } finally { crossing = was; } };
/* to a world on the path, with the hands off the wheel */
const toPath = l => { const v = {}, many = legsNow().length > 1; if (l.place !== S.place) v.place = l.place; if (l.side && l.side !== S[SIDE[l.place]]) v[SIDE[l.place]] = l.side; if (many ? l.seed !== S.seed : !samePlace(l)) v.seed = l.seed; if (l.place !== 'stand' && S.trip !== 'fly') v.trip = 'fly'; const go = () => put({ ...v, ...(v.place && v.place !== 'stand' || many && (S.morph || S.dive || S.nest) ? { morph: false, dive: false, nest: 0 } : {}) }); if (Object.keys(v).length) many ? quietly(go) : go(); if (away()) { trip.enter(kindOf(S.place)); landed = spot() + S.trip; } };
/* while a path runs through several worlds, the settings follow without being told so, and they are told when it stops. cast: the other world as long as two are seen */
let ghost = null, cast = null;
const be = l => { ghost ||= { place: S.place, seed: S.seed, modside: S.modside, frshape: S.frshape }; if (S.place === l.place && S.seed === l.seed && (!l.side || l.side === S[SIDE[l.place]])) return; S.place = l.place; S.seed = l.seed; if (l.side) S[SIDE[l.place]] = l.side; settle(); };
/* which place it is that one was set down in. A cube from the inside is another place than from the outside */
const spot = () => S.place + S.seed + (S.place === 'mirrorcube' ? S.modside : '');
const settle = () => { if (away()) { trip.enter(kindOf(S.place)); trip.ride = null; landed = spot() + S.trip; } };
/* the settings of a moment of the path. dealt: what they were before */
let dealt = null, wearing = 0; const setAt = (l, t) => { const air = airAt(t); if (!planned(l.place)) return air; const w = wayNow(), st = w ? w.stops.slice(l.a, l.b + 1) : [0]; return { ...between(path.list.slice(l.a, l.b + 1).map(setOf), st, t), ...air }; };
const deal = v => { if (!v) return; dealt ||= { place: kit.get('place'), set: kitSet(), air: airKit() }; Object.assign(S, v); };
const undeal = stay => { clearTimeout(wearing); if (!dealt) return; const d = dealt, v = Object.fromEntries(MODS.map(k => [k, S[k]])), now = kitSet(), own = !unlike(now, d.set) && planned(S.place) && (kit.get('place') === d.place || !!ghost); const air = airOf(S), a0 = airKit(), mine = !AIR.some(k => a0[k] !== d.air[k]); dealt = null; Object.assign(S, now, a0); if (stay && own) wear(v); if (stay && mine && airDiffers(air, a0)) quietly(() => put(air)); };
/* the plan was changed by hand: the traveller stays beside the same houses. was: the settings before */
const stayBy = was => { if (S.place !== 'modulus' || !city.b) return; const [a, b] = asPlanned({ place: 'modulus' }, [was, S]); if (S.trip === 'glide') { a.tour(0, S.seed); b.tour(0, S.seed); trip.s *= b.road.len / a.road.len; } else { const q = b.onPlan(a.plan(trip.p)); trip.p[0] = q[0]; trip.p[2] = q[2]; } dirty = true; };
const wear = v => { const o = {}; for (const k of MODS) if (Math.abs(v[k] - kit.get(k)) > 1e-6) o[k] = v[k]; if (Object.keys(o).length) quietly(() => put(o)); };
const unbe = stay => { cast = null; brk = null; untune(); undeal(stay); doff(stay); if (!ghost) return; const g = ghost, to = { place: S.place, seed: S.seed, ...(SIDE[S.place] ? { [SIDE[S.place]]: S[SIDE[S.place]] } : {}) }, own = kit.get('place') === g.place && kit.get('seed') === g.seed && SIDES.every(k => g[k] == null || kit.get(k) === g[k]), due = needGrow; ghost = null; S.place = kit.get('place'); S.seed = kit.get('seed'); for (const k of SIDES) if (g[k] != null) S[k] = kit.get(k); if (stay && own && Object.keys(to).some(k => to[k] !== S[k])) quietly(() => put(to)); settle(); if (!pending) needGrow = due || growKey(S) !== live; };
const castAt = t => { brk = null; const w = wayNow(); if (!w.cast) { const l = legsNow()[0], v = w.at(t); deal(setAt(l, t)); look1(v); if (LONE(l.place)) formAt(t, v); return; } const c = w.cast(t), l = w.legs[c.leg]; be(l); deal(setAt(l, t)); look1(c.v); const o = c.other && w.legs[c.other.leg]; cast = o && c.f > .002 ? { l: o, v: c.other.v, f: c.f, main: c.v, set: setAt(o, t), form: LONE(o.place) ? grownAs(formOf(c.other.leg > c.leg ? o.a : o.b), o.seed) : null } : null; if (LONE(l.place)) { if (o) don(grownAs(formOf(c.other.leg > c.leg ? l.b : l.a))); else formAt(t, c.v); } };
/* a look into another world, and everything as it was */
const asIn = ({ l, v, main, set, form, brk: k1 }, fn) => { const k0 = brk; brk = k1 || null; const t = { ...trip }, c = { ...cam }, was = [S.place, S.seed, landed, glide], mods = Object.fromEntries([...MODS, ...SIDES, ...AIR].map(k => [k, S[k]])); S.place = l.place; S.seed = l.seed; if (l.side) S[SIDE[l.place]] = l.side; Object.assign(S, set || setAt(l, 0)); try { settle(); look1(v); trip.was = null; follow(0, false); return asForm(form, fn); } finally { brk = k0; [S.place, S.seed, landed, glide] = was; Object.assign(S, mods); Object.assign(trip, t); Object.assign(cam, c); if (S.place === 'deep' && main) look1(main); } };
/* one step along the path. Whoever is seen from outside flies it: the wings beat, the body leans, and the camera keeps its distance */
const along1 = (t, dt) => { const p = trip.p.slice(), k = spot(); castAt(t); if (!away()) return; if (dt > 0 && S.place !== 'deep' && k === spot()) trip.v = trip.p.map((v, i) => (v - p[i]) / dt); follow(dt, true); trip.v = [0, 0, 0]; };
const stopPath = () => { if (play) { play = null; dirty = true; unbe(true); } };
/* until the city stands, what is in the way is not known */
const solid = () => !!city.b && path.list.some(p => p.place !== 'stand'), unitOf = k => k === 'hall' || k === 'alice' ? .7 : k === 'stairs' ? 1.4 : ['cube', 'rooms', 'library', 'disco', 'bones', 'whirl', 'crystal', 'foundry', 'marbles', 'temple', 'isles', 'orbit', 'moon', 'pagodas', 'music', 'canvas', 'mosaic', 'grove', 'casas', 'land', 'cats', 'bonework', 'mansion', 'maze', 'cubemaze', ...HEAVY, ...FORMULA, ...GLITCH].includes(k) ? 1 : 2.2;
const clearIn = l => p => city.clear(l.place, l.seed, p, S.hflip), lowIn = l => p => (city.own[l.place] && city.own[l.place].low || city.ground(l.place, l.seed, p)) + .07;
/* the same world at the moments when its plan is as in `sets`: what is in the way, and how low one may go */
const asPlanned = (l, sets) => sets.map(s => { const w = Object.create(city.own[l.place]); w.told({ t: time, fold: foldOf({ ...S, ...s, modside: l.side || S.modside }) }); return w; });
/* a flight on a plan that changes. The camera flies over the plan as it is at the first keyframe, and every view is brought to where that place is at its moment, so the houses stay beside it */
const flightOn = (l, P, times) => {
  const sets = P.map(setOf), n = P.length, some = sets.filter((s, i) => !i || unlike(s, sets[i - 1])), W = asPlanned(l, some), first = W[0], moves = some.length > 1, of = sets.map((_, i) => W[sets.slice(0, i + 1).filter((s, j) => !j || unlike(s, sets[j - 1])).length - 1]), goes = moves && !!first.plan;
  const V = P.map((p, i) => goes ? [...first.onPlan(of[i].plan(p.v)), ...p.v.slice(3)] : p.v), carried = (p, w) => goes && w !== first ? w.onPlan(first.plan(p)) : p, least = (f, m) => p => { let d = f(first, p); for (let i = 1; i < W.length; i++) d = m(d, f(W[i], carried(p, W[i]))); return d; };
  /* where only the plan changes and the camera hardly moves there has to be time for it, too */
  if (!times && moves) { const D = V.slice(1).map((v, i) => Math.hypot(v[0] - V[i][0], v[1] - V[i][1], v[2] - V[i][2]) + 2 * Math.hypot(v[3] - V[i][3], v[4] - V[i][4])), sum = D.reduce((a, b) => a + b, 0), T = D.map((d, i) => Math.max(sum ? d / sum : 0, unlike(sets[i], sets[i + 1]) ? .6 / (n - 1) : 0)); if (T.some((x, i) => x > (sum ? D[i] / sum : 0) + 1e-9)) times = T.map(x => Math.max(x, .02)); }
  const C = course(V, { times, unit: unitOf(l.place), ...(solid() ? { clear: least((w, p) => w.clear(l.seed, p), Math.min), low: least((w, p) => (w.low || (w.floor ? w.floor(p, l.seed) : 0)) + .07, Math.max) } : {}) }); if (!goes) return C;
  const now = Object.create(first); return { ...C, at: t => { const v = C.at(t); now.told({ t: 0, fold: foldOf({ ...S, ...between(sets, C.stops, t) }) }); return [...now.onPlan(first.plan(v)), ...v.slice(3)]; } };
};
const flight = (l, times) => { const P = path.list.slice(l.a, l.b + 1), V = P.map(p => p.v); if (V.length > 1 && planned(l.place)) return flightOn(l, P, times); 
  /* where only the words change and the camera hardly moves there has to be time for it, too */
  if (!times && LONE(l.place) && V.length > 1) { const n = V.length - 1, D = V.slice(1).map((v, i) => Math.hypot(...v.map((x, j) => x - V[i][j]))), sum = D.reduce((a, b) => a + b, 0), T = D.map((d, i) => Math.max(sum ? d / sum : 0, sameForm(formOf(l.a + i), formOf(l.a + i + 1)) ? 0 : .6 / n)); if (T.some((x, i) => x > (sum ? D[i] / sum : 0) + 1e-9)) times = T.map(x => Math.max(x, .02)); }
  return V.length < 2 ? null : l.place === 'deep' ? deepCourse(V, { seed: l.seed, times, form: l.side }) : course(V, { times, ...(l.place === 'stand' ? { space: 0, turn: [0] } : { unit: unitOf(l.place), ...(solid() ? { clear: clearIn(l), low: lowIn(l) } : {}) }) }); };
/* between two worlds the camera goes on a little, straight ahead, as far as there is room */
const leaning = l => { const ends = {}; return (u, on) => { const p0 = path.list[on > 0 ? l.b : l.a], v = p0.v; if (l.place === 'deep') return v; if (l.place === 'stand') return v.map((x, i) => i === 2 ? x + on * .4 * u * u : x);
  const f = [Math.sin(v[3]) * Math.cos(v[4]), Math.sin(v[4]), Math.cos(v[3]) * Math.cos(v[4])], at = d => [0, 1, 2].map(i => v[i] + f[i] * d * on); if (ends[on] == null) { let d = 0; if (solid()) { const w1 = planned(l.place) && asPlanned(l, [setOf(p0)])[0], free = w1 ? p => w1.clear(l.seed, p) : clearIn(l), low = lowIn(l), most = 1.3 * unitOf(l.place); while (d < most && free(at(d + .05)) > .14 && at(d + .05)[1] > low(at(d + .05))) d += .05; } ends[on] = d; } return [...at(ends[on] * u * u), v[3], v[4]]; }; };
/* keyframes on the beat: the times as they were found in the song, for as long as the path plays. mids: where in every gap its middle beat is */
let tuned = null; const tune1 = async from => { untune(); if (!S.keysbeat || !ear.song || path.list.length < 2) return; await lead.learn(ear.song); const B = lead.between(from, S.vlen, ear.loop ? ear.length : 0); if (B.length < 2) return; const was = wayNow(), st = onBeats(was.stops.map(v => v * S.vlen), B), mids = st.slice(1).map((b, i) => { const a = st[i], m = (a + b) / 2; let k = m; for (const t of B) if (Math.abs(t - m) < Math.abs(k - m) || k === m) k = t; return b > a ? Math.max(.25, Math.min(.75, (k - a) / (b - a))) : .5; }); tuned = { times: st.slice(1).map((v, i) => Math.max(.05, v - st[i])), mids, was }; way = null; };
const untune = () => { if (!tuned) return; way = tuned.was; tuned = null; }, timesNow = () => tuned ? tuned.times : path.times;
const wayNow = () => { if (way && way.solid === solid() && way.over === S.hflip && (!way.cast || way.total === S.vlen)) return way; const L = legsNow(); way = L.length < 2 ? flight(L[0], timesNow()) : { ...journey(L.map(l => ({ way: flight(l, timesNow() && timesNow().slice(l.a, l.b)), view: path.list[l.a].v, drift: leaning(l) })), { times: timesNow(), total: S.vlen }), legs: L, total: S.vlen }; way.solid = solid(); way.over = S.hflip; return way; };
/* the world a moment of the path is in */
const legAt = t => { const w = wayNow(); return w.cast ? w.legs[w.cast(t).leg] : legsNow()[0]; };
const snap = p => sketch({}, 240, 150, 8).then(c => { if (c) { p.pic = c.toDataURL('image/jpeg', .8); keep(); } }).catch(console.error);
const secs = () => { const n = path.list.length; if (n < 2) return []; const q = tuned ? tuned.was.stops : wayNow().stops; return q.slice(1).map((v, i) => (v - q[i]) * S.vlen); };
/* before every change */
const mark = () => { stopPath(); past.push({ list: path.list.slice(), times: path.times && path.times.slice(), vlen: S.vlen }); if (past.length > 50) past.shift(); };
/* set: the one just typed, which stays exactly as it is while the longest of the others takes up the rounding */
const lasts = (L, set = -1) => { path.times = L; const sum = L.reduce((a, b) => a + b, 0), T = Math.round(sum * 10) / 10; if (L.length > 1) { let k = set === 0 ? 1 : 0; L.forEach((x, i) => { if (i !== set && x > L[k]) k = i; }); L[k] = Math.max(.1, L[k] + T - sum); } if (T !== S.vlen) put({ vlen: Math.max(2, Math.min(60, T)) }); };
function addView() {
  if (rec) return; if (S.dive) { kit.toast('Endless zoom moves the camera by itself. Turn it off to use keyframes'); return; } if (away() && !city.b) { kit.toast('This place is still being built. Try again in a moment'); return; }
  if (path.list.length >= 40) { kit.toast('There is room for 40 keyframes'); return; }
  const n = path.list.length, s = path.times ? secs() : null; let i = n; if (path.sel >= 0) i = path.sel + 1; else if (head !== null && n > 1) { i = wayNow().stops.findIndex(v => v > head); if (i < 0) i = n; }
  mark(); const was1 = path.list[i - 1], p = { v: viewNow(), pic: '', ...here(), ...(was1 && was1.how ? { how: was1.how } : {}) }, by = path.list[i - 1] || path.list[i], anew = by && !sameWorld(by, p), other = LONE(p.place) && path.list.find(q => LONE(q.place) && q.seed !== p.seed), from = LONE(p.place) && i && !anew && LONE(path.list[i - 1].place) ? formOf(i - 1) : null, turns = from && !sameForm(from, p) && hasForm(p); path.list.splice(i, 0, p); path.sel = i; head = null;
  if (s) { if (i === n) lasts([...s, s.reduce((a, b) => a + b, 0) / s.length]); else { s.splice(i - 1, 1, s[i - 1] / 2, s[i - 1] / 2); path.times = s; } } keep(); keys.open(); snap(p); kit.toast('Keyframe ' + (i + 1) + ' added' + (other ? '. Everything on the stand grows in one way: that of the first such keyframe' : turns ? '. ' + formName(from) + ' melts into ' + formName(p) : anew ? '. The picture melts into ' + PLACES[p.place] : n ? '' : planned(p.place) ? '. Move, or change the ' + (p.place === 'spherical' ? 'Spherical' : p.place === 'maze' || p.place === 'cubemaze' ? 'Maze' : GLITCH.includes(p.place) ? 'Glitch' : FORMULA.includes(p.place) ? 'Formula' : 'Modulus') + ' settings, and add another' : '. Move somewhere else, or to another world, and add another'), anew || other || turns ? 5000 : undefined);
}
function goView(i) { if (rec || !path.list[i]) return; stopPath(); doff(false); path.sel = i; head = path.list.length > 1 ? wayNow().stops[i] : null; toPath(legsNow().find(l => i <= l.b)); if (planned(path.list[i].place)) wear(setOf(path.list[i])); if (airVaries() && airDiffers(airIn(i), S)) quietly(() => put(airIn(i))); if (LONE(path.list[i].place)) { const f = formIn(i); if (f && !sameForm(f, S)) quietly(() => put({ host: f.host, ...(f.host === 'word' ? { words: f.words } : {}), morph: false })); } look1(path.list[i].v); stamp++; keys.sync(); }
function updateView() { const p = path.list[path.sel]; if (rec || !p) return; mark(); const q = path.list[path.sel] = { v: viewNow(), pic: p.pic, ...here(), ...(p.how ? { how: p.how } : {}) }; keep(); snap(q); kit.toast('Keyframe ' + (path.sel + 1) + ' updated'); }
/* other words for a keyframe. Everything else about it stays */
function wordView(i, text) { const p = path.list[i], t = cleaned(text); if (rec || !p || !LONE(p.place) || !t || p.host === 'word' && p.words === t) return; mark(); const q = path.list[i] = { ...p, host: 'word', words: t }; keep(); goView(i); snap(q); }
/* how its words give way to those of the next */
function howView(i, how) { const p = path.list[i]; if (rec || !p || !CHANGES[how] || howOf(i) === how) return; mark(); path.list[i] = { ...p, how }; keep(); }
function removeView(i) { if (rec || !path.list[i]) return; const s = path.times ? secs() : null, n = path.list.length; mark(); path.list.splice(i, 1); if (s) { if (n < 3) path.times = null; else if (i === 0) lasts(s.slice(1)); else if (i === n - 1) lasts(s.slice(0, -1)); else { s.splice(i - 1, 2, s[i - 1] + s[i]); path.times = s; } } path.sel = Math.min(i, n - 2); head = null; keep(); if (path.sel >= 0) goView(path.sel); }
function moveView(i, to) { if (rec || !path.list[i] || to < 0 || to >= path.list.length) return; mark(); path.list.splice(to, 0, path.list.splice(i, 1)[0]); path.sel = to; head = null; keep(); }
/* the same view twice: the camera waits there */
function copyView() { const i = path.sel, p = path.list[i]; if (rec || !p || path.list.length >= 40) return; const s = secs(), n = path.list.length; mark(); path.list.splice(i + 1, 0, { ...p, v: p.v.slice() }); path.sel = i + 1; head = null; s.splice(i, 0, 1); if (n > 1) lasts(s); keep(); }
function timeView(i, x) { const s = secs(), rest = s.reduce((a, b) => a + b, 0) - s[i]; if (rec || !(i in s)) return; mark(); s[i] = Math.max(.2, 2 - rest, Math.min(60 - rest, x)); lasts(s, i); head = null; keep(); }
function undoView() { const o = past.pop(); if (!o || rec) return; stopPath(); Object.assign(path, { list: o.list, times: o.times, sel: -1 }); head = null; if (S.vlen !== o.vlen) put({ vlen: o.vlen }); keep(); }
function clearPath() { if (rec || !path.list.length) return; mark(); path.list = []; path.times = null; path.sel = -1; head = null; keep(); }
function seekPath(t) { if (rec || path.list.length < 2) return; stopPath(); path.sel = -1; head = t; stamp++; const l = legAt(t); toPath(l); deal(setAt(l, t)); const v = wayNow().at(t); look1(v); if (LONE(l.place) && formsNow().length) { const { i, f } = gapAt(t); don(grownAs(formOf(legsNow().length > 1 ? Math.max(l.a, Math.min(l.b, f < .5 ? i : i + 1)) : f < .5 ? i : i + 1))); } clearTimeout(wearing); wearing = setTimeout(() => { if (!play && !rec && !readying) { undeal(true); doff(true); } }, 400); }
const enough = () => { if (path.list.length > 1) return true; kit.toast('Add at least two keyframes first'); return false; };
const settled = async () => {
  const L = legsNow(), many = L.length > 1, orn = many && L.find(l => LONE(l.place)); if (orn) { quietly(() => put({ place: orn.place, seed: orn.seed, morph: false, dive: false, nest: 0 })); giveBack(); }
  toPath(legAt(head !== null && head < .995 ? head : 0)); if (orn && growKey({ ...S, seed: orn.seed }) === live) needGrow = false; const G = L.find(l => GROWN.has(l.place)), was = S.place; if (G) { S.place = G.place; try { reclad(true); } finally { S.place = was; } }
  for (const l of L) if (!R.worn({ ...S, place: l.place })) { say('Preparing the colors…'); await R.ready({ ...S, place: l.place }); say(''); }
  if (L.some(l => l.place !== 'stand') && !city.b) await city.build(R, small, f => say(BUILD() + '… ' + Math.round(f * 100) + '%')).finally(() => say(''));
  /* every world makes its own pieces the first time it is seen: now, and not in the middle of the flight */
  if (many) for (const l of L) { say('Getting ' + PLACES[l.place] + ' ready…'); await new Promise(r => setTimeout(r)); try { asIn({ l, v: path.list[l.a].v }, () => moment(S, 96, 60, 0)); } finally { say(''); } }
  if (many) { const v = viewNow(); if (S.place === 'deep') look1(v); if (S.trip !== 'fly' && L.some(l => l.place !== 'stand')) put({ trip: 'fly' }); settle(); }
  /* and every word and form of it */
  const F = formsNow(); if (F.length > 1 && S.morph) put({ morph: false }); if (F.length) { const s = orn ? orn.seed : S.seed; for (const f of F.slice(0, ROOMFOR)) if (!grownForms.has(formKey(f, s)) && formKey(f, s) !== live) { say('Growing ' + formName(f) + '…'); await new Promise(r => setTimeout(r, 30)); try { grownAs(f, s); } finally { say(''); } } }
  if (wayNow().tight) kit.toast('The path goes through something. Add a keyframe on the way round it', 5000);
};
let readying = false; async function playPath() { if (rec || readying) return; if (play) { stopPath(); return; } if (!enough()) return; readying = true; try { await settled(); if (S.keysbeat && ear.song) { const t0 = S.songAt === 'start' || !ear.audio ? 0 : ear.audio.currentTime; say('Finding the beat…'); try { await tune1(t0); } finally { say(''); } ear.cueUp(); ear.seek(t0); await ear.play().catch(e => kit.toast(e.message)); if (head !== null && head < .995 && head > 0) ear.seek((t0 + head * S.vlen) % (ear.length || 1e9)); } } finally { readying = false; } path.sel = -1; stamp++; play = { t: head !== null && head < .995 ? head : 0 }; }
async function filmPath(kind, o) { if (rec || !enough()) return; stopPath(); await settled(); if (S.keysbeat && ear.song) { ear.cueUp(); say('Finding the beat…'); try { await tune1(S.songAt === 'start' ? 0 : ear.audio.currentTime); } finally { say(''); } } return film(kind, o, wayNow()); }
const off = v => { const n = viewNow(), p = path.list[path.sel]; return !!p && samePlace(p) && (p.v.length !== n.length || planned(p.place) && unlike(S, setOf(p)) || p.v.some((x, i) => Math.abs(x - n[i]) > 1e-3) || !!airIn(path.sel) && airDiffers(airIn(path.sel), S) || LONE(p.place) && !!formIn(path.sel) && !sameForm(S, formIn(path.sel))); };
const keys = new Keys(viewer, { list: () => path.list, sel: () => path.sel, secs, total: () => S.vlen, at: () => head !== null ? head : path.sel >= 0 && path.list.length > 1 ? wayNow().stops[path.sel] : null, playing: () => !!play, auto: () => !path.times, changed: off, world: i => legsNow().length > 1 && !(path.list[i].place === 'stand' && formsNow().length > 1) ? PLACES[path.list[i].place] : formsNow().length > 1 ? formName(formOf(i)) : '', melts: i => { const a = path.list[i], b = path.list[i + 1]; return !b ? '' : !sameWorld(a, b) ? 'world' : LONE(a.place) && !sameForm(formOf(i), formOf(i + 1)) ? 'form' : ''; }, word: i => { const p = path.list[i]; if (!p || !LONE(p.place)) return null; const f = formOf(i); return f.host === 'word' ? f.words : ''; }, setWord: wordView, ways: Object.entries(CHANGES), how: howOf, setHow: howView, most: MOST, canUndo: () => past.length > 0, song: () => !!ear.song, beat: () => S.keysbeat, setBeat: () => { stopPath(); put({ keysbeat: !S.keysbeat }); if (S.keysbeat) kit.toast('The keyframes come to the beats nearest to your times. Play starts your song as well'); }, stamp: () => stamp + '|' + S.vlen + '|' + solid(),
  add: addView, pick: goView, update: updateView, remove: removeView, move: moveView, copy: copyView, time: timeView, even: () => { mark(); path.times = null; keep(); }, play: playPath, seek: seekPath, undo: undoView, clear: clearPath, save: () => filmPath('mp4', filmSize()), open: on => { if (on) { pic.panel.close(); strips.forEach(x => { x.hidden = true; }); } else stopPath(); } });
const keysBtn = Object.assign(document.createElement('button'), { type: 'button', title: 'Keyframes: make your own camera move', innerHTML: '<svg viewBox="0 0 20 20" class="sk-i" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"><path d="M2.500 10h15M5 7l3 3-3 3-3-3zM15 7l3 3-3 3-3-3z"/></svg><span>Keyframes</span>', onclick: () => { keys.isOpen ? keys.close() : keys.open(); } });
const gameBtn = Object.assign(document.createElement('button'), { type: 'button', className: 'ep-game', title: 'Games: find the keys, find the way out of a maze, or escape the dream', innerHTML: '<svg viewBox="0 0 20 20" class="sk-i" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><circle cx="6.500" cy="13.500" r="3.500"/><path d="M9 11l7.500-7.500M13.500 6.500l2.500 2.500M11.300 8.700l1.800 1.800"/></svg><span>Game</span>', onclick: () => openHunt() });
let turn = 0, photo = null;
const pic = new OnPicture({
  version: VERSION, stage: viewer, sure: true, toast: m => kit.toast(m), ready: () => !!R && !rec,
  looks: () => [['On its stand', LOOKS.filter(l => !l[2])], ['Worlds to travel', LOOKS.filter(l => l[2] && l[1].place)], ['Mind-benders', LOOKS.filter(l => l[2] && !l[1].place)]].map(([g, l]) => [g, l.map(([name]) => ({ key: name, name }))]),
  pick: k => { const [, v, o] = LOOKS.find(l => l[0] === k); trip.from = o && o.at || 0; if (v.place) { trip.kind = kindOf(v.place); trip.reset(); landed = ''; trip.from = 0; if (o && o.turn) { trip.ly = o.turn; trip.idle = -4; } } if (v.dive || v.morph || v.nest || v.lens === 'frame') time = 0; adopt({ ...GROW0, ...LOOK0, ...(v.place === 'land' ? LAND0 : {}), ...v }); if (v.fire) sideways(); if (o && o.view) look1(o.view); },
  state: lookNow, adopt, draw: (v, w, h) => sketch(v, w, h, 12), breed, surprise,
  tabs,
  moved: () => away() ? S.trip === 'glide' ? Math.abs(trip.ly) + Math.abs(trip.lp) > .3 : trip.idle > 1e9 : !S.dive && !glide && (Math.abs(Math.sin((cam.yaw - HOME.yaw) / 2)) > .01 || Math.abs(cam.pitch - HOME.pitch) > .01 || Math.abs(cam.zoom - 1) > .01 || Math.abs(cam.px) + Math.abs(cam.py) > .01), resetView: () => { if (away()) { trip.ly = trip.lp = 0; dirty = true; } else view(HOME.yaw, HOME.pitch); },
  hunt: () => openHunt(), playing: () => S.motion, toggle: () => { kit.set('motion', !S.motion); kit.commit(); }
});

/* ── Simple · My setup · Full: what is on show. Nothing here changes a value ── */
const B = pic.btn, ON = 'On the picture';
const levels = {
  simple: ['top.undo', 'top.export', 'bar.looks', 'bar.more', 'bar.evolve', 'bar.surprise', 'bar.hunt', 'bar.play', 'bar.view'],
  labels: { export: 'Save' }, save: () => showStrip(saveStrip),
  items: [
    { id: 'bar.looks', label: 'Looks', group: ON, tip: 'Looks, worlds, trips, shapes and colors by their pictures', els: [B.looks] }, { id: 'bar.more', label: 'More like this', group: ON, tip: 'Eight variations to pick from', els: [B.more] },
    { id: 'bar.evolve', label: 'Evolve', group: ON, tip: 'Change it a little', els: [B.evolve] }, { id: 'bar.surprise', label: 'Surprise me', group: ON, tip: 'A brand-new one', els: [B.surprise] },
    { id: 'bar.hunt', label: 'Game', group: ON, tip: 'Games: find the keys, find the way out of a maze, or escape the dream', els: [B.hunt] },
    { id: 'bar.play', label: 'Play', group: ON, tip: 'Gears turn, people walk, scrolls grow', els: [B.play] }, { id: 'bar.solid', label: '3D', group: ON, tip: 'Cross-eyed, side by side, red and cyan, or VR', els: [B.solid] }, { id: 'bar.view', label: 'Reset view', group: ON, tip: 'Shows once you have moved', els: [B.view] },
    { id: 'top.game', label: 'Game, top bar', group: ON, tip: 'The same game, from the top bar', els: [gameBtn] },
    { id: 'top.keyframes', label: 'Keyframes', group: ON, tip: 'Make your own camera move', els: [keysBtn] }
  ],
  note: false,         // looks and Surprise me set nearly everything, so "hidden but changed" would always be lit
  onChange: () => { strips.forEach(x => { x.hidden = true; }); pic.panel.close(); }
};

const maxSize = Math.min(small ? 4096 : 8192, gl.getParameter(gl.MAX_TEXTURE_SIZE));
/* My setup is a list of what is on show, so a new button would stay out of sight there. It is put in once, and may be taken out again */
if (!BARE) try { const K = 'Delirium.kit', o = JSON.parse(localStorage.getItem(K)); if (!memo('Delirium.has3d')) { if (o && Array.isArray(o.my) && o.my.includes('bar.looks') && !o.my.includes('bar.solid')) { o.my.push('bar.solid'); localStorage.setItem(K, JSON.stringify(o)); } } note('Delirium.has3d', '1'); if (!memo('Delirium.hasgame')) { const o = JSON.parse(localStorage.getItem(K)); if (o && Array.isArray(o.my) && o.my.includes('bar.looks') && !o.my.includes('bar.hunt')) { o.my.push('bar.hunt'); localStorage.setItem(K, JSON.stringify(o)); } } note('Delirium.hasgame', '1'); } catch { /* it can be added by hand */ }
SnickerKit.icons.note = '<path d="M6 11.500V3l7-1.500V10"/><circle cx="4.300" cy="11.700" r="1.800"/><circle cx="11.300" cy="10.200" r="1.800"/>';
kit = SnickerKit.create({
  app: 'Delirium', version: VERSION, viewer,
  about: 'A fever dream of machinery that grows on a form: gears, pipes, stairs, ribs and rings find its surface, stand up on it and climb it, and every small part is printed with its own ornament and colors. People walk both sides of the stairs, up the walls and round the rings. Choose a head, a tower, a triangle, a knot and more, or load your own OBJ or STL model. Then travel through a whole city of them that curls up over your head, wander down a twisting hallway of apartments that never ends, ride a roller coaster through a carnival, step through doors that open onto the wrong place, climb a wall until it is your floor, watch yourself take wing, sink through a library without end, or melt it, loop it and fall into its eye.',
  credit: 'Color and ornament inspired by art by Charlie Lakel · Created with help from Claude AI',
  keys: [['Drag', 'Turn it'], ['Right-drag, or Shift + drag', 'Move it'], ['Scroll', 'Zoom'], ['Double-click', 'Back to the start view'], ['Space or M', 'Start / stop the motion'], ['G', 'Grow another'], ['Enter', 'Apply changes'], ['W A S D', 'Travel, when flying or walking'], ['Space / C', 'Up / down, when flying'], ['Shift', 'Faster'], ['V', 'See yourself from another side'], ['K', 'Add a keyframe'], ['Delete', 'Remove the chosen keyframe']],
  sections, presets, levels,
  actions: {
    open: () => fileIn.click(),
    random: () => adopt(surprise()),
    shelf: window.SnickerShelf ? () => shelfBtn.click() : null
  },
  export: { maxSize, render: async (w, h, mime, q) => { const c = await shot(w, h, fineness); return new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('This browser could not make a file that big')), mime, q)); },
    extra: [{ label: 'Record video (MP4)', icon: 'render', run: o => film('mp4', o) }, { label: 'Record video (WebM)', icon: 'render', run: o => film('webm', o) }, { label: 'Record a perfect loop (MP4)', icon: 'render', run: o => filmLoop('mp4', o) }, { label: 'Record a perfect loop (WebM)', icon: 'render', run: o => filmLoop('webm', o) }, { label: 'Record the keyframes (MP4)', icon: 'render', run: o => filmPath('mp4', o) }, { label: 'Record the keyframes (WebM)', icon: 'render', run: o => filmPath('webm', o) }, { label: 'Make up to five movies', icon: 'render', run: o => openMovies(o) }, { label: 'Make a poster', icon: 'render', run: () => makePoster() }, { label: 'Make a photo in the Darkroom', icon: 'render', run: () => makePhoto() }, { label: 'Copy a link to this picture', icon: 'render', run: () => shareLink() }] },
  onEdit: edited, needs: lacking, needsHide: true,
  onChange(id, v) {
    dirty = true; if (id === 'lens' && v !== 'none' && S.s3d && S.s3d !== 'off') kit.toast('Seen through rests in 3D: turn 3D off to see it'); if (id === 'flow') { shade = flowed > 0 && v > 0 ? shade + time * (flowed - v) / FLOW : -time * v / FLOW; flowed = v; } if ((id === 'palette' || id === 'iris') && flowed > 0) shade = -time * flowed / FLOW; if (id === 'place' || id === 'seed') stopPath(); if (id === 'place') arrive(v); if (id === 'trip') landed = '';
    if (id === 'songAt') { note(SONGKEY, v === 'start' ? v : ''); return; }
    if (id === 'lite') { note(LKEY, v === 'auto' ? '' : v); if (v !== 'light') { weary = false; tired = down = 0; note(WKEY); note(FKEY + '.down'); } fit(); return; }
    if (id === 'confirm') { localStorage.setItem(CKEY, v ? '1' : '0'); if (!v) applyPending(); return; }
    if (id === 'host' && v === 'mesh' && !imported) { say('Load an OBJ or STL file to grow on', 5000); setTimeout(() => { if (kit.get('host') === 'mesh') { kit.set('host', host && host.id !== 'mesh' ? host.id : 'head'); kit.commit(); } fileIn.click(); }, 0); return; }
    if (id === 'palette' && kit && kit.get('iris')) kit.set('iris', null);      // one of ours was chosen instead
    if (id === 'words' && S.host !== 'word') return;
    if (!GROWS.has(id) && id !== 'follow') return; grewAt = performance.now(); if ((id === 'zup' || id === 'mturn') && !imported) return;
    if (id === 'zup' || id === 'mturn') imported.host = null;
    const now = performance.now();
    if (S.confirm && now > explicitUntil && now - fieldTouch < 3000 && id !== 'host') { pending = true; applyBtn.hidden = false; }
    else { pending = false; applyBtn.hidden = true; needGrow = true; }
  }
});
kit.addTop(keysBtn); kit.addTop(gameBtn); kit.addTop(applyBtn); kit.addTop(stopBtn); S = kit.values;
{ const box = document.querySelector('.sk-pal[data-sec="music"] .sk-grid, .sk-sec[data-sec="music"] .sk-grid'), el = new Player(playerApp).el; el.dataset.with = 'song hush'; box.prepend(el); }

/* ── your own model ── */
async function openMesh(f) {
  if (!f) return; if (/^image\//.test(f.type)) return openPicture(f); if (!/\.(obj|stl)$/i.test(f.name)) { say('Delirium opens pictures, and .obj and .stl models', 5000); return; }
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
viewer.addEventListener('drop', e => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f && /^audio\//.test(f.type)) listen(() => ear.file(f), true); else openMesh(f); });

/* a 3D model sent from another app, for example a whole state from Landitory: always Y up, and it goes on the stand.
   Low, wide land gets thin growth and is seen from above, or its heights would be lost under the machinery */
const LAND = { density: .18, bare: 1.8, size: .7, ribs: 0, stairs: 0, coils: 1, coilSize: .7, chains: 0, rings: 1, spheres: .4, pipes: .4, gears: .6, skulls: 0, eyes: 2, balls: 0, serpents: 0, bands: 0 };
function isLand(pos) { const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < pos.length; i++) { lo[i % 3] = Math.min(lo[i % 3], pos[i]); hi[i % 3] = Math.max(hi[i % 3], pos[i]); } return hi[1] - lo[1] < .5 * Math.min(hi[0] - lo[0], hi[2] - lo[2]); }
/* item.as: what it is sent to be. stand: on its stand, city: the land of the Landitory city. Nothing said: whatever is on show */
async function fromShelf(f, item) {
  while (!window.delirium || !loading.over) await new Promise(r => setTimeout(r, 150));      // it can arrive before the first picture is there
  if (rec) { kit.toast('Stop the recording first, then load the model'); return; }
  const as = item && item.as, stay = as === 'city' || as !== 'stand' && S.place === 'land'; explicit(k => { if (!stay && k.get('place') !== 'stand') k.set('place', 'stand'); if (k.get('zup')) k.set('zup', false); })(kit);
  await openMesh(f); if (!imported || S.host !== 'mesh') return; if (!isLand(imported.raw.pos)) { if (as === 'city') kit.toast('That model is not flat-topped land, so it went on the stand', 6000); return; } const land = !!landOf(imported.raw); if (land) put({ landpick: 'mine' });      // and a city can be made of it
  if (as === 'city' && !land) kit.toast('There are no flat tops in that model, so it went on the stand', 6000); else if (stay) { if (S.place !== 'land') put({ place: 'land', morph: false, dive: false, nest: 0 }); dirty = true; return; }
  explicit(k => { k.setAll(LAND); k.commit(); })(kit); needGrow = true; pending = false; applyBtn.hidden = true;
  Object.assign(cam, HOME, { pitch: .62, zoom: 1.35, py: -.85 }); dirty = true;
}

/* ── picture ── */
let onCard = '', R, T = null, ownSea = null, ownMask = null, cave = null, wall = null, body = null, parts = buildParts();
function start() { ownSea = null; ownMask = null; cave = null; wall = null; body = null; city.b = null; city.job = null; city.run = null; dives = []; forms.clear(); grownForms.clear(); doff(false); R = createRenderer(gl, small); R.setParts(parts); R.onCraft = tile => { if (kit) kit.toast(tile ? 'Preparing the colors of this world… the first time this can take a minute' : 'Polishing… the first time this can take a minute'); }; carded = null; fit(); T = null; n = 0; onCard = ''; needGrow = true; R.tiles.then(() => { dirty = true; }); R.onReady(() => { dirty = true; }); }
start();
/* the card can be taken away at any time. Mostly the browser gives it back by itself; if not, the page is opened again just as it was */
let waiting = 0;
cv.addEventListener('webglcontextlost', e => {
  loading.done(); e.preventDefault(); R = null; if (vr && vr.session) vr.session.end().catch(() => {}); if (rec) rec.stop = rec.lost = true; cv.style.visibility = 'hidden'; say('Bringing the picture back…'); gone = true; clearTimeout(waiting);
  waiting = setTimeout(() => { const b = Object.assign(document.createElement('button'), { type: 'button', className: 'ep-back', textContent: 'Bring it back', onclick: () => { try { sessionStorage.setItem(BKEY, JSON.stringify({ v: { ...kit.values, ...(S.host === 'mesh' ? { host: 'head' } : {}) }, cam: { ...cam }, p: trip.p, yaw: trip.yaw, pitch: trip.pitch })); } catch { /* starts afresh */ } location.reload(); } }); msg.textContent = 'This device ran out of room for graphics. '; msg.append(b); }, 9000);
});
cv.addEventListener('webglcontextrestored', () => { clearTimeout(waiting); gone = false; cv.style.visibility = ''; say(''); start(); });
const style = () => ({ ...S, sides: S.base === 'auto' ? (host && host.sides) || 0 : +S.base, pal: palOf(S), voidc: S.ownBg ? S.bgc : null, wx: weatherOf(S, S.place) });
const stats = {};
/* ── what is to be seen at a moment: a grown object, a trip through a place, or a zoom that never ends ── */
const HINTS = { cube: 'somebody lives on the ceiling as well', rooms: 'climb any stairs and the room rolls over', library: 'step off the gallery and you sink slowly', works: 'mind the pendulums', foundry: 'some of the furnaces are watching you', marbles: 'let the marbles go first', paper: 'houses fold up as you come near', nave: 'the windows never stop blooming', disco: 'the ceiling is a dance floor too', funnel: 'the light at the bottom never comes nearer', blocks: 'mind the blocks', bones: 'look through the holes', forest: 'somebody lives in every stem', canyon: 'the road goes up forever', clouds: 'you can walk on the water', picture: 'every edge is a mirror', whirl: 'the street winds in forever, and so do you', crystal: 'every row of folds is turned a little further', temple: 'the sun never comes nearer, but the steps on both sides lead up', isles: 'every cell is a little cup', orbit: 'let go of the rail and fly out to the planets', moon: 'wait for the rocket to come back down', pagodas: 'mind the edge, it is a long way down', music: 'some of the black keys play by themselves', canvas: 'play a song and the shapes keep time', casas: 'the roofs are asleep, mostly', land: 'every block is a real place', cats: 'you may pass, if they say so', grove: 'the pillars are trees, and the light is leaves', mosaic: 'the bench winds on forever', bonework: 'the walls are breathing', signal: 'the city comes in bands, and they will not stay in place', copies: 'every house leaves copies of itself behind', corrupt: 'wait for the wave', pixels: 'come closer and it gets sharp', missing: 'walk on and the rest will load', mansion: 'the portraits are watching you. Come near a door and it opens by itself', maze: 'the tower stands over the way out', cubemaze: 'walk up a ramp and the room rolls over', toys: 'the steps lead up to the roofs', kaleido: 'fly close to a seam and see the towers meet themselves', folding: 'stay on the street and let the city close over you', blossom: 'the flower never stops opening', shards: 'fly through any piece of the mirror', clockwork: 'the ground you stand on turns with you', slicing: 'look up, no tower stays the way it is', portals: 'go through a ring and you are there', mobius: 'go once around and you are on the other side', cubes: 'walk over an edge and down is somewhere else', wave: 'stay on the street, it carries you up and over', modulus: 'every block is made of smaller blocks', spherical: 'the whole city is inside every ring', mirrorcube: 'walk up any wall and it becomes the ground', spiral: 'go on for eight blocks and you are back, only smaller', bowl: 'the rim is infinitely far away', ramp: 'look up, the next turn is full of houses too', foam: 'there is always room for a smaller bubble', prisms: 'every crystal is made of crystals', penrose: 'no two places here are the same', singing: 'the pearls gather where the ground stays still' };
function howTo() { if (drift) return; if (away()) kit.toast(S.trip === 'glide' ? 'Drag to look around' + (S.doors && S.place !== 'fair' && ['city', 'tunnel', 'hall'].includes(S.place) ? ' · ' + (coarse ? 'tap' : 'click') + ' an open door to go through it' : '') : coarse ? 'Drag to look · pinch to go · two fingers to slide · double-tap to keep going' : S.trip === 'fly' || S.place === 'deep' ? 'W A S D to fly · Space / C up and down · drag to look · Shift is faster' : 'W A S D to walk · drag to look' + (S.place === 'stairs' ? ' · however far you climb, you come back' : S.place === 'alice' ? ' · every door makes you bigger or smaller' : HINTS[S.place] ? ' · ' + HINTS[S.place] : ' · walk through any open door')); }
let stirred = false;      // the patterns wake up with the first music, not again each time it goes on
const listen = async (fn, fresh) => { if (rec) return; try { await fn(); put({ motion: true, ...(S.living > 0 || stirred && !fresh ? {} : { living: .35 }) }); stirred = true; kit.toast('Moving to: ' + ear.name); } catch (e) { kit.toast(e.name === 'NotAllowedError' ? 'The microphone was not allowed' : e.message); } };
const playSong = () => ear.kind === 'file' ? ear.play().catch(e => kit.toast(e.message)) : ear.song ? listen(() => ear.play()) : songIn.click(), forgetSong = () => { if (rec) return; ear.forget(); kit.toast('Your song is gone from this device'); };
const BUILD = () => S.place === 'hall' ? 'Building the apartments' : S.place === 'fair' ? 'Building the carnival' : S.place === 'planet' ? 'Building the planet' : S.place === 'stairs' ? 'Building the staircase' : S.place === 'alice' ? 'Building the hallway' : S.place === 'rooms' ? 'Building the rooms' : S.place === 'cube' ? 'Setting out the toys' : S.place === 'library' ? 'Filling the shelves' : S.place === 'works' ? 'Winding the clockwork' : S.place === 'foundry' ? 'Lighting the furnaces' : S.place === 'marbles' ? 'Polishing the marbles' : S.place === 'paper' ? 'Cutting the paper' : S.place === 'nave' ? 'Building the cathedral' : S.place === 'disco' ? 'Hanging the mirror ball' : S.place === 'funnel' ? 'Weaving the vortex' : S.place === 'blocks' ? 'Stacking the blocks' : S.place === 'bones' ? 'Growing the coral' : S.place === 'forest' ? 'Watering the mushrooms' : S.place === 'canyon' ? 'Paving the road' : S.place === 'clouds' ? 'Raising the waves' : S.place === 'picture' ? 'Raising the picture' : S.place === 'kaleido' ? 'Turning the kaleidoscope' : S.place === 'folding' ? 'Oiling the hinges' : S.place === 'blossom' ? 'Watering the blossom' : S.place === 'shards' ? 'Breaking the mirror' : S.place === 'clockwork' ? 'Winding up the city' : S.place === 'slicing' ? 'Slicing the towers' : S.place === 'portals' ? 'Opening the rings' : S.place === 'mobius' ? 'Twisting the street' : S.place === 'cubes' ? 'Stacking the cubes' : S.place === 'wave' ? 'Raising the waves' : S.place === 'modulus' ? 'Cutting up the ground' : S.place === 'spherical' ? 'Turning the city inside out' : S.place === 'mirrorcube' ? 'Polishing the mirrors' : S.place === 'spiral' ? 'Winding up the streets' : S.place === 'bowl' ? 'Going to the edge of infinity' : S.place === 'ramp' ? 'Paving the ramp' : S.place === 'foam' ? 'Blowing the bubbles' : S.place === 'prisms' ? 'Folding the crystals' : S.place === 'penrose' ? 'Laying the tiles' : S.place === 'singing' ? 'Tuning the ground' : S.place === 'whirl' ? 'Winding up the city' : S.place === 'temple' ? 'Raising the temple' : S.place === 'isles' ? 'Filling the honeycomb' : S.place === 'orbit' ? 'Docking at the station' : S.place === 'moon' ? 'Landing on the moon' : S.place === 'pagodas' ? 'Hanging up the pagodas' : S.place === 'music' ? 'Tuning the instruments' : S.place === 'canvas' ? 'Mixing the paint' : S.place === 'casas' ? 'Bending the houses' : S.place === 'land' ? 'Laying out the county' : S.place === 'cats' ? 'Waking the cats' : S.place === 'grove' ? 'Planting the pillars' : S.place === 'mosaic' ? 'Setting the tiles' : S.place === 'bonework' ? 'Growing the machine' : S.place === 'mansion' ? 'Lighting the candles' : S.place === 'signal' ? 'Looking for a signal' : S.place === 'copies' ? 'Copying the houses' : S.place === 'corrupt' ? 'Shuffling the city' : S.place === 'pixels' ? 'Counting the pixels' : S.place === 'missing' ? 'Loading most of the city' : S.place === 'toys' ? 'Stacking the toy blocks' : S.place === 'crystal' ? 'Growing the crystals' : S.place === 'deep' ? 'Building the fractal world' : 'Building the city';
let landed = '';
function arrive(v) { if (crossing) return; if (v !== 'stand') { if (!trip.s) trip.reset(); landed = ''; setTimeout(howTo, 0); } else { trip.s = 0; if (city.b && small) city.free(); } }
/* false until the place is there to be drawn */
/* the buildings are grown once and stay as they are, unless Growth and Structure were changed out there */
let grewAt = 0;
function reclad(now) {
  if (!R || rec || !GROWN.has(S.place)) return; const k = S.follow ? JSON.stringify(FOLLOWS.map(k => S[k])) : ''; if (k === city.wears) return; if (!now && (pending || performance.now() - grewAt < 400 || document.body.classList.contains('sk-scrubbing'))) return;
  if (city.b || city.job) { portal = null; city.free(); } city.wears = k; city.wear = k ? Object.fromEntries(FOLLOWS.map(k => { const p = kit.param(k); return [k, [S[k], p.dflt, p.def.max]]; })) : null; dirty = true;
}
function ready(q) {
  if (q.place === 'stand') return true; if (q === S || q.place === S.place) reclad(); if (city.b && (R.worn(q) || R.sorry)) return true;
  if (city.b) { const r = R; if (!r.waits) { say('Preparing the colors…'); r.waits = r.ready(q).catch(e => { console.error(e); r.sorry = true; }).then(() => { r.waits = null; say(''); dirty = true; }); } return false; }
  if (!city.job) { say(BUILD() + '… 0%'); city.build(R, small, f => say(BUILD() + '… ' + Math.round(f * 100) + '%')).then(() => { say(''); dirty = true; }).catch(e => { if (e.stale) return; console.error(e); loading.done(); say('The city could not be built: ' + e.message, 7000); }); } return false;
}
const masks = () => city.b ? city.masks.hung : (ownMask ||= city.loneMask(R));
const eyed = id => formsFrom(id, h => h.eyes.length), IDENT = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
/* a totem: the right half, and the same half again, turned round. Two solid halves that meet in the middle, so one can walk round it */
const halved = it => { const M = it.M.slice(), x = it.M[12]; M[0] = -M[0]; M[4] = -M[4]; M[8] = -M[8]; return [{ ...it, half: [1, x] }, { ...it, M, half: [-1, x], inv: p => { const q = it.inv ? it.inv(p) : p; return [-q[0], q[1], q[2]]; } }]; };
/* ── the camera in time with the song ── engine/beats.js knows the beats and says how far it stands off; whoever steers by hand, or plays a game, is left alone */
const lead = new Conductor(), songNow = () => ear.tape ? ear.loop && ear.length ? (ear.from + ear.tape.at) % ear.length : ear.from + ear.tape.at : ear.kind === 'file' && ear.audio ? ear.audio.currentTime : null, steered = () => away() && S.trip !== 'glide' && !play && !rec;
function inTime(dt) { if (ear.song && (S.beatcam !== 'none' || S.keysbeat)) lead.learn(ear.song); return S.beatcam === 'none' && !lead.w ? false : lead.step(dt, S.beatcam !== 'none' && ear.on && !steered() && !hunt.on && !maze.on && !esc.on, songNow(), ear); }
const flowing = () => { const P = S.beatcam === 'none' ? null : lead.pose(S.beatcam, S.beatbig, S.beatevery); return P ? P.flow : 1; };
const easeIO = x => x * x * (3 - 2 * x), sat = x => Math.max(0, Math.min(1, x));
/* the next one inside the pupil: three objects with eyes, each found in the eye of the one before */
function diver(q, k) {
  const key = growKey({ ...q, host: HOSTS[q.host] && HOSTS[q.host].late ? 'late' : '', seed: q.seed }); if (key !== diveKey) { dives.forEach(d => d && d.W.free()); dives = []; diveKey = key; } const EYES = eyed(q.host), n = EYES.length, i = ((k % n) + n) % n, first = Math.max(0, EYES.indexOf(q.host));
  if (!dives[i]) { const id = EYES[(first + i) % n], h = laced(libraryHost(id), q), g = grow(h, { ...q, seed: q.seed + i, rings: Math.min(q.rings, 1), lean: small || lite() }); dives[i] = { h, W: R.upload(h, g, q.seed + i) }; } return dives[i];
}
const DIVE = 15;
function divePath(d, s, aspect, fov) {
  const e = d.h.eyes[0], ax = norm3([e[4], e[5], 1]), tn = Math.tan(fov * Math.PI / 360), rp = e[3] * .183, end = .9 * rp / (tn * Math.hypot(1, aspect)), c0 = camera(aspect, { yaw: HOME.yaw, pitch: HOME.pitch, zoom: 1, px: 0, py: 0 }, fov), g = Math.log(end / c0.dist) * s, dist = c0.dist * Math.exp(g);
  const pupil = [0, 1, 2].map(i => e[i] + ax[i] * e[3]), m = easeIO(sat(s * 2.1)), a = easeIO(sat(s * 1.5)), d0 = norm3(c0.eye.map((v, i) => v - c0.at[i])), dir = norm3(d0.map((v, i) => v + (ax[i] - v) * a)), at = c0.at.map((v, i) => v + (pupil[i] - v) * (1 - (1 - m) * dist / c0.dist)), eye = at.map((v, i) => v + dir[i] * dist);
  const f = dir.map(v => -v), X = norm3(cross3(f, [0, 1, 0])), Y = cross3(X, f), q = pupil.map((v, i) => v - eye[i]), z = dot3(q, f);
  return { z, cam: { fixed: true, eye, at, dist, fov, yaw: HOME.yaw, look: null, scene: { items: [{ W: d.W, M: IDENT }], near: Math.max(.006, Math.min(dist * .4, dist - 2.6 > .04 ? dist - 2.6 : 9)) }, port: [...pupil, rp] }, at: [dot3(q, X) / z / tn / 2, dot3(q, Y) / z / tn / 2, end / z, 0], end };
}
/* one form on its way to the next: the machinery folds away, the form flows, and new machinery grows */
const SHIFT = 16; function shapes(q, t) {
  const L = formsFrom(q.host), first = L.indexOf(q.host) < 0 ? 0 : L.indexOf(q.host), nth = k => L[(first + k * 5) % L.length], k = Math.floor(t / SHIFT), u = t / SHIFT - k, key = growKey({ ...q, host: HOSTS[q.host] && HOSTS[q.host].late ? 'late' : '' });
  const have = k => { const id = key + '#' + k; let w = forms.get(id); if (!w) { const h = laced(libraryHost(nth(k)), { ...q, seed: q.seed + k }), g = grow(h, { ...q, host: h.id, seed: q.seed + k, lean: small || lite() }); w = { h, W: R.upload(h, g, q.seed + k), k }; forms.set(id, w); for (const [j, v] of forms) if (forms.size > 3 && v !== w && Math.abs(v.k - k) > 1) { v.W.free(); forms.delete(j); } } return w; };
  const a = have(k); let grown = 1, morph = 0; if (k > 0 && u < .16) grown = easeIO(u / .16); if (u > .62) { grown = 1 - easeIO(sat((u - .62) / .16)); if (!a.next) { a.next = true; const b = have(k + 1), v = a.h.mesh.v, n = v.length / 9, D = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const p0 = [v[i * 9], v[i * 9 + 1], v[i * 9 + 2]]; let p = p0; for (let s = 0; s < 7; s++) { const d = b.h.field.sd(p); if (Math.abs(d) < .004) break; const g = b.h.field.grad(p); p = [p[0] - g[0] * d * .95, p[1] - g[1] * d * .95, p[2] - g[2] * d * .95]; } for (let j = 0; j < 3; j++) D[i * 3 + j] = p[j] - p0[j]; } R.morphTo(a.W, D); } morph = easeIO(sat((u - .78) / .22)); }
  return { a, grown, morph };
}
const SLIP = 13;
const rollAt = (q, t) => { if (!(q.slip > 0)) return q.sway || 0; const u = t * (.35 + q.slip * 1.3) / SLIP, k = Math.floor(u), f = sat((u - k - .72) / .28); return Math.PI / 2 * (k + easeIO(f)) + .05 * Math.sin(t * .5) * q.slip + (q.sway || 0); };
const rolled = (c, a) => { if (!a) return c; const f = norm3(c.at.map((v, i) => v - c.eye[i])), X = norm3(cross3(f, [0, 1, 0])), Y = cross3(X, f); return { ...c, up: [0, 1, 2].map(i => Y[i] * Math.cos(a) + X[i] * Math.sin(a)) }; };
const fineOf = p => (small ? 7 : 1.5) * (p === 'mirrors' ? 1.9 : 1);
/* where ribbons of light have to be small to be seen, and where there is a form for the glass. Elsewhere it is everything */
const TIGHT = { funnel: .8, blocks: .8, library: .95, alice: .6, deep: .9, rooms: .95, hall: .6, bones: .8, bonework: .8, mansion: .8, works: .8, foundry: .9, marbles: .9, crystal: .8 }, FORMED = new Set(['city', 'planet', 'tunnel', 'fair', 'hall', 'mirrors', 'bones', 'clouds', 'picture']);
const ballOf = q => ballAt(q.inside === S.inside ? easeIO(city.turned) : +!!q.inside), ballNow = q => q.place === 'planet' ? ballOf(q) : 0;
const foldOf = q => ({ much: q.fold, speed: q.fspeed, pieces: q.fpieces, twist: q.ftwist, way: q.fway, rise: q.frise, wide: q.fwide, mx: q.modx, my: q.mody, angle: q.modangle, shiftx: q.modshiftx, shifty: q.modshifty, color1: q.modcolor1, speed1: q.modspeed1, color2: q.modcolor2, speed2: q.modspeed2, paint: q.modpaint, side: q.modside, amount: q.sphamt, exponent: q.sphexp, invert: q.sphinv, ball: q.sphball, breathe: q.sphmove, depth: q.fmdepth, dish: q.fmdish, gap: q.fmgap, bubble: q.fmbubble, angle1: q.fmangle, turn1: q.fmturn, copy1: q.fmcopy, step: q.fmstep, waves1: q.fmwaves, waves2: q.fmwaves2, high1: q.fmhigh, pace: q.fmpace, cells: q.mzcells, high: q.mzhigh, winding: q.mztwist, broken: q.glhow, bits: q.glsize, rush: q.glpace, side: q.cbside, low: q.cbhigh });
function placeScene(q, kind, at, view, over) {
  const more = view.past && !(q.place && q.place !== kind) ? view.past.filter((_, i) => i % 3 === 0 && i).map(e => ({ eye: e.eye, f: e.f, X: e.X, Y: e.Y })) : null, sc = city.scene(kind, { ball: ballOf(q), past: more, lean: small, views: [{ ...view, near: view.seen }, ...(more || []).map(e => ({ ...e, fov: view.fov, aspect: view.aspect }))], seed: q.seed, at, view, curl: q.curl2, fold: foldOf(q), solo: R.solo, twist: q.hturn, bends: q.hbend, snakes: q.snakes, faces: q.faces, tall: q.giants > 0, echo: q.echo, t: time, ear: [ear.low * S.beat, ear.mid * S.beat, ear.high * S.beat], water: q.water, doors: q.doors, dolls: q.dolls, over, bob: trip.bob + trip.s * 14, yaw: trip.yaw, ride: kind === q.place && trip.ride ? trip.s : null, seen: view.seen }), near = 1 - .45 * Math.max(q.night, q.water) * (kind === 'toys' ? 0 : 1);
  sc.tight = TIGHT[kind] || 0; sc.formless = !FORMED.has(kind);
  if (kind === 'planet' && q.haze > .45) { const k = 1 - (q.haze - .45) * 1.55; sc.fog = [sc.fog[0] * k, sc.fog[1] * k, sc.fog[2], sc.fog[3]]; }      // its horizon is so near that haze has to come closer
  sc.fog = [sc.fog[0] * (1.5 - q.haze) * near, sc.fog[1] * (1.45 - q.haze) * near, sc.fog[2], sc.fog[3] || 0]; return sc;
}
/* ── wrong doors: the nearest one stands open, and what is behind it is drawn from where it puts the camera ── */
let portal = null, needSolo = false, crossing = false, told = false, portSize = null; const links = {};
function doorway(q, st, c, w, h, n, hq) {
  portal = null; const P = c.here || trip.p, mine = esc.on && q.place === esc.here.w, A = mine ? esc.view(P) : city.nearest(city.doorsNear(q.place, q.seed, P), P); needSolo = !!A && A.to === 'mirrors' && A.dist < 6; if (!A || A.dist > OPENS) return null;
  const e = carried(c.scene.bent || ((x, y, z) => [x, y, z]), A.R, [A.p[0] - P[0], A.p[1], A.p[2] - P[2]]), l = inside(e.R, c.eye.map((v, i) => v - e.o[i])); portal = { A, e }; if (l[0] > .011) return null;
  const mid = e.o.map((v, i) => v + e.R[1][i] * .37 - c.eye[i]), z = dot3(mid, c.f), tn = Math.tan(c.fov * Math.PI / 360); if (z < -.5 || Math.abs(dot3(mid, c.X)) > z * tn * w / h + 1.3 || Math.abs(dot3(mid, c.Y)) > z * tn + 1.1) return null;
  const B = A.B || city.beyond(A, q.seed, links), q2 = mine ? lighter({ ...q, ...B.look.look, place: B.kind, seed: B.look.seed }) : q, go = v => out(B.R, inside(e.R, v)), eye = out(B.R, l), f = go(c.f), up = go(c.up), X = norm3(cross3(f, up)), Y = cross3(X, f); eye[1] += B.p[1]; const yaw = Math.atan2(f[0], f[2]), kt = 2 * Math.tan(c.fov * Math.PI / 360);
  const over = B.over ? !q.hflip : B.kind === 'hall' ? !!links.over : false, c2 = { eye, at: eye.map((v, i) => v + f[i]), up, dist: 1, fov: c.fov, yaw, pan: [-yaw / kt, Math.asin(Math.max(-1, Math.min(1, f[1]))) / kt], beatT, beat: ear.low * S.beat, clip: [...B.R[0].map(v => -v), .001] };
  c2.scene = placeScene({ ...q2, place: '' }, B.kind, [B.p[0], eye[1], B.p[2]], { eye, f, X, Y, fov: c.fov, aspect: w / h }, over);
  const k = Math.min(1, (small ? 1280 : 2048) / Math.max(w, h)), [pw, ph] = !hq && portSize || [Math.round(w * k), Math.round(h * k)]; c2.pxH = ph; const st2 = { ...st, ...(mine ? { ...q2, pal: palOf(q2), night: nightOf(q2) } : {}), fine: fineOf(B.kind), wx: weatherOf(q, B.kind), giants: TALL.has(B.kind) ? q.giants : 0 }; if (c.dome != null) c2.dome = 0;
  if (c.eyes) { const both = c.eyes.map((e, i) => ({ tex: R.peek(2 + i, pw, ph, st2, eyeOf(c2, e, i), time, hq || 1, n, e.sh), at: [0, 0, 1, 0] })); return { ...both[0], both }; }
  return { tex: R.peek(2, pw, ph, st2, c2, time, hq || 1, n), at: [0, 0, 1, 0] };
}
/* from one place to the next without a step in between */
function through(p0) {
  if (esc.on) { escPass(p0); return; } if (!S.doors) return; const A = city.nearest(city.doorsNear(S.place, S.seed, trip.p), trip.p); if (!A) return; const at = p => inside(A.R, p.map((v, i) => v - A.p[i])), a = at(p0), l = at(trip.p);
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
  if (!portal || trip.ride || rec) return false; const h1 = handAt(x, y), c = outside(S) && !deepIn() ? chase(S, null, S.tfov, rollAt(tripped(S, time), time)) : trip.camera(S.tfov, rollAt(tripped(S, time), time)), tn = Math.tan(c.fov * Math.PI / 360), u = h1.x * tn * h1.aspect, v = h1.y * tn, d = [0, 1, 2].map(i => c.f[i] + c.X[i] * u + c.Y[i] * v), { e, A } = portal, l = inside(e.R, c.eye.map((q, i) => q - e.o[i])), m = inside(e.R, d), t = -l[0] / m[0];
  if (!(l[0] < 0 && t > 0) || Math.abs(l[2] + m[2] * t) > DOOR.w || l[1] + m[1] * t < 0 || l[1] + m[1] * t > DOOR.h) return false; trip.yaw += trip.ly; trip.pitch += trip.lp; trip.ly = trip.lp = 0; trip.goal = { A }; dirty = true; return true;
}
/* returns the settings and the camera to draw with. hpx: how tall the picture is. two: with two eyes, eyes(camera, aspect) says where they are
   and head(camera), in a headset, where the head is; then the camera has .eyes */
function moment(q, w, h, n, hq, two) {
  q = lighter(tripped(q, time)); const m = instant(q, w, h, n, hq, two); if (q.smear > 0 && !q.dive && !m.c.past) m.c.past = pastOf(q, m.c); if (two && !m.c.eyes) m.c.eyes = two.eyes(m.c, w / h); if (two) m.st.grain = 0; return m;
}
/* ── you, seen from outside ── the camera hangs on an arm that swings round the traveler. Where something is in the way, the arm is shorter.
   What the body does (trip.arm, wing, amp, sp, face, flap, lean) changes a little at every step of the way, so a film has it as well */
const outside = q => q.tview !== 'eyes' && !!VIEWS[q.tview], deepIn = () => S.place === 'deep', FALLS = new Set(['funnel', 'blocks', 'kaleido', 'blossom', 'shards']), EDGES = new Set(['orbit', 'isles', 'pagodas', 'library', 'portals']);
const eyesUp = k => city.own[k] && city.own[k].eye || .19, riding = () => !!trip.ride && S.place === 'fair', airy = () => !riding() && (S.trip !== 'walk' || deepIn() || FALLS.has(S.place));
/* which way ahead is, and up */
const aheadOf = deep => deep ? (c => ({ f: c.f, u: c.up }))(deep.camera(60, 0)) : trip.ride ? { f: trip.ride.T, u: trip.ride.U } : { f: [Math.sin(trip.yaw), 0, Math.cos(trip.yaw)], u: [0, 1, 0] };
function arm(q, deep, f, u, d) {
  const back = f.map(v => -v), p0 = deep ? [0, 0, 0] : trip.p, own = city.own[q.place], top = deep ? 1e9 : own ? own.top(trip.p) : q.place === 'hall' ? .97 : q.place === 'tunnel' ? 4.7 : 20;
  const free = deep ? v => deep.roomy(v) : v0 => { const v = own && own.seenFrom ? [v0[0], v0[1] + own.seenFrom(q.seed, v0, trip.p), v0[2]] : v0; return v[1] > top + .1 ? 0 : Math.min(own && own.gap ? own.gap(q.seed, v) : city.clear(q.place, q.seed, v, q.hflip), v[1] - (own && own.low != null ? own.low : city.ground(q.place, q.seed, v))); }; return skin => room(free, mad3(p0, u, aim(q)), back, d, skin);
}
/* at the chest of somebody on their feet, at the middle of somebody in the air */
const tread = q => { const w = city.own[q.place]; return w && w.tread ? w.tread(trip.p) : 0; }, aim = q => tread(q) + (1 - (trip.wing || 0)) * (q.tview === 'behind' || q.tview === 'above' ? -.03 : -.07), mad3 = (a, b, s) => a.map((v, i) => v + b[i] * s), shift = (c, k) => c.gap ? { ...k, eye: k.eye.map((v, i) => v + c.gap[i]), at: k.at.map((v, i) => v + c.gap[i]) } : k;
function chase(q, deep, fov, roll, bare) {
  const own = !deep && city.own[q.place], lens = own && own.lens && q.trip !== 'walk', o = orbit(q.tview, trip.wing || 0, fov), { u } = aheadOf(deep); if (q.tview === 'side') o.a *= trip.side ?? 1; o.e = Math.min(1.35, o.e + (trip.up || 0)); let c, turn = null;
  if (deep) { turn = [trip.ly + o.a, trip.lp - o.e]; c = deep.camera(fov, roll, ...turn); }
  else { const T = Object.create(trip); T.ly = trip.ly + o.a; T.lp = trip.lp - o.e; T.bank = (trip.bank || 0) * .4; T.lift = (trip.lift || 0) * .5; if (!trip.ride) T.pitch = trip.pitch * Math.cos(o.a) * (q.tview === 'above' ? .3 : .7); c = T.camera(fov, roll); }
  if (lens) return { ...c, here: trip.p, gap: [0, own.over(q.seed, trip.p) - trip.p[1], 0].map(v => -v), big: 4.2 };
  if (bare) return c; const reach = arm(q, deep, c.f, u, o.d); let d = Math.min(o.d * (trip.arm == null ? 1 : trip.arm), reach(trip.arm == null ? .10 : .045)); if (d < .20) return { ...(deep ? deep.camera(fov, roll, trip.ly, trip.lp) : trip.camera(fov, roll)), here: trip.p, gap: [0, 0, 0] };      // no room at all: then through one's own eyes
  const off = mad3(u.map(v => v * aim(q)), c.f, -d); if (deep) return { ...c, gap: off, turn, eye: off, at: mad3(off, c.f, 1) }; const b = ballNow(q), flat = b ? 1 / (1 + Math.max(0, trip.p[1] * b)) : 1, here = trip.p.map((v, i) => v + off[i] * (i === 1 ? 1 : flat)); if (own && own.seenFrom) here[1] += own.seenFrom(q.seed, here, trip.p); const eye = [0, here[1], 0]; return { ...c, here, gap: off, eye, at: mad3(eye, c.f, 1) };
}
/* the figure takes its place in the picture, and whoever looks at somebody looks at them */
function meet(q, c, deep) {
  if (!c.big && Math.hypot(...c.gap) < .1) return; const { f, u } = aheadOf(deep), a = trip.face || 0, r = cross3(f, u), F = trip.ride || deep ? f : f.map((v, i) => v * Math.cos(a) - r[i] * Math.sin(a)), bent = c.scene.ball ? null : c.scene.bent || (q.place === 'hall' ? city.hall.bent(city.hall.bend(c.here[2], q.hturn, q.hbend)) : null);
  const off = deep ? [0, 0, 0] : [-c.gap[0], c.here[1] - c.gap[1] + tread(q), -c.gap[2]]; body ||= new Self(R); const L = body.items(q, trip, { off, eye: deep ? 0 : c.here[1], F, U: u, own: eyesUp(q.place), bend: bent && ((A, o) => carried(bent, A, o)), big: c.big, far: c.big ? c.dist : 0, mood: riding() ? 'ride' : '' }); c.scene.items = [...c.scene.items, ...L]; if (q.who === 'astro' && trip.wing > .04) c.scene.sparks = true; c.look = c.me = Array.from(L[0].M.slice(12, 15));
}
/* a step of the body: wings that open and beat, legs that swing, and the arm of the camera */
function follow(dt, moving) {
  if (!outside(S) || !city.b) { trip.arm = trip.was = null; return false; } const deep = deepIn() ? city.deep : null, p = trip.p, was = trip.was, D = deep && deep.v || [0, 0, 0], glides = S.trip === 'glide', at = deep ? deep.p : p, fresh = !was || trip.arm == null || was.place !== S.place || was.view !== S.tview && !dt || Math.hypot(...was.p.map((v, i) => v - at[i])) > 1.2;
  let air = airy() ? 1 : 0; if (!air && !riding() && EDGES.has(S.place) && city.clear(S.place, S.seed, [p[0], p[1] - eyesUp(S.place) - .05, p[2]], S.hflip) > .24) air = 1;      // nothing underfoot
  const tall = city.own[S.place] && city.own[S.place].walk; if (!air && !riding() && !tall && p[1] - city.ground(S.place, S.seed, p) - eyesUp(S.place) > .30) air = 1;
  const go = glides ? S.motion ? 1 : was ? trip.sp : .8 : deep ? Math.hypot(...D) / 1.1 : air ? Math.hypot(...trip.v) / 1.1 : Math.hypot(trip.v[0], trip.v[2]) / .3, sp = Math.min(1, go), ease = r => fresh ? 1 : 1 - Math.exp(-dt * r), to = (k, v, r) => { const d = v - (trip[k] || 0); trip[k] = (trip[k] || 0) + d * ease(r); return Math.abs(d) > 2e-3; };
  let more = false; const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), yaw = trip.yaw, turned = was && dt > 0 && !deep && !trip.ride ? wrap(yaw - was.yaw) / dt : 0; let face = trip.face || 0;
  if (!glides && !deep && Math.hypot(trip.v[0], trip.v[2]) > .06) face += wrap(wrap(Math.atan2(trip.v[0], trip.v[2]) - yaw) - face) * ease(7); else if (glides) face *= 1 - ease(5); if (face !== trip.face) { more = Math.abs(face - (trip.face || 0)) > 1e-3; trip.face = face; }
  more = to('wing', air, 2.2) || more; more = to('sp', air ? sp : 0, 3) || more; more = to('amp', air || riding() ? 0 : sp, 8) || more; to('lean', glides && !trip.ride ? Math.max(-.6, Math.min(.6, (trip.bank || 0) + turned * .25)) : air ? Math.max(-.6, Math.min(.6, turned * .22)) : 0, 3); to('tip', air && !trip.ride && !deep ? trip.pitch * .8 : 0, 4);
  if (S.motion || moving) { trip.flap = (trip.flap ?? .9) + dt * air * (glides ? 4.6 : 5.2 - 1.2 * sp + (trip.v[1] > .1 ? 2 : 0)); more = more || air > 0; }
  const o = orbit(S.tview, trip.wing, S.tfov), T = chase(S, deep, S.tfov, 0, true), { u } = aheadOf(deep), reach = T => T.big ? 1 : arm(S, deep, T.f, u, o.d)(.10) / o.d; let want = reach(T);
  /* where there is a wall or a step in the way, it goes higher, or round to the other side */
  const side = trip.side ?? 1, up = trip.up || 0; trip.sideTo ||= 1; trip.upTo ||= 0; const tryOut = (a, b) => { trip.side = a; trip.up = b; const w = reach(chase(S, deep, S.tfov, 0, true)); trip.side = side; trip.up = up; return w; };
  if (!T.big) { const now = tryOut(trip.sideTo, trip.upTo), easy = trip.upTo > 0 && tryOut(trip.sideTo, Math.max(0, trip.upTo - .4)) > .8; if (now < .55 || easy) { let best = easy ? 0 : now + .15; for (const [a, b] of [[1, 0], [-1, 0], [1, .4], [-1, .4], [1, .8], [-1, .8]].map(([a, b]) => [a * trip.sideTo, b])) { if (a !== trip.sideTo && S.tview !== 'side') continue; const w = tryOut(a, b); if (w > best) { best = w; trip.sideTo = a; trip.upTo = b; if (w > .7) break; } } } }
  const quick = want < .4 ? 4.5 : 2.2; more = to('side', trip.sideTo, quick) || more; more = to('up', trip.upTo, quick) || more; if (fresh) want = reach(chase(S, deep, S.tfov, 0, true));
  if (fresh || trip.arm == null) trip.arm = want; else { const d = want - trip.arm; trip.arm += d * ease(d < 0 ? 12 : 2.2); more = more || Math.abs(d) > .004; }
  trip.was = { place: S.place, view: S.tview, yaw, p: at.slice() }; return more;
}
/* a world may have a camera of its own */
const lensed = (q, c) => { const w = city.own[q.place]; return w && w.lens && c.dome == null ? w.lens(c, q.trip === 'walk') : c; };
function instant(q, w, h, n, hq, two) {
  const r = instant1(q, w, h, n, hq, two); if (brk && LONE(q.place)) r.c.brk = brk; return r;
}
function instant1(q, w, h, n, hq, two) {
  const P = two && two.head || q.dive ? null : lead.pose(S.beatcam, S.beatbig, S.beatevery); if (!P) return instant0(q, w, h, n, hq, two);
  const a = [cam.yaw, cam.pitch, cam.zoom, trip.ly, trip.lp]; cam.yaw += P.yaw + P.turn; cam.pitch = Math.max(-1.3, Math.min(1.45, cam.pitch + P.pitch)); cam.zoom *= Math.exp(P.near); trip.ly += P.yaw * .8; trip.lp += P.pitch * .8;
  try { return instant0({ ...q, sway: (q.sway || 0) + P.lean, tfov: Math.max(30, Math.min(112, q.tfov * Math.exp(-P.near * .75))) }, w, h, n, hq, two); } finally { [cam.yaw, cam.pitch, cam.zoom, trip.ly, trip.lp] = a; }
}
const nightOf = q => q.place === 'disco' ? Math.max(q.night, .85) : q.place === 'foundry' ? Math.max(q.night, .5) : q.night;
function instant0(q, w, h, n, hq, two) {
  const aspect = w / h, b = S.beat * (ear.on ? 1 : 0), st = { ...q, pal: palOf(q), voidc: q.ownBg ? q.bgc : null, wx: weatherOf(q, q.place), giants: TALL.has(q.place) ? q.giants : 0, fworks: skyOver(q) ? q.fworks : 0, booms }; let c; st.night = nightOf(q);      // a disco is dark, and what shines there glows
  if (ear.low + ear.high > .01) { st.melt = Math.min(1, q.melt + ear.high * .16 * S.beat); st.halo = Math.min(1, q.halo * (1 + ear.hit * .5 * S.beat)); st.living = Math.min(1.5, q.living * (1 + ear.mid * S.beat)); }
  if (q.place === 'picture') lay(q, hq); if (q.place === 'land') till(q, hq);
  if (q.place !== 'stand' && city.b) {
    const deep = q.place === 'deep' ? city.deep.told(q.frshape) : null; if (deep && deep.seed !== q.seed) deep.seek(q.seed, q.seed === S.seed ? trip.s : 2.4); const out = outside(q) && !(two && two.head); c = out ? chase(q, deep, q.tfov, rollAt(q, time)) : deep ? deep.camera(q.tfov, rollAt(q, time), trip.ly, trip.lp) : trip.camera(q.tfov, rollAt(q, time)); if (two && two.head) c = two.head(c); else { c = lensed(q, c); if (c.big) for (const k of ['eye', 'at', 'focus']) c[k] = [c[k][0], c[k][1] - c.gap[1] * .6, c[k][2]]; } if (q.smear > 0) c.past = pastOf(q, c, deep); c.scene = placeScene(q, q.place, c.here || trip.p, { seen: out, eye: c.eye, past: c.past, f: c.f, X: c.X, Y: c.Y, fov: c.fov, aspect }, q.hflip); if (hunt.on && q.place === hunt.w) c.scene.items.push(...hunt.items(R, c.here || trip.p, c.eye)); if (maze.on && q.place === maze.w) c.scene.items.push(...maze.items(R, c.here || trip.p, c.eye, c.f)); if (two) c.eyes = two.eyes(c, aspect); st.sides = 0; st.fine = fineOf(q.place); if (esc.on && q.place === esc.here.w) c.scene.items.push(...esc.items(R, c.here || trip.p, c.eye, city.leaf, city.frame)); if (q.doors || esc.on) c.inner = doorway(q, st, c, w, h, n, hq); else portal = null; c.look = c.eye; if (out) meet(q, c, deep); c.beatT = beatT; c.beat = ear.low * S.beat; return { st, c };
  }
  if (q.dive) {
    const u = time / DIVE, k = Math.floor(u), s = u - k, A = diver(q, k), P = divePath(A, s, aspect, q.fov), B = diver(q, k + 1), C = diver(q, k + 2), at0 = d => divePath(d, 0, aspect, q.fov); c = P.cam; st.sides = 0; st.gaze = 0; c.beatT = beatT; const tn = Math.tan(q.fov * Math.PI / 360), both = (p, E, t) => E.map((e, i) => ({ tex: t[i] || t[0], at: [p.at[0] - (e.o[0] / p.z + e.sh[0]) / tn / 2, ...p.at.slice(1)] })); if (two) c.eyes = two.eyes(c, aspect);
    if (n === 0) { const H = Math.min(h, 1100), fit = P.at[2] * 1.5, r = fit > .55 ? 1 : fit > .26 ? .5 : fit > .13 ? .25 : .125, h1 = Math.max(48, Math.round(H * r)), m = lite() ? 1 : q.motion ? 3 : 10; const c2 = at0(C); c2.cam.pxH = 200; const inner = R.well(1, Math.round(72 * aspect), 72, st, c2.cam, time, 3), b1 = at0(B); b1.cam.inner = { tex: inner, at: b1.at }; if (two) { const E = two.eyes(b1.cam, aspect); b1.cam.inner.both = both(b1, E, [inner]); well0 = E.map((e, i) => R.well(i * 4, Math.round(h1 * aspect), h1, { ...st, grain: 0 }, eyeOf(b1.cam, e, i), time, m, e.sh)); } else well0 = [R.well(0, Math.round(h1 * aspect), h1, st, b1.cam, time, m)]; }
    c.inner = { tex: well0[0], at: P.at, both: c.eyes && both(P, c.eyes, well0) }; return { st, c };
  }
  st.sides = q.base === 'auto' ? (HOSTS[q.host] && HOSTS[q.host].sides) || 0 : +q.base; c = camera(aspect, null, q.fov, q.under && !q.nest);
  if (q.nest) { c = rolled(nested(q, { ...c, aspect }, time), rollAt(q, time)); st.sides = 0; st.fine = small ? 4 : 1.7; c.look = c.eye; c.beatT = beatT; c.beat = ear.low * S.beat; return { st, c }; }
  if (q.morph) { const m = shapes(q, time); c.scene = { items: [{ W: m.a.W, M: IDENT }], morph: m.morph, grown: m.grown }; if (q.base === 'auto') st.sides = 0; }
  c = rolled(c, rollAt(q, time)); c.beatT = beatT; c.beat = ear.low * S.beat;
  if (q.water > 0) { const S1 = city.b ? city.sea : (ownSea ||= new Sea(R)), L = c.scene ? c.scene.items : [{ W: R.solo, M: IDENT }], swim = (to, t, k) => S1.around((W, M, p, r, scale, tint) => to.push({ W, M, scale, tint, k }), t), echoes = []; swim(L, time); if (q.echo > 0) for (const m of moments(time, small)) swim(echoes, m.at, m.k); c.scene = { ...c.scene, items: L, echoes }; }
  if (q.totem) { const L = (c.scene ? c.scene.items : [{ W: R.solo, M: IDENT }]).flatMap(it => it.k == null && !it.tint && (it.W === R.solo || c.scene && c.scene.morph != null) ? halved(it) : [it]); c.scene = { ...c.scene, items: L }; }
  if (q.faces > 0) { const L = c.scene ? c.scene.items : [{ W: R.solo, M: IDENT }]; faceRing(masks(), q.faces, time, (W, M, p, r, scale, tint, inv) => L.push({ W, M, scale, tint, inv, bright: true })); c.scene = { ...c.scene, items: L }; }
  if (two && two.head) c = two.head(c); else if (q.grotto) { const g = (cave ||= new Grotto(R)).item(c, aspect, q, small); c.scene = { ...c.scene, items: [...(c.scene ? c.scene.items : [{ W: R.solo, M: IDENT }]), g.it], near: g.near, framed: true }; }
  if (q.carve && !(two && two.head)) { const g = (wall ||= new Carved(R)).items(c, aspect, q.seed, small || lite()); c.scene = { ...c.scene, items: [...(c.scene ? c.scene.items : [{ W: R.solo, M: IDENT }]), ...g.items], near: c.scene && c.scene.near, wall: g.far, framed: true }; }
  /* eyes: at the pointer while things move, else straight at you */
  c.look = c.eye; if (point && q.motion && !rec && !(two && two.head)) { const f = norm3(c.at.map((v, i) => v - c.eye[i])), X = norm3(cross3(f, c.up || [0, 1, 0])), Y = cross3(X, f), tn = Math.tan(c.fov * Math.PI / 360), z = c.dist * .55; c.look = c.eye.map((v, i) => v + (f[i] + X[i] * point[0] * tn * aspect + Y[i] * point[1] * tn) * z); c.shy = true; } return { st, c };
}
/* ── the trip dial: one hand on all of it. The first quarter breathes, then time smears and all sways, and at the end the picture folds.
   Slow waves let them take turns, so it never settles, and nothing flashes. What was set by hand stays at least as strong ── */
function tripped(q, t) {
  const a = q.dial; if (!(a > 0)) return q; const up = (x, y) => easeIO(sat((a - x) / (y - x))), wave = (s, o) => .5 + .5 * Math.sin(t * s + o), most = (k, v) => Math.max(q[k] || 0, v);
  return { ...q, dial: 0, living: most('living', .9 * up(0, .45)), echo: q.dive ? q.echo : most('echo', .8 * up(.3, .8) * (.4 + .6 * wave(.12, 3))), fracpat: most('fracpat', up(.05, .6)), breathe: most('breathe', .85 * up(.05, .5) * (.65 + .35 * wave(.21, 1))), smear: q.dive ? 0 : most('smear', .85 * up(.2, .75) * (.35 + .65 * wave(.17, 2))), melt: most('melt', .6 * up(.4, .95) * (.25 + .75 * wave(.13, 4.2))),
    sway: (q.sway || 0) + .42 * up(.3, 1) * Math.sin(t * .19), sat: q.sat * (1 + .35 * up(.1, .8)), tfov: Math.min(110, q.tfov + 22 * up(.3, 1) * wave(.15, 0)), curl2: most('curl2', up(.2, .8)), hturn: most('hturn', up(.2, .8)), thru: q.lens === 'none' ? .72 * up(.68, 1) * sat(wave(.11, 5) * 1.7 - .35) : 0 };
}
/* ── smeared time: where the camera was, a moment ago and longer ago, for every height on the picture. All of it swings a little by itself, so that a thing at rest is wrung too ── */
let clock = 0; const trail = [];
const LATE = 2.4; function remember(dt) {
  const D = S.place === 'deep' ? city.deep : null, L = D ? D.trail : trail; if (!(tripped(S, time).smear > 0)) { trail.length = 0; city.deep.trail.length = 0; return false; } clock += dt; const place = S.place + '|' + S.seed, was = trail.at(-1);
  if (D) { const e = L.at(-1); if (e && (e.t > clock || clock - e.t > .5)) L.length = 0; L.push({ t: clock, eye: D.p, f: D.f, up: D.u, ly: trip.ly, lp: trip.lp }); }
  else { const e = away() ? (c => ({ p: (c.here || trip.p).slice(), f: c.f, up: c.up }))(outside(S) && city.b ? chase(S, null, 60, 0) : trip.camera(60, 0)) : { p: [0, 0, 0], yaw: cam.yaw }; if (was && (was.place !== place || Math.hypot(...was.p.map((v, i) => v - e.p[i])) > .8)) trail.length = 0; trail.push({ t: clock, place, ...e }); }
  while (L.length > 2 && L[1].t < clock - LATE) L.shift(); const a = L[0], b = L.at(-1); return away() ? Math.hypot(...(a.p || a.eye).map((v, i) => v - (b.p || b.eye)[i])) + Math.hypot(...a.f.map((v, i) => v - b.f[i])) > 1e-3 : Math.abs(a.yaw - b.yaw) > 1e-3;
}
function pastOf(q, c, deep) {
  const span = LATE * q.smear, W = .8, swing = (away() && q.place !== 'stand' ? .38 : 1) * Math.min(1, q.smear * 1.3), mine = q.place === S.place && q.seed === S.seed, L = !mine ? [] : deep ? deep.trail : trail.length && trail.at(-1).place === q.place + '|' + q.seed ? trail : [], now = clock, turned = (v, a) => { const c1 = Math.cos(a), s1 = Math.sin(a); return [v[0] * c1 + v[2] * s1, v[1], v[2] * c1 - v[0] * s1]; };
  const when = d => { const t = now - d * span; let i = L.length - 1; while (i > 0 && L[i - 1].t >= t) i--; const b = L[i], a = L[Math.max(0, i - 1)]; return !b ? null : [a, b, b.t > a.t ? sat((t - a.t) / (b.t - a.t)) : 1]; }, mixed = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k), last = L.at(-1), out = [];
  for (let i = 0; i < 10; i++) {
    const d = i / 9, e = when(d), y = swing * (Math.sin(W * (time - d * span)) - Math.sin(W * time)); let k;
    if (c.focus) { const [eye, at, up, f, X, Y] = [c.eye, c.at, c.up, c.f, c.X, c.Y].map(v => turned(v, y)); out.push({ eye, at, up, f, X, Y }); continue; }      // seen from far away: it swings round what one looks at
    if (deep) { k = e && last ? shift(c, deep.seen({ eye: mixed(e[0].eye, e[1].eye, e[2]).map((v, j) => v + deep.p[j] - last.eye[j]), f: norm3(mixed(e[0].f, e[1].f, e[2])), up: norm3(mixed(e[0].up, e[1].up, e[2])) }, c.fov, rollAt(q, time), ...(c.turn || [trip.ly, trip.lp]))) : { ...c }; }
    else if (q.place !== 'stand') {
      k = { ...c }; if (e && last && !trip.ride) { const f = norm3(mixed(e[0].f, e[1].f, e[2])), up = norm3(mixed(e[0].up, e[1].up, e[2])), X = norm3(cross3(f, up)), p = mixed(e[0].p, e[1].p, e[2]).map((v, j) => v - last.p[j]), bent = c.scene && c.scene.bent || (q.place === 'hall' ? (B => city.hall.bent(B))(city.hall.bend((c.here || trip.p)[2], q.hturn, q.hbend)) : null), y0 = (c.here || trip.p)[1], r = bent ? carried(bent, [X, cross3(X, f), f.map(v => -v)], [p[0], p[1] + y0, p[2]]) : { o: [p[0], p[1] + y0, p[2]], R: [X, cross3(X, f), f.map(v => -v)] }; const g = norm3(r.R[2].map(v => -v)); const u = r.R[1], x = cross3(g, u), ra = rollAt(q, time); k = { eye: r.o, at: r.o.map((v, j) => v + g[j]), up: u.map((v, j) => v * Math.cos(ra) + x[j] * Math.sin(ra)) }; }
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
  return { ...c0, eye, at, dist: D, scene: { items: q.totem ? items.flatMap(halved) : items, near: D * .12, far: D * 5, fog: [D * 1.1, D * 2.2, .8, 0], shadow: [0, .6, 0, 4.6] } };
}
const lensOf = (q0, t) => { const q = tripped(q0, t); return q.lens === 'kaleido' ? [1, q.lensN, t * q.lensSpin * .25 + .35, 0] : q.lens === 'droste' ? [2, q.lensTwist, t * q.lensSpin * .55, t * q.lensSpin * .12] : q.lens === 'frame' ? [3, 0, t * q.lensSpin * .25, 0] : q.lens === 'fold' ? [4, q.lensFold, .62 + t * q.lensSpin * .12, 0] : q.thru > .01 ? [1, 6, t * .06 + .35, 0, q.thru] : null; };
let well0 = null, beatT = 0, point = null; const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], norm3 = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };
/* ── find the keys ── a game inside a world (engine/hunt.js, ui/hunt.js). What was on the picture before comes back afterwards */
const hunt = new Hunt((g, i) => R.upload(null, { parts: [], rings: [], baked: g }, i)), TKEY = 'Delirium.timer', levelNow = () => Object.hasOwn(LEVELS, memo('Delirium.level') || '') ? memo('Delirium.level') : 'easy'; let before = null, seenBy = null, turnTo = null, hiding = false; const maze = new MazeGame((g, i) => R.upload(null, { parts: [], rings: [], baked: g }, i));
const viewOf = (c, w, h) => ({ eye: c.eye, f: c.f, X: c.X, Y: c.Y, fov: c.fov, aspect: w / h, at: c.here || trip.p.slice() });
const huntLook = (w, seed, look = HUNTS[w].look) => ({ ...LOOK0, ...look, place: w, seed, trip: 'walk', tview: 'eyes', tspeed: 1, dial: 0, dive: false, morph: false, nest: 0, motion: !small && !lite(), s3d: 'off' });
/* go there: the world stands, and the traveler is at its start */
async function huntGo(w, seed, flat, look) {
  trip.flat = null;
  if (!before) before = { ...lookKeep(), s3d: S.s3d }; if (drift) tourOff(true); stopPath(); pic.panel.close(); keys.close(); strips.forEach(x => { x.hidden = true; }); trip.keys.clear(); explicit(k => k.setAll(huntLook(w, seed, look), { nocommit: true }))(kit); trip.kind = kindOf(w); trip.reset(); trip.from = 0; landed = '';
  if (!city.b) await city.build(R, small, f => say(BUILD() + '… ' + Math.round(f * 100) + '%')).finally(() => say('')); travel(0);
  /* some worlds only learn where their walls are when they are drawn for the first time. Nobody may walk before that */
  moment({ ...S, echo: 0 }, 96, 60, 0); trip.reset(); landed = ''; travel(0); trip.pitch = 0; if (flat) trip.flat = city.ground(w, seed, trip.p);
}
/* somebody walks ahead, by the player's own rules, and hides a key wherever there is a good place for one: on the same floor, and close to where that somebody walked */
async function hideKeys(w, seed, level = 'hard') {
  const { n: COUNT, size: SIZE } = LEVELS[level];
  const rnd = dice(seed * 7919 + Math.floor(Math.random() * 1e9)), keep1 = () => { const { keys: _, ...q } = trip; return { ...q, p: trip.p.slice(), v: [0, 0, 0] }; }, start = keep1(), real = trip.keys, spots = [], got = [], apart = (a, b) => Math.hypot(a[0] - b[0], (a[1] - b[1]) * 1.6, a[2] - b[2]), rest = () => new Promise(r => setTimeout(r)), reach = reachOf(w, level), W1 = 200, H1 = 150, t0 = time, floor = trip.flat; const E = R.targets(W1, H1);
  const look1 = (q, yaw, pitch, t) => { Object.assign(trip, q, { p: q.p.slice(), yaw, pitch, bank: 0, ly: 0, lp: 0, lift: 0 }); time = t; const { st, c } = moment({ ...S, echo: 0, doors: false }, W1, H1, 0); R.frame(E, 0, st, c, t, { W: W1, H: H1, x: 0, y: 0, anew: true }); return [viewOf(c, W1, H1), R.depths(E, W1, H1)]; };
  try {
    trip.keys = new Set(['w']); for (let k = 0; k < 16; k++) { Object.assign(trip, start, { p: start.p.slice(), v: [0, 0, 0], yaw: start.yaw + k / 16 * Math.PI * 2 + rnd() }); let was = trip.p.slice(); for (let i = 0; i < 260; i++) { trip.free(city, w, seed, .1, 1, true, S.hflip); if (i % 8 === 7) { const d = Math.hypot(trip.p[0] - was[0], trip.p[2] - was[2]), out = apart(trip.p, start.p) > reach; if (out) break; if (d < .25) trip.yaw += 1 + rnd() * 4; else if (rnd() < .18) trip.yaw += (rnd() - .5) * 2.4; was = trip.p.slice(); if (!spots.some(q => apart(q.p, trip.p) < .55)) spots.push(keep1()); } } if (k % 4 === 3) await rest(); }
    trip.keys = real; for (let i = spots.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [spots[i], spots[j]] = [spots[j], spots[i]]; }
    for (let i = 0; i < 160 && got.length < COUNT && spots.length; i++) {
      const q = spots[i % spots.length], gap = i < 60 ? reach * .32 : i < 110 ? reach * .2 : .8; if (got.some(k => apart(k.p, q.p) < gap)) continue; if (R !== hunt.R0) hunt.R0 = R; const yaw = rnd() * 6.283, pitch = -.45 + rnd() * .75, [v, z] = look1(q, yaw, pitch, t0), L = ledges(v, z, W1, H1, rnd, { size: SIZE, far: 1.5 }); if (i % 3 === 2) { say('Hiding the keys… ' + got.length + ' of ' + COUNT); await rest(); } if (!L.length) continue;
      /* whatever moves is no place for a key: look again a little later. Then once more with the key there */
      const later = [1.3, 3.1, 6.7].map(d => look1(q, yaw, pitch, t0 + d)[1]), still = L.filter(k => { if (k.p[1] < floor - .05 || k.p[1] > floor + .95 || !spots.some(s => Math.hypot(s.p[0] - k.p[0], s.p[2] - k.p[2]) < .85)) return false; const o = onView(v, k.p, SIZE), a = Math.floor((o.x + 1) / 2 * W1), b = Math.floor((o.y + 1) / 2 * H1), m = b * W1 + a; return later.every(l => Math.abs(l[m] - z[m]) < .012 * z[m]) && !got.some(g => apart(g.p, k.p) < gap); }); if (!still.length) continue;
      const k = still[0], r3 = a => a.map(x => +x.toFixed(3)); k.p = r3(k.p); k.n = r3(k.n); k.a = +k.a.toFixed(3); hunt.begin({ w, seed, level, keys: [k] }); hunt.glow = false; const with1 = look1(q, yaw, pitch, t0)[1]; hunt.on = false; const o = onView(v, k.p, SIZE), rad = Math.ceil(o.r * H1 / 2 * 1.3), a0 = Math.round((o.x + 1) / 2 * W1), b0 = Math.round((o.y + 1) / 2 * H1); let shown = 0; for (let b = -rad; b <= rad; b++) for (let a = -rad; a <= rad; a++) { const x = a0 + a, y = b0 + b; if (x >= 0 && y >= 0 && x < W1 && y < H1 && with1[y * W1 + x] < z[y * W1 + x] - SIZE * .06) shown++; }
      if (shown >= Math.max(6, .28 * 3.1 * (o.r * H1 / 2) ** 2 * .3)) got.push({ ...k, from: { p: q.p.slice(), yaw, pitch } });
    }
  } finally { E.free(); hunt.on = false; trip.keys = real; Object.assign(trip, start, { p: start.p.slice() }); time = t0; say(''); dirty = true; } return got;
}
async function playHunt(w, set) {
  if (hiding || rec || batch || busy || !R) return; if (maze.on) endMaze(); if (esc.on) endEscape(); note(GKEY, 'hunt'); hiding = true; hunt.on = false; const seed = set ? set.seed : 1 + Math.floor(Math.random() * 9000); let L = set;
  try { await huntGo(w, seed, !set || set.flat); await hold(async () => { say(set ? '' : 'Hiding the keys…'); if (!set) L = { w, seed, level: levelNow(), flat: true, keys: await hideKeys(w, seed, levelNow()) }; }); if (!L.keys.length) throw new Error('no good place for the keys. Try again'); hunt.begin(L); hunt.set = L; hunt.told = trip.held = false; hunt.fence(trip.p); huntUI.play(true); hunt.lastT = 0; kit.toast(coarse ? 'Drag to look, hold the button to walk, tap a key to take it' : 'W A S D to walk, drag to look, click a key to take it', 5000); } catch (e) { console.error(e); kit.toast('The game could not start: ' + e.message); hiding = false; endHunt(); return; } hiding = false; dirty = true;
}
function endHunt(stay) { hunt.on = false; trip.flat = null; turnTo = null; huntUI.play(false); huntUI.close(); if (before && !stay) { const b = before; before = null; lookBack(b, { nocommit: true }); if (b.s3d !== S.s3d) kit.setAll({ s3d: b.s3d }, { nocommit: true }); } before = null; dirty = true; }
/* is something in sight there that is as far away as the key */
const inSight = (q, slack = hunt.size * 1.4) => { if (!T || solid3()) return true; const [x, y] = [(q.x + 1) / 2, (q.y + 1) / 2], r = q.r * .5, a = r * T.h / T.w; return R.depths(T.eyes[0], 9, 9, [x - a, y - r, x + a, y + r]).filter(z => Math.abs(z - q.z) < slack).length >= 3; };
function pickKey(x, y) {
  if (esc.on) { if (!seenBy || !T || !esc.locked) return false; const k = esc.target().p, q = onView(seenBy, k, .13), p = handAt(x, y); if (q.z < .03 || q.far > 2.4 || Math.hypot((p.x - q.x) * seenBy.aspect, p.y - q.y) > Math.max(q.r * 1.4, (coarse ? 26 : 13) * 2 / viewer.clientHeight) || !inSight(q, .2)) return false; esc.take(); escKey(); return true; }
  if (maze.on) { if (!seenBy || !T || maze.won) return false; const p = handAt(x, y), k = maze.hit(seenBy, p.x, p.y, (coarse ? 26 : 13) * 2 / viewer.clientHeight, q => inSight(q, .2)); if (k) mazeKey(maze.take(k)); return !!k; }
  if (!hunt.on || !seenBy || !T) return false; const p = handAt(x, y), k = hunt.hit(seenBy, p.x, p.y, (coarse ? 26 : 13) * 2 / viewer.clientHeight, inSight); if (!k) return false; dirty = true; const left = hunt.take(k); if (left) kit.toast(left === 1 ? 'Got it! One more to find' : 'Got it! ' + left + ' more to find'); else setTimeout(() => { if (!hunt.on || hunt.left) return; const n = hunt.keys.length, t = timedNow(), L = []; if (t) L.push('Your time: ' + clockOf(hunt.secs) + (hunt.goal ? hunt.secs < hunt.goal ? '. You beat ' + clockOf(hunt.goal) + '!' : '. The time to beat was ' + clockOf(hunt.goal) + '.' : '.')); L.push(hunt.hints ? 'Hints used: ' + hunt.hints + '.' : 'And without a single hint.'); trip.keys.clear(); huntUI.bar.hidden = true; huntUI.done('You found all ' + n + ' keys!', L); }, 1500); return true;
}
const timedNow = () => memo(TKEY) === '1' || !!hunt.goal;
/* past the last key: say so, and say which way it is back. Again now and then for as long as somebody stays out there */
function strayed(dt) {
  if (!hunt.left) return; const out = hunt.outside(trip.p); if (!out) { if (hunt.away && hunt.inside(trip.p)) { hunt.away = false; kit.toast('You are back where the keys are', 2500); } return; }
  hunt.awayT = hunt.away ? hunt.awayT + dt : 99; hunt.away = true; if (hunt.awayT < 9) return; hunt.awayT = 0;
  const yaw = trip.yaw + trip.ly, f = out[0] * Math.sin(yaw) + out[1] * Math.cos(yaw), s = (out[1] * Math.sin(yaw) - out[0] * Math.cos(yaw));
  kit.toast('There are no keys out here. ' + (f > Math.abs(s) ? 'Straight ahead is the way back' : f < -Math.abs(s) ? 'Turn around to go back' : 'Turn ' + (s > 0 ? 'right' : 'left') + ' to go back'), 5000);
}
function hintNow() {
  if (!hunt.on || turnTo) return; const k = hunt.nearest(trip.p); if (!k) return; hunt.hints++; const d = k.p.map((v, i) => v - trip.p[i]), yaw = Math.atan2(d[0], d[2]), pitch = Math.max(-1.2, Math.min(1.2, Math.atan2(d[1], Math.hypot(d[0], d[2])))); trip.auto = false; trip.yaw += trip.ly; trip.pitch += trip.lp; trip.ly = trip.lp = 0; turnTo = { t: 0, k, y0: trip.yaw, y1: trip.yaw + Math.atan2(Math.sin(yaw - trip.yaw), Math.cos(yaw - trip.yaw)), p0: trip.pitch, p1: pitch };
}
function huntStep(now) {
  if (!hunt.on) return; if (S.place !== hunt.w || S.seed !== hunt.seed) { if (!hiding) endHunt(true); return; } const dt = hunt.lastT ? Math.min(2, (now - hunt.lastT) / 1000) : 0; hunt.lastT = now; if (hunt.busy) dirty = true; hunt.step(dt); if (trip.held) { trip.held = false; if (!hunt.told) { hunt.told = true; kit.toast('All the keys are on this floor, so you stay on it too', 4000); } } strayed(dt);
  if (turnTo) { const g = turnTo; g.t = Math.min(1, g.t + Math.min(.25, dt) / 1.6); const k = easeIO(g.t); trip.yaw = g.y0 + (g.y1 - g.y0) * k; trip.pitch = g.p0 + (g.p1 - g.p0) * k; dirty = true; if (g.t >= 1) { turnTo = null; if (!g.k.got) { hunt.hinted = { k: g.k, t: 0 }; const far = Math.hypot(...g.k.p.map((v, i) => v - trip.p[i])); setTimeout(() => { if (!hunt.on || g.k.got || !seenBy) return; const q = onView(seenBy, g.k.p, hunt.size); const steps = 'about ' + Math.max(2, Math.round(far / .3)) + ' steps away'; kit.toast(q.z > 0 && Math.abs(q.x) < 1 && Math.abs(q.y) < 1 && inSight(q) ? 'Look closely: it is right in front of you' : 'It is that way, ' + steps + (far > 1.2 ? ', maybe behind something' : '')); }, 250); } } }
  huntUI.show(hunt.keys.length - hunt.left, hunt.keys.length, timedNow() ? clockOf(hunt.secs) : null);
}
const huntLink = () => location.origin + location.pathname + '#hunt=' + packHunt({ ...hunt.set, time: timedNow() ? hunt.secs : 0 });
const shareHunt = () => shareGame('Find the keys in Delirium', huntLink());
const huntUI = new HuntUI(viewer, { version: VERSION, touch: coarse, worlds: () => Object.keys(HUNTS).map(k => [k, PLACES[k]]), timed: () => memo(TKEY) === '1', setTimed: on => note(TKEY, on ? '1' : ''), levels: LEVELS, level: levelNow, setLevel: k => note('Delirium.level', k), start: w => playHunt(w), hint: hintNow, quit: () => endHunt(), walk: on => { if (on) { trip.auto = false; trip.keys.add('w'); } else trip.keys.delete('w'); dirty = true; }, again: () => playHunt(hunt.w), share: shareHunt, games: () => gamesNow() });
function openHunt() { if (rec || batch || hiding) return; if (hunt.on || maze.on || esc.on) { (esc.on ? escUI : maze.on ? mazeUI : huntUI).bar.hidden = false; return; } pic.panel.close(); keys.close(); strips.forEach(x => { x.hidden = true; }); (gamesNow().find(g => g.on) || gamesNow()[0]).ui.menu(); }
/* ── find the way out ── a game in the Maze (engine/mazegame.js, ui/mazegame.js). It borrows the picture the way the hunt does, and gives it back */
const GKEY = 'Delirium.game', MLKEY = 'Delirium.mazelevel', MAPKEY = 'Delirium.mazemap', mazeLevel = () => Object.hasOwn(MAZES, memo(MLKEY) || '') ? memo(MLKEY) : 'easy', mazeTimed = () => memo(TKEY) === '1' || !!maze.goal;
const gamesNow = () => [['hunt', 'Find the keys', huntUI], ['maze', 'Find the way out', mazeUI], ['dream', 'Escape the dream', escUI]].map(([k, name, ui], _, G) => ({ name, ui, on: (G.find(g => g[2].isOpen) || [memo(GKEY) || 'hunt'])[0] === k, open: () => { const over = G.some(g => g[2].over); for (const g of G) { g[2].close(); g[2].over = false; } ui.over = over; note(GKEY, k); ui.isOpen = true; ui.menu(); } }));
async function playMaze(set, again) {
  /* another one of the same size */
  const size = set ? set.size : again && maze.level ? sizeOf(S, maze.level) : null;
  if (hiding || rec || batch || busy || !R) return; if (hunt.on) endHunt(); if (esc.on) endEscape(); hiding = true; maze.end(); const seed = set ? set.seed : 1 + Math.floor(Math.random() * 9000), level = set ? set.level : again && maze.level || mazeLevel(); note(GKEY, 'maze');
  try { const w = MAZES[level].w || 'maze'; await huntGo(w, seed, false, { ...MAZES[level].look, ...size }); maze.w = w; Object.assign(trip, maze.begin(city.own[w], { seed, level, time: set ? set.time : 0 }), { v: [0, 0, 0], pitch: .06, ly: 0, lp: 0, bank: 0 }); turnTo = null; maze.lastT = 0; mazeUI.play(true); kit.toast((coarse ? 'Drag to look, hold the button to walk' : 'W A S D or the arrow keys to walk, drag to look') + (maze.left ? '. Find three golden keys' : '. The tower is the way out'), 5000); } catch (e) { console.error(e); kit.toast('The game could not start: ' + e.message); hiding = false; endMaze(); return; } hiding = false; dirty = true;
}
function endMaze(stay) { maze.end(); turnTo = null; mazeUI.play(false); mazeUI.close(); mazeUI.over = false; if (before && !stay) { const b = before; before = null; lookBack(b, { nocommit: true }); if (b.s3d !== S.s3d) kit.setAll({ s3d: b.s3d }, { nocommit: true }); } before = null; dirty = true; }
function mazeStep(now) {
  if (!maze.on) return; if (S.place !== maze.w || S.trip === 'glide' && S.seed !== maze.seed) { if (!hiding) endMaze(true); return; }
  /* another size is another maze. The game goes on in that one, from its gate, with keys, map and door of its own */
  if (!hiding) { city.own[maze.w].told({ fold: foldOf(S) }); if (!maze.same(S.seed)) { if (maze.won) { endMaze(true); return; } travel(0); Object.assign(trip, maze.begin(city.own[maze.w], { seed: S.seed, level: maze.level }), { v: [0, 0, 0], pitch: .06, ly: 0, lp: 0, bank: 0, auto: false }); turnTo = null; maze.wasMap = ''; dirty = true; kit.toast('This is a new maze, so the game starts again from the gate'); } }
  const dt = maze.lastT ? Math.min(2, (now - maze.lastT) / 1000) : 0; maze.lastT = now; const got = maze.step(dt, trip.p), left = maze.left; if (maze.busy) dirty = true;
  if (got === 'key') mazeKey(left); else if (got === 'locked') kit.toast('The door is shut. It needs ' + (left === 1 ? 'one more key' : left + ' more keys'), 4000); else if (got === 'out') setTimeout(mazeDone, 1400);
  if (turnTo) { const g = turnTo; g.t = Math.min(1, g.t + Math.min(.25, dt) / 1.6); const k = easeIO(g.t); trip.yaw = g.y0 + (g.y1 - g.y0) * k; trip.pitch = g.p0 + (g.p1 - g.p0) * k; dirty = true; if (g.t >= 1) turnTo = null; }
  mazeUI.show(maze.keys.length ? left ? maze.keys.length - left + ' of ' + maze.keys.length + ' keys' : 'To the tower!' : 'To the tower', mazeTimed() ? clockOf(maze.secs) : null);
  if (!mazeUI.mapB.hidden && now - (maze.drawn || 0) > 90) { const k = [maze.map, maze.seed, maze.level, ...[trip.p[0], trip.p[2], trip.yaw].map(v => v.toFixed(2))].join(); if (k !== maze.wasMap) { maze.wasMap = k; maze.drawn = now; maze.draw(mazeUI.mapC, trip.p, trip.yaw + trip.ly); } }
}
const mazeKey = left => { dirty = true; kit.toast(left ? 'Got it! ' + (left === 1 ? 'One more key' : left + ' more keys') + ' to find' : 'That was the last key. The door under the tower is opening', 4000); };
function mazeDone() { if (!maze.on || !maze.won) return; const L = []; if (mazeTimed()) L.push('Your time: ' + clockOf(maze.secs) + (maze.goal ? maze.secs < maze.goal ? '. You beat ' + clockOf(maze.goal) + '!' : '. The time to beat was ' + clockOf(maze.goal) + '.' : '.')); L.push(maze.hints ? 'Hints used: ' + maze.hints + '.' : 'And without a single hint.'); trip.auto = false; trip.keys.clear(); mazeUI.bar.hidden = true; mazeUI.done('You found the way out!', L); }
function mazeHint() { if (!maze.on || maze.won || turnTo) return; const { yaw, far } = maze.show(trip.p); trip.auto = false; trip.yaw += trip.ly; trip.pitch += trip.lp; trip.ly = trip.lp = 0; turnTo = { t: 0, y0: trip.yaw, y1: trip.yaw + Math.atan2(Math.sin(yaw - trip.yaw), Math.cos(yaw - trip.yaw)), p0: trip.pitch, p1: -.12 }; dirty = true; kit.toast('Follow the arrows. ' + (maze.left ? 'The nearest key' : 'The way out') + ' is ' + (far < 2 ? 'right here' : far + ' squares away')); }
const mazeLink = () => location.origin + location.pathname + '#maze=' + packMaze({ seed: maze.seed, level: maze.level, size: sizeOf(S, maze.level), time: mazeTimed() ? maze.secs : 0 });
/* ── escape the dream ── from world to world, door by door (engine/escape.js, ui/escape.js) */
const esc = new Escape((g, i) => R.upload(null, { parts: [], rings: [], baked: g }, i)), DLKEY = 'Delirium.dreamlevel', dreamLevel = () => Object.hasOwn(DREAMS, memo(DLKEY) || '') ? memo(DLKEY) : 'easy', dreamTimed = () => memo(TKEY) === '1' || !!esc.goal;
/* somebody walks straight on from wherever they are, until they cannot, and turns. Where that went well for long enough, a door can stand across the way */
async function scout(W, level, rnd) {
  const { w, seed } = W, D = DREAMS[level], real = trip.keys, keep1 = () => { const { keys: _, ...q } = trip; return { ...q, p: trip.p.slice(), v: [0, 0, 0] }; }, home = keep1(), far = D.far[1] * 1.25, C = [], ways = [], rest = () => new Promise(r => setTimeout(r)); let floor = trip.flat;
  const free1 = (x, z) => city.clear(w, seed, [x, floor + .35, z]) > .05 && city.clear(w, seed, [x, floor + .68, z]) > .03 && Math.abs(city.ground(w, seed, [x, floor + .19, z]) - floor) < .04;
  try {
    trip.keys = new Set(['w']); for (let k = 0; k < 22 && !(k > 7 && C.length > 30); k++) {
      Object.assign(trip, home, { p: home.p.slice(), v: [0, 0, 0], yaw: k / 16 * Math.PI * 2 + (k > 15 ? rnd() * 6 : 0) }); let H = [trip.p.slice()], yaw = trip.yaw, first = true;
      for (let i = 0; i < 300; i++) {
        trip.free(city, w, seed, .1, 1, true, S.hflip); H.push(trip.p.slice()); const n = H.length, a = H[0], b = H[n - 1], l = Math.hypot(b[0] - a[0], b[2] - a[2]), on = Math.sin(yaw) * (b[0] - a[0]) + Math.cos(yaw) * (b[2] - a[2]), step = n > 6 ? Math.hypot(b[0] - H[n - 6][0], b[2] - H[n - 6][2]) : 1;
        if (on < l * .995 - .01 || step < .16) { if (first) { ways.push({ yaw, l: on }); first = false; } yaw = trip.yaw += 1.1 + rnd() * 4; H = [trip.p.slice()]; continue; }
        if (l > 2) { if (first) { ways.push({ yaw, l: 2 }); first = false; } const c = Math.sin(yaw), s = Math.cos(yaw), x = a[0] + c * 1.35, z = a[2] + s * 1.35, d = Math.hypot(x - home.p[0], z - home.p[2]); let ok = d > 1.6 && d < far; for (const [f, r] of [[0, 0], [0, .33], [0, -.33], [-.35, .2], [-.35, -.2], [-.8, 0], [.3, .15], [.3, -.15]]) ok = ok && free1(x + c * f + s * r, z + s * f - c * r); if (ok) C.push({ p: [x, z], yaw, dist: d }); yaw = trip.yaw += (rnd() - .5) * 2.6; H = [trip.p.slice()]; }
      } if (k % 4 === 3) await rest();
    }
  } finally { trip.keys = real; Object.assign(trip, home, { p: home.p.slice() }); }
  ways.sort((a, b) => b.l - a.l); return { start: [home.p[0], home.p[2], ways.length ? ways[0].yaw : 0], floor, C };
}
/* is there really nothing before it? What moves, or is only there to be seen, a walker knows nothing of. So look: from where one comes, at two moments */
function sees(E, c, floor) {
  const t0 = time, home = { p: trip.p.slice(), yaw: trip.yaw, pitch: trip.pitch, lift: trip.lift }, W1 = 120, H1 = 120, s = Math.sin(c.yaw), k = Math.cos(c.yaw); let ok = true;
  for (const t of [t0, t0 + 2.7]) { Object.assign(trip, { p: [c.p[0] - s * 1.3, floor + .42, c.p[1] - k * 1.3], yaw: c.yaw, pitch: 0, bank: 0, ly: 0, lp: 0, lift: 0 }); time = t; const { st, c: cam1 } = moment({ ...S, echo: 0, doors: false, tfov: 80 }, W1, H1, 0); R.frame(E, 0, st, cam1, t, { W: W1, H: H1, x: 0, y: 0, anew: true }); const Z = R.depths(E, W1, H1), m = W1 / 2, u = m / 1.3 / Math.tan(40 * Math.PI / 180); for (let y = -.30; y <= .62; y += .1) for (let x = -.3; x <= .31; x += .1) { const z = Z[Math.round(m + y * u) * W1 + Math.round(m + x * u)]; if (z < 1.34) ok = false; } }
  time = t0; Object.assign(trip, home); return ok;
}
async function dreamUp(seed, level) {
  const L = dreamOf(seed, level), D = DREAMS[level], rooms = [], rnd = dice(seed * 31 + Math.floor(Math.random() * 1e9)), E = R.targets(120, 120);
  try {
    for (let i = 0; i < L.length; i++) {
      const W = L[i], last = i === L.length - 1; say('Falling asleep… ' + Math.round(i / L.length * 100) + '%'); await huntGo(W.w, W.seed, true, W.look); R.ready(S); const f0 = trip.flat; trip.p[1] = f0 + .19;
      const Q = await scout(W, level, rnd), all = Q.C, want = 1 + (i ? D.moons || 0 : 0) + (i && D.keys ? 1 : 0); let good = []; if (!last) { for (let tries = 0; tries < 26 && good.length < want && all.length; tries++) { const c = choose([...all], null, D.far, 1, rnd)[0]; if (!c) break; all.splice(all.indexOf(c), 1); if (good.some(g => Math.hypot(g.p[0] - c.p[0], g.p[1] - c.p[1]) < 1.7)) continue; if (sees(E, c, Q.floor)) good.push(c); } if (!good.length) throw Object.assign(new Error('one of the worlds had no room for a door. Try again'), { room: true }); }
      const r2 = v => +v.toFixed(2), door = c => [...c.p, c.yaw].map(r2); rooms.push({ floor: r2(Q.floor), start: Q.start.map(r2), sun: last ? null : door(good[0]), key: !last && i && D.keys && good[1] ? good[1].p.map(r2) : null, moons: last ? [] : good.slice(i && D.keys ? 2 : 1).map(door) });
    }
  } finally { E.free(); say(''); } return { seed, level, rooms };
}
/* into the i-th world of it, as it is */
function escTo(i, pose) { const W = esc.worlds[i]; hiding = true; try { explicit(k => k.setAll(huntLook(W.w, W.seed, W.look), { nocommit: true }))(kit); trip.kind = kindOf(W.w); landed = S.place + S.seed + 'walk'; trip.ride = null; trip.flat = esc.rooms[i].floor; Object.assign(trip, { v: [0, 0, 0], ly: 0, lp: 0, bank: 0, lift: 0, goal: null }, pose, { p: pose.p.slice() }); } finally { hiding = false; } turnTo = null; dirty = true; }
async function playEscape(set) {
  if (hiding || rec || batch || busy || !R) return; if (hunt.on) endHunt(); if (maze.on) endMaze(); hiding = true; esc.end(); note(GKEY, 'dream'); let L = set;
  try { await hold(async () => { for (let k = 0; !L; k++) try { L = await dreamUp(1 + Math.floor(Math.random() * 9000), dreamLevel()); } catch (e) { if (k > 3 || !e.room) throw e; } const A = dreamOf(L.seed, L.level)[0]; await huntGo(A.w, A.seed, false, A.look); if (R.ready(S)) { say('Falling asleep…'); await R.ready(S); say(''); } }); esc.begin(L); escTo(0, { ...esc.pose(0), pitch: 0 }); escUI.play(true); esc.lastT = 0; kit.toast((coarse ? 'Drag to look, hold the button to walk' : 'W A S D or the arrow keys to walk, drag to look') + '. Find the door under the golden sun', 6000); } catch (e) { console.error(e); kit.toast('The game could not start: ' + e.message); hiding = false; endEscape(); return; } hiding = false; dirty = true;
}
function endEscape(stay) { esc.end(); trip.flat = null; turnTo = null; escUI.play(false); escUI.close(); escUI.over = false; if (before && !stay) { const b = before; before = null; lookBack(b, { nocommit: true }); if (b.s3d !== S.s3d) kit.setAll({ s3d: b.s3d }, { nocommit: true }); } before = null; dirty = true; }
/* a step that led through a door */
function escPass(p0) {
  if (esc.won) return; const g = esc.passed(p0, trip.p); if (!g) return; if (g.stop) { for (const i of [0, 2]) { trip.p[i] = p0[i]; trip.v[i] = 0; } return; }
  const { d } = g, p = carry(d, trip.p), f = turned3(d, trip.dir()), v = turned3(d, trip.v), i = d.to; if (d.moon) esc.back++; esc.come(i); escTo(i, { p, yaw: Math.atan2(f[0], f[2]), v });
  if (S.place === MORNING && i === esc.worlds.length - 1) { esc.won = true; setTimeout(escDone, 2600); return; } kit.toast(d.moon ? 'A moon door! You have been here before. Look for the golden sun' : PLACES[S.place] + (esc.locked ? '. The sun door is locked here. Find its golden key first' : ''), 5000);
}
function escStep(now) {
  if (!esc.on) return; if (S.place !== esc.here.w || S.seed !== esc.here.seed || S.trip !== 'walk') { if (!hiding) endEscape(true); return; } const dt = esc.lastT ? Math.min(2, (now - esc.lastT) / 1000) : 0; esc.lastT = now; dirty = true; const got = esc.step(dt, trip.p); if (got === 'key') escKey(); else if (got === 'locked') kit.toast('It is locked. A golden key hangs somewhere in this world', 4000);
  if (turnTo) { const g = turnTo; g.t = Math.min(1, g.t + Math.min(.25, dt) / 1.6); const k = easeIO(g.t); trip.yaw = g.y0 + (g.y1 - g.y0) * k; trip.pitch = g.p0 + (g.p1 - g.p0) * k; if (g.t >= 1) turnTo = null; }
  escUI.show(esc.i < esc.worlds.length - 1 ? (viewer.clientWidth < 560 ? '' : 'World ') + (esc.i + 1) + ' of ' + (esc.worlds.length - 1) + (esc.locked ? viewer.clientWidth < 560 ? ' · key' : ' · find the key' : '') : 'Good morning', dreamTimed() ? clockOf(esc.secs) : null);
}
const escKey = () => { dirty = true; kit.toast('You have the key. The sun door is open now', 4000); };
function escHint() { if (!esc.on || esc.won || turnTo) return; const k = esc.target(), d = k.p.map((v, i) => v - trip.p[i]), far = Math.hypot(d[0], d[2]), yaw = Math.atan2(d[0], d[2]); esc.hints++; esc.lit = 12; trip.auto = false; trip.yaw += trip.ly; trip.pitch += trip.lp; trip.ly = trip.lp = 0; turnTo = { t: 0, y0: trip.yaw, y1: trip.yaw + Math.atan2(Math.sin(yaw - trip.yaw), Math.cos(yaw - trip.yaw)), p0: trip.pitch, p1: Math.max(-.6, Math.min(.5, Math.atan2(d[1], far))) }; kit.toast((k.key ? 'The key' : 'The sun door') + ' is that way, about ' + Math.max(1, Math.round(far / .3)) + ' steps, maybe behind something', 4500); }
function escDone() { if (!esc.on || !esc.won) return; const n = esc.worlds.length - 1, L = ['You came through ' + n + ' worlds: ' + esc.worlds.slice(0, n).map(w => PLACES[w.w]).join(', ') + '.']; if (dreamTimed()) L.push('Your time: ' + clockOf(esc.secs) + (esc.goal ? esc.secs < esc.goal ? '. You beat ' + clockOf(esc.goal) + '!' : '. The time to beat was ' + clockOf(esc.goal) + '.' : '.')); if (esc.back) L.push('Moon doors led you back ' + (esc.back === 1 ? 'once.' : esc.back + ' times.')); L.push(esc.hints ? 'Hints used: ' + esc.hints + '.' : 'And without a single hint.'); trip.auto = false; trip.keys.clear(); escUI.bar.hidden = true; escUI.done('You woke up!', L); }
const escLink = () => location.origin + location.pathname + '#dream=' + packDream({ ...esc.set, time: dreamTimed() ? esc.secs : 0 });
const escUI = new EscapeUI(viewer, { version: VERSION, touch: coarse, timed: () => memo(TKEY) === '1', setTimed: on => note(TKEY, on ? '1' : ''), levels: DREAMS, level: dreamLevel, setLevel: k => note(DLKEY, k), start: () => playEscape(), again: () => playEscape(), hint: escHint, quit: () => endEscape(), walk: on => { if (on) { trip.auto = false; trip.keys.add('w'); } else trip.keys.delete('w'); dirty = true; }, share: () => shareGame('Escape the dream in Delirium', escLink()), games: () => gamesNow() });
const shareGame = async (title, url) => { if (coarse && navigator.share) try { await navigator.share({ title, url }); return url; } catch (e) { if (e.name === 'AbortError') return url; } try { await navigator.clipboard.writeText(url); kit.toast('Challenge link copied. Send it to a friend'); return url; } catch { window.prompt('Copy this link:', url); return url; } };
const mazeUI = new MazeUI(viewer, { version: VERSION, touch: coarse, timed: () => memo(TKEY) === '1', setTimed: on => note(TKEY, on ? '1' : ''), mapped: () => memo(MAPKEY) !== 'off', setMapped: on => note(MAPKEY, on ? '' : 'off'), levels: MAZES, cube: () => !!MAZES[maze.level]?.w, level: mazeLevel, setLevel: k => note(MLKEY, k), start: again => playMaze(null, again), hint: mazeHint, quit: () => endMaze(), walk: on => { if (on) { trip.auto = false; trip.keys.add('w'); } else trip.keys.delete('w'); dirty = true; }, share: () => shareGame('Find the way out in Delirium', mazeLink()), games: () => gamesNow() });
/* one step of travel */
function travel(dt) { const p0 = trip.p, any = travels(dt); return !!follow(dt, any) || any; }
function travels(dt) {
  if (!away() || !city.b) return false; if (S.place === 'picture') lay(S); if (S.place === 'land') { till(S); const L = city.own.land; if (L.news) { L.news = false; if (landed && S.trip !== 'glide') L.mode(trip, S.trip, true); } } if (HEAVY.includes(S.place) || FORMULA.includes(S.place) || GLITCH.includes(S.place) || S.place === 'maze' || S.place === 'cubemaze') city.own[S.place].told({ t: time, fold: foldOf(S) }); const fresh = trip.kind !== kindOf(S.place) || !landed; trip.enter(kindOf(S.place)); const key = spot(); if (S.place !== 'planet' || fresh || !landed.startsWith('planet') || !dt && !S.motion) city.turned = S.inside ? 1 : 0; const flips = Math.abs(city.turned - S.inside) > 1e-6; if (flips) city.turned = sat(city.turned + (S.inside ? 1 : -1) * dt / 4), dirty = true; if (landed !== key + S.trip) { if (landed && !landed.startsWith(key)) trip.reset(); landed = key + S.trip; if (S.trip === 'walk') { trip.pitch *= .3; if (S.place === 'stairs') city.own.stairs.step(trip.p); } if (city.own[S.place] && city.own[S.place].mode) city.own[S.place].mode(trip, S.trip); trip.v = [0, 0, 0]; }
  if (S.place === 'deep') {
    const D = deepNow(); let any = true;
    if (S.trip === 'glide') { D.yaw = null; trip.idle += dt; if (trip.idle > 2.2) { const k = Math.exp(-dt * 1.1); trip.ly = Math.atan2(Math.sin(trip.ly), Math.cos(trip.ly)) * k; trip.lp *= k; } if (S.motion && dt) D.glide(dt, S.tspeed * 1.05 * (1 + ear.low * .8 * S.beat) * flowing()); else any = Math.abs(trip.ly) + Math.abs(trip.lp) > 1e-3 && trip.idle > 2.2; }
    else { trip.ly = trip.lp = 0; any = !!D.fly(trip, dt, Math.max(.2, S.tspeed)); } trip.s = D.s; return any;
  }
  if (trip.goal) { const p0 = trip.p.slice(); led(dt); through(p0); return true; }
  if (S.trip === 'glide') { const rt = city.route(S.place, S.seed); if (!S.motion) { const l = trip.ly + trip.lp; trip.glide(city, rt, trip.idle > 2.2 ? dt : 0, 0); return Math.abs(l - trip.ly - trip.lp) > 1e-4; } trip.glide(city, rt, dt, S.tspeed * (S.place === 'hall' ? .42 : S.place === 'stairs' ? .36 : S.place === 'alice' ? .34 : TEMPO[S.place] ? TEMPO[S.place] : S.place === 'fair' ? 1 : .95) * (1 + ear.low * .8 * S.beat) * flowing()); return true; }
  const p0 = trip.p.slice(), any = !!trip.free(city, S.place, S.seed, dt, Math.max(.2, S.tspeed), S.trip === 'walk', S.hflip); if (any) through(p0); return any;
}
/* ── 3D ── both eyes get a picture of their own (engine/stereo.js). How far the eyes are apart follows from the nearest thing in sight */
const solid3 = () => BARE || photo || !S.s3d || S.s3d === 'off' ? '' : S.s3d, tag3 = () => TAGS[solid3()] || '';
/* eyes that look straight ahead can only join pictures that are no farther apart than they are themselves */
const pairSize = way => way !== 'parallel' ? 1 : Math.max(.2, Math.min(1, Math.round(62 / 25.4 * (coarse ? 160 : 96) * 2 / Math.max(1, viewer.clientWidth) * 100) / 100));
const to3d = way => { put({ s3d: way, ...(way === 'off' ? {} : { lens: 'none' }), ...(paired(way) ? { s3size: pairSize(way) } : {}) }); if (HOW3D[way]) kit.toast(HOW3D[way], 6000); };
const HOW3D = { cross: 'Cross your eyes until a third picture appears in the middle, and look at that one', parallel: 'Look through the screen, as if at something far away, until a third picture appears in the middle', anaglyph: 'Red glass over the left eye. Hold your head level', hsbs: 'Go fullscreen, and set your television or projector to side by side' };
function onlyPicture() { if (document.fullscreenElement) { document.exitFullscreen(); return; } if (!viewer.requestFullscreen) { kit.toast('This browser cannot show only the picture'); return; } pic.panel.close(); keys.close(); viewer.requestFullscreen().catch(() => kit.toast('This browser did not allow fullscreen')); }
document.addEventListener('fullscreenchange', () => { viewer.classList.toggle('ep-only', document.fullscreenElement === viewer); });
const twoEyes = near => ({ eyes: (c, aspect) => { const open = away() || !!(c.scene && c.scene.far), far = open ? 1e9 : c.dist * 1.55; return eyesFor({ near: Math.min(far * .9, c.fixed || !near ? away() ? .6 : c.dist * .8 : near), far, fov: c.fov, aspect, deep: S.s3deep, pop: S.s3pop, most: away() ? .07 : c.dist * .06 }); } });
/* what the picture is gathered in: one buffer, or one for each eye. P: how they share a canvas of w × h, q: buffer pixels for one of the canvas */
function easel(w, h, q) { const way = solid3(), P = way ? plan(way, w, h, S.s3size, S.s3swap) : { w, h }, W = Math.max(2, Math.round(P.w * q)), H = Math.max(2, Math.round(P.h * q)), eyes = Array.from({ length: way ? 2 : 1 }, () => R.targets(W, H)); return { way, P, w: W, h: H, eyes, key: easelKey(w, h, q), free() { eyes.forEach(t => t.free()); } }; }
const easelKey = (w, h, q) => [solid3(), w, h, q, S.s3size, S.s3swap].join();
/* anew: the first look of a video frame. Its shadows are drawn then, so every frame gets the same ones and they do not flicker */
const paint = (E, n, st, c, anew, much) => E.eyes.forEach((t, i) => R.frame(t, n, st, c.eyes ? eyeOf(c, c.eyes[i], i) : c, time, { W: E.w, H: E.h, x: 0, y: 0, anew, much, ...(c.eyes ? { sh: c.eyes[i].sh, again: i > 0 } : {}) }));
const reveal = (E, n, w, h, lens) => E.way ? R.pair(E.eyes, n, w, h, E.P) : R.present(E.eyes[0], n, w, h, null, lens);
/* how near the nearest thing is at this very moment, from a tiny picture of it */
let tiny = null; function nearNow(w, h) { if (S.dive) return 0; const H = Math.max(32, Math.round(192 * h / w)), was = portal; if (!tiny || tiny.R !== R || tiny.h !== H) { if (tiny && tiny.R === R) tiny.free(); tiny = Object.assign(R.targets(192, H), { R }); } const { st, c } = moment({ ...S, doors: false, smear: 0, echo: 0 }, 192, H, 0); portal = was; R.frame(tiny, 0, { ...st, echo: 0 }, c, time, { W: 192, H, x: 0, y: 0 }); return R.gauge(tiny, true) || 0; }
/* on the screen the eyes move together and apart slowly, and not at all for next to nothing */
const eased = (was, now, dt) => !now || !was ? now || was : Math.abs(Math.log(now / was)) < .04 ? was : was * Math.pow(now / was, 1 - Math.exp(-dt * (now < was ? 6 : 2)));
let nearA = 0, nearZ = 0, nearOf = '';
async function still3(w, h, samples, step) {
  const P = plan(solid3(), w, h, S.s3size, S.s3swap), m = moment(S, P.w, P.h, 0, Math.min(16, samples), twoEyes(nearNow(P.w, P.h))), L = [];
  for (const [i, e] of m.c.eyes.entries()) L.push(await R.still(P.w, P.h, m.st, eyeOf(m.c, e, i), time, samples, f => step((i + f) / 2), null, e.sh)); return join(L[0], L[1], P, w, h);
}
/* where on the picture the hand is: x and y from -1 to 1, in whichever of the two it points at */
function handAt(x, y) { const b = cv.getBoundingClientRect(), way = solid3(), P = way ? plan(way, b.width, b.height, S.s3size, S.s3swap) : { w: b.width, h: b.height, boxes: [{ x: 0, y: 0, w: b.width, h: b.height }] }, u = x - b.left, q = P.boxes.find(o => u >= o.x && u < o.x + o.w) || P.boxes[0]; return { x: (u - q.x) / q.w * 2 - 1, y: 1 - (y - b.top - q.y) / q.h * 2, aspect: P.w / P.h }; }

/* ── a headset ── the object stands before you, or you stand in the world. Heads do the looking, so nothing here tilts or turns the view for them */
let vr = null, vrOk = false; const seekVR = () => vrThere().then(v => { vrOk = v; }); if (!BARE && navigator.xr) { seekVR(); if (navigator.xr.addEventListener) navigator.xr.addEventListener('devicechange', seekVR); }
function goVR() {
  if (vr) { if (vr.session) vr.session.end().catch(() => {}); return; } if (rec || busy || !R) return; if (!vrOk) { kit.toast(window.isSecureContext ? 'No VR headset found. Open this page in the headset\'s own browser, or connect the headset to this computer first' : 'VR only works on a secure page (https)', 7000); return; }
  if (drift) tourOff(true); stopPath(); pic.panel.close(); keys.close(); const me = vr = { q: small ? .6 : .8, top: 1, avg: 14, wait: 2, T: [], held: new Set() };
  enterVR(gl, { frame: vrFrame, trigger: () => put({ motion: !S.motion }), end: () => vrEnd(me) }).then(s => { if (vr === me) { me.session = s; me.goal = 1000 / (s.frameRate || 72); if (T) { T.free(); T = null; } say('In your headset'); } }).catch(e => { vrEnd(me); kit.toast('VR did not start: ' + e.message, 6000); });
}
function vrEnd(me) { if (vr !== me) return; vr = null; me.held.forEach(k => trip.keys.delete(k)); if (R) me.T.forEach(t => t.free()); trip.idle = Math.max(0, trip.idle); say(''); if (R) fit(); dirty = true; }
/* c: where the page's own camera is. Out comes the same with the head on it */
function headOn(c, H) {
  const stand = !away(), unit = (stand ? 3.2 : .16) / S.vrsize, own = !stand && (trip.ride || S.place === 'deep'), mid = [0, .12, 0], yaw = stand ? cam.yaw + Math.PI : c.yaw, f0 = own ? c.f : [Math.sin(yaw), 0, Math.cos(yaw)], u0 = own ? c.up : [0, 1, 0], X0 = norm3(cross3(f0, u0)), Y0 = cross3(X0, f0);
  const go = v => [0, 1, 2].map(i => X0[i] * v[0] + Y0[i] * v[1] - f0[i] * v[2]), from = stand ? mid.map((v, i) => v - f0[i] * (2.9 + unit / cam.zoom) + (i === 1 ? .3 : 0)) : c.eye, step = go(H.p.map(v => v * unit)), eye = from.map((v, i) => v + step[i]), f = go(H.R[2]).map(v => -v), up = go(H.R[1]), X = norm3(cross3(f, up)), Y = cross3(X, f), to = mid.map((v, i) => v - eye[i]), dist = stand ? Math.max(.2, Math.hypot(...to)) : 1;
  const q = { ...c, eye, f, X, Y, up, dist, at: eye.map((v, i) => v + f[i] * dist), fov: H.fov, pan: null, past: null, dome: stand ? yaw : 0 }; if (!stand) return q;
  const n = norm3(to); q.hub = { n, p: mid.map((v, i) => v + n[i] * 2.6), d: dist + 2.6, r: dist }; q.scene = { ...(c.scene || { items: [{ W: R.solo, M: IDENT }] }), near: .05 }; return q;
}
function vrFrame(H, layer, dt, hands) {
  if (!vr || !R || busy) return; const me = vr, unit = (away() ? .16 : 3.2) / S.vrsize, [lx, ly] = hands.left, [rx, ry] = hands.right; ear.hear(dt); giveBack();
  if (!ready(S)) { gl.bindFramebuffer(gl.FRAMEBUFFER, layer.framebuffer); gl.clearColor(.05, .07, .15, 1); gl.clear(gl.COLOR_BUFFER_BIT); return; }
  if (S.motion) onward(dt);
  /* left hand: go, or turn the object and bring it closer. Right hand: turn round, a step at a time, which is kinder than turning smoothly */
  const snap = Math.abs(rx) > .7 && !me.snap ? Math.sign(rx) * Math.PI / 6 : 0; me.snap = Math.abs(rx) > (me.snap ? .3 : .7);
  if (!away()) { cam.yaw += (S.motion ? S.spin * .3 * dt : 0) + lx * dt * 1.2 + snap; cam.zoom = Math.max(.45, Math.min(12, cam.zoom * Math.exp(-(ly || ry) * dt))); }
  else {
    if ((lx || ly) && S.trip === 'glide') put({ trip: 'fly' }); if (snap) { if (S.trip === 'glide') { trip.ly -= snap; trip.idle = -1e9; } else trip.yaw -= snap; }
    me.held.forEach(k => trip.keys.delete(k)); me.held.clear(); for (const [k, on] of [['w', ly < -.35], ['s', ly > .35], ['a', lx < -.35], ['d', lx > .35]]) if (on) { trip.keys.add(k); me.held.add(k); }
    if (S.trip === 'glide' || S.place === 'deep') travel(dt); else { const g = H.R[2].map(v => -v), a = Math.atan2(g[0], -g[2]); trip.yaw -= a; trip.pitch = S.trip === 'fly' ? Math.asin(Math.max(-1, Math.min(1, g[1]))) : 0; travel(dt); trip.yaw += a; trip.pitch = 0; }
  }
  /* as sharp as the headset's own pace allows */
  me.avg += (dt * 1000 - me.avg) * .05; me.wait -= dt; const goal = me.goal || 14; if (me.wait < 0) { if (me.avg > goal * 1.3) { if (me.q > .41) { me.top = me.q - .1; me.q = Math.max(.4, me.q - .1); } else R.light(true); me.wait = 1.5; } else if (me.wait < -5 && me.avg < goal * 1.08 && me.q + .1 <= me.top + 1e-6) { me.q += .1; me.wait = 1.5; } }
  const size = v => { const w = Math.max(2, Math.round(v.box.w * me.q)); return [w, Math.max(2, Math.round(w / v.aspect))]; }; H.views.forEach((v, i) => { const [w, h] = size(v), t = me.T[i]; if (!t || t.w !== w || t.h !== h) { if (t) t.free(); me.T[i] = R.targets(w, h); } }); portSize = size(H.views[0]);
  const q = { ...S, lens: 'none', smear: 0, dial: 0, slip: 0, nest: 0, dive: false }, { st, c } = moment(q, H.aspect, 1, 0, 0, { head: c => headOn(c, H), eyes: () => H.views.map(v => ({ ...v, o: v.o.map(x => x * unit) })) }); st.vig = 0;
  c.eyes.forEach((e, i) => { const t = me.T[i]; R.frame(t, 0, st, eyeOf(c, e, i), time, { W: t.w, H: t.h, x: 0, y: 0, sh: e.sh, again: i > 0 }); R.pair([t], 1, 0, 0, null, layer.framebuffer, e.box); });
}

/* the card holds one grown object. A small picture of another look borrows it for a moment */
const GRID = ['city', 'planet', 'tunnel', 'hall', 'fair', 'deep', ...Object.keys(city.own)]; let live = ''; const growKey = v => JSON.stringify([...GROWS].map(k => k === 'words' && v.host !== 'word' ? '' : v[k])), hostOf = v => laced(v.host === 'mesh' && imported ? meshOf() : v.host === 'word' ? wordHost(v.words) : libraryHost(HOSTS[v.host] ? v.host : 'head'), v);
function giveBack() { if (needGrow && GRID.includes(S.place) && world && !needSolo) return; if (needGrow) regrow(); else if (onCard !== live) { R.setWorld(host, world, grownSeed, HOSTS[host.id] && host.id !== 'mesh' && !host.lace ? libraryHost(host.id, 3.4).mesh : null); onCard = live; dirty = true; } }
let grownSeed = 0, standing = null; const farOf = h => HOSTS[h.id] && h.id !== 'mesh' && !h.lace ? libraryHost(h.id, 3.4).mesh : null;
const sketch = (v, w, h, n, wanted) => hold(async () => {
  if (wanted && !wanted()) return null; await R.tiles; doff(false); reclad(true); giveBack(); const q = { ...S, ...v, dive: false, morph: false, nest: 0 }, k = growKey(q); if (q.place !== 'stand' && !city.b) await city.build(R, small, () => {}); if (!R.worn(q)) await R.ready(q);
  if (!GRID.includes(q.place) && k !== onCard) { if (k === live) giveBack(); else { const o = hostOf(q); R.setWorld(o, grow(o, { ...q, lean: small || lite() }), q.seed); onCard = k; } }
  lead.quiet = true; let m; try { m = moment(q, w, h, 0, 5); } finally { lead.quiet = false; } return R.still(w, h, m.st, m.c, time, n, null, lensOf(q, time));
});
function regrow() {
  doff(false); const t = performance.now(), had = onCard === live && R.own ? live : '', stood = standing; standing = { host: S.host, words: S.words }; needGrow = false; live = onCard = growKey(S); grownSeed = S.seed;
  /* one of the keyframes' forms is there already, and the one before may be wanted again */
  const e = grownForms.get(live); if (e) { grownForms.delete(live); const W = R.swap(e.W); if (W) { if (had && had !== live && path.list.length) { grownForms.set(had, { f: stood, key: had, host, world, W }); } else W.free(); } host = e.host; world = e.world; spare(); }
  else try { host = hostOf(S); world = grow(host, { ...S, lean: small || lite() }); R.setWorld(host, world, S.seed, HOSTS[host.id] && host.id !== 'mesh' && !host.lace ? libraryHost(host.id, 3.4).mesh : null); if (!say.held) say(''); }
  catch (e) { console.error(e); say('That did not grow: ' + e.message, 6000); }
  Object.assign(stats, { parts: world && world.count, tris: R.tris, folk: world && world.folk, actors: world && world.actors, ms: Math.round(performance.now() - t) }); dirty = true;
}
const hold = async fn => { while (busy) await new Promise(r => setTimeout(r, 40)); busy = true; try { return await fn(); } finally { busy = false; dirty = true; } };
function shot(w, h, samples) { return hold(async () => { if (!R) throw new Error('The picture is not back yet'); await R.tiles; await kept; await R.ready(S); if (small) { if (T) { T.free(); T = null; } R.rough(1.7); } R.light(false); reclad(true); giveBack(); if (away() && !city.b) await city.build(R, small, f => say(BUILD() + '… ' + Math.round(f * 100) + '%')); travel(0); const step = f => { if (f > 0 && w * h > 4e6) say('Rendering ' + Math.round(f * 100) + '%'); }; try { if (solid3()) return await still3(w, h, samples, step); const m = moment(S, w, h, 0, Math.min(16, samples)); return await R.still(w, h, m.st, m.c, time, samples, step, lensOf(S, time)); } finally { say(''); fit(); } }); }

const TEMPO = { cube: .6, rooms: .62, library: .5, works: .55, foundry: .6, marbles: .8, paper: .6, nave: .6, disco: .55, funnel: .9, blocks: .8, bones: .6, forest: .6, canyon: .62, clouds: .75, picture: .85, whirl: .8, crystal: .6, temple: .7, isles: .75, orbit: .7, moon: .65, pagodas: .75, music: .62, canvas: .62, mosaic: .62, grove: .6, casas: .62, land: .8, cats: .58, bonework: .58, mansion: .5, signal: .6, pixels: .6, copies: .6, missing: .6, corrupt: .6, maze: .62, cubemaze: .55, toys: .6, kaleido: .8, folding: .75, blossom: .8, shards: .75, clockwork: .75, slicing: .75, portals: .75, mobius: .75, cubes: .75, wave: .75, modulus: .75, spherical: .75, mirrorcube: .75, spiral: .75, bowl: .75, ramp: .75, foam: .7, prisms: .8, penrose: .9, singing: .75 };
const NOROOM = 'This device ran out of room for the video. Try a smaller size.';
/* how a video is drawn: the long side, looks per frame, frames a second. A phone starts further down the list, and further still
   after one that was too much. There every look waits for the last, so the card never has more to do than while you watch */
const FILMS = [[1280, 8, 60], [1280, 4, 30], [960, 3, 24], [720, 2, 24], [540, 2, 20]], filmAs = () => FILMS[Math.min(FILMS.length - 1, (small ? S.lite === 'full' ? 1 : 2 : lite() ? 1 : 0) + down)];
const filmSize = () => { const L = filmAs()[0], z = viewSize(L); return L < 1280 ? { w: Math.round(z.w / 16) * 16, h: Math.round(z.h / 16) * 16, auto: true } : { ...z, auto: true }; };
addEventListener('pagehide', () => { if (rec) note(FKEY); });
/* time goes on, faster where the music is full */
function onward(dt) { time += dt * S.speed * (1 + ear.mid * .7 * S.beat); beatT += dt * (ear.mid * 2.5 + ear.hit * 3) * S.beat; boom(); }
/* on a beat one more of the fireworks opens. They are kept by their moment, so a loop that goes back in time finds them again */
let booms = [], struck = 0; function boom() { const hit = ear.hit > .6 && S.beat > 0; if (!(S.fworks > 0) || !hit) { if (!hit) struck = 0; return; } if (struck) return; struck = 1; if (booms.some(b => Math.abs(b.t - time) < .55)) return; booms = booms.filter(b => b.t <= time && time - b.t < 90); booms.push({ t: time, id: Math.round(time * 10) & 32767 }); }
/* got: takes the finished movie instead of the download folder. { name, take(blob, seconds, stopped), peek(canvas) } */
async function film(kind, o, along, round, got) {
  if (rec) return; if (drift) tourOff(true); const fmt = pickFormat(kind); if (!fmt) { kit.toast('This browser cannot record ' + kind.toUpperCase()); return; }
  const w = Math.min(3840, o.w) & ~1, h = Math.min(2160 * (o.h > o.w ? 2 : 1), o.h) & ~1, [, looks, most] = filmAs(), pace = small || lite() || down > 0, fps = o.auto ? Math.min(most, +S.vfps) : +S.vfps, frames = Math.round(S.vlen * fps), yaw0 = cam.yaw, from = viewNow(), t0 = time, b0 = beatT, tune = ear.kind === 'file' ? ear.audio : null, sung = !!tune && !tune.paused, goOn = () => { if (sung && ear.kind === 'file' && ear.audio === tune) tune.play().catch(() => {}); }, one = rec = { stop: false }; let done = false, drawn = 0, again = false, wake = null, tape = null, why = '';
  try { navigator.wakeLock.request('screen').then(l => { if (rec === one) wake = l; else l.release(); }).catch(() => {}); } catch { /* the screen may go dark */ }
  let beat = 0; note(FKEY, String(Date.now()));
  await hold(async () => {
    /* the song goes in from where it is now or from its beginning, as chosen, and waits until the video is done: that is drawn slower or faster than it plays */
    if (tune) { tune.pause(); stopBtn.hidden = false; stopBtn.textContent = 'Reading the song…'; try { tape = await tapeOf(ear.song, S.songAt === 'start' ? 0 : tune.currentTime, tune.duration, frames / fps + (round ? 3 : .5), small ? 480 : 720, ear.loop); kit.toast('Your song goes into the video' + (S.songAt === 'start' ? ', from its beginning' : '') + '. It is quiet here until that is saved'); } catch (e) { why = '. ' + e.message; } } else if (ear.kind === 'mic') why = '. It cannot listen to the room: for music in it, play a song from a file'; ear.from = tune ? S.songAt === 'start' ? 0 : tune.currentTime : 0; if (tape && (S.beatcam !== 'none' || S.keysbeat)) { stopBtn.textContent = 'Finding the beat…'; await lead.learn(ear.song); } ear.cue(tape); const lead0 = lead.state; lead.base = null; lead.t = ear.from; lead.w = tape && S.beatcam !== 'none' ? 1 : 0; if (!R) { ear.cue(null); goOn(); note(FKEY); if (wake) wake.release().catch(() => {}); stopBtn.hidden = true; stopBtn.textContent = 'Stop'; rec = null; kit.toast(NOROOM); return; }
    if (small) R.rough(lite() ? 2.1 : 1.7); giveBack(); if (T) { T.free(); T = null; } cv.width = w; cv.height = h; cv.classList.add('rec'); stopBtn.hidden = false; const Q = easel(w, h, 1), pw = Q.P.w, ph = Q.P.h, rest = async () => { if (pace && R) await R.caughtUp(); if (one.lost || !R) throw new Error(NOROOM); }; let L = null, near = 0;
    try {
      if (R.ready(S)) { say('Preparing the ornament…'); await R.ready(S); say(''); }
      if (round) { if (away() && !city.b) await city.build(R, small, f => say(BUILD() + '… ' + Math.round(f * 100) + '%')).finally(() => say('')); L = laps(frames, fps, !!tape); if (Q.way && !S.dive) { const z = Array.from({ length: 12 }, (_, i) => { L.go(Math.floor(i / 12 * frames)); return nearNow(pw, ph); }).filter(Boolean).sort((a, b) => a - b); near = z[z.length >> 2] || 0; } }
      const step = i => { if (L) return; if (i && tape) ear.hear(1 / fps); if (i) inTime(1 / fps); if (along) along1(i / (frames - 1), i ? 1 / fps : 0); else if (away() || S.dive) ; else if (S.vturn) cam.yaw = yaw0 + i / frames * Math.PI * 2; else cam.yaw = yaw0 + S.spin * .3 * i / fps; if (i && S.motion) onward(1 / fps); if (i && !along) travel(1 / fps); remember(i ? 1 / fps : 0); };
      const frame = async i => { if (!R) throw new Error(NOROOM); if (L) { const K = kind === 'webm' ? Math.min(4, looks) : looks, M = i < L.fade ? K * 2 : K, a = Math.round(easeIO(i / L.fade) * M), P = lensLap(t0, i / frames, frames / fps * S.speed); let k = 0; for (const [j, to] of i < L.fade ? [[i, a], [frames + i, M]] : [[i, M]]) if (to > k) { L.go(j); const { st, c } = moment(S, pw, ph, 0, K, Q.way && twoEyes(near)); for (; k < to; k++) { paint(Q, k, st, c, k % K === 0); await rest(); } } reveal(Q, M, w, h, P); await rest(); return; } step(i); if (Q.way) near = eased(near, nearNow(pw, ph), 1 / fps); const K = kind === 'webm' ? Math.min(3, looks) : looks, o = R.f16 ? cast : null, { st, c } = moment(S, pw, ph, 0, K, Q.way && twoEyes(near)); for (let k = 0; k < K; k++) { paint(Q, k, st, c, k === 0, o ? 1 - o.f : null); await rest(); }
        if (o) { const b = asIn(o, () => moment(S, pw, ph, 0, K, Q.way && twoEyes(near))); for (let k = 0; k < K; k++) { asForm(o.form, () => paint(Q, K + k, b.st, b.c, k === 0, o.f)); await rest(); } } reveal(Q, K, w, h, lensOf(S, time)); await rest(); };
      const blob = await record({ canvas: cv, fmt, bitrate: Math.round(Math.min(60e6, w * h * fps * .22)), frames, fps, cancel: one, ctx: ear.ctx, sound: tape && ((secs, whole) => tape.sound(secs, L && whole ? L.fade / fps : 0)), onSkip: step, queue: pace ? 2 : 8, onProgress: (i, m) => { drawn = i; if (Date.now() - beat > 1000) { beat = Date.now(); note(FKEY, String(beat)); } stopBtn.textContent = 'Stop ' + (got ? got.name + ' · ' : '') + Math.round(i / m * 100) + '%'; },
        onFrame: async i => { await frame(i); if (got && (!i || i === Math.round(frames * .4))) got.peek(cv); } });
      if (one.lost || !R) throw new Error(NOROOM);
      done = !one.stop; if (got) await got.take(blob, drawn / fps, one.stop); else { saveBlob(blob, 'Delirium' + tag3() + '.' + fmt.ext); kit.toast(one.stop ? 'Stopped: saved what was recorded' : 'Video saved' + (blob.lateFrames ? ' (it may play slowly: try MP4 or a smaller size)' : '') + (blob.mute ? ' without sound: this browser cannot save it' : tape ? ' with your song' : why)); }
    } catch (e) { if (one.lost || !R || gl.isContextLost()) { failed(); again = !!o.auto && down < 3; } if (!again) kit.toast(e.message || 'Recording did not work'); }
    finally { ear.cue(null); lead.state = lead0; goOn(); beatT = b0; note(FKEY); if (wake) wake.release().catch(() => {}); Q.free(); if (L) L.go(0); if (along) { unbe(false); look1(from); } cam.yaw = yaw0; time = t0; rec = null; stopBtn.hidden = true; stopBtn.textContent = 'Stop'; cv.classList.remove('rec'); resize(); }
  });
  if (again) { kit.toast('That was too much for this device. Trying a lighter video…'); if (await back()) return film(kind, filmSize(), along, round, got); kit.toast(NOROOM); }
  return done;
}

/* ── a perfect loop ── the clip runs a little longer than it is, and while it begins, what comes after its end fades out.
   So the last frame is followed by the first as by any other. Where nothing but the turntable moves, there is nothing to fade */
function laps(frames, fps, song) {
  const still = !song && !S.motion && !(S.trip !== 'glide' && away()), fade = still ? 0 : Math.round(Math.min(2.4, S.vlen * .3) * fps), L = [], t0 = time, yaw0 = cam.yaw, turn = S.vturn && !S.dive ? Math.PI * 2 : 0, deep = S.place === 'deep', now = () => deep ? { v: viewNow() } : { p: trip.p.slice(), yaw: trip.yaw, pitch: trip.pitch, bank: trip.bank, ride: trip.ride, lift: trip.lift, bob: trip.bob, s: trip.s, ly: trip.ly, lp: trip.lp, arm: trip.arm, wing: trip.wing, amp: trip.amp, sp: trip.sp, face: trip.face, flap: trip.flap, lean: trip.lean, tip: trip.tip, side: trip.side, sideTo: trip.sideTo, up: trip.up, upTo: trip.upTo, was: trip.was };
  for (let j = 0; j < frames + fade; j++) { if (j && song) ear.hear(1 / fps); if (j) inTime(1 / fps); if (j && S.motion) onward(1 / fps); if (j) travel(1 / fps); remember(j ? 1 / fps : 0); L.push({ time, clock, beatT, lead: lead.state, heard: [ear.low, ear.mid, ear.high, ear.hit], turned: city.turned, ...(away() ? now() : { cy: yaw0 + turn * j / frames }), trail: S.smear > 0 || S.dial > 0 ? (deep ? city.deep.trail : trail).map(e => ({ ...e })) : null }); }
  return { fade, go(j) { const { time: t, clock: c, beatT: b, heard, lead: l1, turned, cy, v, trail: e, ...q } = L[j]; time = t; beatT = b; [ear.low, ear.mid, ear.high, ear.hit] = heard; lead.state = l1; clock = c; city.turned = turned; if (cy != null) cam.yaw = cy; else if (v) look1(v); else Object.assign(trip, q); if (e) { const T = deep ? city.deep.trail : trail; T.length = 0; T.push(...e); } } };
}
/* a lens has to come round as well: those that only turn swing out and back, those that zoom go a whole number of rounds */
function lensLap(t0, u, T) { const a = lensOf(S, t0), b = lensOf(S, t0 + T); if (!a || !b) return a; const o = a.slice(), wave = Math.sin(u * Math.PI * 2) / (Math.PI * 2), d = b[2] - a[2], P = a[0] === 2 ? 1 / .35 : a[0] === 3 ? 1 : 0; o[2] += P ? (Math.round(d / P) || Math.sign(d)) * P * u : d * wave; o[3] += (b[3] - a[3]) * wave; return o; }
function filmLoop(kind, o) { if (rec) return; stopPath(); if (away() && !S.motion) put({ motion: true }); return film(kind, o, null, true); }

/* ── auto tour: one world after another, each for a while, with slow fades between ── */
let drift = null, awake = null; const STAY = 40, FADE = 2.8, WORLDS = Object.keys(PLACES).filter(k => k !== 'stand' && k !== 'mirrors');
function tourOn() { if (rec || drift || !R) return; stopPath(); pic.panel.close(); keys.close(); strips.forEach(x => { x.hidden = true; }); drift = { k: 1, phase: 'out', t: 0, bag: [] }; viewer.classList.add('ep-tour'); hint.classList.remove('on'); kit.toast((coarse ? 'Tap the picture' : 'Click or press a key') + ' to end the tour'); try { navigator.wakeLock.request('screen').then(l => { if (drift) awake = l; else l.release(); }).catch(() => {}); } catch { /* the screen may go dark */ } }
function tourOff(quiet) { if (!drift) return; drift = null; cv.style.opacity = ''; viewer.classList.remove('ep-tour'); if (awake) { awake.release().catch(() => {}); awake = null; } kit.commit(); if (!quiet) kit.toast('The tour ends here: ' + PLACES[S.place]); }
function tourNext() {
  if (!drift.bag.length) { drift.bag = WORLDS.slice(); for (let i = drift.bag.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [drift.bag[i], drift.bag[j]] = [drift.bag[j], drift.bag[i]]; } if (drift.bag.at(-1) === S.place) drift.bag.unshift(drift.bag.pop()); }
  const place = drift.bag.pop(), often = k => Math.random() < k; trip.from = Math.random() * 90; trip.kind = kindOf(place); trip.reset(); landed = ''; trip.from = 0; drift.drawn = 0;
  explicit(k => k.setAll({ ...LOOK0, place, seed: newSeed(), palette: any(Object.keys(PALETTES).filter(k => k !== S.palette)), trip: 'glide', tspeed: 1, tfov: 78, motion: true, morph: false, dive: false, nest: 0, dial: 0, fracpat: Math.random(), curl2: Math.random(), inside: often(.4), night: often(.22) ? 1 : 0, water: often(.12) ? 1 : 0, weather: often(.3) ? any(['snow', 'rain', 'fog', 'leaves']) : 'none', giants: often(.25) ? .6 : 0, shades: often(.2) ? .8 : 0, flow: often(.3) ? .4 : 0, living: often(.25) ? .4 : 0, echo: often(.15) ? .5 : 0, faces: often(.15) ? .6 : 0 }, { nocommit: true }))(kit);
}
function tourStep(dt) {
  const d = drift; d.t += dt; if (d.phase === 'out') { d.k = Math.max(0, d.k - dt / FADE); if (d.k === 0) { d.phase = 'dark'; d.t = 0; tourNext(); } } else if (d.phase === 'dark') { if (city.b && ++d.drawn > 3) d.phase = 'in'; } else if (d.phase === 'in') { d.k = Math.min(1, d.k + dt / FADE); if (d.k === 1) { d.phase = 'stay'; d.t = 0; } } else if (d.t > STAY) d.phase = 'out';
  cv.style.opacity = easeIO(d.k).toFixed(3);
}
document.addEventListener('pointerdown', () => tourOff(), true); document.addEventListener('keydown', e => { if (drift && !['Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) { e.stopPropagation(); e.preventDefault(); tourOff(); } }, true);

/* ── a link that opens this very picture. It opens at rest: Play goes on from there ── */
const PIC = usable(sections.flatMap(s => s.params).map(d => d.id === 'place' ? { ...d, options: opt(ALL) } : d), new Set(['s3d', 's3deep', 's3pop', 's3size', 's3swap', 'vrsize', 'confirm', 'res', 'lite', 'vlen', 'vfps', 'songAt', 'vturn', 'zup', 'mturn', 'motion'])), r6 = v => +v.toFixed(6);
const POSE = ['flap', 'face', 'side', 'sideTo', 'up', 'upTo', 'amp', 'arm', 'wing', 'sp', 'lean', 'tip'];      // of whoever is in the picture
function whereNow() {
  const c = { t: r6(time), w: r6(city.turned), ...(S.flow > 0 ? { f: r6(shade) } : {}) }; if (S.place === 'deep') { c.d = viewNow(); c.s = r6(trip.s); } else if (away()) { Object.assign(c, { p: trip.p.map(r6), y: r6(trip.yaw), q: r6(trip.pitch), ly: r6(trip.ly), lp: r6(trip.lp), s: r6(trip.s), b: r6(trip.bank), l: r6(trip.lift || 0), i: r6(trip.bob) }); if ((S.place === 'rooms' || S.place === 'cubemaze') && S.trip === 'walk') c.g = city.own[S.place].turn.flat().map(r6); if ((city.own[S.place] || {}).sticks && S.trip === 'walk' && trip.ride) c.g = [...trip.ride.T, ...trip.ride.U, (trip.m || {}).s || 0, (trip.m || {}).x || 0, 0].map(r6); } else c.m = [cam.yaw, cam.pitch, Math.log(cam.zoom), cam.px, cam.py].map(r6);
  if (away() && outside(S) && trip.arm != null) c.h = POSE.map(k => r6(trip[k] || 0));
  return c;
}
function linkNow() {
  const c = whereNow(); return location.origin + location.pathname + '#p=' + pack(PIC, { ...S, ...(S.host === 'mesh' ? { host: 'head' } : {}) }, c);
}
function openLink() {
  const m = /^#maze=([\w-]+)$/.exec(location.hash); if (m) { const o = unpackMaze(m[1]); if (!o) { kit.toast('That challenge link is not complete. Ask for it again'); return false; } if (hunt.on) endHunt(); if (maze.on) endMaze(); if (esc.on) endEscape(); hint.classList.remove('on'); mazeUI.invite(MAZES[o.level].name, o.time ? clockOf(o.time) : '', () => playMaze(o)); return true; }
  const e = /^#dream=([\w-]+)$/.exec(location.hash); if (e) { const o = unpackDream(e[1]); if (!o) { kit.toast('That challenge link is not complete. Ask for it again'); return false; } if (hunt.on) endHunt(); if (maze.on) endMaze(); if (esc.on) endEscape(); hint.classList.remove('on'); escUI.invite(DREAMS[o.level].name, o.rooms.length - 1, o.time ? clockOf(o.time) : '', () => playEscape(o)); return true; }
  const g = /^#hunt=([\w-]+)$/.exec(location.hash); if (g) { const o = unpackHunt(g[1]); if (!o) { kit.toast('That challenge link is not complete. Ask for it again'); return false; } if (hunt.on) endHunt(); if (maze.on) endMaze(); if (esc.on) endEscape(); hint.classList.remove('on'); huntUI.invite(PLACES[o.w], o.keys.length, o.time ? clockOf(o.time) : '', () => playHunt(o.w, o)); return true; }
  const h = /^#p=([\w-]+)$/.exec(location.hash); if (!h) return false; const o = unpack(PIC, h[1]); if (!o) { kit.toast('That link is not complete. Ask for it again'); return false; } if (drift) tourOff(true); const { v } = o; let { c } = o; if (v.place && !PLACES[v.place]) { const it = ALL[v.place]; setTimeout(() => kit.toast(it + ' needs a computer or a tablet. Here is the City instead'), 1200); v.place = 'city'; v.trip = 'glide'; c = {}; } explicit(k => k.setAll({ ...v, motion: false }))(kit); standAt(c); hint.classList.remove('on'); return true;
}
function standAt(c) {
  time = Math.max(0, c.t || 0); shade = Math.max(-1e5, Math.min(1e5, c.f || 0)); flowed = S.flow;
  if (away()) {
    trip.enter(kindOf(S.place)); trip.reset(); landed = spot() + S.trip; city.turned = c.w == null ? +!!S.inside : sat(c.w); if (c.d && isView(c.d) && S.place === 'deep') { look1(c.d); } else { if (c.s != null) trip.s = Math.max(0, Math.min(1e5, c.s)); if (c.p) trip.p = c.p; }
    trip.yaw = c.y || 0; trip.pitch = Math.max(-1.6, Math.min(1.6, c.q || 0)); trip.ly = c.ly || 0; trip.lp = c.lp || 0; trip.bank = c.b || 0; trip.lift = c.l || 0; trip.bob = c.i || 0; trip.idle = -1e9; if (S.place === 'deep') trip.ly = trip.lp = 0; const G = c.g && [0, 3, 6].map(i => c.g.slice(i, i + 3)); trip.m = trip.back = trip.held = null; if (G && (city.own[S.place] || {}).sticks && S.trip === 'walk' && [0, 1].every(i => Math.abs(Math.hypot(...G[i]) - 1) < .01)) { trip.back = { T: G[0], U: G[1], a: G[2][0], b: G[2][1] }; trip.ride = { T: G[0], U: G[1] }; } if (S.place === 'rooms' || S.place === 'cubemaze') { const w = city.own[S.place]; w.roll = null; if (G && G.every(a => Math.abs(Math.hypot(...a) - 1) < .01)) w.turn = G; } if (S.place === 'stairs' && S.trip === 'walk') city.own.stairs.step(trip.p);
    trip.was = trip.arm = null; trip.flap = .9; if (c.h && outside(S)) { POSE.forEach((k, i) => { trip[k] = c.h[i]; }); trip.flap = Math.max(0, trip.flap); trip.side = Math.max(-1, Math.min(1, trip.side)); trip.sideTo = trip.sideTo < 0 ? -1 : 1; for (const k of ['up', 'upTo', 'amp', 'arm', 'wing', 'sp']) trip[k] = sat(trip[k]); trip.lean = Math.max(-1, Math.min(1, trip.lean)); trip.tip = Math.max(-1.5, Math.min(1.5, trip.tip)); if (S.place !== 'deep') trip.was = { place: S.place, view: S.tview, yaw: trip.yaw, p: trip.p.slice() }; }
  } else if (c.m) { [cam.yaw, cam.pitch, , cam.px, cam.py] = c.m; cam.zoom = Math.max(.45, Math.min(12, Math.exp(c.m[2]))); glide = null; }
  dirty = true;
}
/* a photograph of it: the Darkroom opens the same link */
function makePhoto() { const u = new URL('darkroom/', location.href); u.search = ''; u.hash = 'p=' + linkNow().split('#p=')[1]; window.open(u.href, '_blank', 'noopener'); }
async function shareLink() {
  const url = linkNow(), own = S.host === 'mesh' && !away() ? '. Your own 3D model is not in it: the link shows a head instead' : S.place === 'picture' && mine.own ? '. Your picture itself is not in it: others see theirs, or a flower' : ''; try { await navigator.clipboard.writeText(url); kit.toast('Link copied. It opens exactly this picture' + own, own ? 6000 : undefined); return url; } catch { /* no clipboard here */ }
  if (navigator.share) try { await navigator.share({ title: 'Delirium', url }); return url; } catch (e) { if (e.name === 'AbortError') return url; } window.prompt('Copy this link:', url); return url;
}

/* ── poster ── */
const nameNow = () => S.place === 'stand' ? (S.host === 'word' ? S.words : HOSTS[S.host] ? HOSTS[S.host].label : 'Delirium') : PLACES[S.place], sheetOf = v => sheet(v.sheet, v.way === 'wide' && v.sheet !== 'square', Math.min(maxSize, small ? 2600 : 7200), small ? 200 : 300); let proof = null;
async function posterAt(v, w, h, n, keep) { const L = layout(w, h, v.frame, v.title.trim()), key = L.w + '|' + L.h; let picture = keep && proof && proof.key === key ? proof.picture : null; if (!picture) { picture = await shot(L.w, L.h, n); if (keep) proof = { key, picture }; } const c = document.createElement('canvas'); c.width = w; c.height = h; return compose(c, { picture, frame: v.frame, title: v.title.trim(), line: 'Delirium · ' + palOf(S).name + ' · No. ' + S.seed, cols: palOf(S).cols, dark: S.ownBg ? S.bgc : palOf(S).void }); }
const poster = new Poster(viewer, {
  first: () => { proof = null; return { title: nameNow(), frame: 'ornament', sheet: 'a4', way: viewer.clientWidth > viewer.clientHeight ? 'wide' : 'tall' }; }, closed: () => { proof = null; dirty = true; },
  size: v => { const z = sheetOf(v); return z.w + ' × ' + z.h + ' pixels: prints at ' + z.dpi + ' dots per inch'; },
  draw: v => { const z = sheetOf(v), k = (small ? 640 : 900) / Math.max(z.w, z.h); return posterAt(v, Math.round(z.w * k), Math.round(z.h * k), 10, true); },
  save: async v => { let z = sheetOf(v); try { let c; try { c = await posterAt(v, z.w, z.h, fineness); } catch (e) { if (!gl.isContextLost() && !gone && R) throw e; if (!await back()) throw e; z = { w: z.w >> 1, h: z.h >> 1, dpi: z.dpi / 2 }; kit.toast('That was too big for this device. Saving a smaller one…'); c = await posterAt(v, z.w, z.h, 12); }
    const b = await new Promise((ok, no) => c.toBlob(x => x ? ok(x) : no(new Error('the poster is too big for this browser')), 'image/png')); saveBlob(await printable(b, z.dpi), 'Delirium' + tag3() + '.png'); kit.toast('Poster saved: ' + z.w + ' × ' + z.h); return true; } catch (e) { kit.toast('Saving did not work: ' + e.message); return false; } }
});
async function makePoster() { if (rec || poster.isOpen) return; if (drift) tourOff(true); stopPath(); pic.panel.close(); keys.close(); poster.open(); }

/* ── movies: up to five in one go, each with another seed or another look ── */
const reel = new Reel(); let batch = null, frameOf = null;
const lookKeep = () => JSON.parse(JSON.stringify({ v: { ...Object.fromEntries(PIC.map(p => [p.id, S[p.id]])), motion: S.motion }, c: whereNow() })), lookBack = ({ v, c }, o) => { explicit(k => k.setAll(v.host === 'mesh' && !imported ? { ...v, host: 'head' } : v, o))(kit); standAt(c); };
const movies = new Movies(viewer, {
  reel, first: () => ({ n: 5, how: 'all', secs: S.vlen }), hush: () => ear.on, closed: () => { frameOf = null; dirty = true; }, use: m => { if (!m.look) return; lookBack(m.look); kit.toast(m.name + ' is back on the picture'); },
  plan: q => { const L = seedsOf(q.how, S.seed, q.n), z = frameOf || filmSize(); return (L ? L.length > 1 ? 'Seeds ' + L[0] + ' to ' + L.at(-1) + ', starting with this one. ' : 'Seed ' + L[0] + '. ' : q.how === 'any' ? 'This look, grown another way. ' : away() ? 'The same world, dressed another way. ' : 'Another shape, other colors. ') + z.w + ' × ' + z.h + ', ' + (q.n > 1 ? q.n + ' × ' : '') + q.secs + ' seconds.'; },
  draw: () => { const z = viewSize(small ? 640 : 960); return shot(z.w, z.h, 10); },
  keep: m => saveBlob(m.blob, 'Delirium' + m.tag + '.' + m.ext), make: q => makeMovies(q, frameOf)
});
function openMovies(size) { if (rec || batch || movies.isOpen) return; if (drift) tourOff(true); stopPath(); pic.panel.close(); keys.close(); strips.forEach(x => { x.hidden = true; }); frameOf = size && size.w ? size : null; movies.open(); }
async function makeMovies(q, size) {
  if (rec || batch) return; const fmt = pickFormat('auto'); if (!fmt) { kit.toast('This browser cannot record video'); return; } movies.close(); reel.tidy(); if (S.vlen !== q.secs) { kit.set('vlen', q.secs); kit.commit(); }
  const me = batch = { stop: false }, n = Math.min(q.n, reel.room), was = lookKeep(), seeds = seedsOf(q.how, S.seed, n), many = n > 1, seen = new Set(), fresh = () => { let v = surprise(); for (let t = 0; t < 30 && seen.has(v.host); t++) v = surprise(); seen.add(v.host); return v; }; let made = 0;
  try {
    for (let i = 0; i < n && !me.stop; i++) {
      if (i) lookBack(was, { nocommit: true }); const v = q.how === 'all' ? fresh() : { seed: seeds ? seeds[i] : newSeed() }; explicit(k => k.setAll({ ...v, motion: true }, { nocommit: true }))(kit); time = was.c.t; if (v.fire && burning()) { Object.assign(cam, { yaw: -.52, pitch: .06, zoom: .86, px: .26, py: 0 }); glide = null; }
      /* the place is there, and the camera in it, before the first frame */
      await hold(async () => { if (!R) return; reclad(true); giveBack(); if (away() && !city.b) await city.build(R, small, f => say(BUILD() + '… ' + Math.round(f * 100) + '%')).finally(() => say('')); travel(0); trail.length = 0; });
      const look = lookKeep(), name = 'Movie ' + reel.next, about = (q.how === 'all' && !away() && HOSTS[S.host] ? HOSTS[S.host].label + ' · ' : '') + 'seed ' + S.seed; let thumb = '';
      const ok = await film(fmt.ext, size || filmSize(), null, false, { name: many ? i + 1 + ' of ' + n : 'movie', peek: c => { const t = document.createElement('canvas'), k = 320 / Math.max(c.width, c.height); t.width = Math.round(c.width * k); t.height = Math.round(c.height * k); t.getContext('2d').drawImage(c, 0, 0, t.width, t.height); thumb = t.toDataURL('image/jpeg', .8); },
        take: async (blob, secs, stopped) => { if (stopped && secs < 1) return; await reel.add({ blob, ext: fmt.ext, tag: tag3(), look, name, about: about + ' · ' + +secs.toFixed(1) + ' s' + (stopped ? ', stopped early' : ''), thumb }); made++; } });
      if (!ok) me.stop = true;
    }
  } catch (e) { console.error(e); kit.toast('That did not work: ' + e.message); }
  finally { batch = null; lookBack(was, { nocommit: true }); }
  if (made) movies.open('see');
}
addEventListener('beforeunload', e => { if (reel.loose) e.preventDefault(); });
if (!BARE) reel.restore().then(n => { if (n && !movies.isOpen && !rec) setTimeout(() => kit.toast((n > 1 ? n + ' movies are' : 'A movie is') + ' waiting for you: Looks, then Video', 5000), 2500); });

/* ── the loop: draw while something changes, then gather, then rest ── */
let bw = 0, bh = 0, last = 0, avg = 16, burst = 1, ease = 1; const GATHER = small ? 24 : 56, SLOW = 45; let easeM = .8, resting = false;      // easeM: how sharp a phone draws while things move
function resize() { const b = cv.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2); bw = Math.max(2, Math.round(b.width * d)); bh = Math.max(2, Math.round(b.height * d)); if (!rec && !photo && (cv.width !== bw || cv.height !== bh)) { cv.width = bw; cv.height = bh; } dirty = true; }
new ResizeObserver(resize).observe(cv); resize();
function view(yaw, pitch, more = {}) { const d = ((yaw - cam.yaw + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI; glide = { t: 0, a: { ...cam }, b: { yaw: cam.yaw + d, pitch, zoom: 1, px: 0, py: 0, ...more } }; }
function tick(now) {
  requestAnimationFrame(tick); if (vr) { last = now; return; } if (small && R && !busy && !R.idle()) return; const dt = Math.min(.1, (now - last) / 1000 || .016); last = now; if (busy || !R || bw < 3 || pic.grid.isOpen || poster.isOpen || movies.isOpen) return;      // the grid covers the picture and needs the card
  if (drift) tourStep(dt); giveBack(); if (!ready(S)) return; huntStep(now); mazeStep(now); escStep(now); ear.hear(dt); if (inTime(dt)) dirty = true; if (play) { play.t = Math.min(1, play.t + dt / S.vlen); head = play.t; along1(play.t, dt); keys.head(); if (play.t >= 1) { stopPath(); keys.sync(); } } else if (travel(dt)) dirty = true; if (remember(dt)) dirty = true;
  if (glide) { glide.t = Math.min(1, glide.t + dt / .7); const k = glide.t * glide.t * (3 - 2 * glide.t); for (const q in glide.b) cam[q] = glide.a[q] + (glide.b[q] - glide.a[q]) * k; if (glide.t >= 1) glide = null; dirty = true; }
  const moving = S.motion || Math.abs(S.spin) > .001; if (moving) { if (S.motion) onward(dt); cam.yaw += S.spin * .3 * dt; dirty = true; }
  /* moving pictures get as many samples per frame as the card has time for */
  avg += (dt * 1000 - avg) * .08; if (moving) { if (avg < (away() ? 17.6 : 19) && burst < 6) { burst += .05; } else if (avg > (away() ? 18.5 : 24) && burst > 1) burst -= .15; if (away() && avg > 26 && burst <= 1) ease = Math.max(.5, ease - .01); else if (avg < 18 && ease < 1) ease = Math.min(1, ease + .002); } else { burst = 1; if (n > 2) ease = 1; }
  if (small) {
    burst = 1; if (dirty) resting = false; else if (n > 2) resting = true;
    if (!resting && n < 3 && dirty) { if (avg > 30) easeM = Math.max(.5, easeM - .03); else if (avg < 20) easeM = Math.min(1, easeM + .004); }
    ease = resting ? 1 : lite() ? Math.min(.65, easeM) : easeM; R.rough((resting ? 1.7 : 1.7 + (1 - easeM) * 1.4) + (lite() ? .4 : 0));
  } else if (lite()) { burst = 1; if (dirty) ease = Math.min(ease, .7); }
  /* as light as it goes, and still slow for a while: then it is this device */
  if (S.lite === 'auto' && !weary && !BARE && moving) { tired = Math.max(0, tired + (avg > SLOW && (small ? easeM <= .5 : burst <= 1) ? dt : -dt)); if (tired > 4) { weary = true; note(WKEY, '1'); fit(); kit.toast('Light mode is on, because this runs slowly here. You can change it under View & motion.'); } }
  const way = solid3(); if (way && !S.dive) { const o = S.place + '|' + (away() ? '' : S.host + S.grotto); if (o !== nearOf) { nearOf = o; nearA = nearZ = 0; } nearZ = R.heard() || nearZ; const z = eased(nearA, nearZ, dt); if (z !== nearA) { nearA = z; dirty = true; } }
  if (dirty) { n = 0; dirty = false; } if (n >= GATHER) return;
  const q = Math.min(+S.res * (Math.round(ease * 8) / 8) * (way && !paired(way) ? .8 : 1), 4096 / Math.max(bw, bh));      // both eyes see the whole canvas then: twice the work
  if (!T || T.key !== easelKey(bw, bh, q)) { if (T) T.free(); T = easel(bw, bh, q); n = 0; }
  portSize = [T.w, T.h]; const { st, c } = moment(S, T.P.w, T.P.h, n, 0, way ? twoEyes(nearA) : null); c.pxH = T.h; if (hunt.on || maze.on || esc.on) seenBy = viewOf(c, T.P.w, T.P.h); const o = R.f16 && play ? cast : null;
  if (o) { const K = Math.max(1, Math.round(burst / 2)); for (let k = 0; k < K; k++) paint(T, k, st, c, k === 0, 1 - o.f); const b = asIn(o, () => moment(S, T.P.w, T.P.h, 0, 0, way ? twoEyes(nearA) : null)); b.c.pxH = T.h; asForm(o.form, () => { for (let k = 0; k < K; k++) paint(T, K + k, b.st, b.c, k === 0, o.f); }); n = K; dirty = true; }
  else for (let k = Math.max(1, Math.floor(burst)); k > 0; k--) { paint(T, n, st, c); n++; } reveal(T, n, bw, bh, lensOf(S, time)); if (way && !S.dive) R.gauge(T.eyes[0]); if (small) R.mark(); if (!loading.over) loading.done();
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
const up = e => { if (!ptr.delete(e.pointerId)) return; if (e.type === 'pointerup' && !ptr.size && mode === 'turn' && moved < 8) { const t = performance.now(); if ((hunt.on || maze.on || esc.on) && pickKey(e.clientX, e.clientY) || away() && knock(e.clientX, e.clientY)) tap.t = 0; else if (t - tap.t < 320 && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 26) { if (away()) { if (S.trip === 'glide') trip.ly = trip.lp = 0; else trip.auto = !trip.auto; } else view(HOME.yaw, HOME.pitch); tap.t = 0; } else tap = { t, x: e.clientX, y: e.clientY }; } if (ptr.size === 1) mode = 'turn'; if (!ptr.size) { mode = ''; cv.classList.remove('drag'); } };
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('contextmenu', e => e.preventDefault());
cv.addEventListener('wheel', e => { e.preventDefault(); if (rec) return; stopPath(); if (away()) { trip.push(-e.deltaY * (e.deltaMode ? .1 : .004)); dirty = true; return; } zoom(Math.exp(-e.deltaY * (e.deltaMode ? .04 : .0012))); }, { passive: false });
document.addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test((e.target || {}).tagName)) return;
  if (pic.open() || poster.isOpen || movies.isOpen) return;
  if (rec) return; if (e.key === 'k' || e.key === 'K') { if (!e.repeat) addView(); return; } if ((e.key === 'v' || e.key === 'V') && away()) { if (!e.repeat) { const k = Object.keys(VIEWS), n = k[(k.indexOf(S.tview) + 1) % k.length]; put({ tview: n }); kit.toast('Camera: ' + VIEWS[n].toLowerCase()); } return; } if (play && /^([wasdqec]|Arrow.*|Escape)$/i.test(e.key)) stopPath();
  if (away() && S.trip !== 'glide' && /^([wasdqec ]|Arrow(Up|Down|Left|Right)|Shift)$/i.test(e.key) && (e.target || {}).tagName !== 'BUTTON') { e.preventDefault(); trip.keys.add(e.key.length === 1 ? e.key.toLowerCase() : e.key); trip.auto = false; trip.goal = null; dirty = true; return; }
  if (e.key === 'm' || e.key === 'M' || (e.key === ' ' && (e.target || {}).tagName !== 'BUTTON')) { e.preventDefault(); kit.set('motion', !S.motion); kit.commit(); } else if ((e.key === 'g' || e.key === 'G') ) explicit(k => { k.set('seed', newSeed()); k.commit(); })(kit);
  else if (document.activeElement === cv && /^Arrow/.test(e.key)) { e.preventDefault(); cam.yaw += e.key === 'ArrowLeft' ? -.08 : e.key === 'ArrowRight' ? .08 : 0; cam.pitch = Math.max(-.35, Math.min(1.35, cam.pitch + (e.key === 'ArrowUp' ? .06 : e.key === 'ArrowDown' ? -.06 : 0))); dirty = true; }
});
document.addEventListener('keyup', e => trip.keys.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key)); addEventListener('blur', () => trip.keys.clear());
cv.addEventListener('pointermove', e => { const h1 = handAt(e.clientX, e.clientY); point = [h1.x, h1.y]; }); cv.addEventListener('pointerleave', () => { point = null; });
hint.textContent = coarse ? 'Drag to turn · pinch to zoom · two fingers to move' : 'Drag to turn · scroll to zoom · right-drag to move'; hint.classList.add('on'); setTimeout(() => hint.classList.remove('on'), 6000);
/* a photograph of this very picture, for the Darkroom (darkroom/). The card is its own until it is closed */
async function openPhoto(w, h, look, step) {
  if (photo) await photo.end(); const { Photo } = await import('./engine/photo.js?v=2.67.0'); let done; const over = new Promise(r => { done = r; }), ready = new Promise((ok, no) => { hold(async () => {
    try { await R.tiles; await kept; if (T) { T.free(); T = null; } reclad(true); giveBack(); if (away() && !city.b) await city.build(R, small, f => step(f * .5, 'Building the world')); travel(0); const q = { ...tripped(S, time), smear: 0, dive: false, doors: false, echo: 0, mono: false }; const p = new Photo(gl, R, (w, h) => moment(q, w, h, 0, 1), () => time, small); p.look = look; cv.width = w; cv.height = h; p.end = async () => { p.close(); photo = null; done(); await new Promise(r => setTimeout(r)); resize(); fit(); }; photo = p; fit(); await p.open(w, h, f => step(.5 + f * .5, 'Following the light')); ok(p); } catch (e) { if (photo) { try { photo.close(); } catch { /* it never opened */ } photo = null; } fit(); done(); no(e); return; }
    await over; }); }); return ready;
}
const first = Object.fromEntries(sections.flatMap(s => s.params).filter(q => !q.run).map(q => [q.id, q.value])); window.delirium = { scout, sees, huntGo, dreamOf, esc, escUI, playEscape, endEscape, escLink, escHint, mine, maze, mazeUI, playMaze, endMaze, mazeLink, mazeHint, openHunt, hunt, huntUI, playHunt, hideKeys, huntLink, pickKey, hintNow, endHunt, get seenBy() { return seenBy; }, inSight, openPicture, lacking, edited, first, params: sections.flatMap(s => s.params), openPhoto, get lite() { return lite(); }, get lost() { return gl.isContextLost(); }, get photo() { return photo; },  poster, posterAt, linkNow, openLink, shareLink, film, filmLoop, movies, reel, makeMovies, get filming() { return !!rec || !!batch; }, laps, lensLap, tourOn, tourOff, get drift() { return drift; },  get sharp() { return easeM; }, set sharp(v) { easeM = v; }, links, through, knock, get portal() { return portal; }, keys, get head() { return head; }, path, freshPath: keep, get playing() { return play; }, get way() { return wayNow(); }, filmPath, trips: TRIPS, hosts: HOSTS, get render() { return R; }, to3d, goVR, get vr() { return vr; }, get near() { return nearA; }, handAt, city, trip, ear, get booms() { return booms; }, get drawn() { return R.drawn; }, travel, kit, pic, looks: LOOKS, cam, stats, shot, openMesh, version: VERSION, redraw() { dirty = true; }, get settled() { return R && R.woven && (!needGrow || away()) && !dirty && n >= GATHER; }, get samples() { return n; }, get world() { return world; }, tripped: () => tripped(S, time), get time() { return time; }, set time(t) { time = t; dirty = true; } };
if (stash && stash.v) { try { explicit(k => k.setAll(stash.v))(kit); Object.assign(cam, stash.cam); if (away() && stash.p) { trip.enter(kindOf(S.place)); trip.p = stash.p; trip.yaw = stash.yaw; trip.pitch = stash.pitch; landed = spot() + S.trip; } } catch (e) { console.warn(e); } }
if (!BARE) { addEventListener('hashchange', openLink); openLink(); }
ear.restore(); const kept = mine.restore().then(ok => { if (ok) dirty = true; });
/* the first picture takes a moment to grow: the loading screen says so before that */
loading.say(S.place === 'stand' ? 'Growing the machine…' : BUILD() + '…', S.place === 'stand' ? .8 : .6); requestAnimationFrame(() => setTimeout(() => requestAnimationFrame(tick)));
/* a video had begun, and the page never got to say that it was over. If another tab is still at it, its mark moves on */
if (!BARE) { const was = memo(FKEY); if (was) setTimeout(() => { if (rec || memo(FKEY) !== was) return; note(FKEY); failed(); fit(); kit.toast('The last video was too much for this device. The next one will be lighter.'); }, 3500); }
