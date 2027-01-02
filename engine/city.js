/* city.js — places to travel through.
   A place is a grid of cells. Every cell holds a building, its piece of street and
   perhaps a bridge; the buildings are a handful of grown objects, drawn many times
   with other colors, turns and sizes. The grid repeats, so there is no end to it,
   and the drawing can curl it: along the way, until the far end of the city hangs
   overhead, or across it, into a tunnel. Positions here are on flat ground, y = 0. */
import { rng, add, mul, norm, cross, clamp, mix, dot, smooth } from './vec.js?v=2.65.0';
import { Builder, Z, zone } from './build.js?v=2.65.0';
import { libraryHost, sunk } from './host.js?v=2.65.0';
import { CRITTERS, SPINS, ODDITIES, WALKERS } from './critters.js?v=2.65.0';
import { somebody } from './people.js?v=2.65.0';
import { grow, poser, to, FIG, RISE, RUN, TREAD } from './accrete.js?v=2.65.0';
import { land } from './settle.js?v=2.65.0';

import { Hall, hallParts, HIGH } from './hall.js?v=2.65.0';
import { Deep, deepParts, otherParts } from './deep.js?v=2.65.0';
import { Sea } from './sea.js?v=2.65.0';
import { doorParts, TO, DOOR, OPENS, axes, matrix, inside, leafAt, carried } from './doors.js?v=2.65.0';
import { Stairs } from './stairs.js?v=2.65.0';
import { Alice } from './alice.js?v=2.65.0';
import { Rooms } from './rooms.js?v=2.65.0';
import { Library } from './library.js?v=2.65.0';
import { Works } from './works.js?v=2.65.0';
import { Paper } from './paper.js?v=2.65.0';
import { Nave } from './nave.js?v=2.65.0';
import { Disco } from './disco.js?v=2.65.0';
import { Marbles } from './marbles.js?v=2.65.0';
import { Foundry } from './foundry.js?v=2.65.0';
import { Well } from './vortex.js?v=2.65.0';
import { Whirl, Crystal } from './whirl.js?v=2.65.0';
import { Pagodas } from './pagoda.js?v=2.65.0';
import { Temple } from './temple.js?v=2.65.0';
import { CubeRoom } from './cuberoom.js?v=2.65.0';
import { Orbit, Moon } from './space.js?v=2.65.0';
import { Isles } from './isles.js?v=2.65.0';
import { Toytown } from './toytown.js?v=2.65.0';
import { Music } from './music.js?v=2.65.0';
import { Bonework } from './bonework.js?v=2.65.0';
import { Mansion } from './mansion.js?v=2.65.0';
import { Signal, Pixels, Copies, Missing, Corrupt } from './glitch.js?v=2.65.0';
import { Maze } from './maze.js?v=2.65.0'; import { CubeMaze } from './cubemaze.js?v=2.65.0';
import { Canvas } from './canvas.js?v=2.65.0';
import { Mosaic } from './mosaic.js?v=2.65.0';
import { Grove } from './grove.js?v=2.65.0';
import { Casas } from './casas.js?v=2.65.0'; import { LandCity } from './landcity.js?v=2.65.0';
import { Cats } from './cats.js?v=2.65.0';
import { Kaleido, Folding } from './folding.js?v=2.65.0';
import { Blossom } from './blossom.js?v=2.65.0';
import { Shards } from './shards.js?v=2.65.0';
import { Clockwork, Slices } from './turning.js?v=2.65.0';
import { Portals } from './portals.js?v=2.65.0';
import { Mobius, Wave } from './strips.js?v=2.65.0';
import { Cubes } from './cubes.js?v=2.65.0';
import { Spherical } from './spherical.js?v=2.65.0';
import { Modulus, Mirrors6 } from './modcity.js?v=2.65.0';
import { Spiral, Bowl, Ramp } from './sheets.js?v=2.65.0';
import { Foam, Prisms, Quasi, Singing } from './formulas.js?v=2.65.0';
import { Canyon, Shroom, Bones } from './ways.js?v=2.65.0';
import { Clouds } from './clouds.js?v=2.65.0';
import { Relief } from './relief.js?v=2.65.0';
import { faceParts } from './faces.js?v=2.65.0';
import { moments } from './render.js?v=2.65.0';
import { track, rails, rides, hanging, layout, RIDES, NX, NZ } from './fair.js?v=2.65.0';

const TAU = Math.PI * 2, UP = [0, 1, 0], BASE = 1.8;            // an object's lowest point is y = -1.8
export const PITCH = 5.4, BRIDGE = [1.75, 3.25];                // bridges keep to this band of heights
const LOT = { density: .36, depth: .4, size: 1.12, bare: 1.05, gears: .8, pipes: .7, greeble: .12, ribs: .8, stairs: 2, stairW: 1.05, chains: .25, rings: 0, ringR: .8, spheres: 1, skulls: 0, people: 1.2, plinth: true, base: '4', coils: 1, coilSize: .8, curl: 1, escher: .8, eyes: 5, gizmos: 1.2, fractals: 1.2, spirals: 1.2, critters: .8, shrooms: 0, plants: 0, hangs: 0, bands: 0, balloons: 0, serpents: 0, maws: 0, pearls: 0, crowds: 0, bold: 0, globes: 0, lean: true };
/* who stands in the city, and how often */
const CAST = [['skull', 3, 1, {}], ['spire', 11, 2.4, { stairs: 2, density: .26 }], ['hand', 5, 1, {}], ['terraces', 12, 2.4, { stairs: 2, density: .28 }], ['eye', 7, 1, {}], ['domed', 13, 2.2, { density: .24 }], ['tower', 9, 1.6, {}], ['triangle', 4, 1, {}], ['head', 6, 1, {}], ['gateway', 2, 1.2, {}], ['tesseract', 8, .9, { density: .3 }], ['knot', 10, .9, {}], ['scroll', 14, .7, { ribs: 0 }], ['orb', 15, .6, {}]];

