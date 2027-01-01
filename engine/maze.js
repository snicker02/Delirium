/* maze.js — a garden of walls that one can really get lost in. Every seed lays it out anew, and there is always exactly one way from
   the gate to the tower at the far side. What is drawn, what one bumps into and the way out all come from the same plan. */
import { add, mul, cross, clamp, mix } from './vec.js?v=2.63.3';
import { Z, zone } from './build.js?v=2.63.3';
import { RUN } from './accrete.js?v=2.63.3';
import { ODDITIES, WALKERS } from './critters.js?v=2.63.3';
import { UP, X, ZZ, TAU, seat, gather, way, heading } from './place.js?v=2.63.3';
import { SMALL } from './ways.js?v=2.63.3';

/* P: from the middle of one cell to the next. HT: half as thick as a wall. The walls are made in three heights, and stretched a little from there */
export const P = 1, HT = .07; const POST = .10, MADE = [.32, .62, 1.05], O = k => zone(Z.ORN, k), B = k => zone(Z.BAND, k), M = k => zone(Z.METAL, k), S = k => zone(Z.PLAIN, k), D = k => zone(Z.DARK, k), MED = k => zone(Z.MEDAL, k), GLOW = zone(14, 250);
const ring = a => [Math.sin(a), 0, Math.cos(a)], smooth = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }, SIDES = [[1, 0], [0, 1], [-1, 0], [0, -1]], LEGS = .50, TOWER = .80, PLATE = 4;
const dice = seed => { let s = seed >>> 0 || 1; return () => { s = Math.imul(s ^ s >>> 15, 1 | s); s = s + Math.imul(s ^ s >>> 7, 61 | s) ^ s; return ((s ^ s >>> 14) >>> 0) / 4294967296; }; };

/* ── the plan ── n × n cells. open[c] has a bit for every side of a cell that one can go through: 1 east, 2 north, 4 west, 8 south.
   One walks on into cells where nobody has been, and goes back when there are none. twist: how often one turns where one could go straight on */
export function layout(seed, n, twist) {
  const R = dice(Math.imul(seed + 11, 7919) + n * 101), open = new Uint8Array(n * n), been = new Uint8Array(n * n), from = new Int32Array(n * n).fill(-1), far = new Int32Array(n * n), mid = n >> 1, way0 = [mid], dir = [1]; been[mid] = 1;
  while (way0.length) {
    const c = way0.at(-1), i = c % n, j = c / n | 0, L = []; for (let d = 0; d < 4; d++) { const a = i + SIDES[d][0], b = j + SIDES[d][1]; if (a >= 0 && b >= 0 && a < n && b < n && !been[b * n + a]) L.push(d); } if (!L.length) { way0.pop(); dir.pop(); continue; }
    const on = dir.at(-1), rest = L.filter(d => d !== on), d = L.includes(on) && (!rest.length || R() > twist) ? on : rest[Math.floor(R() * rest.length)], e = (j + SIDES[d][1]) * n + i + SIDES[d][0]; open[c] |= 1 << d; open[e] |= 1 << (d + 2) % 4; been[e] = 1; from[e] = c; far[e] = far[c] + 1; way0.push(e); dir.push(d);
  }
  let exit = n * (n - 1); for (let i = 0; i < n; i++) if (far[n * (n - 1) + i] > far[exit]) exit = n * (n - 1) + i;
  const out = [exit]; while (from[out[0]] >= 0) out.unshift(from[out[0]]); const ends = []; for (let c = 0; c < n * n; c++) if ([1, 2, 4, 8].includes(open[c]) && c !== mid && c !== exit) ends.push(c);
  const G = { seed, n, mid, open, from, far, start: mid, exit, out, ends, x: c => (c % n - mid) * P, z: c => ((c / n | 0) + .5) * P, long: n * P }; G.ex = G.x(exit); return G;
}
/* the shortest way from one cell to another: up to where the two ways from the gate part, and down again */
export function between(G, a, b) { const A = [a], Bq = [b]; while (a !== b) if (G.far[a] >= G.far[b]) A.push(a = G.from[a]); else Bq.unshift(b = G.from[b]); return A.concat(Bq.slice(1)); }
export const cellAt = (G, p) => { const i = Math.round(p[0] / P) + G.mid, j = Math.floor(p[2] / P); return i < 0 || j < 0 || i >= G.n || j >= G.n ? -1 : j * G.n + i; };
/* which side of a dead end is open */
const mouth = (G, c) => [1, 2, 4, 8].indexOf(G.open[c]);

