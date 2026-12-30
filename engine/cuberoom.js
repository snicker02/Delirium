/* cuberoom.js — the Cube room: one room, as high as it is wide, and nothing beyond it. Giant toys stand round a tall golden star,
   and the ceiling is furnished like the floor, with people walking there too. All of it is on one level, so whatever is in here can
   be found by walking once round. A room is a list of things with a place; what is drawn and what one bumps into come from that list. */
import { add, mul, cross, clamp } from './vec.js?v=2.45.0';
import { Z, zone } from './build.js?v=2.45.0';
import { RUN } from './accrete.js?v=2.45.0';
import { ODDITIES } from './critters.js?v=2.45.0';
import { UP, X, ZZ, TAU, seat, unseat, gather } from './place.js?v=2.45.0';
import { pattern } from './temple.js?v=2.45.0';
import { whole, SMALL } from './ways.js?v=2.45.0';

export const HALF = 2.8, HIGH = HALF * 2; const MID = HALF, DOWN = [0, -1, 0], BACK = [0, 0, -1], LANE = 1.18, GLIDE = 1.5;
const O = k => zone(Z.ORN, k), B = k => zone(Z.BAND, k), M = k => zone(Z.METAL, k), P = k => zone(Z.PLAIN, k), D = k => zone(Z.DARK, k), MED = k => zone(Z.MEDAL, k), GLOW = zone(14, 250);
const ring = a => [Math.sin(a), 0, Math.cos(a)];
/* what stands in a room: [what, x, z, how it is turned, more]. a = 0 looks along +Z */
const Q = Math.PI / 2, ROOMS = [
  [['shelf', 0, -2.60, 0], ['blocks', -2.25, -2.2, 0], ['table', 2.1, -1.95, .3, 'teapot'], ['shelf', 2.60, .35, -Q], ['drum', 2.2, 2.15, 0, 'nautilus'], ['arch', 0, 2.25, 0], ['blocks', -2.15, 2.2, Q], ['drum', -2.3, .75, 0, 'gramophone'], ['table', -2.15, -.65, Q, 'hourglass']],
  [['arch', -2.2, 0, Q], ['drum', -2.2, -2.2, 0, 'sunflower'], ['table', -.75, -2.2, 0, 'cuckoo'], ['shelf', .85, -2.60, 0], ['blocks', 2.2, -2.15, 0], ['drum', 2.25, -.6, 0, 'helix'], ['table', 2.05, .85, Q, 'gramophone'], ['blocks', 2.2, 2.25, Q], ['shelf', .2, 2.60, Q * 2], ['drum', -1.35, 2.25, 0, 'teapot'], ['blocks', -2.3, 1.75, 0]],
  [['table', 0, -2.15, 0, 'telly'], ['blocks', 1.5, -2.25, Q], ['drum', 2.25, -1.55, 0, 'hourglass'], ['arch', 2.2, .1, Q], ['shelf', 2.60, 1.65, -Q], ['table', 1.15, 2.2, 0, 'nautilus'], ['blocks', -.35, 2.3, 0], ['shelf', -1.7, 2.60, Q * 2], ['drum', -2.25, 1.25, 0, 'governor'], ['shelf', -2.60, -.35, Q], ['blocks', -2.15, -2.05, 0]]
];
/* what one bumps into, as boxes in the thing's own space: [x, y, z, half as wide, high, deep] */
const SOLID = {
  shelf: [[0, .70, 0, .64, .70, .17]], blocks: [[-.02, .32, 0, .33, .32, .33], [.02, .86, 0, .24, .24, .24], [0, 1.24, 0, .16, .16, .16], [.52, .15, .20, .15, .15, .15]],
  table: [[0, .555, 0, .56, .035, .40], ...[[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([x, z]) => [x * .48, .26, z * .32, .04, .26, .04]), [0, .80, 0, .22, .23, .22]],
  drum: [[0, .27, 0, .36, .27, .36], [0, .82, 0, .22, .30, .22]], arch: [[-.42, .50, 0, .13, .50, .15], [.42, .50, 0, .13, .50, .15], [0, 1.03, 0, .58, .12, .17]]
};
const inBox = (p, b) => { const u = Math.abs(p[0] - b[0]) - b[3], v = Math.abs(p[1] - b[1]) - b[4], w = Math.abs(p[2] - b[2]) - b[5]; return Math.hypot(Math.max(u, 0), Math.max(v, 0), Math.max(w, 0)) + Math.min(Math.max(u, v, w), 0); };
const FIT = { teapot: .24, hourglass: .19, gramophone: .24, nautilus: .22, sunflower: .22, cuckoo: .20, helix: .20, telly: .24, governor: .20 };

/* one thing. at(): from its own space into the room */
function thing(q, [what, x, z, a, more], n) {
  const { R, B: b, put } = q, c = Math.cos(a), s = Math.sin(a), A = [c, 0, -s], F = [s, 0, c], at = (u, y, w) => [x + u * c + w * s, y, z - u * s + w * c], box = (u, y, w, hu, hy, hw, m, bev = .012) => b.box(at(u, y, w), mul(A, hu), [0, hy, 0], mul(F, hw), m, bev), k = 100 + n * 7;
  const stands = (part, p, size, turn = 0) => { const f = ring(a + turn); put(part, p, cross(UP, f), UP, f, size, { tile: 1 }); };
  if (what === 'shelf') {
    box(0, .70, -.155, .64, .70, .015, O(k)); for (const e of [1, -1]) box(e * .62, .70, 0, .02, .70, .17, B(k + 1)); for (let i = 0; i <= 3; i++) box(0, .02 + i * .455, .0, .64, .02, .17, M(k + 2));
    for (let i = 0; i < 3; i++) { const y = .04 + i * .455; let u = -.56; const gap = R.i(0, 2); for (let g = 0; g < 3; g++) { if (g === gap) { stands(R.pick(ODDITIES), at(u + .19, y, .02), .115, R.f(-.4, .4)); u += .39; } else { const end = u + .36; while (u < end - .05) { const w = R.f(.018, .034), h = R.f(.24, .36); box(u + w, y + h / 2, -.03, w, h / 2, R.f(.085, .11), R.ok(.5) ? B(R.i(1, 40)) : P(R.i(1, 40)), .004); u += w * 2 + .004; } u = end + .02; } } }
    box(0, 1.42, 0, .67, .022, .19, M(k + 3)); for (const e of [1, -1]) put('ball', at(e * .56, 1.50, 0), X, UP, ZZ, .06, { house: 3 });
  } else if (what === 'blocks') {
    for (const [i, [u, y, w, h]] of SOLID.blocks.map(v => [v[0], v[1], v[2], v[3]]).entries()) { box(u, y, w, h - .012, h - .004, h - .012, i % 2 ? O(k + i) : B(k + i), .03); for (const [d, up] of [[F, UP], [mul(F, -1), UP], [A, UP], [mul(A, -1), UP]]) b.lathe([[h * .66, 0], [h * .66, .012], [h * .56, .016], [h * .56, .016, MED(k + i * 3)], [0, .016]], 22, M(k), { c: add(at(u, y, w), mul(d, h - .012)), Y: d, X: cross(UP, d) }); }
  } else if (what === 'table') {
    box(0, .555, 0, .56, .035, .40, O(k), .02); box(0, .49, 0, .50, .03, .34, B(k + 1), .01); for (const e of [1, -1]) for (const g of [1, -1]) { b.lathe([[.045, 0], [.045, .05], [.022, .09], [.040, .26], [.022, .42], [.045, .46]], 12, P(k + 2), { c: at(e * .48, 0, g * .32), tu: 4 }); }
    stands(more, at(0, .59, 0), FIT[more], .3); for (const e of [1, -1]) put('ball', at(e * .42, .635, .22 * e), X, UP, ZZ, .045, { seed: 60 + n });
  } else if (what === 'drum') {
    const e = { c: [x, 0, z], tu: 10, tv: 2.4 }; b.lathe([[.37, 0], [.37, .05]], 32, M(k), e); b.lathe([[.34, .05], [.34, .49]], 32, O(k + 1), e); b.lathe([[.37, .49], [.37, .54], [.33, .54]], 32, M(k + 2), e); b.lathe([[.33, .54], [0, .54]], 32, MED(k + 3), { c: [x, 0, z] });
    for (let i = 0; i < 12; i++) { const d = ring(i / 12 * TAU), g = ring((i + .5) / 12 * TAU), h = ring((i + 1) / 12 * TAU), o = [x, 0, z]; b.tube([add(o, add(mul(d, .355), [0, .48, 0])), add(o, add(mul(g, .355), [0, .07, 0])), add(o, add(mul(h, .355), [0, .48, 0]))], .007, 4, GLOW); } stands(more, [x, .54, z], FIT[more] * 1.1);
  } else if (what === 'arch') {
    for (const e of [1, -1]) { box(e * .42, .50, 0, .115, .50, .135, O(k), .02); box(e * .42, .04, 0, .13, .04, .15, M(k + 1), 0); for (const g of [1, -1]) b.lathe([[.085, 0], [.085, .010], [.07, .014], [.07, .014, MED(k + 2)], [0, .014]], 18, M(k), { c: at(e * .42, .62, g * .135), Y: mul(F, g), X: mul(A, g) }); }
    box(0, 1.03, 0, .57, .06, .16, B(k + 3), .015); box(0, 1.12, 0, .50, .03, .14, M(k + 1), 0); for (let i = -2; i <= 2; i++) put('ball', at(i * .21, 1.19 + (i ? 0 : .02), 0), X, UP, ZZ, i ? .045 : .065, i ? { seed: 70 } : { house: 3 }); b.tube(Array.from({ length: 17 }, (_, i) => { const t = i / 16 * Math.PI; return at(Math.cos(t) * .29, .68 + Math.sin(t) * .28, 0); }), .018, 6, GLOW);
  }
}
/* half of the cube: a floor and the lower half of the four walls. The other half is the same turned over */
function shell(kit, k) {
  const q = kit(1210 + k), { B: b, put } = q, H = HALF, n = 7, w = H * 2 / n;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const x = -H + i * w, z = -H + j * w, edge = !i || !j || i === n - 1 || j === n - 1; b.quad([x, 0, z], [x, 0, z + w], [x + w, 0, z + w], [x + w, 0, z], edge ? O(5 + k) : (i + j) % 2 ? O(1 + k * 3) : B(2 + k * 3), [[0, 0], [0, 1], [1, 1], [1, 0]]); }
  b.lathe([[1.72, .002], [1.70, .006]], 64, M(4)); b.lathe([[1.70, .006], [1.42, .006]], 64, B(8 + k), { tu: 40, tv: 4 }); b.lathe([[1.42, .006], [1.40, .007]], 64, M(4)); b.lathe([[1.40, .006], [.94, .006]], 64, O(9 + k), { tu: 24, tv: 4 }); b.lathe([[.94, .006], [.93, .007]], 64, M(4));
  for (let e = 0; e < 4; e++) {
    const f = ring(e * Q), u = cross(UP, f), at = (a, y, d = 0) => add(add(mul(f, -H + d), mul(u, a)), [0, y, 0]), pan = (y0, y1, m, T, d = 0) => b.quad(at(-H, y0, d), at(H, y0, d), at(H, y1, d), at(-H, y1, d), m, [[-H, y0], [H, y0], [H, y1], [-H, y1]].map(v => [v[0] * T + .5, v[1] * T]));
    pan(0, .14, B(20), 5, .01); pan(.14, 1.62, O(21 + (e + k) % 4), 1.25); pan(1.62, 1.78, B(26), 4, .01); pan(1.78, H, O(27 + (e + k) % 3), .9); for (const y of [.14, 1.62, 1.78]) b.tube([at(-H, y, .012), at(H, y, .012)], .014, 6, M(30));
    /* round pictures and lamps along the wall, above the furniture */
    for (const [i, a] of [-1.9, -.65, .65, 1.9].entries()) { b.lathe([[.30, 0], [.30, .03], [.24, .045], [.24, .045, MED(31 + (i + e * 2 + k) % 11)], [0, .045]], 28, M(31), { c: at(a, 2.14, 0), Y: f, X: u }); }
    for (const a of [-2.5, -1.27, 0, 1.27, 2.5]) { put('ball', at(a, 1.90, .10), X, UP, ZZ, .065, { house: 3 }); b.tube([at(a, 1.78, .01), at(a, 1.84, .10)], .012, 5, M(33)); }
    /* a gold bar along the edge and in the corner */
    b.box(at(0, .02, .02), mul(u, H), [0, .02, 0], mul(f, .02), M(34), 0); b.tube([at(-H + .03, 0, .03), at(-H + .03, H, .03)], .045, 8, M(35), { tu: 1 }); for (const y of [.75, 1.70, 2.5]) b.sphere(at(-H + .06, y, .06), .075, 8, 12, P(36));
  } return q.done(true);
}
/* the golden star in the middle, on round steps */
function middle(kit, k) {
  const q = kit(1220 + k), { B: b, put } = q; b.lathe([[.84, 0], [.84, .10], [.62, .10], [.62, .20], [.42, .20], [.42, .30], [.16, .34], [.09, .55], [0, .55]], 40, O(1 + k), { tu: 12, tv: 3 }); for (const [r, y] of [[.80, .10], [.60, .20], [.40, .30]]) b.tube(Array.from({ length: 40 }, (_, i) => add(mul(ring(i / 40 * TAU), r), [0, y, 0])), .014, 5, M(2), { closed: true, tu: 1 });
  b.tube([[0, .5, 0], [0, 2.25, 0]], .018, 6, M(3), { tu: 1 }); put('cstar' + k % 2, [0, 1.06, 0], X, ZZ, DOWN, .40, { seed: 11, spin: .16 }); put('cstar' + (k + 1) % 2, [0, 1.82, 0], X, ZZ, DOWN, .34, { seed: 12, spin: -.13 }); for (const y of [.60, 1.45, 2.26]) put('ball', [0, y, 0], X, UP, ZZ, .075, { house: 3 }); return q.done(true, true);
}
function fill(kit, k) {
  const q = kit(1230 + k), { R, put, round, who } = q; ROOMS[k].forEach((t, i) => thing(q, t, i));
  /* people and animals, round and round between the star and the toys */
  const walk = r => { const n = Math.round(TAU * r / RUN); return { n, path: Array.from({ length: n + 3 }, (_, i) => mul(ring((i - 1) / n * TAU), r)) }; }; for (const [r, d, m] of [[LANE, 1, SMALL ? 3 : 5], [LANE + .32, -1, SMALL ? 3 : 5]]) { const l = walk(r); for (let i = 0; i < m; i++) round('stand', l, (i + R.f(.2, .8)) / m * l.n, d); }
  for (let i = 0; i < 5; i++) { const a = (i + .3) / 5 * TAU, f = ring(a); who(['stand', 'point', 'sit', 'stand', 'point'][i], add(mul(f, .73), [0, .10, 0]), f, i % 2 ? { wave: 1 } : { idle: 1 }); }
  for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) put(['agave', 'shroomtown', 'lollipop', 'tree'][(k + (x > 0) + 2 * (z > 0)) % 4], [x * 2.62, 0, z * 2.62], X, UP, ZZ, .13, { tile: 1 }); return q.done(true, true);
}
/* the middle of the four walls: a great star turning in a round frame */
function belt(kit) {
  const q = kit(1240), { B: b, put } = q; for (let e = 0; e < 4; e++) { const f = ring(e * Q), u = cross(UP, f), c = add(mul(f, -HALF), [0, MID, 0]); b.lathe([[.42, 0], [.42, .05], [.34, .08], [.34, .03], [.34, .03, e % 2 ? O(3) : D(60)], [0, .03]], 40, M(1), { c, Y: f, X: u, tu: 20 }); put('cstar' + e % 2, add(c, mul(f, .07)), u, f, cross(u, f), .32, { seed: 20 + e, spin: e % 2 ? .1 : -.1 }); b.box(add(c, mul(f, .012)), mul(u, HALF), [0, .035, 0], mul(f, .012), M(5), 0); } return q.done(true);
}
export class CubeRoom {
  constructor(hash) { this.hash = hash; }
  extra() { return { cstar0: whole(pattern(8, 3, 2, false)), cstar1: whole(pattern(12, 5, 4, false)) }; }
  parts(kit) { return { shell: [0, 1, 2].map(k => shell(kit, k)), star: [0, 1].map(k => middle(kit, k)), fill: [0, 1, 2].map(k => fill(kit, k)), belt: belt(kit) }; }
  /* which room it is, and how it is turned: on the floor, and on the ceiling */
  pick(seed, half) { const h = (a, n) => Math.floor(this.hash(seed + 51, a, 0) * n) % n, k = h(1, 3); return half ? { k: (k + 1 + h(2, 2)) % 3, turn: h(3, 4) } : { k, turn: h(4, 4) }; }
  axes(turn, half) { const c = [1, 0, -1, 0][turn], s = [0, 1, 0, -1][turn], x = [c, 0, -s], f = [s, 0, c]; return half ? [x, DOWN, mul(f, -1)] : [x, UP, f]; }
  scene(o) {
    const { seed, at, sea, t } = o, g = gather(o, 7), tint = 5 + Math.floor(this.hash(seed + 52, 0, 0) * 900);
    for (const half of [0, 1]) { const { k, turn } = this.pick(seed, half), A = this.axes(turn, half), p = [-at[0], half ? HIGH : 0, -at[2]], c = [p[0], half ? HIGH - 1 : 1, p[2]], x = { tint: tint + half * 7, inv: unseat(A, p) }; g.put(this.W.shell[k], seat(A, p), c, 4.6, { ...x, sun: false }); g.put(this.W.fill[k], seat(A, p), c, 4.1, { ...x, sun: !half, dist: .3 }); g.put(this.W.star[k % 2], seat(A, p), c, 1.6, { ...x, tint: 3, sun: !half }); }
    const p = [-at[0], 0, -at[2]]; g.put(this.W.belt, seat([X, UP, ZZ], p), [p[0], MID, p[2]], 4.1, { tint, sun: false });
    if (sea) for (const u of [-1, 1]) sea.jelly((W, m, v, r, s, c) => { m[12] += p[0] + u * 1.5; m[13] += MID; m[14] += p[2] + u; g.put(W, m, add(v, [p[0] + u * 1.5, MID, p[2] + u]), r, { scale: s, tint: c, sun: false }); }, [0, 0, 0], .32, t, tint + u);
    return { items: g.list(), bend: [0, 0], at: [at[0], at[2]], near: .03, far: 30, fog: [9, 30, .35, 0], shadow: [-at[0], .8, -at[2], 4.3], light: [.34, .88, .33] };
  }
  /* how far it is to the furniture of one half, measured from its own floor */
  toys(seed, p, half) {
    const { k, turn } = this.pick(seed, half), A = this.axes(turn, half), v = [p[0], half ? p[1] - HIGH : p[1], p[2]], q = A.map(a => a[0] * v[0] + a[1] * v[1] + a[2] * v[2]); let d = 9; const r = Math.hypot(q[0], q[2]);
    d = Math.min(d, Math.max(r - .86, q[1] - .36), Math.max(r - .44, q[1] - 2.36)); for (const [what, x, z, a] of ROOMS[k]) { const u = q[0] - x, w = q[2] - z; if (u * u + w * w > 4) continue; const c = Math.cos(a), s = Math.sin(a), e = [u * c - w * s, q[1], u * s + w * c]; for (const b of SOLID[what]) d = Math.min(d, inBox(e, b)); } return d;
  }
  clear(seed, p) { return Math.min(HALF - .05 - Math.abs(p[0]), HALF - .05 - Math.abs(p[2]), this.toys(seed, p, 0), p[1] > MID ? this.toys(seed, p, 1) : 9); }
  floor() { return 0; } top() { return HIGH - .10; } get eye() { return .25; } pace() { return 1; }
  /* round the room, up and down, looking across it */
  tour(s, seed) { const a = s / GLIDE + seed, p = [Math.sin(a) * GLIDE, MID - .55 + .55 * Math.sin(s * .19), Math.cos(a) * GLIDE], in1 = .62 + .35 * Math.sin(s * .13); return { p, yaw: a + Q + in1, pitch: clamp((1.6 - p[1]) * .30, -.5, .3) + .10 * Math.sin(s * .17), bank: .05, pace: .7 }; }
}