/* a list of placed parts in the shape the drawing code expects */
export function kit(seed) {
  const R = rng(seed), inst = new Map(), actors = [], fires = [], flights = [], B = new Builder(), fire = (p, w, h, up) => fires.push({ p, w, h, up }), all = { suits: false }; let k = 1, last = null;
  const put = (part, p, X, Y, W, s, o) => { o = o || {}; if (typeof s === 'number') s = [s, s, s]; if (last = o.self ? null : somebody(part, p, o.walks, all.suits)) { part = last.name; s = s.map(v => v * last.k); } let a = inst.get(part); if (!a) inst.set(part, a = []); const m = (s[0] + s[1] + s[2]) / 3; a.push(X[0] * s[0], Y[0] * s[1], W[0] * s[2], p[0], X[1] * s[0], Y[1] * s[1], W[1] * s[2], p[1], X[2] * s[0], Y[2] * s[1], W[2] * s[2], p[2], o.seed == null ? Math.floor(R() * 60000) : o.seed, o.house || 0, o.tile || (m < .1 ? .5 : 1), o.group || 0, o.spin || SPINS[part] || 0, 0, o.phase || 0, o.gait || 0); };
  const pet = (part, p, f, route, M, k = 1, up = UP) => { const c = CRITTERS[part], s = c.size * k * R.f(.88, 1.12); put(part, to(M, p), to(M, cross(up, f)), to(M, up), to(M, f), s, { tile: 1 }); actors.push({ part, i: inst.get(part).length / 20 - 1, rank: R(), gait: c.gait, pace: c.pace, stride: c.stride, ...route, f, s, M }); };
  const who = (part, p, f, route, M) => { const s = FIG * R.f(.92, 1.06); put(part, to(M, p), to(M, cross(UP, f)), to(M, UP), to(M, f), s, { walks: route && route.path }); if (route) actors.push({ part: last.name, i: inst.get(last.name).length / 20 - 1, rank: R(), ...route, f, s: s * last.k, M }); };
  /* somebody who goes round and round */
  const round = (part, l, at, dir, M) => { const s = FIG * R.f(.92, 1.06), i = 1 + Math.floor(at), p = l.path[i], b = l.path[i + 1], f = norm([(b[0] - p[0]) * dir, 0, (b[2] - p[2]) * dir]); put(part, to(M, p), to(M, cross(UP, f)), to(M, UP), to(M, f), s, { walks: true }); actors.push({ part: last.name, i: inst.get(last.name).length / 20 - 1, rank: 0, path: l.path, loop: l.n, at, dir, f, s: s * last.k, M }); };
  /* a flight of stairs, for balls to roll down; on(f): whoever was put in last walks on it */
  const flight = f => (flights.push(f), f), on = f => { actors.at(-1).on = f; };
  return Object.assign(all, { R, put, who, pet, round, fire, flight, on, B, zk: () => k++, done(keep, feel) { const baked = B.done(); if (feel) land(baked, inst, actors); const parts = [...inst].map(([name, a]) => ({ name, data: new Float32Array(a), n: a.length / 20 })); return { parts, pose: poser(parts, actors), actors: actors.length, cast: actors, baked, rings: [], keep, fires, flights }; } });
}
/* stairs with steps on both faces, along any line that is not too steep, with people on each */
function doubleStairs(q, P, hw, crowd) {
  const { R, put, who, B, zk } = q, TH = .15, line = [], T = [], out = []; let acc = 0, level = P[0][1];
  for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], d = Math.hypot(b[0] - a[0], b[2] - a[2]); acc += d; while (acc >= RUN) { acc -= RUN; const k = 1 - acc / d, y = mix(a[1], b[1], k); if (y > level + RISE * .5) level += RISE; else if (y < level - RISE * .5) level -= RISE; const t = norm([b[0] - a[0], 0, b[2] - a[2]]); line.push([mix(a[0], b[0], k), level, mix(a[2], b[2], k)]); T.push(t); out.push(cross(t, UP)); } }
  const s0 = Math.floor(R() * 50000), sm = line.map((p, i) => { let y = 0; for (let j = -3; j <= 3; j++) y += line[clamp(i + j, 0, line.length - 1)][1]; return [p[0], y / 7, p[2]]; });
  line.forEach((p, i) => {
    put('cube', add(p, [0, -TH / 2, 0]), T[i], UP, out[i], [RUN * .56, TH / 2 + .01, hw], { seed: s0 + i % 4, tile: 1 });
    for (const y of [.004, -TH - .004]) put('cube', add(p, [0, y, 0]), T[i], UP, out[i], [RUN * .6, .007, hw * 1.05], { seed: s0 + 10 + (y > 0 ? 0 : 1), tile: 1 });
    if (i % 3 === 0) for (const s of [1, -1]) for (const v of [1, -1]) { const f = add(add(p, mul(out[i], s * hw * .97)), [0, v < 0 ? -TH : 0, 0]); put('rodm', add(f, [0, .062 * v, 0]), [1, 0, 0], UP, [0, 0, 1], [.0055, .062, .0055], { seed: s0 + 20 }); if (i % 12 === 0) put('ball', add(f, [0, .135 * v, 0]), [1, 0, 0], UP, [0, 0, 1], .014, { seed: s0 + 21 }); }
  });
  for (const s of [1, -1]) for (const v of [1, -1]) B.tube(sm.map((p, i) => add(add(p, mul(out[i], s * hw * .97)), [0, v > 0 ? .127 : -TH - .127, 0])), .0085, 6, zone(Z.METAL, zk()), { tu: 1 });
  const turn = v => [v[0], -v[1], -v[2]], O = [[1, 0, 0], [0, -1, 0], [0, 0, -1]], n = line.length;
  for (const under of [false, true]) { const path = (under ? line.map(v => turn([v[0], v[1] - TH, v[2]])) : line).map(v => [v[0], v[1] + TREAD, v[2]]), side = under ? out.map(turn) : out, t = under ? T.map(turn) : T, fl = q.flight({ line: path.map(v => [v[0], v[1] - TREAD, v[2]]), out: side, hw, M: under ? O : null }); for (let i = 2; i < n - 2; i++) if (R() < crowd) { const up = R.ok(.5) ? 1 : -1; who('stand', path[i], mul(t[i], up), { path, side, hw, at: i, dir: up }, under ? O : null); q.on(fl); i += 3; } }
}
/* the ground of one cell: paving round the house, a kerb, and half of the road on every side */
function street(seed, furnished) {
  const q = kit(seed), { R, put, who, pet, B, zk } = q, h = PITCH / 2, n = 18, z = [zone(Z.ORN, zk()), zone(Z.BAND, zk()), zone(Z.ORN, zk()), zone(Z.METAL, zk())], y0 = -BASE;
  const at = [-h, -h + .24, -h + .27, -1.75, -.6, .6, 1.75, h - .27, h - .24, h], fine = []; for (let i = 1; i < at.length; i++) { const m = Math.max(1, Math.round((at[i] - at[i - 1]) / (PITCH / n))); for (let j = 0; j < m; j++) fine.push(mix(at[i - 1], at[i], j / m)); } fine.push(h);
  for (let i = 0; i + 1 < fine.length; i++) for (let j = 0; j + 1 < fine.length; j++) { const a = fine[i], b = fine[i + 1], c = fine[j], d = fine[j + 1], e = Math.max(Math.abs(a + b), Math.abs(c + d)) / 2, k = e > h - .24 ? 0 : e > h - .27 ? 3 : 2, y = y0 + (k === 0 ? 0 : k === 3 ? .03 : .022), T = k === 0 ? 3.125 : 2.4; B.quad([a, y, c], [a, y, d], [b, y, d], [b, y, c], z[k], [[a, c], [a, d], [b, d], [b, c]].map(v => [v[0] * T + .5, v[1] * T + .5])); }
  const c = h - .24; for (let i = 0; i < n; i++) { const a = mix(-c, c, i / n), b = mix(-c, c, (i + 1) / n), l = y0 - .01, t = y0 + .03; for (const s of [1, -1]) { B.quad([a, l, s * c], [b, l, s * c], [b, t, s * c], [a, t, s * c], z[3], [[a, 0], [b, 0], [b, .1], [a, .1]]); B.quad([s * c, l, a], [s * c, l, b], [s * c, t, b], [s * c, t, a], z[3], [[a, 0], [b, 0], [b, .1], [a, .1]]); } }
  if (furnished === 'open') return q.done(true);
  const w = h - .40, g = y0 + .022;
  /* lamps on the corners, and small things along the pavement */
  for (const [x, zz] of [[w, w], [-w, w], [w, -w], [-w, -w]]) { const s = R.f(.42, .55); put('column', [x, g, zz], [1, 0, 0], UP, [0, 0, 1], [.030, s / 3.96, .030], { tile: 1 }); put('ball', [x, g + s + .055, zz], [1, 0, 0], UP, [0, 0, 1], .06, { house: 3 }); put('finial', [x, g + s + .11, zz], [1, 0, 0], UP, [0, 0, 1], .02); }
  for (let i = 0; i < 10; i++) { const a = R.f(-1.7, 1.7), s = R.ok(.5) ? w : -w, p = R.ok(.5) ? [a, g, s] : [s, g, a], t = R.f(0, TAU), f = [Math.sin(t), 0, Math.cos(t)]; put(R.pick(['turret', 'block', 'gauge', 'dome', 'piston', 'finial', 'drum', 'horn', ...ODDITIES]), p, cross(UP, f), UP, f, R.f(.035, .065)); }
  /* people: up and down the pavements, and some in the road */
  const walk = (a, b, count) => { const L = Math.hypot(b[0] - a[0], b[2] - a[2]), m = Math.round(L / RUN), path = Array.from({ length: m + 1 }, (_, i) => { const t = i / m; const x = mix(a[0], b[0], t), z = mix(a[2], b[2], t); return [x, Math.max(Math.abs(x), Math.abs(z)) > h - .25 ? y0 : a[1], z]; });          // down where the pavement ends
    for (let i = 0; i < count; i++) { const k = Math.min(m - 1, Math.floor((i + R()) / count * m)), d = R.ok(.5) ? 1 : -1; who('stand', path[k], mul(norm([b[0] - a[0], 0, b[2] - a[2]]), d), { path, at: k, dir: d }); } };
  for (const s of [1, -1]) { walk([-h, g, s * (w + .10)], [h, g, s * (w + .10)], 3); walk([s * (w + .10), g, -h], [s * (w + .10), g, h], 3); walk([-h, y0, s * (h - .08)], [h, y0, s * (h - .08)], 1); walk([s * (h - .08), y0, -h], [s * (h - .08), y0, h], 1); }
  /* animals have the road */
  { const x = h - .17, m = Math.round(PITCH / RUN), L = [...WALKERS, 'beetle', 'snail'], line = (s, turn) => Array.from({ length: m + 1 }, (_, i) => { const t = mix(-h, h, i / m); return turn ? [s * x, y0, t] : [t, y0, s * x]; }); let k = seed; for (const turn of [0, 1]) for (const s of [1, -1]) { const P = line(s, turn), at = R.i(8, m - 8), d = R.ok(.5) ? 1 : -1; pet(L[k++ % L.length], P[at], turn ? [0, 0, d] : [d, 0, 0], { path: P, at, dir: d }, null, 1.5); } }
  for (let i = 0; i < 5; i++) { const s = R.ok(.5) ? 1 : -1, t = R.f(0, TAU), f = [Math.sin(t), 0, Math.cos(t)], part = R.pick(['point', 'stand', 'rest']); who(part, [R.f(-1.6, 1.6), g, s * (w - .08)], f, part === 'point' ? { wave: 1 } : part === 'stand' ? { idle: 1 } : null); }
  return q.done(true);
}
function bridge(seed, kind) {
  const q = kit(seed), P = [], y0 = kind ? .62 : .35, n = 90;
  for (let i = 0; i <= n; i++) { const t = i / n, x = mix(-PITCH / 2, PITCH / 2, t), s = Math.sin(t * Math.PI); P.push([x, y0 + (kind ? -.30 * Math.sin(t * TAU) : .72 * s), kind ? .32 * Math.sin(t * TAU) : 0]); }
  doubleStairs(q, P, .17, .10); for (const x of [-1.15, -.55, .55, 1.15]) q.put('ball', [x, P[Math.round((x / PITCH + .5) * n)][1] - .30, P[Math.round((x / PITCH + .5) * n)][2]], [1, 0, 0], UP, [0, 0, 1], .05, { house: 3 });
  return q.done(true);
}
/* a square with something odd in the middle: a double spiral that leads nowhere, a pyramid of pyramids, or a whirlpool */
function plaza(seed, kind) {
  const q = kit(seed), { R, put, B, zk } = q, y0 = -BASE; const prof = [[1.75, y0], [1.75, y0 + .10], [1.6, y0 + .10], [1.6, y0 + .2], [1.42, y0 + .2], [1.42, y0 + .3], [0, y0 + .3]]; for (let i = 1; i < prof.length; i++) B.lathe([prof[i - 1], prof[i]], 72, zone(i % 2 ? Z.BAND : Z.ORN, zk()), { tu: 40, tv: 3 });
  const four = (part, r, s) => { for (let i = 0; i < 4; i++) { const a = (i + .5) / 4 * TAU, f = [Math.sin(a), 0, Math.cos(a)]; put(part, [f[0] * r, y0 + .3, f[2] * r], cross(UP, f), UP, f, s, { tile: 1 }); } };
  if (kind === 'fractal') { put('gasket', [0, y0 + .3, 0], [1, 0, 0], UP, [0, 0, 1], [.92, 1.45, .92], { tile: 3 }); put('eyeball', [0, y0 + 3.86, 0], [1, 0, 0], [0, 0, 1], [0, -1, 0], .30, { tile: 1 }); four('tree', 1.22, .24); }
  else if (kind === 'spiral') { put('vortex', [0, y0 + .3, 0], [1, 0, 0], UP, [0, 0, 1], 1.02, { tile: 2 }); four('helix', 1.22, .30); }
  else { for (const o of [0, Math.PI]) { const P = []; for (let i = 0; i <= 260; i++) { const t = i / 260, a = o + t * TAU * 1.6, r = mix(.95, .42, t); P.push([Math.sin(a) * r, y0 + .34 + t * 3.0, Math.cos(a) * r]); } doubleStairs(q, P, .13, .13); }
  put('column', [0, y0 + .3, 0], [1, 0, 0], UP, [0, 0, 1], [.14, 3.3 / 3.96, .14], { tile: 1 }); put('eyeball', [0, y0 + 4.0, 0], [1, 0, 0], [0, 0, 1], [0, -1, 0], .42, { tile: 1 }); put('flange', [0, y0 + 3.55, 0], [1, 0, 0], UP, [0, 0, 1], .2); }
  for (let i = 0; i < 9; i++) { let a = R() * TAU; const p = R.pick(['sit', 'point', 'stand']), c = kind && p !== 'sit' ? Math.round(a / (TAU / 4) - .5) * TAU / 4 + TAU / 8 : 9; if (Math.abs(a - c) < .28) a = c + .28 * (a < c ? -1 : 1); const f = [Math.sin(a), 0, Math.cos(a)]; const r = p === 'sit' ? 1.404 : 1.28; q.who(p, [f[0] * r, y0 + .3, f[2] * r], f, p === 'point' ? { wave: 1 } : null); }
  const g = q.done(); g.eyeWide = kind === 'spiral' ? [] : [1.2]; return g;
}