/* ── what it is built of ── */
/* one wall, from -½ to ½ along x, H high */
function wall(kit, k, H, h) {
  const q = kit(1500 + k + h * 20), { B: b, put } = q, w = P / 2 - .02, t = HT - .012, base = Math.min(.06, H * .12), cap = Math.min(.05, H * .1), y0 = base, y1 = H - cap, T = 1.7;
  b.box([0, base / 2, 0], [P / 2, 0, 0], [0, base / 2, 0], [0, 0, HT + .012], S(3), .008); b.box([0, H - cap / 2, 0], [P / 2, 0, 0], [0, cap / 2, 0], [0, 0, HT + .010], k % 2 ? B(4) : M(4), .008);
  for (const s of [1, -1]) {
    const f = [0, 0, s], pan = (a, c, e, g, m, d = 0, u = T) => { const z = s * (t + d), V = [[a, e, z], [c, e, z], [c, g, z], [a, g, z]].map(v => [v[0] * s, v[1], v[2]]); b.quad(...V, m, [[a, e], [c, e], [c, g], [a, g]].map(v => [v[0] * u + .5, v[1] * u + .1 + k * .17])); };
    const disc = (x, y, r, m) => b.lathe([[r, 0], [r, .012], [r * .82, .018], [r * .82, .018, m], [0, .015]], SMALL ? 16 : 24, M(6), { c: [x, y, s * t], Y: f, X: [s, 0, 0] }), m = (y0 + y1) / 2, tall = y1 - y0;
    if (k === 0) { pan(-w - .02, w + .02, y0, y1, O(10)); disc(0, m, Math.min(.17, tall * .34), MED(20)); }
    else if (k === 1) { pan(-w - .02, w + .02, y0, mix(y0, y1, .62), O(11)); pan(-w - .02, w + .02, mix(y0, y1, .62), y1, B(12), 0, 4); b.box([0, mix(y0, y1, .62), s * t], [P / 2, 0, 0], [0, .008, 0], [0, 0, .010], M(6), 0); }
    else if (k === 2) { for (let i = 0; i < 4; i++) for (let j = 0, r = Math.max(1, Math.round(tall / .24)); j < r; j++) pan(-P / 2 + i * P / 4, -P / 2 + (i + 1) * P / 4, mix(y0, y1, j / r), mix(y0, y1, (j + 1) / r), (i + j) % 2 ? O(13) : B(14), 0, 2.4); }
    else if (k === 3) { pan(-w - .02, w + .02, y0, y1, O(15)); for (const x of [-.27, .27]) disc(x, m, Math.min(.13, tall * .32), MED(21 + (x > 0))); if (H > .5) b.tube([[-.27 * s, m, s * (t + .015)], [0, m + .09, s * (t + .02)], [.27 * s, m, s * (t + .015)]], .009, 5, M(7), { tu: 1 }); }
    else if (k === 4) { pan(-w - .02, w + .02, y0, y1, B(16), 0, 2.2); const n = 7; for (let i = 0; i < n; i++) b.box([(i - 3) * P / n, m, s * t], [.018, 0, 0], [0, tall / 2, 0], [0, 0, .014], i % 2 ? M(8) : S(9), .004); }
    else { pan(-w - .02, w + .02, y0, y1, O(17)); const r = Math.min(.12, tall * .32); disc(0, m, r * 1.35, D(30)); put('eyeball', [0, m, s * (t - r * .25)], [s, 0, 0], UP, f, r, { tile: 1 }); }
  } return q.done(true);
}
/* what stands where walls meet. lit: with a lamp on it */
function post(kit, H, h, lit) {
  const q = kit(1560 + h * 2 + lit), { B: b, put } = q, r = POST; b.box([0, .04, 0], [r + .012, 0, 0], [0, .04, 0], [0, 0, r + .012], S(3), .008); b.box([0, H / 2 + .01, 0], [r - .006, 0, 0], [0, H / 2 + .01, 0], [0, 0, r - .006], O(18), .012); b.box([0, H + .03, 0], [r + .014, 0, 0], [0, .018, 0], [0, 0, r + .014], M(5), .006);
  if (lit) { b.lathe([[.05, 0], [.03, .02], [.018, .07], [.034, .085]], 10, M(6), { c: [0, H + .045, 0] }); put('ball', [0, H + .175, 0], X, UP, ZZ, .062, { house: 3 }); put('finial', [0, H + .235, 0], X, UP, ZZ, .018); } else b.lathe([[.075, 0], [.05, .02], [.062, .045], [.045, .085], [0, .11]], SMALL ? 8 : 12, S(8), { c: [0, H + .045, 0] }); return q.done(true, true);
}
/* over a passage, from post to post */
function arch(kit, H, k) {
  const q = kit(1570 + k), { B: b, put } = q, r = .36, y = H - .42, n = SMALL ? 9 : 15; for (const s of [1, -1]) { b.box([s * .425, y / 2, 0], [.045, 0, 0], [0, y / 2, 0], [0, 0, .085], O(19 + k), .010); b.box([s * .42, y, 0], [.058, 0, 0], [0, .018, 0], [0, 0, .10], M(5), .005); }
  const at = (a, R) => [Math.cos(a) * R, y + Math.sin(a) * R * .86, 0]; for (let i = 0; i < n; i++) { const a = (i + .5) / n * Math.PI, d = [Math.cos(a), Math.sin(a), 0]; b.box(at(a, r + .055), mul(d, .052), mul([-d[1], d[0], 0], Math.PI * (r + .06) / n / 2 * .98), [0, 0, .088], i % 2 ? B(20) : O(21), .006); }
  b.tube(Array.from({ length: 19 }, (_, i) => add(at(i / 18 * Math.PI, r - .002), [0, 0, 0])), .010, 5, k ? GLOW : M(6)); put('ball', [0, y + .455, 0], X, UP, ZZ, .05, { house: 3 }); return q.done(true, true);
}
/* the ground, PLATE cells wide each way */
function ground(kit, k) {
  const q = kit(1580 + k), { B: b } = q, h = PLATE * P / 2, pan = (a, c, d, f, m, u = 1, y = 0) => b.quad([a, y, d], [a, y, f], [c, y, f], [c, y, d], m, [[a, d], [a, f], [c, f], [c, d]].map(v => [v[0] * u + .5, v[1] * u + .5]));
  /* outside: large slabs with a round flower in the middle. Inside: a carpet in every cell, in six patterns */
  if (k) { const e = .14; pan(-h + e, h - e, -h + e, h - e, O(48), .8); pan(-h, h, -h, -h + e, B(40), 2); pan(-h, h, h - e, h, B(40), 2); pan(-h, -h + e, -h + e, h - e, B(40), 2); pan(h - e, h, -h + e, h - e, B(40), 2); b.lathe([[1.30, .002], [1.28, .006], [1.12, .006]], 48, M(5)); b.lathe([[1.12, .006], [0, .006]], 48, MED(37)); return q.done(true); }
  for (let i = 0; i < PLATE; i++) for (let j = 0; j < PLATE; j++) { const x = -h + i * P, z = -h + j * P, e = .09, n = (i + j * 2) % 6; pan(x + e, x + P - e, z + e, z + P - e, [O(41), B(42), O(43), O(44), B(45), O(46)][n], 1.5); pan(x, x + P, z, z + e, S(40)); pan(x, x + P, z + P - e, z + P, S(40)); pan(x, x + e, z + e, z + P - e, S(40)); pan(x + P - e, x + P, z + e, z + P - e, S(40)); } return q.done(true);
}
/* the things on pedestals at the ends of blind alleys */
const SHOW = [['teapot', .15], ['nautilus', .14], ['hourglass', .13], ['sunflower', .15], ['gramophone', .15], ['cuckoo', .13], ['helix', .13], ['telly', .15], ['governor', .13]], HIGHP = .16;
const pedestal = (b, r = .13) => b.lathe([[r, 0], [r, .03], [r * .74, .045], [r * .70, HIGHP - .035], [r * .92, HIGHP - .02], [r * .92, HIGHP], [0, HIGHP]], SMALL ? 14 : 20, O(22), { tu: 6, tv: 2 });
function statue(kit, k) { const q = kit(1590 + k), { R, B: b, put, who } = q; pedestal(b); if (k < SHOW.length) put(SHOW[k][0], [0, HIGHP, 0], X, UP, ZZ, SHOW[k][1], { tile: 1 }); else if (k === SHOW.length) who('point', [0, HIGHP, 0], ZZ, null); else put(R.pick(ODDITIES), [0, HIGHP, 0], X, UP, ZZ, .12, { tile: 1 }); return q.done(true, true); }
/* people who do not know the way either */
function lost(kit, k) { const q = kit(1610 + k), { who } = q; if (k === 0) who('point', [0, 0, 0], ZZ, { wave: 1 }); else if (k === 1) { who('stand', [-.07, 0, 0], [.8, 0, .6], { idle: 1 }); who('point', [.08, 0, .03], [-.6, 0, .8], { idle: 1 }); } else if (k === 2) who('stand', [0, 0, 0], [0, 0, -1], { idle: 1 }); else who('rest', [0, 0, 0], ZZ, null); return q.done(true); }
/* somebody on top of a wall, with the legs over the edge */
function sitter(kit, k) { const q = kit(1620 + k); q.who('sit', [k ? -.16 : .12, 0, HT - .004], ZZ, null); if (k) q.who('sit', [.02, 0, HT - .004], ZZ, null); return q.done(true); }
/* people and animals who go up and down a straight stretch, m cells long */
function stroll(kit, m, k) {
  const q = kit(1630 + m * 4 + k), { R, who, pet } = q, L = (m - 1) * P, n = Math.max(3, Math.floor(L / RUN)), line = x => Array.from({ length: n + 1 }, (_, i) => [x, 0, mix(-L / 2, L / 2, i / n)]);
  { const Q = line(k % 2 ? .17 : -.15), a = R.i(1, n - 1); who('stand', Q[a], ZZ, { path: Q, at: a, dir: 1 }); } if (k === 1) { const Q = line(-.20), a = R.i(1, n - 1); who('stand', Q[a], mul(ZZ, -1), { path: Q, at: a, dir: -1 }); } if (k === 2) { const Q = line(.20), a = R.i(1, n - 1); pet(R.pick(WALKERS), Q[a], ZZ, { path: Q, at: a, dir: 1 }, null, 1); } return q.done(true);
}
/* the gate one comes in by */
function gate(kit) {
  const q = kit(1650), { B: b, put, who } = q; for (const s of [1, -1]) { b.box([s * .62, .62, 0], [.13, 0, 0], [0, .62, 0], [0, 0, .15], O(23), .015); b.box([s * .62, .05, 0], [.16, 0, 0], [0, .05, 0], [0, 0, .18], S(3), .01); b.box([s * .62, 1.26, 0], [.16, 0, 0], [0, .03, 0], [0, 0, .18], M(5), .008); for (const f of [1, -1]) b.lathe([[.10, 0], [.10, .012], [.08, .018], [.08, .018, MED(24)], [0, .015]], 20, M(6), { c: [s * .62, .78, f * .15], Y: [0, 0, f], X: [f, 0, 0] }); put('ball', [s * .62, 1.42, 0], X, UP, ZZ, .11, { house: 3 }); }
  const n = 17; for (let i = 0; i < n; i++) { const a = (i + .5) / n * Math.PI, d = [Math.cos(a), Math.sin(a), 0]; b.box([d[0] * .56, .98 + d[1] * .50, 0], mul(d, .075), mul([-d[1], d[0], 0], .053), [0, 0, .12], i % 2 ? B(25) : O(26), .008); } put('eyeball', [0, 1.68, 0], X, UP, mul(ZZ, -1), .16, { tile: 1 }); who('point', [.95, 0, -.45], [-.3, 0, -.95], { wave: 1 }); return q.done(true);
}
/* the tower over the way out: seen from afar, and one walks out through its legs */
function tower(kit) {
  const q = kit(1660), { B: b, put, who } = q, l = LEGS, n = SMALL ? 28 : 44; for (const x of [1, -1]) for (const z of [1, -1]) { b.box([x * l, .5, z * l], [.09, 0, 0], [0, .5, 0], [0, 0, .09], O(27), .012); b.box([x * l, .04, z * l], [.12, 0, 0], [0, .04, 0], [0, 0, .12], S(3), .01); put('ball', [x * .60, 1.34, z * .60], X, UP, ZZ, .07, { house: 3 }); }
  b.box([0, 1.09, 0], [.66, 0, 0], [0, .09, 0], [0, 0, .66], B(28), .02); b.box([0, 1.20, 0], [.70, 0, 0], [0, .025, 0], [0, 0, .70], M(5), .01); for (let i = 0; i < 4; i++) { const f = ring(i * Math.PI / 2), u = cross(UP, f); b.tube(Array.from({ length: 15 }, (_, j) => { const a = j / 14 * Math.PI; return add(add(mul(f, l), mul(u, Math.cos(a) * .40)), [0, .72 + .28 * Math.sin(a), 0]); }), .022, 6, M(6), { tu: 1 }); }
  const e = { tu: 10, tv: 3 }; b.lathe([[.52, 1.22], [.46, 1.30], [.42, 2.10]], n, O(29), e); b.lathe([[.42, 2.10], [.50, 2.14], [.50, 2.22], [.40, 2.26]], n, M(5), e); b.lathe([[.40, 2.26], [.35, 3.02]], n, O(30), e); b.lathe([[.35, 3.02], [.44, 3.07], [.44, 3.14], [.32, 3.18]], n, M(5), e); b.lathe([[.32, 3.18], [.30, 3.66]], n, B(31), e); b.lathe([[.30, 3.66], [.40, 3.72], [.40, 3.78], [.30, 3.82]], n, M(5), e); b.lathe([[.34, 3.82], [.26, 4.10], [.12, 4.50], [.03, 4.86], [0, 4.90]], n, O(32), e);
  for (let i = 0; i < 4; i++) { const f = ring(i * Math.PI / 2); for (const [y, r, d, m] of [[1.68, .24, .44, 33], [2.62, .19, .37, 34], [3.42, .14, .305, 35]]) b.lathe([[r, 0], [r, .03], [r * .84, .042], [r * .84, .042, MED(m)], [0, .038]], 24, M(6), { c: [f[0] * d, y, f[2] * d], Y: f, X: cross(UP, f) }); }
  for (const [y, r] of [[2.24, .475], [3.16, .42], [3.80, .385]]) b.tube(Array.from({ length: 40 }, (_, i) => add(mul(ring(i / 40 * TAU), r), [0, y, 0])), .014, 5, GLOW, { closed: true }); put('ball', [0, 5.0, 0], X, UP, ZZ, .13, { house: 3 }); for (let i = 0; i < 6; i++) { const f = ring((i + .5) / 6 * TAU); put('ball', add(mul(f, .43), [0, 2.32, 0]), X, UP, ZZ, .045, { house: 3 }); }
  /* those who have made it */
  for (const [x, z, k] of [[-.95, 1.25, 'point'], [.98, 1.40, 'point'], [-1.25, 1.75, 'stand'], [1.32, .95, 'stand']]) { const l = Math.hypot(x, z - .2); who(k, [x, 0, z], [-x / l, 0, -(z - .2) / l], k === 'point' ? { wave: 1 } : { idle: 1 }); } return q.done(true);
}
/* bars across a passage: they sink into the ground when it opens */
function bars(kit) { const q = kit(1670), { B: b } = q; for (let i = -3; i <= 3; i++) { b.tube([[i * .125, 0, 0], [i * .125, .80, 0]], .015, 7, M(6), { tu: 1 }); b.lathe([[.030, 0], [.018, .03], [0, .10]], 8, M(7), { c: [i * .125, .80, 0] }); } for (const y of [.14, .46, .72]) b.box([0, y, 0], [.47, 0, 0], [0, .016, 0], [0, 0, .012], M(8), .003); b.lathe([[.10, -.022], [.10, .022]], 20, M(5), { c: [0, .46, 0], Y: ZZ, X }); for (const f of [1, -1]) b.lathe([[.10, 0], [.08, .008], [.08, .008, MED(24)], [0, .006]], 20, M(5), { c: [0, .46, f * .02], Y: [0, 0, f], X: [f, 0, 0] }); return q.done(true); }
/* what grows outside */
const YARD = [['tree', .55], ['sunflower', .60], ['shroomtown', .42], ['agave', .34], ['lollipop', .55], ['nautilus', .50]], BED = .52;
function bed(kit, k) { const q = kit(1680 + k), { B: b, put, who } = q; b.lathe([[BED, 0], [BED, .10], [BED - .04, .13], [BED - .10, .13], [BED - .10, .09], [0, .09]], SMALL ? 24 : 36, O(36 + k % 3), { tu: 14, tv: 2 }); put(YARD[k][0], [0, .09, 0], X, UP, ZZ, YARD[k][1], { tile: 1 }); const f = ring(k * 1.3); who(k % 2 ? 'stand' : 'point', mul(f, .74), f, k % 2 ? { idle: 1 } : { wave: 1 }); return q.done(true); }

