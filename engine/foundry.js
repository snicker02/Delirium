/* foundry.js — a works of fire without end. A walkway runs between two rows of furnaces: blast furnaces, bottle kilns, and
   some with a face, that eat what they are fed. On one side a channel of liquid iron runs along with it, on the other a belt
   carries glowing bars away. Overhead go ladles, and behind stand the chimneys, each with its flame. The flames themselves
   are drawn by flames.js; the light they and the iron throw on everything is worked out in render.js (uForge). */
import { add, mul, cross, mix, rng } from './vec.js?v=2.59.0';
import { Builder, Z, zone } from './build.js?v=2.59.0';
import { ODDITIES } from './critters.js?v=2.59.0';
import { UP, X, ZZ, TAU, seat, unseat } from './place.js?v=2.59.0';
import { Way, SMALL, ring, turned, lane, steps, dark } from './ways.js?v=2.59.0';
const FL = 9, LOW = -1.15, PLINTH = .5, SIDE = 2.95, MOUTH = 1.95, RUNS = -1.34, BELT = 1.32, GAP = .75, BEAM = 4.0, SIZE = 1.12;
const HOT = k => zone(17, k), O = k => zone(Z.ORN, k), P = k => zone(Z.PLAIN, k), M = k => zone(Z.METAL, k), B = k => zone(Z.BAND, k), D = k => zone(Z.MEDAL, k), K = k => zone(Z.DARK, k);
/* every one of them stands on y = 0 and opens toward +z */
function furnaces() {
  const T = {}, make = f => { const b = new Builder(); f(b); return b.done(); }, F = [0, 0, 1];
  const rivets = (b, r, y, n, s = .035) => { for (let i = 0; i < n; i++) b.sphere(add(mul(ring(i / n * TAU), r), [0, y, 0]), s, 4, 6, M(5)); };
  /* the door: a frame, and the glow in it */
  const door = (b, z, w, h, y = .16) => { dark(b, [0, y - .06, z - .03], F, w * 1.34, h * 1.12, M(20)); dark(b, [0, y, z + .02], F, w * 1.14, h * 1.04, B(21)); dark(b, [0, y, z + .06], F, w, h, HOT(1)); b.box([0, y - .06, z + .10], [w * 1.5, 0, 0], [0, .05, 0], [0, 0, .16], M(22), .015); };
  T.fblast = make(b => {
    b.lathe([[1.16, 0], [1.16, .14], [1.02, .18]], 28, M(1)); b.lathe([[1.02, .18], [.98, 1.18]], 28, O(1), { tu: 7, tv: 1.4 }); b.lathe([[.98, 1.18], [1.10, 1.22], [1.10, 1.34], [1.0, 1.38]], 28, M(2)); rivets(b, 1.10, 1.28, 22);
    b.lathe([[1.0, 1.38], [1.20, 2.0]], 28, B(2), { tu: 16, tv: 2.4 }); b.lathe([[1.20, 2.0], [1.27, 2.05], [1.27, 2.15], [1.18, 2.2]], 28, M(3)); rivets(b, 1.27, 2.10, 26); b.lathe([[1.18, 2.2], [.96, 3.0]], 28, O(3), { tu: 8, tv: 1.3 }); b.lathe([[.96, 3.0], [1.02, 3.04], [1.02, 3.12], [.93, 3.15]], 28, M(4)); b.lathe([[.93, 3.15], [.72, 4.0]], 28, B(4), { tu: 14, tv: 2 }); b.lathe([[.72, 4.0], [.98, 4.12], [.98, 4.26], [.60, 4.30]], 28, M(3)); b.lathe([[.60, 4.30], [.50, 4.62], [.62, 4.72], [.50, 4.72], [.50, 4.60]], 24, O(5), { tu: 6, tv: 1 }); b.lathe([[.50, 4.62], [0, 4.62]], 20, HOT(2));
    { const n = 40, C = Array.from({ length: n }, (_, i) => { const d = ring(i / n * TAU); return [d[0] * 1.46, 1.78, d[2] * 1.46]; }); b.tube(C, .10, 9, B(6), { closed: true, tu: 3 }); } for (let i = 0; i < 9; i++) { const d = ring((i + .5) / 9 * TAU + Math.PI / 2 + TAU / 18 - TAU / 18); if (d[2] > .85) continue; b.tube([add(mul(d, 1.46), [0, 1.72, 0]), add(mul(d, 1.42), [0, 1.30, 0]), add(mul(d, 1.22), [0, .92, 0]), add(mul(d, .96), [0, .80, 0])], .055, 7, M(6), { tu: 1 }); }
    door(b, .99, .40, .92); for (const s of [1, -1]) b.lathe([[.17, 0], [.17, .05], [.13, .07], [.13, .07, D(24)], [0, .07]], 16, M(9), { c: [s * .74, .74, .70], Y: [s * .72, 0, .69], X: [.69, 0, -s * .72] });
  });
  T.fkiln = make(b => {
    const r = u => 1.12 * (1 - .10 * u) * Math.cos(Math.max(0, u - .28) * 1.62) + .26 * u * u; b.lathe([[1.22, 0], [1.22, .12], [1.12, .16]], 28, M(1)); b.turn(u => [r(u) , .14 + u * 3.5], 22, 30, O(1), { tu: 8, tv: 5 }); for (const u of [.20, .40, .58, .76]) { const R1 = r(u), y = .14 + u * 3.5; b.lathe([[R1, y - .05], [R1 + .06, y - .02], [R1 + .06, y + .05], [R1 - .01, y + .08]], 28, M(2)); rivets(b, R1 + .06, y + .015, 18, .026); }
    const t = r(1); b.lathe([[t, 3.62], [t + .14, 3.70], [t + .14, 3.84], [t - .05, 3.84], [t - .05, 3.70]], 22, B(3), { tu: 14, tv: 2 }); b.lathe([[t - .04, 3.72], [0, 3.72]], 18, HOT(3)); door(b, 1.10, .38, .84);
    for (let i = 1; i < 8; i++) { const d = ring(Math.PI / 2 + i / 8 * TAU); dark(b, add(mul(d, 1.11), [0, .30, 0]), d, .15, .34, i % 2 ? HOT(4) : K(60 + i)); } for (let i = 0; i < 6; i++) { const d = ring((i + .5) / 6 * TAU), R1 = r(.5); b.lathe([[.15, 0], [.15, .04], [.11, .06], [.11, .06, HOT(5)], [0, .06]], 12, M(8), { c: add(mul(d, R1 - .02), [0, .14 + .49 * 3.5, 0]), Y: d, X: cross(UP, d) }); }
  });
  /* the one with a face */
  T.fface = make(b => {
    b.box([0, .10, 0], [1.25, 0, 0], [0, .10, 0], [0, 0, 1.10], M(1), .03); b.box([0, 1.35, -.10], [1.05, 0, 0], [0, 1.18, 0], [0, 0, .92], O(1), .06); b.box([0, 2.62, -.10], [1.16, 0, 0], [0, .11, 0], [0, 0, 1.02], M(3), .03); b.box([0, 3.02, -.14], [.82, 0, 0], [0, .32, 0], [0, 0, .74], B(4), .05); b.lathe([[.66, 3.34], [.74, 3.42], [.74, 3.54], [.44, 3.60], [.38, 4.2], [.50, 4.3], [.38, 4.3], [.38, 4.2]], 22, O(5), { c: [0, 0, -.14], tu: 8, tv: 1.6 }); b.lathe([[.38, 4.2], [0, 4.2]], 16, HOT(2), { c: [0, 0, -.14] });
    /* a wide mouth with teeth above and below, cheeks, a nose and heavy brows; the eyes are put in where it stands */
    b.box([0, .80, .86], [.86, 0, 0], [0, .52, 0], [0, 0, .06], M(6), .03); b.box([0, .80, .91], [.72, 0, 0], [0, .40, 0], [0, 0, .035], HOT(1), 0); for (let i = 0; i < 7; i++) { const x = (i - 3) * .205; for (const s of [1, -1]) b.lathe([[.085, 0], [.075, .12], [0, .26]], 8, zone(Z.BONE, 7), { c: [x + (s < 0 ? .1 : 0) * (i < 6 ? 1 : -60), .80 + s * .41, .95], Y: [0, -s, .12], X }); }
    b.box([0, .26, .98], [.92, 0, 0], [0, .06, 0], [0, 0, .20], M(8), .02); b.box([0, 1.55, .92], [.13, 0, 0], [0, .24, -.06], [0, .05, .13], B(9), .03); for (const s of [1, -1]) { b.box([s * .46, 2.22, .88], [.34, s * -.13, 0], [s * .03, .08, 0], [0, 0, .17], M(10), .02); b.lathe([[.31, 0], [.31, .07], [.25, .10]], 24, M(11), { c: [s * .46, 1.86, .80], Y: F, X }); b.lathe([[.20, 0], [.20, .05], [.15, .07], [.15, .07, D(26)], [0, .07]], 18, M(9), { c: [s * .80, 1.44, .81], Y: F, X }); const H = []; for (let i = 0; i <= 14; i++) { const u = i / 14; H.push([s * (1.0 + .62 * Math.sin(u * 2.3)), 2.3 + 1.25 * u, -.1 + .30 * u]); } b.tube(H, u => .19 * (1 - u) + .02, 10, B(12), { tu: 3, caps: true }); rivetsOn(b, s); }
    function rivetsOn(b, s) { for (let i = 0; i < 7; i++) b.sphere([s * .97, .42 + i * .31, .84], .04, 4, 6, M(5)); }
  });
  T.fstack = make(b => { b.lathe([[.62, 0], [.62, .5], [.72, .56], [.72, .66], [.46, .72]], 20, O(1), { tu: 5, tv: 1.4 }); const y = [.72, 1.7, 2.7, 3.7, 4.7], r = v => .46 - .032 * v; for (let i = 0; i < 4; i++) { b.lathe([[r(y[i]), y[i]], [r(y[i + 1]), y[i + 1]]], 20, i % 2 ? O(3 + i) : B(3 + i), { tu: 6, tv: 1.5 }); b.lathe([[r(y[i + 1]), y[i + 1] - .05], [r(y[i + 1]) + .06, y[i + 1] - .02], [r(y[i + 1]) + .06, y[i + 1] + .05], [r(y[i + 1]) - .01, y[i + 1] + .08]], 20, M(2)); } b.lathe([[.31, 4.75], [.45, 4.9], [.45, 5.04], [.30, 5.04], [.30, 4.92]], 20, M(7)); b.lathe([[.30, 4.93], [0, 4.93]], 14, HOT(6)); });
  /* a ladle, hanging from the point 0, 0, 0 */
  T.fladle = make(b => { b.lathe([[0, -1.30], [.30, -1.30], [.36, -1.22], [.44, -.72]], 24, O(1), { tu: 5, tv: 1.6 }); b.lathe([[.44, -.72], [.50, -.69], [.50, -.60], [.45, -.58], [.40, -.58], [.40, -.66]], 24, M(2)); b.lathe([[.40, -.65], [0, -.65]], 20, HOT(1)); b.lathe([[.39, -1.02], [.44, -1.0], [.44, -.93], [.41, -.91]], 24, M(3)); for (const s of [1, -1]) { b.sphere([s * .50, -.80, 0], .07, 6, 8, M(4)); b.tube([[s * .50, -.80, 0], [s * .50, -.35, 0], [s * .34, -.08, 0], [0, 0, 0]], .030, 6, M(4), { tu: 1 }); } b.sphere([0, .02, 0], .07, 6, 8, M(5)); for (let i = 0; i < 14; i++) b.sphere(add(mul(ring(i / 14 * TAU), .50), [0, -.645, 0]), .022, 4, 5, M(5)); });
  return T;
}
export class Foundry extends Way {
  get L() { return FL; } get tall() { return 7; } get wide() { return 9.4; } get near() { return [1, 2]; } get fog() { return [6.5, 19, .96, 0]; } get sway() { return .10; } get ahead() { return 2.2; }
  road(z) { const a = z / FL * TAU; return .20 * Math.sin(a) + .07 * Math.sin(a * 2 + 1); }
  extra() { return furnaces(); }
  parts(kit) { return { base: [0, 1, 2].map(k => this.piece(kit, k)), ladle: this.ladle(kit), hammer: this.hammer(kit), bars: this.bars(kit) }; }
  ladle(kit) { const q = kit(921), { put } = q; put('fladle', [0, 0, 0], X, UP, ZZ, 1, { tile: 1 }); for (let i = 0; i < 6; i++) put('link', [0, .08 + i * .075, 0], i % 2 ? X : ZZ, UP, i % 2 ? ZZ : mul(X, -1), .036, { seed: 5 }); put('cube', [0, .60, 0], X, UP, ZZ, [.20, .07, .17], { tile: 1 }); q.fire([0, -.70, 0], .30, .42); return q.done(true); }
  hammer(kit) { const q = kit(922), { put, who } = q; put('cube', [0, .20, 0], X, UP, ZZ, [.24, .20, .24], { tile: 1 }); put('flange', [0, .40, 0], X, UP, ZZ, .26, { tile: 1 }); put('rodm', [0, 1.1, 0], X, UP, ZZ, [.07, .75, .07], { tile: 1 }); put('medal', [-.245, .2, 0], ZZ, [-1, 0, 0], UP, .15, { tile: 1 }); who('sit', [-.12, .44, .16], [-1, 0, 0]); return q.done(true); }
  bars(kit) { const q = kit(923), { B: b } = q; for (let z = GAP / 2; z < FL; z += GAP) b.box([BELT, -.36, z], [.17, 0, 0], [0, .055, 0], [0, 0, .24], HOT(7), .02); return q.done(true); }
  piece(kit, k) {
    const q = kit(900 + k), { R, B: b, put, who, zk, fire } = q, W = this, L = FL, line = (x, y, r, z, n = 6) => b.tube([[x, y, 0], [x, y, L]], r, n, z, { tu: 1 });
    /* the walkway, on pillars, with a rail on both sides */
    { const n = 48, bands = [[-.32, .32, O(zk()), 1, 1.7], [.32, .43, B(60), 1, 5], [-.43, -.32, B(60), 1, 5]]; for (const [a, c, z, across, along] of bands) b.grid(n, 1, (u, v) => { const zz = u * L, s = W.slope(zz), e = 1 / Math.hypot(1, s), o = v ? a : c; return { p: [W.road(zz) + o * e, 0, zz - o * e * s], n: UP, uv: [u * Math.round(L * along), (v ? 0 : 1) * across] }; }, z);
      for (const s of [1, -1]) { b.grid(n, 1, (u, v) => { const p = lane(W, u * L, s * .43, s > 0 === v > .5 ? 0 : -.11); return { p, n: [s, 0, 0], uv: [u * 48, s > 0 === v > .5 ? .5 : 0] }; }, B(61)); b.tube(Array.from({ length: n + 1 }, (_, i) => lane(W, i / n * L, s * .41, .14)), .011, 6, M(41), { tu: 1 }); }
      b.grid(n, 1, (u, v) => ({ p: lane(W, u * L, v ? .43 : -.43, -.11), n: [0, -1, 0], uv: [u * 14, v] }), O(zk()));
      for (let i = 0; i < 24; i++) for (const s of [1, -1]) { const p = lane(W, (i + .5) / 24 * L, s * .41, .07); put('rodm', p, X, UP, ZZ, [.007, .07, .007], { seed: 3 }); if (i % 4 === 1) put('ball', add(p, [0, .09, 0]), X, UP, ZZ, .024, { house: 3 }); if (i % 6 === 3) put('column', add(p, [-s * .12, LOW - .07, 0]), X, UP, ZZ, [.05, (-LOW - .11) / 3.96, .05], { tile: 1, seed: 4 }); } }
    /* the floor of the hall */
    b.quad([-8, LOW, 0], [-8, LOW, L], [8, LOW, L], [8, LOW, 0], O(62), [[0, 0], [0, 14], [25, 14], [25, 0]]);
    /* the channel of iron, and the belt */
    { const x = RUNS, w = .34, y = -.60; b.quad([x - w, y, 0], [x - w, y, L], [x + w, y, L], [x + w, y, 0], HOT(0), [[0, 0], [0, L], [w * 2, L], [w * 2, 0]]); for (const s of [1, -1]) { b.box([x + s * (w + .07), (LOW - .46) / 2, L / 2], [.07, 0, 0], [0, (-.46 - LOW) / 2, 0], [0, 0, L / 2], B(63), 0); line(x + s * (w + .07), -.46, .075, M(64), 8); }
      for (const s of [1, -1]) line(BELT + s * .34, -.42, .035, M(65)); b.quad([BELT - .32, -.42, 0], [BELT - .32, -.42, L], [BELT + .32, -.42, L], [BELT + .32, -.42, 0], B(66), [[0, 0], [30, 0], [30, 1], [0, 1]]); for (let i = 0; i < 12; i++) { const z = (i + .5) / 12 * L; for (const s of [1, -1]) put('gear12', [BELT + s * .36, -.52, z], UP, X, ZZ, .11, { spin: -.9, seed: 6 }); if (i % 2) for (const s of [1, -1]) put('cube', [BELT + s * .30, (LOW - .5) / 2, z], X, UP, ZZ, [.035, (-.5 - LOW) / 2, .05], { tile: 1, seed: 7 }); } }
    /* the furnaces along the way */
    const kinds = [['fblast', 'fface', 'fkiln', 'fblast'], ['fface', 'fblast', 'fkiln', 'fface'], ['fkiln', 'fkiln', 'fblast', 'fface']][k]; let n = 0;
    for (const z of [2.25, 6.75]) for (const s of [-1, 1]) {
      const id = kinds[n++], f = [-s, 0, 0], side = cross(UP, f), y = LOW + PLINTH, at = (x, h, d) => add(add([s * SIDE, y, z], mul(side, x * SIZE)), add([0, h * SIZE, 0], mul(f, d * SIZE))); b.box([s * SIDE, LOW + PLINTH / 2, z], [1.42, 0, 0], [0, PLINTH / 2, 0], [0, 0, 1.55], O(70), .03); put(id, [s * SIDE, y, z], side, UP, f, SIZE, { tile: 1 });
      if (id === 'fface') { for (const e of [1, -1]) put('eyeball', at(e * .46, 1.86, .86), side, f, cross(side, f), .235 * SIZE, { tile: 1 }); for (const x of [-.45, 0, .45]) fire(at(x, .42, 1.14), .32, .78); fire(at(0, 4.2, -.14), .42, 1.25); } else { fire(at(0, .13, 1.27), .50, id === 'fkiln' ? 1.0 : 1.12); fire(at(0, id === 'fkiln' ? 3.72 : 4.6, 0), id === 'fkiln' ? .32 : .52, id === 'fkiln' ? 1.0 : 1.35); }
      if (s < 0) { const w = .15, x0 = -SIDE + 1.12 * SIZE, x1 = RUNS - .38; b.quad([x0, y + .15, z - w], [x0, y + .15, z + w], [x1, -.46, z + w], [x1, -.46, z - w], HOT(8), [[0, 0], [w * 2, 0], [w * 2, .6], [0, .6]]); }
      /* those who feed it, and what lies about */
      const g = PLINTH + LOW + .003; for (const e of [1, -1]) { who(e > 0 ? 'point' : R.pick(['stand', 'rest']), [s * (SIDE - 1.27), g, z + e * 1.08], norm2([s, 0, -e * .9]), e > 0 ? { wave: 1 } : { idle: 1 }); put(R.pick(ODDITIES), [s * (SIDE - 1.2), g, z + e * 1.38], cross(UP, f), UP, f, .10, { tile: 1 }); } for (let i = 0; i < 9; i++) put(i % 3 ? 'block' : 'drum', [s * (SIDE - 1.2 + R.f(-.1, .2)), g + .04 + (i % 4 === 0 ? .08 : 0), z + (R.ok(.5) ? 1 : -1) * R.f(.72, .92)], ...turned(R() * TAU), .045);
    }
    function norm2(v) { const l = Math.hypot(...v); return v.map(x => x / l); }
    /* gates of iron across the way; the ladles run along them */
    for (const z of [0, 4.5]) { for (const y of [BEAM, BEAM + .42]) put('cube', [0, y, z], X, UP, ZZ, [4.3, .05, .09], { tile: 2, seed: 12 }); for (let i = -7; i <= 7; i++) put('rodm', [i * .56, BEAM + .21, z], norm2([1, i % 2 ? .8 : -.8, 0]), norm2([i % 2 ? -.8 : .8, 1, 0]), ZZ, [.022, .28, .022], { seed: 13 }); for (const s of [1, -1]) { put('column', [s * 1.86, LOW, z], X, UP, ZZ, [.10, (BEAM - LOW) / 3.96, .10], { tile: 1, seed: 14 }); put('medal', [s * 1.86, BEAM + .2, z - .1], X, [0, 0, -1], UP, .24, { tile: 1 }); put('gear20', [s * .95, BEAM + .22, z - .11], X, [0, 0, -1], UP, .22, { spin: s * .5, tile: 1 }); who('sit', [s * 1.35, BEAM + .475, z - .06], [0, 0, -1]); put('rodm', [s * 1.52, BEAM - .35, z], X, UP, ZZ, [.008, .35, .008]); put('lantern', [s * 1.52, BEAM - .68, z], X, UP, ZZ, .12, { house: 3 }); } }
    /* the great wheel on the left, the anvil on the right */
    put('gear20', [-2.75, .35, 4.5], UP, X, ZZ, [1.12, .16, 1.12], { spin: .45, tile: 2 }); put('gear12', [-2.62, .35, 4.5], UP, X, ZZ, [.42, .2, .42], { spin: .45, tile: 1 }); put('rodm', [-3.4, .35, 4.5], UP, X, ZZ, [.09, .9, .09]); put('gear20', [-2.75, 1.95, 3.9], UP, X, ZZ, [.62, .14, .62], { spin: -.81, tile: 1 });
    b.box([2.45, LOW + .28, 4.5], [.42, 0, 0], [0, .28, 0], [0, 0, .46], O(72), .04); b.box([2.45, LOW + .60, 4.5], [.30, 0, 0], [0, .05, 0], [0, 0, .34], M(73), .015); b.box([2.45, LOW + .69, 4.5], [.13, 0, 0], [0, .05, 0], [0, 0, .20], HOT(9), .015); for (const s of [1, -1]) put('column', [2.62, LOW, 4.5 + s * .55], X, UP, ZZ, [.07, 3.0 / 3.96, .07], { tile: 1 }); put('cube', [2.62, 1.9, 4.5], X, UP, ZZ, [.26, .12, .72], { tile: 1 }); put('drum', [2.45, 2.15, 4.5], X, UP, ZZ, [.24, .34, .24], { tile: 1 }); fire([2.45, LOW + .72, 4.5], .20, .34);
    /* pipes along the hall and up from every furnace */
    for (const s of [1, -1]) { line(s * 2.15, 3.05, .13, B(74), 10); line(s * 2.5, 2.72, .07, M(75), 8); for (let i = 0; i < 6; i++) put('flange', [s * 2.15, 3.05, (i + .5) * 1.5], X, ZZ, mul(UP, -1), .19, { tile: 1, seed: 16 }); }
    /* behind: chimneys and more kilns, further and higher */
    for (const s of [1, -1]) { const S1 = [[4.75, .15, 1], [5.2, 3.3, 1.22], [4.9, 5.55, .92], [6.6, 1.5, 1.45], [6.5, 6.9, 1.3]]; S1.forEach(([x, z, h], i) => { if (SMALL && i === 2) return; h *= 1 + .12 * ((k + i) % 3 - 1); const o = turned(R() * TAU), w = .82 + .12 * h; put('fstack', [s * x, LOW, z], ...o, [w, h, w], { tile: 1 }); fire([s * x, LOW + 4.95 * h, z], .30 * w, 1.05 + .3 * ((k + i) % 2)); }); for (const [x, z] of [[6.0, 4.9], [5.3, 8.1]]) { put('fkiln', [s * x, LOW, z], ...turned(s < 0 ? Math.PI / 2 : -Math.PI / 2), .95, { tile: 1 }); fire([s * x, LOW + 3.6, z], .28, .9); fire([s * (x - 1.12), LOW + .14, z], .34, .66); } }
    /* people on the walkway, and animals */
    const { pet } = q, walk = [.16, -.16].map(o => steps(W, .2, L - .2, o, .002)); for (let i = 0; i < 7; i++) { const l = walk[i % 2], at = Math.min(l.length - 2, Math.floor((i + R()) / 7 * l.length)), d = R.ok(.5) ? 1 : -1; who('stand', l[at], [0, 0, d], { path: l, at, dir: d }); } for (let i = 0; i < 2; i++) { const l = steps(W, .1, L - .1, 0, .002), at = Math.floor((i + .4) / 2 * l.length); pet(R.pick(['cat', 'beetle', 'snail', 'frog']), l[at], [0, 0, 1], { path: l, at, dir: 1 }, null, .9); }
    return q.done(true);
  }
  /* what moves: a ladle on every second gate, the hammers, the bars on the belt */
  more(g, o, j, p, m, h) {
    const t = o.t, tint = 5 + Math.floor(h * 900), put = (W, q, r, A = [X, UP, ZZ], k = 0) => { const c = add(p, q); g.put(W, seat(A, c), c, r, { tint: tint + k, inv: unseat(A, c) }); };
    [0, 4.5].forEach((z, i) => { const a = t * .30 + h * 9 + i * 2.6, sw = .07 * Math.sin(t * 1.1 + i + j), x = 1.05 * Math.sin(a), c = Math.cos(sw), s = Math.sin(sw); put(this.W.ladle, [x, BEAM - .62, z + (i ? .0 : .0)], 1.3, [[c, s, 0], [-s, c, 0], ZZ], i); });
    const u = (t * .32 + h) % 1, drop = u < .72 ? .5 - .5 * Math.cos(Math.PI * u / .72) : 1 - (x => x * x)((u - .72) / .28); put(this.W.hammer, [2.45, LOW + .75 + .85 * drop, 4.5], 1.4, undefined, 3);
    const s = (t * .30) % GAP; g.put(this.W.bars, seat([X, UP, ZZ], add(p, [0, 0, s])), add(m, [0, -2, 0]), 5.2, { dist: Math.max(.03, Math.abs(p[2] + FL / 2) - FL / 2), tint: 7 });
  }
  scene(o) { const s = super.scene(o); s.forge = [FL / 2, MOUTH, RUNS, 1]; return s; }
  lit(at) { return [this.road(at[2] + 15) - at[0], 1.0, 15.5, 6.5, .55]; }
  clear(seed, p) { const x = Math.abs(p[0]), off = Math.abs(p[0] - this.road(p[2])); return Math.min(1.66 - x, 1.98 - p[1], Math.max(.37 - off, p[1] - .20)); }
  top() { return 1.9; }
  high(s, seed) { return .48 + .95 * smooth3(.5 + .5 * Math.sin(s * .16 + seed)); } tip(s, h) { return .13 - .10 * h; }
}
const smooth3 = v => v * v * (3 - 2 * v);