export const PLACES = { stand: 'On its stand', city: 'City', planet: 'Tiny planet', tunnel: 'Tunnel', stairs: 'Endless staircase', hall: 'Apartments', alice: 'Alice hallway', rooms: 'Gravity rooms', cube: 'Cube room', library: 'Infinite library', works: 'Inside the machine', foundry: 'Fire foundry', marbles: 'Marble run', paper: 'Paper world', nave: 'Kaleidoscope cathedral', disco: 'Disco without end', music: 'Music world', canvas: 'Painted music', mosaic: 'Mosaic park', grove: 'Forest cathedral', casas: 'Living houses', land: 'Landitory city', cats: 'Cat kingdom', orbit: 'Space station', moon: 'Moon base', funnel: 'Glowing vortex', blocks: 'Falling blocks', whirl: 'Whirlpool city', kaleido: 'Kaleidoscope city', folding: 'Folding city', blossom: 'Mirror blossom', shards: 'Shard world', clockwork: 'Clockwork city', slicing: 'Slicing city', portals: 'Portal rings', mobius: 'Möbius street', cubes: 'Cube city', wave: 'City wave', modulus: 'Modulus city', spherical: 'Inside-out city', mirrorcube: 'Mirror cube', spiral: 'Endless spiral city', bowl: 'Edge of infinity', ramp: 'Spiral ramp', foam: 'Bubble cathedral', prisms: 'Folded crystals', penrose: 'Never-repeating city', singing: 'Singing ground', crystal: 'Crystal vortex', bones: 'Coral halls', bonework: 'Halls of bone and steel', mansion: 'Haunted mansion', signal: 'Broken signal city', copies: 'Copy and paste city', corrupt: 'Corrupted city', pixels: 'Melting pixels city', missing: 'Missing pieces city', forest: 'Mushroom forest', canyon: 'Winding canyon', clouds: 'Waves and clouds', temple: 'Temple of light', isles: 'Honeycomb islands', pagodas: 'Floating pagodas', toys: 'Toy block city', picture: 'Your picture', maze: 'Maze', cubemaze: 'Cube maze', mirrors: 'Mirror hall', fair: 'Carnival', deep: 'Fractal world' };
/* the same worlds in groups, for the lists. The order above stays as it is */
export const KINDS = { 'Cities and streets': ['city', 'planet', 'land', 'toys', 'casas', 'mosaic', 'paper', 'cats', 'fair'], 'Halls and rooms': ['hall', 'alice', 'library', 'rooms', 'cube', 'stairs', 'tunnel', 'mirrors', 'temple', 'nave', 'bonework', 'mansion', 'maze', 'cubemaze'], 'Nature': ['forest', 'grove', 'canyon', 'clouds', 'isles', 'pagodas', 'bones'], 'Machines and space': ['works', 'foundry', 'marbles', 'orbit', 'moon'], 'Music and dancing': ['music', 'canvas', 'disco'], 'Whirling and falling': ['funnel', 'crystal', 'whirl', 'blocks'], 'Fractals and formulas': ['deep', 'spherical', 'modulus', 'mirrorcube', 'spiral', 'bowl', 'ramp', 'foam', 'prisms', 'penrose', 'singing'], 'Glitch cities': ['signal', 'copies', 'corrupt', 'pixels', 'missing'], 'Folding cities': ['folding', 'kaleido', 'blossom', 'shards', 'clockwork', 'slicing', 'portals', 'mobius', 'cubes', 'wave'], 'Your own': ['picture'] };
/* too much to draw for a phone */
export const HEAVY = ['kaleido', 'folding', 'blossom', 'shards', 'clockwork', 'slicing', 'portals', 'mobius', 'cubes', 'wave', 'modulus', 'spherical', 'mirrorcube'];
/* made after a formula, with settings of their own */
/* the glitch cities, and those of them that are too much for a phone */
export const GLITCH = ['signal', 'pixels', 'copies', 'missing', 'corrupt'], WEIGHTY = ['signal', 'copies'];
export const FORMULA = ['spiral', 'bowl', 'ramp', 'foam', 'prisms', 'penrose', 'singing'];
/* the little planet: how strongly the ground curves away underfoot, or, turned inside out, up and overhead */
const BALL = 8 * PITCH / TAU, HOLLOW = 9.4; export const ballAt = u => (1 - u) / BALL - u / HOLLOW;
const SPAN = { planet: { nx: 8, nz: 8, p: PITCH, x: 7, z: 7, fog: [17, 52, .72] }, city: { nx: 8, nz: 20, p: PITCH, x: 8, z: 10, fog: [9, 34, .92] }, tunnel: { nx: 6, nz: 16, p: PITCH, x: 3, z: 8, fog: [9, 26, .95] }, mirrors: { nx: 2, nz: 2, p: 4.5, x: 4, z: 5, fog: [8, 20, .95] }, fair: { nx: NX, nz: NZ, p: PITCH, x: 7, z: 8, fog: [10, 32, .92] } };
const ROOF = 7.5;                                                // the mirror hall's ceiling
const hash = (a, b, c) => { let h = Math.imul(a + 71, 374761393) ^ Math.imul(b + 29, 668265263) ^ Math.imul(c + 5, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const wrap = (v, n) => ((v % n) + n) % n;

/* buildings that follow the settings for growth: as much more or less of everything as was asked for. wear: { name: [now, normally, at most] } */
const WHOLE = new Set(['stairs', 'coils', 'eyes', 'rings', 'skulls']);
export function dressed(lot, wear) {
  if (!wear) return lot; const o = { ...lot }; for (const [k, [now, usual, most]] of Object.entries(wear)) { if (k === 'plinth') o.plinth = now; else if (k === 'base') { if (now !== 'auto') o.base = now; } else if (k in lot) { const v = lot[k] && usual ? lot[k] * now / usual : lot[k] + Math.max(0, now - usual); o[k] = Math.min(most, WHOLE.has(k) ? Math.round(v) : v); } } return o;
}
export class City {
  constructor() { this.wear = null; this.wears = ''; this.turned = 0; this.b = null; this.job = null; this.track = track(PITCH); this.doorList = new Map(); this.deep = new Deep(); this.own = { stairs: new Stairs(hash), alice: new Alice(hash), rooms: new Rooms(hash), library: new Library(hash), cube: new CubeRoom(hash), works: new Works(hash), foundry: new Foundry(hash), marbles: new Marbles(hash), paper: new Paper(hash), nave: new Nave(hash), disco: new Disco(hash), funnel: new Well(hash, 'woven'), blocks: new Well(hash, 'blocks'), bones: new Bones(hash), forest: new Shroom(hash), canyon: new Canyon(hash), clouds: new Clouds(hash), picture: new Relief(hash), whirl: new Whirl(hash), crystal: new Crystal(hash), temple: new Temple(hash), isles: new Isles(hash), orbit: new Orbit(hash), moon: new Moon(hash), pagodas: new Pagodas(hash), toys: new Toytown(hash), music: new Music(hash), canvas: new Canvas(hash), mosaic: new Mosaic(hash), grove: new Grove(hash), casas: new Casas(hash), land: new LandCity(hash), cats: new Cats(hash), bonework: new Bonework(hash), mansion: new Mansion(hash), signal: new Signal(hash), pixels: new Pixels(hash), copies: new Copies(hash), missing: new Missing(hash), corrupt: new Corrupt(hash), maze: new Maze(hash), cubemaze: new CubeMaze(hash), kaleido: new Kaleido(hash), folding: new Folding(hash), blossom: new Blossom(hash), shards: new Shards(hash), clockwork: new Clockwork(hash), slicing: new Slices(hash), portals: new Portals(hash), mobius: new Mobius(hash), cubes: new Cubes(hash), wave: new Wave(hash), modulus: new Modulus(hash), spherical: new Spherical(hash), mirrorcube: new Mirrors6(hash), spiral: new Spiral(hash), bowl: new Bowl(hash), ramp: new Ramp(hash), foam: new Foam(hash), prisms: new Prisms(hash), penrose: new Quasi(hash), singing: new Singing(hash) }; for (const k of [...HEAVY, ...FORMULA, ...GLITCH]) this.own[k].city = this; this.own.land.city = this; for (const k of FORMULA) this.own[k].kit = kit; }
  /* the objects are the same in every city, so they are grown once; the seed only decides who stands where */
  build(R, light, step) { if (this.job) return this.job; const run = this.run = {}; return this.job = this.#build(R, light, step, run).catch(e => { if (this.run === run) this.job = null; throw e; }); }
  async #build(R, light, step, run) { const wear = this.wear;
    const rest = () => new Promise(r => setTimeout(r)), list = light ? CAST.slice(0, 8) : CAST, b = [], n = list.length + 11; let k = 0; const tick = async () => { step(++k / n); await rest(); if (this.run !== run) throw Object.assign(new Error('Building it again'), { stale: true }); };
    for (const [id, seed, share, o] of list) { const h = libraryHost(id, light ? 2 : 1.5), far = libraryHost(id, 3.4), lot = { ...dressed({ ...LOT, ...(light ? { density: .4, greeble: .2, pipes: .5 } : {}), ...o }, wear), seed }, g = grow(h, lot), low = m => lot.plinth === false ? m : sunk(m, h.floor); b.push({ id, share, W: R.upload({ ...h, mesh: low(h.mesh) }, g, seed, low(far.mesh)), field: g.field }); await tick(); }
    const side = [street(21), street(22)].map((g, i) => R.upload(null, g, 90 + i)); await tick(); const open = R.upload(null, street(23, 'open'), 93); await tick();
    const arch = [bridge(31, 0), bridge(32, 1)].map((g, i) => R.upload(null, g, 60 + i)); await tick(); const sq = plaza(41); b.push({ id: 'plaza', share: .8, W: R.upload(null, sq, 70), field: null }); await tick(); const squares = [b.at(-1)]; for (const [i, k] of ['fractal', 'spiral'].entries()) { squares.push({ id: 'plaza', W: R.upload(null, plaza(42 + i, k), 71 + i), field: null }); await tick(); } this.squares = squares;
    const rooms = {}; for (const [k, L] of Object.entries(hallParts(kit, doubleStairs))) rooms[k] = L.map((g, i) => R.upload(null, g, 120 + i * 7 + k.length)); this.rooms = rooms; this.hall = new Hall(hash, b, 0); await tick();
    const up = (g, i) => R.upload(null, g, i), D = doorParts(kit); this.leaf = D.leaf.map((g, i) => up(g, 160 + i)); this.frame = up(D.frame[0], 163); const me = kit(5); me.put('stand', [0, 0, 0], [1, 0, 0], UP, [0, 0, 1], FIG, { self: true }); me.put('drum', [0, FIG * .985, 0], [1, 0, 0], UP, [0, 0, 1], [.026, .004, .026]); me.put('drum', [0, FIG * 1.0, 0], [1, 0, 0], UP, [0, 0, 1], [.017, .028, .017]); const mine = me.done(); mine.actors = 1; mine.pose = () => { const d = mine.parts[0].data; d[18] = this.stride || 0; d[19] = 1; return ['stand']; }; this.me = up(mine, 165); this.rooms.you = [this.me]; this.sea = new Sea(R); await tick();
    { const F = rides(kit, doubleStairs), G = {}; for (const [k, g] of Object.entries(F)) G[k] = Array.isArray(g) ? g.map((x, i) => up(x, 180 + i)) : up(g, 200 + k.length); G.rails = rails(kit, this.track).map((q, i) => ({ ...q, W: up(q.g, 230) })); this.rides = G; } await tick();
    { const F = faceParts(kit); this.masks = { post: up(F.post, 170), hung: up(F.hung, 171) }; }
    this.nests = deepParts(kit, doubleStairs).map((L, i) => L.map((g, k) => up(g, 250 + i * 5 + k))); await tick();
    for (const w of Object.values(this.own)) w.houses = this.hall.houses; this.up = (g, i) => R.upload(g.host || null, g, g.tone || i, g.far); this.R = R;
    this.sum = b.reduce((s, x) => s + x.share, 0); this.b = b; this.side = side; this.open = open; this.arch = arch; await tick(); return this;
  }
  free() { if (!this.b) { this.job = this.run = null; return; } for (const x of this.b) x.W.free(); for (const W of [...this.side, ...this.arch, this.open, ...Object.values(this.rooms).flat(), ...this.leaf, this.frame, ...Object.values(this.masks), ...this.nests.flat(), ...Object.values(this.nested || {}).flat(2), ...Object.values(this.rides).flat().map(x => x.W || x)]) W.free(); this.sea.free(); for (const w of Object.values(this.own)) { for (const W of w.W ? Object.values(w.W).flat() : []) W.free(); w.W = null; } this.nested = null; this.b = null; this.job = null; }
  loneMask(R) { return R.upload(null, faceParts(kit).hung, 171); }
  /* what stands in a cell. Whole numbers in, the same answer always */
  cell(kind, seed, i, j) {
    const q = SPAN[kind]; const open = kind !== 'fair' && this.doored(i, j); i = wrap(i, q.nx); j = wrap(j, q.nz); const h = k => hash(seed + k * 101, i, j); let t = h(1) * this.sum, b = this.b[0]; for (const x of this.b) { t -= x.share; if (t <= 0) { b = x; break; } }
    if (kind === 'fair') { if (this.lk !== seed) { this.lk = seed; this.lay = layout(rng(seed * 13 + 5)); } const ride = this.lay[j * q.nx + i]; if (b.id === 'plaza') b = this.b[0]; return { b: ride === 'house' ? b : { field: null }, ride, turn: Math.floor(h(2) * 4), s: ride === 'house' ? .92 : 1, tint: 1 + Math.floor(h(6) * 60000), side: h(7) < .5 ? 0 : 1, bx: 0, bz: 0 }; }
    const s = open ? .92 : kind === 'tunnel' ? .72 + .18 * h(3) : .86 + .36 * h(3) * h(4) + (h(5) < .12 ? .06 : 0);
    if (b.id === 'plaza') b = this.squares[Math.floor(h(12) * 3)];
    return { b, turn: Math.floor(h(2) * 4), s: b.id === 'plaza' ? 1 : s, tint: 1 + Math.floor(h(6) * 60000), side: h(7) < .5 ? 0 : 1, bx: h(8) < .42 ? h(9) < .6 ? 1 : 2 : 0, bz: h(10) < .30 ? h(11) < .6 ? 1 : 2 : 0 };
  }
  /* ── wrong doors ── every second cell has one beside the road; in the apartments they are in the walls */
  doored(i, j) { return i % 2 !== 0 && j % 2 !== 0; }
  doorsNear(kind, seed, p, n = 1) {
    const L = []; if (kind === 'hall') { const m0 = Math.round((p[2] / 1.6 - 4) / 5); for (let m = m0 - n; m <= m0 + n; m++) L.push(this.hall.gateDoor(seed, m)); return L; } if (!SPAN[kind] || !TO[kind]) return L;
    const P = SPAN[kind].p, T = TO[kind], i0 = Math.round(p[0] / P / 2), j0 = Math.round(p[2] / P / 2), mir = kind === 'mirrors', w = mir ? 1.86 : 2.24;
    for (let a = i0 - n; a <= i0 + n; a++) for (let b = j0 - n; b <= j0 + n; b++) { const i = 2 * a + (mir ? 0 : 1), j = 2 * b + (mir ? 0 : 1), yaw = mir ? -Math.PI * .25 : 0; L.push({ key: kind + i + '|' + j, kind, p: mir ? [i * P + w, -.01, j * P + w] : [i * P - w, .02, j * P + .75], R: mir ? axes(Math.PI * .75) : axes(0), to: T[wrap(a + b * 2, T.length)] }); } return L;
  }
  nearest(L, p) { let b = null, d = 1e9; for (const x of L) { const e = Math.hypot(x.p[0] - p[0], x.p[2] - p[2]); if (e < d) { d = e; b = x; } } return b && { ...b, dist: d }; }
  /* the other side of a door. links: where the traveller last left each kind of place */
  beyond(A, seed, links) {
    if (A.to === A.kind) return { ...A, over: true }; const at = (links && links[A.to]) || [2.7, 0, 2.7], L = this.doorsNear(A.to, seed, at, 5).filter(x => x.to === A.kind); return this.nearest(L, at); }
  /* o: seed, at (where the traveller is), view, t (the time) and the settings that shape the place */
  ownScene(kind, o) { const w = this.own[kind]; if (!w.W && w.extra) this.R.setParts(w.extra()); if (!w.W) w.W = Object.fromEntries(Object.entries(w.parts(kit)).map(([k, g], i) => [k, Array.isArray(g) ? g.map((x, j) => this.up(x, 300 + i * 9 + j)) : this.up(g, 300 + i * 9)]));
    const S = w.scene(o); if (!S.items.length) S.items.push({ W: Object.values(w.W).flat()[0], M: new Float32Array([1e-5, 0, 0, 0, 0, 1e-5, 0, 0, 0, 0, 1e-5, 0, 0, -99, 0, 1]), dist: 90, scale: 1, out: true, even: true, tint: 1, sun: false }); return S; }          // nothing in sight but the sky
  scene(kind, o) {
    const { seed, at, view, curl, solo, t = 0, water = 0, doors = true } = o; const dl = doors ? this.doorsNear(kind, seed, at, kind === 'mirrors' ? 1 : 2) : [], near = this.nearest(dl, at), openOf = d => near && d.key === near.key && near.dist < OPENS ? (x => x * x * (3 - 2 * x))(clamp((OPENS - near.dist) / 1.1, 0, 1)) : 0, eye = view.eye || [0, at[1], 0];
    const sea = water > 0 ? this.sea : null, extra = { doors: dl, openOf, leaf: this.leaf, frame: this.frame, sea, t, eye };
    /* these are only made when somebody goes there */
    if (this.own[kind]) return this.ownScene(kind, { ...o, sea, eye });
    if (kind === 'deep') return this.deep.scene(this.nests, this.hall.houses, { ...o, other: f => (this.nested ||= {})[f] ||= otherParts(kit, f).map((L, i) => L.map((g, k) => this.up(g, 280 + i * 5 + k))) });
    if (kind === 'hall') { this.stride = (o.bob || 0); return this.hall.scene(this.rooms, { ...o, ...extra }); }
    const q = SPAN[kind], P = q.p, items = [], bend = kind === 'tunnel' ? [TAU / (q.nx * P), 0] : kind === 'city' ? [0, curl * TAU / (q.nz * P)] : [0, 0], ci = Math.round(at[0] / P), cj = Math.round(at[2] / P), ball = kind === 'planet' ? o.ball : 0, { f, X, Y, fov, aspect } = view, tn = Math.tan(fov * Math.PI / 360), ty = Math.hypot(1, tn), tx = Math.hypot(1, tn * aspect);
    const size = (x, z) => ball ? 1 / (1 + (x * x + z * z) * ball * ball / 4) : 1, echoes = [], later = [], late = at => later.forEach(f => f(at)), bent = (x, y, z) => { if (ball) { const r2 = x * x + z * z, l = size(x, z), t2 = r2 * ball * ball / 4, h = l * (1 + y * l * ball); return [x * h, y * l * l * (1 - t2) - ball * r2 * l / 2, z * h]; } if (bend[1]) { const r = 1 / bend[1], a = z * bend[1]; return [x, r - (r - y) * Math.cos(a), (r - y) * Math.sin(a)]; } if (bend[0]) { const r = 1 / bend[0], a = x * bend[0]; return [(r - y) * Math.sin(a), r - (r - y) * Math.cos(a), z]; } return [x, y, z]; };
    const eyes = o.past ? [{ eye, f, X, Y }, ...o.past] : [{ eye, f, X, Y }], sight = (x, y, z, r) => { const p = bent(x, y, z), d = [p[0] - eye[0], p[1] - eye[1], p[2] - eye[2]], D = Math.hypot(...d); if (D < r * 1.1) return .001; if (!eyes.some(e => { const d = [p[0] - e.eye[0], p[1] - e.eye[1], p[2] - e.eye[2]], w = dot(d, e.f); return !(w < -r || Math.abs(dot(d, e.X)) - w * tn * aspect > r * tx || Math.abs(dot(d, e.Y)) - w * tn > r * ty); })) return 0; return Math.max(.05, D - r); };
    const top = ball > 0 ? Math.min(q.x * P, 2 / ball * Math.tan(Math.min(1.5, (Math.acos(1 / (1 + ball * Math.max(.3, eye[1]))) + Math.acos(1 / (1 + ball * 2.6))) / 2))) : 1e9;
    const add1 = (W, M, x, y, z, r, scale, tint, inv, o) => { if (ball && Math.hypot(x, z) - r * .8 > top) return; const l = size(x, z), d = sight(x, y, z, r * l) / l, sun = Math.abs(x) < 15 && Math.abs(z) < 15; if (d || sun && Math.hypot(x, z) < 9) items.push({ W, M, dist: d || 6, scale, tint, sun: sun && Math.hypot(x, z) < (kind === 'mirrors' ? 9.5 : kind === 'planet' ? 10 : 14), inv, out: !d, ...o }); }, swim = (ox, oy, oz, m = 1) => (W, M, p, r, s, tint) => { const N = M.slice(); N[12] += ox; N[13] += oy; N[14] += oz; add1(W, N, p[0] + ox, p[1] + oy, p[2] + oz, r, s, tint); };
    for (const d of dl) { const p = [d.p[0] - at[0], d.p[1], d.p[2] - at[2]], g = openOf(d); add1(this.frame, matrix(d.R, p), p[0], .5, p[2], .7, 1, 9, null, { gate: g > 0 ? 1 : 0, even: true }); add1(this.leaf[d.to.length & 1], leafAt(d.R, p, g), p[0], .4, p[2], .7, 1, 20 + d.to.length, null, { even: true }); }
    /* faces beside the road, looking across it */
    if (o.faces > 0 && q.p === PITCH) for (let a = ci - 3; a <= ci + 3; a++) for (let b = cj - 4; b <= cj + 4; b++) for (const s of [1, -1]) { if (s < 0 && this.doored(a, b) || hash(seed + 700 + s, wrap(a, q.nx), wrap(b, q.nz)) > o.faces * .8) continue; const x = a * P + s * 2.24 - at[0], z = b * P - s * .62 - at[2], M = [[s, 0, 0], UP, [0, 0, s]]; add1(this.masks.post, matrix(M, [x, .02, z]), x, .6, z, .75, 1, 30 + (a * 7 + b * 3 & 63), v => [(v[0] - x) * s, v[1] - .02, (v[2] - z) * s], { even: true }); }
    if (kind === 'mirrors' && sea) { const f = t => sea.around(swim(ci * P - at[0], BASE, cj * P - at[2]), t); f(t); later.push(f); }
    const x0 = kind === 'tunnel' ? -3 : -q.x, x1 = kind === 'tunnel' ? 2 : q.x, z0 = kind === 'city' && curl > .02 ? -q.nz / 2 : -q.z, z1 = kind === 'city' && curl > .02 ? q.nz / 2 - 1 : q.z;
    for (let a = x0; a <= x1; a++) for (let b = z0; b <= z1; b++) {
      if (kind === 'planet' && a * a + b * b > 50) continue;
      const i = ci + a, j = cj + b, x = i * P - at[0], z = j * P - at[2];
      if (kind === 'mirrors') {
        const mx = i & 1 ? -1 : 1, mz = j & 1 ? -1 : 1; for (const v of [1, -1]) { const oy = v > 0 ? 0 : ROOF; add1(solo, new Float32Array([mx, 0, 0, 0, 0, v, 0, 0, 0, 0, mz, 0, x, oy + v * BASE, z, 1]), x, oy + v * 1.8, z, 2.9, 1, 0, p => [(p[0] - x) * mx, (p[1] - oy) * v - BASE, (p[2] - z) * mz]); const k = P / PITCH; add1(this.open, new Float32Array([mx * k, 0, 0, 0, 0, v, 0, 0, 0, 0, mz * k, 0, x, oy + v * (BASE - .03), z, 1]), x, oy, z, 3.3, 1, 5); } continue;
      }
      if (sea) { const h = k => hash(seed + 900 + k, wrap(i, q.nx), wrap(j, q.nz)), put = swim(x, 0, z), k = Math.floor(h(9) * 90), ko = (wrap(i, q.nx) * 7 + wrap(j, q.nz) * 3), f = t => { if (h(1) < .75) sea.jelly(put, [P / 2 + (h(2) < .5 ? .75 : -.75), 1.3 + 2.8 * h(3), P / 2 + h(4) - .5], .45 + .55 * h(5), t, k); if (h(6) < .4) sea.school(put, [P / 2, .9 + 2.2 * h(7), 0], .55 + .5 * h(8), 1.9, 14, .15, t, k); if (ko % 5 === 1) sea.octo(put, [0, 4.35 + .2 * Math.sin(t * .3 + k), 0], 1.5, t, k); }; f(t); if (Math.hypot(x, z) < 9) later.push(f); }
      const c = this.cell(kind, seed, i, j), s = c.s, [ca, sa] = [[1, 0], [0, 1], [-1, 0], [0, -1]][c.turn], M = (k, cc, ss, h) => new Float32Array([cc * k, 0, -ss * k, 0, 0, k, 0, 0, ss * k, 0, cc * k, 0, x, h, z, 1]);
      if (kind === 'fair' && c.ride !== 'house') { const F = this.rides, Q = RIDES[c.ride], turned = c.ride === 'yard' ? [1, 0] : [ca, sa], m = M(1, turned[0], turned[1], 0); if (Q) add1(F[c.ride], m, x, Q.h / 2, z, Math.max(Q.r, Q.h / 2) * 1.25, 1, c.ride === 'yard' ? 3 : c.tint);
        if (c.ride === 'ferris') { const f = t => hanging(t).forEach((p, k) => { const g = m.slice(), e = [ca * p[0] + sa * p[2] + x, p[1], -sa * p[0] + ca * p[2] + z]; [g[12], g[13], g[14]] = e; add1(F.cabins[k % 4], g, e[0], e[1] - .25, e[2], .45, 1, c.tint + k); }); f(t); later.push(f); } }
      else add1(c.b.W, M(s, ca, sa, BASE * s), x, (o.tall ? 3.1 : 2) * s, z, (o.tall ? 4.9 : 3.1) * s, s, c.tint, p => { const u = (p[0] - x) / s, w = (p[2] - z) / s; return [ca * u - sa * w, p[1] / s - BASE, sa * u + ca * w]; });
      add1(this.side[c.side], M(1, 1, 0, BASE), x, .2, z, 3.9, 1, 7 + (c.tint % 5));
      if (c.bx) { const m = M(1, 1, 0, BASE); m[12] = x + P / 2; add1(this.arch[c.bx - 1], m, x + P / 2, 2.6, z, 2.9, 1, c.tint); }
      if (c.bz && kind !== 'tunnel') { const m = M(1, 0, 1, BASE); m[14] = z + P / 2; add1(this.arch[c.bz - 1], m, x, 2.6, z + P / 2, 2.9, 1, c.tint + 3); }
    }
    if (kind === 'fair') {
      const Lx = NX * P, Lz = NZ * P, a0 = Math.round(at[0] / Lx), b0 = Math.round(at[2] / Lz), T = this.track, ride = o.ride == null ? null : ((o.ride % T.len) + T.len) % T.len, clock = ride == null ? t : T.when(ride);
      const train = clock => { const cars = []; for (let n = 0; n < 3; n++) for (let k = 0; k < 5; k++) { if (n === 0 && k === 1 && ride != null && !o.seen) continue; const e = T.on(T.where(clock + n * T.round / 3) + (n || ride == null ? 0 : .02) + (1 - k) * .34 + (k ? 0 : .10)), S = cross(e.T, e.U).map(v => -v); cars.push({ e, S, W: this.rides.cars[k ? 1 + (k & 1) : 0], tint: n * 31 + k + 1 }); } return cars; }, cars = train(clock), roll = (cars, ox, oz) => { for (const c of cars) { const p = [c.e.p[0] + ox + c.e.U[0] * .012, c.e.p[1] + c.e.U[1] * .012, c.e.p[2] + oz + c.e.U[2] * .012]; add1(c.W, new Float32Array([...c.S, 0, ...c.e.U, 0, ...c.e.T, 0, ...p, 1]), ...p, .3, 1, c.tint, null, { even: true }); } };
      for (let a = a0 - 1; a <= a0 + 1; a++) for (let b = b0 - 1; b <= b0 + 1; b++) { const ox = a * Lx - at[0], oz = b * Lz - at[2]; for (const c of this.rides.rails) { const x = ox + c.o[0], z = oz + c.o[2]; if (Math.hypot(x, z) < 46) add1(c.W, new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, 0, z, 1]), x, 1.5, z, c.r, 1, 3); }
        roll(cars, ox, oz); later.push(v => roll(train(clock + v - t), ox, oz)); }
    }
    /* where the swimmers and the rides were a moment ago, for the echo trails */
    if (o.echo > 0) for (const m of moments(t, o.lean)) { const n = items.length; late(m.at); for (const it of items.splice(n)) if (it.dist < 8 && !it.out) echoes.push({ ...it, k: m.k }); }
    items.sort((a, b) => a.W === b.W ? a.dist - b.dist : 0); const by = new Map(); for (const it of items) by.has(it.W) ? by.get(it.W).push(it) : by.set(it.W, [it]);
    return { items: [...by.values()].flat(), echoes, bend, ball, bent, at: [at[0], at[2]], street: kind === 'mirrors' ? [0, 0, 0, 0] : [P, P / 2 - .40, .56, 1], near: .035, far: 95, fog: [...q.fog, 0], shadow: kind === 'planet' ? [0, 1, 0, 10.5] : [f[0] * 4.5, 1, f[2] * 4.5, 8.5] };
  }
  /* how far a point is from anything solid; big when there is nothing to hit */
  clear(kind, seed, p, over) {
    if (this.own[kind]) return this.own[kind].clear(seed, p); if (kind === 'hall') return this.hall.clear(seed, p, over, this.doors !== false);
    const P = SPAN[kind].p; if (kind === 'mirrors') return 9; const i = Math.round(p[0] / P), j = Math.round(p[2] / P), c = this.cell(kind, seed, i, j); if (kind === 'fair' && c.ride !== 'house') { const Q = RIDES[c.ride]; return Q && Q.solid && p[1] < Q.h ? Math.hypot(p[0] - i * P, p[2] - j * P) - Q.solid : 9; } if (!c.b.field) return 9;
    const u = (p[0] - i * P) / c.s, w = (p[2] - j * P) / c.s, [ca, sa] = [[1, 0], [0, 1], [-1, 0], [0, -1]][c.turn]; if (Math.max(Math.abs(u), Math.abs(w)) > 2.6) return 9; return c.b.field.sd([ca * u - sa * w, p[1] / c.s - BASE, sa * u + ca * w]) * c.s;
  }
  ground(kind, seed, p) { if (this.own[kind]) return this.own[kind].floor ? this.own[kind].floor(p, seed) : 0; if (kind === 'hall') return Math.abs(p[0]) > .56 ? .035 : 0; const P = SPAN[kind].p; if (kind === 'mirrors') return .3; const i = Math.round(p[0] / P), j = Math.round(p[2] / P), c = this.cell(kind, seed, i, j), d = Math.max(Math.abs(p[0] - i * P), Math.abs(p[2] - j * P)); return kind !== 'fair' && d < 1.80 * c.s ? .30 * c.s : d < P / 2 - .24 ? .022 : 0; }

  /* a round trip that keeps to the streets: under some bridges, over others, and back to where it began */
  route(kind, seed) {
    if (this.own[kind]) return { tour: s => this.own[kind].tour(s, seed) }; if (kind === 'hall') return { hall: this.hall }; if (kind === 'fair') return { ride: this.track };
    const key = kind + seed; if (this.rk === key) return this.rt; const q = SPAN[kind], P = q.p, R = rng(seed * 7 + 3), pts = [[.5, .5]]; let i = 0, side = 0; const total = kind === 'mirrors' ? 12 : q.nz * (kind === 'tunnel' || kind === 'planet' ? 2 : 1);
    while (i < total) { const n = Math.min(total - i, R.i(2, 4)); i += n; pts.push([side + .5, i + .5]); if (i < total) { let d = R.pick([-2, -1, 1, 1, 2]); if (Math.abs(side + d) > 3) d = -d; side += d; } else side = Math.round(side / q.nx) * q.nx; if (pts.at(-1)[0] !== side + .5) pts.push([side + .5, i + .5]); }
    const V = pts.map(p => [p[0] * P, p[1] * P]), S = [], step = .06, r = 1.5; const push = (x, z) => { const l = S.at(-1); if (!l || Math.hypot(x - l[0], z - l[1]) > 1e-6) S.push([x, z]); };
    push(...V[0]); for (let k = 1; k < V.length; k++) { const a = V[k - 1], b = V[k], c = V[k + 1], d = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / d, (b[1] - a[1]) / d]; if (!c) { push(...b); break; } const e = Math.hypot(c[0] - b[0], c[1] - b[1]), v = [(c[0] - b[0]) / e, (c[1] - b[1]) / e], A = [b[0] - u[0] * r, b[1] - u[1] * r], C = [b[0] + v[0] * r, b[1] + v[1] * r]; push(...A); for (let t = 1; t <= 16; t++) { const m = t / 16; push(mix(mix(A[0], b[0], m), mix(b[0], C[0], m), m), mix(mix(A[1], b[1], m), mix(b[1], C[1], m), m)); } }
    const E = []; let acc = 0, len = 0; E.push(S[0]); for (let k = 1; k < S.length; k++) { const a = S[k - 1], b = S[k], d = Math.hypot(b[0] - a[0], b[1] - a[1]); let t = step - acc; while (t <= d) { E.push([mix(a[0], b[0], t / d), mix(a[1], b[1], t / d)]); t += step; } acc = d - (t - step); len += d; }
    const n = E.length, shift = [V.at(-1)[0] - V[0][0], V.at(-1)[1] - V[0][1]];
    /* heights: a wish for every stretch, kept out of the bridges' way, then smoothed */
    const lo = kind === 'tunnel' ? 1.15 : .75, hi = kind === 'mirrors' ? 3.7 : kind === 'tunnel' ? 4.1 : kind === 'planet' ? 11.5 : 4.6, m = kind === 'planet' ? 4 : Math.max(4, Math.round(len / 13)), wish = Array.from({ length: m }, (_, k) => k % 2 ? hi + R.f(-.3, .9) * (kind === 'city' ? 1 : .3) : lo + R.f(-.25, .35)); let y = E.map((_, k) => { const t = k / n * m, a = Math.floor(t), f = t - a, e = clamp((f - .25) / .5, 0, 1); return mix(wish[a % m], wish[(a + 1) % m], e * e * (3 - 2 * e)); });
    const near = E.map(p => { if (kind === 'mirrors') return 0; const ix = Math.round(p[0] / P - .5), jz = Math.round(p[1] / P), a = this.cell(kind, seed, ix, jz).bx && Math.abs(p[0] - (ix + .5) * P) < 1.2 ? 1 - Math.abs(p[1] - jz * P) / 2.2 : 0, iz = Math.round(p[0] / P), jx = Math.round(p[1] / P - .5), b = (kind === 'city' || kind === 'planet') && this.cell(kind, seed, iz, jx).bz && Math.abs(p[1] - (jx + .5) * P) < 1.2 ? 1 - Math.abs(p[0] - iz * P) / 2.2 : 0; return Math.max(0, a, b); });
    const soft = w => { const o = y.slice(); let s = 0; for (let k = -w; k <= w; k++) s += o[wrap(k, n)]; for (let k = 0; k < n; k++) { y[k] = s / (2 * w + 1); s += o[wrap(k + w + 1, n)] - o[wrap(k - w, n)]; } };
    const B0 = BRIDGE[0] - .35, B1 = BRIDGE[1] + .35, down = new Array(n).fill(null);
    /* one choice, under or over, for every run of bridges that stand close together */
    let k0 = near.findIndex((v, k) => v <= 0 && Array.from({ length: 70 }, (_, q) => near[wrap(k - q, n)]).every(x => x <= 0)); if (k0 < 0) k0 = 0; for (let q = 0; q < n;) { let k = wrap(k0 + q, n); if (near[k] <= 0) { q++; continue; } let e = q, gap = 0, sum = 0, c = 0; while (e < n && gap < 70) { const v = wrap(k0 + e, n); if (near[v] > 0) { gap = 0; sum += y[v]; c++; } else gap++; e++; } const d = sum / c < (B0 + B1) / 2; for (let v = q; v < e; v++) down[wrap(k0 + v, n)] = d; q = e; }
    const hold = () => { for (let k = 0; k < n; k++) if (down[k] !== null) { const slack = Math.max(0, .4 - near[k]) * 3; y[k] = down[k] ? Math.min(y[k], B0 + slack) : Math.max(y[k], B1 - slack); } };
    for (let pass = 0; pass < 24; pass++) { hold(); soft(pass < 20 ? 14 : 5); } hold(); soft(2);
    this.rk = key; return this.rt = { tip: kind === 'planet' ? y => { const k = ballAt(this.turned); return k > 0 ? -(.92 + .16 * smooth(5, 10, y)) * Math.acos(1 / (1 + k * y)) : .16; } : null, ball: kind === 'planet', E, y, n, step, len: n * step, shift, near };
  }
  on(rt, s) { if (rt.ride) return rt.ride.on(s).p; if (rt.hall) return rt.hall.on(s); const u = s / rt.step, a = Math.floor(u), f = u - a, g = k => { const w = Math.floor(k / rt.n), e = rt.E[wrap(k, rt.n)]; return [e[0] + w * rt.shift[0], rt.y[wrap(k, rt.n)], e[1] + w * rt.shift[1]]; }, p = g(a), q = g(a + 1), y = mix(p[1], q[1], f); return [mix(p[0], q[0], f), rt.ball && y > 4 ? mix(y, 4 + (y - 4) * .22, this.turned) : y, mix(p[2], q[2], f)]; }
}