const boxed = (p, x, y, z, a, b, c) => { const u = Math.abs(p[0] - x) - a, v = Math.abs(p[1] - y) - b, w = Math.abs(p[2] - z) - c; return Math.hypot(Math.max(u, 0), Math.max(v, 0), Math.max(w, 0)) + Math.min(Math.max(u, v, w), 0); }, KINDSOF = 6;
/* the same pieces stand in the cube maze */
export const PIECES = { wall, post, arch, pedestal, statue, lost, stroll, tower, bars, KINDSOF, SHOWS: SHOW.length + 3, dice, boxed };
export class Maze {
  constructor(hash) { this.hash = hash; this.bars = [0, 0]; this.bare = null; this.told({}); }
  parts(kit) {
    const per = f => MADE.flatMap((H, h) => f(H, h)); return { wall: per((H, h) => Array.from({ length: KINDSOF }, (_, k) => wall(kit, k, H, h))), post: per((H, h) => [post(kit, H, h, 0), post(kit, H, h, 1)]), arch: [arch(kit, .74, 0), arch(kit, .90, 1)], ground: [ground(kit, 0), ground(kit, 1)], statue: Array.from({ length: SHOW.length + 3 }, (_, k) => statue(kit, k)), stand: (() => { const q = kit(1605); pedestal(q.B); return q.done(true); })(), lost: [0, 1, 2, 3].map(k => lost(kit, k)), sitter: [0, 1].map(k => sitter(kit, k)), stroll: [2, 3, 4, 5].flatMap(m => [0, 1, 2].map(k => stroll(kit, m, k))), gate: gate(kit), tower: tower(kit), bars: bars(kit), bed: YARD.map((_, k) => bed(kit, k)) };
  }
  /* the settings: how many cells each way, how high the walls are, how winding it is */
  told(o) { const f = o.fold || {}, u = (k, v, a, b) => clamp(Number.isFinite(f[k]) ? f[k] : v, a, b); const c = u('cells', 11, 6, 21), w = u('winding', .6, 0, 1) * 10; this.n = Math.round(c); this.H = u('high', .7, .24, 1.4); this.twist = Math.round(w) / 10;
    /* between two keyframes there are sizes in between. One maze sinks into the ground then, and the next one rises */
    this.up = smooth((.5 - Math.max(Math.abs(c - this.n), Math.abs(w - Math.round(w)))) / .3); }
  /* the plan, and what stands in it */
  lay(seed) {
    const key = [seed, this.n, this.twist].join(); if (this.key === key) return this.G; const G = layout(seed, this.n, .15 + .85 * this.twist), { n, open } = G, R = dice(Math.imul(seed + 3, 104729) + n), has = (i, j, d) => i >= 0 && j >= 0 && i < n && j < n && open[j * n + i] >> d & 1;
    /* E[j][i]: a wall south of cell i, j. N[j][i]: one west of it. 0 is none, otherwise which one */
    const kind = () => { const v = R(); return 1 + (v < .24 ? 0 : v < .46 ? 1 : v < .64 ? 2 : v < .80 ? 3 : v < .92 ? 4 : 5); }; G.E = []; G.N = [];
    for (let j = 0; j <= n; j++) { G.E.push([]); G.N.push([]); for (let i = 0; i <= n; i++) { const e = i < n && !(j === 0 ? i === G.mid : j === n ? i === G.exit % n : has(i, j, 3)), w = j < n && !(i > 0 && i < n && has(i, j, 2)); G.E[j].push(e ? kind() : 0); G.N[j].push(w ? kind() : 0); } }
    const E = (i, j) => i >= 0 && j >= 0 && i < n && j <= n ? G.E[j][i] : 0, N = (i, j) => i >= 0 && j >= 0 && i <= n && j < n ? G.N[j][i] : 0;
    /* posts at ends, corners and crossings. Where a wall runs straight on there is only one now and then */
    G.posts = new Map(); for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const a = E(i - 1, j), b = E(i, j), c = N(i, j - 1), d = N(i, j), on = a && b && !c && !d || c && d && !a && !b, v = R(); if (!on || v < .3) G.posts.set(j * (n + 1) + i, v < .10 || !on && v < .36 ? 2 : 1); }
    /* archways: over a passage with a post on both sides */
    G.arches = new Map(); for (let j = 1; j < n; j++) for (let i = 0; i < n; i++) if (!E(i, j) && R() < .11) { G.arches.set('e' + i + ',' + j, R() < .3 ? 2 : 1); for (const a of [i, i + 1]) if (!G.posts.has(j * (n + 1) + a)) G.posts.set(j * (n + 1) + a, 1); } for (let j = 0; j < n; j++) for (let i = 1; i < n; i++) if (!N(i, j) && R() < .11) { G.arches.set('n' + i + ',' + j, R() < .3 ? 2 : 1); for (const b of [j, j + 1]) if (!G.posts.has(b * (n + 1) + i)) G.posts.set(b * (n + 1) + i, 1); }
    /* at the end of a blind alley: something on a pedestal, against the wall at the back */
    G.show = new Map(); let k = Math.floor(R() * 12); for (const c of G.ends) { const d = mouth(G, c), v = SIDES[d]; G.show.set(c, { k: k++ % (SHOW.length + 3), x: G.x(c) - v[0] * .22, z: G.z(c) - v[1] * .22, a: Math.atan2(v[0], v[1]) }); }
    /* straight stretches for those who walk up and down. Nobody shares one */
    const used = new Set(); G.walks = []; for (const [d, a, b] of [[0, 1, 0], [1, 0, 1]]) for (let c = 0; c < n * n; c++) { if (open[c] >> (d + 2) & 1 || !(open[c] >> d & 1)) continue; let m = 1, e = c; while (m < 5 && open[e] >> d & 1) { e += a + b * n; m++; } const L = Array.from({ length: m }, (_, i) => c + i * (a + b * n)); if (L.some(q => used.has(q)) || R() > .5) continue; L.forEach(q => used.add(q)); G.walks.push({ m, k: Math.floor(R() * 3), x: (G.x(c) + G.x(e)) / 2, z: (G.z(c) + G.z(e)) / 2, a: d ? 0 : Math.PI / 2, L }); }
    /* and some who have given up, in corners where nobody walks */
    G.lost = []; for (let c = 0; c < n * n; c++) if (!used.has(c) && !G.show.has(c) && c !== G.start && R() < .42) { const i = c % n, j = c / n | 0, F = SIDES.map((v, d) => open[c] >> d & 1 ? 0 : 1); for (let d = 0; d < 4; d++) if (F[d] && F[(d + 1) % 4]) { const u = SIDES[d], v = SIDES[(d + 1) % 4], s = .27; G.lost.push({ c, k: Math.floor(R() * 4), x: G.x(c) + (u[0] + v[0]) * s, z: G.z(c) + (u[1] + v[1]) * s, a: Math.atan2(-u[0] - v[0], -u[1] - v[1]) }); break; } }
    this.key = key; this.rt = null; return this.G = G;
  }
  /* which cells can be seen from down there: rays that stop at the walls. All walls are equally high, so nothing behind one shows above it */
  sight(G, x, z) {
    const { n } = G, out = new Set(), u0 = x / P + G.mid + .5, v0 = z / P, W = n + 4, rays = SMALL ? 420 : 720;
    for (let r = 0; r < rays; r++) {
      const a = (r + .5) / rays * TAU, dx = Math.sin(a), dz = Math.cos(a), sx = dx > 0 ? 1 : -1, sz = dz > 0 ? 1 : -1; let i = Math.floor(u0), j = Math.floor(v0), tx = ((sx > 0 ? i + 1 : i) - u0) / dx, tz = ((sz > 0 ? j + 1 : j) - v0) / dz; const ax = Math.abs(1 / dx), az = Math.abs(1 / dz);
      for (let k = 0; k < 90; k++) { if (i >= 0 && j >= 0 && i < n && j < n) out.add(j * n + i); else if (i < -4 && sx < 0 || j < -4 && sz < 0 || i > W && sx > 0 || j > W && sz > 0) break; if (tx < tz) { const e = sx > 0 ? i + 1 : i; if (j >= 0 && j < n && e >= 0 && e <= n && G.N[j][e]) { if (i < 0 || i >= n) out.add(j * n + clamp(i, 0, n - 1)); break; } i += sx; tx += ax; } else { const e = sz > 0 ? j + 1 : j; if (i >= 0 && i < n && e >= 0 && e <= n && G.E[e][i]) { if (j < 0 || j >= n) out.add(clamp(j, 0, n - 1) * n + i); break; } j += sz; tz += az; } }
    } return out;
  }
  scene(o) {
    this.told(o); const { seed, at, eye, sea, t } = o, G = this.lay(seed), { n } = G, H = this.H, g = gather(o, 5), h = MADE.reduce((b, v, i) => Math.abs(Math.log(H / v)) < Math.abs(Math.log(H / MADE[b])) ? i : b, 0), k = H / MADE[h], ex = eye[0] + at[0], ez = eye[2] + at[2], sink = (1 - this.up) * (H + .7), see = !sink && eye[1] < H - .01 ? this.sight(G, ex, ez) : null, tint = (i, j) => 3 + ((i * 3 / n | 0) * 7 + (j * 3 / n | 0) * 13 + Math.floor(this.hash(seed + 60, 1, 1) * 900)), W = this.W;
    /* near: drawn even if it is out of sight, for its shadow */
    const close = (x, z) => Math.hypot(x - ex, z - ez) < 2.6, there = (...c) => !see || c.some(([i, j]) => i >= 0 && j >= 0 && i < n && j < n && see.has(j * n + i)), at0 = (x, y, z) => [x - at[0], y, z - at[2]], put = (w, x, y, z, a, r, s, up = 1, q) => { const f = ring(a), p = at0(x, y - (q && q.still ? 0 : sink), z); g.put(w, seat([mul(cross(UP, f), s), mul(UP, s * up), mul(f, s)], p), [p[0], p[1] + (q && q.mid || 0), p[2]], r, { tint: 3, ...q }); };
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
      const x = (i - G.mid - .5) * P, z = j * P, e = G.E[j][i], w = G.N[j][i], q = { tint: tint(Math.min(i, n - 1), Math.min(j, n - 1)), mid: H / 2 }, r = Math.hypot(.6, H / 2);
      if (e && (there([i, j], [i, j - 1]) || close(x + .5, z))) put(W.wall[h * KINDSOF + e - 1], x + P / 2, 0, z, 0, r, 1, k, q); if (w && (there([i, j], [i - 1, j]) || close(x, z + .5))) put(W.wall[h * KINDSOF + w - 1], x, 0, z + P / 2, Math.PI / 2, r, 1, k, q);
      const v = G.posts.get(j * (n + 1) + i); if (v && (v === 2 || there([i, j], [i - 1, j], [i, j - 1], [i - 1, j - 1]) || close(x, z))) { const p = at0(x, 0, z), y = MADE[h]; g.put(W.post[h * 2 + v - 1], seat([X, mul(UP, v === 2 ? 1 : k), ZZ], [p[0], (v === 2 ? H - y : 0) - sink, p[2]]), [p[0], H / 2 - sink, p[2]], H / 2 + .3, { tint: q.tint }); }
    }
    const tall = Math.max(H, .74) > H + .01; for (const [id, v] of G.arches) { const [i, j] = id.slice(1).split(',').map(Number), e = id[0] === 'e'; if (tall || there([i, j], e ? [i, j - 1] : [i - 1, j])) put(W.arch[v - 1], (i - G.mid - (e ? 0 : .5)) * P, 0, (j + (e ? 0 : .5)) * P, e ? 0 : Math.PI / 2, .62, 1, 1, { tint: tint(i, j) + 5, mid: .45 }); }
    for (const [c, s] of G.show) if (there([c % n, c / n | 0])) put(this.bare && this.bare.has(c) ? W.stand : W.statue[s.k], s.x, 0, s.z, s.a, .30, 1, 1, { tint: tint(c % n, c / n | 0), mid: .2 });
    for (const s of G.walks) if (s.L.some(c => there([c % n, c / n | 0]))) put(W.stroll[(s.m - 2) * 3 + s.k], s.x, .002, s.z, s.a, s.m * P / 2, 1, 1, { tint: 5, mid: .1 });
    for (const s of G.lost) if (there([s.c % n, s.c / n | 0])) put(W.lost[s.k], s.x, .002, s.z, s.a, .25, 1, 1, { tint: 5, mid: .1 });
    /* a few have climbed up to have a look */
    if (H < 1.15) for (let j = 1; j < n; j++) for (let i = 0; i < n; i++) if (G.E[j][i] && this.hash(seed + 61, i, j) < .055) put(W.sitter[(i + j) % 2], (i - G.mid) * P, H, j * P, (i * 7 + j) % 2 ? 0 : Math.PI, .3, 1, 1, { tint: 5 });
    put(W.gate, 0, 0, 0, 0, 1.3, 1, 1, { mid: .8, still: true }); put(W.tower, G.ex, (this.up - 1) * 5.6 + sink, G.long + TOWER, 0, 2.9, 1, 1, { mid: 2.5 });
    for (const [s, x, z] of [[this.bars[0], 0, 0], [this.bars[1], G.ex, G.long]]) if (s > .002) put(W.bars, x, -.92 * (1 - s), z, 0, .7, 1, 1, { mid: .45 });
    /* the ground goes on beyond the walls, with beds of flowers on it */
    const Q = PLATE * P, reach = o.lean ? 18 : 30, a0 = Math.round((at[0]) / Q), b0 = Math.round(at[2] / Q), m = Math.ceil(reach / Q); for (let a = a0 - m; a <= a0 + m; a++) for (let b = b0 - m; b <= b0 + m; b++) { const x = a * Q, z = b * Q, out = this.beyond(G, x, z); put(W.ground[out ? 1 : 0], x + P / 2, 0, z, 0, Q * .72, 1, 1, { tint: 9, sun: false, still: true }); const y = this.yard(G, seed, a, b); if (y) put(W.bed[y - 1], x, 0, z, a + b * 2, 1.0, 1, 1, { still: true, tint: 11 + (a & 3) * 5 + (b & 3), mid: .4 }); }
    if (sea) for (const s of [-1, 1]) for (const d of [0, 1]) sea.jelly((w, m, v, r, sc, c) => { const p = at0(Math.round(ex / 3) * 3 + s * 1.5, H + .9 + d * .6, Math.round(ez / 3) * 3 + d * 3 - 1.5); m[12] += p[0]; m[13] += p[1]; m[14] += p[2]; g.put(w, m, add(v, p), r, { scale: sc, tint: c, sun: false }); }, [0, 0, 0], .4, t, 7 + s + d * 3);
    const f = o.view.f, L = n * P; return { items: g.list(), bend: [0, 0], at: [at[0], at[2]], near: .03, far: 90, fog: [8, 24 + L * .7, .86, 0], shadow: [f[0] * 2.4, .4, f[2] * 2.4, 5.2] };
  }
  /* off the maze itself, with some room round it */
  beyond(G, x, z, by = 2.6) { return x < -(G.mid + .5) * P - by || x > (G.n - G.mid - .5) * P + by || z < -by || z > G.long + by; }
  yard(G, seed, a, b) { const x = a * PLATE * P, z = b * PLATE * P; if (!this.beyond(G, x, z, 1.7) || Math.abs(x) < 1.5 && z < 0 || Math.abs(x - G.ex) < 1.6 && z > G.long && z < G.long + 7) return 0; const v = this.hash(seed + 62, a, b); return v < .62 ? 1 + Math.floor(v / .62 * YARD.length) : 0; }
  clear(seed, p) {
    const G = this.lay(seed), { n } = G, H = this.H, u = p[0] / P + G.mid + .5, v = p[2] / P, i0 = Math.floor(u), j0 = Math.floor(v), x0 = i => (i - G.mid - .5) * P; let d = 9;
    if (i0 >= -2 && j0 >= -2 && i0 <= n + 1 && j0 <= n + 1) for (let j = Math.max(0, j0 - 1); j <= Math.min(n, j0 + 2); j++) for (let i = Math.max(0, i0 - 1); i <= Math.min(n, i0 + 2); i++) {
      if (G.E[j][i]) d = Math.min(d, boxed(p, x0(i) + P / 2, H / 2, j * P, P / 2, H / 2, HT)); if (G.N[j][i]) d = Math.min(d, boxed(p, x0(i), H / 2, (j + .5) * P, HT, H / 2, P / 2)); const q = G.posts.get(j * (n + 1) + i); if (q) d = Math.min(d, boxed(p, x0(i), H / 2 + (q > 1 ? .12 : .06), j * P, POST, H / 2 + (q > 1 ? .12 : .06), POST));
      for (const e of 'en') { const a = G.arches.get(e + i + ',' + j); if (!a) continue; const A = a > 1 ? .90 : .74, X0 = e === 'e' ? x0(i) + P / 2 : x0(i), Z0 = e === 'e' ? j * P : (j + .5) * P, w = e === 'e' ? Math.abs(p[0] - X0) : Math.abs(p[2] - Z0), t = e === 'e' ? Math.abs(p[2] - Z0) : Math.abs(p[0] - X0); d = Math.min(d, boxed([w, p[1], t], .43, A / 2, 0, .05, A / 2, .09), boxed([w, p[1], t], 0, A, 0, .48, .09, .09)); }
      const c = i < n && j < n ? j * n + i : -1, s = G.show.get(c); if (s) { const r = Math.hypot(p[0] - s.x, p[2] - s.z) - .13; d = Math.min(d, Math.max(r, p[1] - .42)); }
    }
    /* the gate, the tower, the bars and the beds */
    const q = [Math.abs(p[0]), p[1], p[2]]; if (Math.abs(p[2]) < 3 && q[0] < 4) { d = Math.min(d, boxed(q, .62, .65, 0, .14, .65, .16), boxed(q, 0, 1.42, 0, .62, .10, .13), boxed(q, 0, 1.66, 0, .14, .2, .14)); if (this.bars[0] > .1) d = Math.min(d, boxed(q, 0, .45, 0, .5, .45, .03)); }
    const r = [Math.abs(p[0] - G.ex), p[1], p[2] - G.long - TOWER]; if (r[0] < 4 && Math.abs(r[2]) < 4) { const l = Math.hypot(r[0], r[2]), y = p[1]; d = Math.min(d, boxed([r[0], y, Math.abs(r[2])], LEGS, .5, LEGS, .1, .5, .1), boxed(r, 0, 1.11, 0, .70, .115, .70), Math.max(l - mix(.52, .40, clamp((y - 1.2) / 2.6, 0, 1)), y - 5.1, 1.2 - y)); if (this.bars[1] > .1) d = Math.min(d, boxed(r, 0, .45, -TOWER, .5, .45, .03)); }
    const Q = PLATE * P, a = Math.round(p[0] / Q), b = Math.round(p[2] / Q); if (this.yard(G, seed, a, b)) d = Math.min(d, Math.max(Math.hypot(p[0] - a * Q, p[2] - b * Q) - BED, p[1] - 1.5)); return d;
  }
  floor() { return 0; } top() { return 11; } pace() { return 1.3; }
  /* in by the gate, along the way out, and back over the walls */
  tour(s, seed) {
    const G = this.lay(seed), H = this.H, low = Math.min(.30, H * .72); if (!this.rt || this.rt.H !== H) { const L = G.long, e = G.ex, up = Math.max(2.1, H + 1.3), side = e > 0 ? -1 : 1, V = [[0, low, -1.6], ...G.out.map(c => [G.x(c), low, G.z(c)]), [e, low, L + TOWER], [e, low + .05, L + 2.7], [e + side * 2.4, up * .6, L + 3.4], [e + side * 2.8, up, L + .6], [mix(e + side * 2, 0, .6), up + .5, L * .5], [-.4, up, .4], [-1.9, up * .7, -1.8], [-1.9, low + .4, -4.4], [0, low, -4.6]]; const T = V.filter((v, i) => { const a = V[(i + V.length - 1) % V.length], b = V[(i + 1) % V.length]; return Math.hypot(...cross(add(v, mul(a, -1)), add(b, mul(v, -1)))) > 1e-6; }); this.rt = { H, w: way(T, .95) }; }
    const at = this.rt.w.at, p = at(s).p, k = smooth((p[1] - low) / 1.6), h0 = heading(at, s, .60, 1.05), h1 = heading(at, s + .2, .60, 1.05), h2 = heading(at, s - .2, .60, 1.05), bend = Math.abs(Math.atan2(Math.sin(h1.yaw - h2.yaw), Math.cos(h1.yaw - h2.yaw))) / .4;
    /* slower through a corner, so that nobody gets dizzy */
    return { p, yaw: h0.yaw, pitch: h0.pitch * .5 + mix(.05, -.52, k), bank: 0, pace: mix(.85, 1.5, k) / (1 + .45 * bend) };
  }
}
