/* canvas.js — inside a painting: circles, triangles, lines and chessboards that float over a painted ground and keep time with the
   music. The low notes swell the circles, the voice rocks the lines, the high notes make the dots jump. Without a song they sway.
   Everything has flat paint, which comes from the palette. One length of it fits onto itself, in three versions. */
import { add, sub, mul, cross, clamp, mix, norm, rng } from './vec.js?v=2.48.0';
import { Builder, Z, zone } from './build.js?v=2.48.0';
import { WALKERS } from './critters.js?v=2.48.0';
import { UP, X, ZZ, TAU, seat } from './place.js?v=2.48.0';
import { Way, SMALL, whole, lane, steps } from './ways.js?v=2.48.0';

const LONG = 10.5, HW = .52, FAR = 11, ARCH = LONG * .5, BIG = 2.3;
/* paint: 0 to 15 are different colors next to each other, and which ones they are differs from thing to thing. Then black, the ground and white */
const C = k => zone(Z.PLAIN, 61456 + k), INK = C(16), GROUND = C(17), WHITE = C(18), WASH = k => C(20 + k);
const N = n => Math.max(8, Math.round(n * (SMALL ? .6 : 1)));
/* a piece of a ring in the plane of the picture, th thick to both sides */
function sector(b, r0, r1, a0, a1, th, z, o = {}) {
  const c = o.c || [0, 0, 0], all = Math.abs(a1 - a0) > TAU - 1e-3, n = Math.max(3, N(Math.ceil(Math.abs(a1 - a0) / TAU * (r1 > .3 ? 56 : 30)))), at = (r, a, w) => [c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r, c[2] + w], ang = u => mix(a0, a1, u), uv = [0, 0];
  for (const s of [1, -1]) b.grid(n, 1, (u, v) => { const r = (s > 0 ? v : 1 - v) ? r0 : r1; return { p: at(r, ang(u), s * th), n: [0, 0, s], uv }; }, z);
  for (const [r, s] of [[r1, 1], [r0, -1]]) if (r > 0) b.grid(n, 1, (u, v) => { const a = ang(u); return { p: at(r, a, (s > 0 ? v * 2 - 1 : 1 - v * 2) * th), n: [Math.cos(a) * s, Math.sin(a) * s, 0], uv }; }, o.rim || z);
  if (!all) for (const [a, s] of [[a0, -1], [a1, 1]]) { const m = [-Math.sin(a) * s, Math.cos(a) * s, 0]; b.grid(1, 1, (u, v) => ({ p: at(u ? r1 : r0, a, (s > 0 ? v * 2 - 1 : 1 - v * 2) * th), n: m, uv }), o.rim || z); }
}
const disc = (b, x, y, r, w, th, z, rim) => sector(b, 0, r, 0, TAU, th, z, { c: [x, y, w], rim });
/* a flat piece with straight sides. P: its corners, counter-clockwise */
function slab(b, P, th, z, w = 0, rim) { const uv = P.map(() => [0, 0]), n = P.length; for (let i = 1; i + 1 < n; i++) { const t = [P[0], P[i], P[i + 1]]; for (const s of [1, -1]) { const o = b.n; t.forEach(p => b.vert([p[0], p[1], w + s * th], [0, 0, s], 0, 0, z)); s > 0 ? b.tri(o, o + 1, o + 2) : b.tri(o, o + 2, o + 1); } } for (let i = 0; i < n; i++) { const p = P[i], q = P[(i + 1) % n]; b.quad([p[0], p[1], w - th], [q[0], q[1], w - th], [q[0], q[1], w + th], [p[0], p[1], w + th], rim || z, uv.slice(0, 4).length === 4 ? uv.slice(0, 4) : [[0, 0], [0, 0], [0, 0], [0, 0]]); } }
const stroke = (b, x0, y0, x1, y1, w0, z = INK, w = 0, w1 = w0) => { const l = Math.hypot(x1 - x0, y1 - y0), m = [-(y1 - y0) / l, (x1 - x0) / l]; slab(b, [[x0 - m[0] * w0, y0 - m[1] * w0], [x1 - m[0] * w1, y1 - m[1] * w1], [x1 + m[0] * w1, y1 + m[1] * w1], [x0 + m[0] * w0, y0 + m[1] * w0]], .014, z, w); };

/* every figure reaches about 1 from its middle and looks along z, and is the same from behind */
export function figures() {
  const T = {}, make = f => { const b = new Builder(); f(b); return whole(b.done()); };
  T.fTarget = make(b => { const R = [1, .92, .70, .64, .43, .37, .20, 0], F = [INK, C(0), WHITE, C(1), INK, C(2), C(3)]; F.forEach((z, i) => sector(b, R[i + 1], R[i], 0, TAU, .030 + i * .010, z)); });
  T.fMoons = make(b => { disc(b, 0, 0, 1, 0, .020, C(0), INK); disc(b, .16, .14, .70, 0, .040, C(1), INK); disc(b, .30, .30, .40, 0, .060, INK); disc(b, .36, .38, .17, 0, .080, C(2)); disc(b, -.52, -.40, .22, 0, .045, C(3), INK); disc(b, -.70, .34, .10, 0, .040, WHITE, INK); });
  T.fPeak = make(b => { slab(b, [[-.72, -.9], [.80, -.9], [.10, 1]], .024, INK); slab(b, [[-.62, -.84], [.69, -.84], [.09, .80]], .036, C(0)); slab(b, [[-.30, -.84], [.44, -.84], [.08, .16]], .050, C(1)); slab(b, [[-.08, -.84], [.28, -.84], [.09, -.34]], .064, C(2)); disc(b, .10, 1.0, .17, 0, .060, C(3), INK); disc(b, .10, 1.0, .08, 0, .075, INK); });
  T.fBoard = make(b => { const n = 6, at = (i, j) => [-.80 + i / n * 1.35 + j / n * .30, -.72 + j / n * 1.35 + i / n * .12]; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) slab(b, [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)], .022 + ((i * 7 + j * 3) % 5 === 0 ? .025 : 0), (i + j) % 2 ? INK : (i * 5 + j * 3) % 4 === 0 ? C((i + j) % 5) : WHITE); });
  T.fRainbow = make(b => { for (let i = 0; i < 6; i++) sector(b, 1 - (i + 1) * .125, 1 - i * .125, 0, Math.PI, .024 + i * .008, i === 2 ? WHITE : i === 5 ? INK : C(i), {}); disc(b, 0, .06, .14, 0, .06, C(6), INK); stroke(b, -1.1, -.03, 1.1, -.03, .022); });
  T.fPie = make(b => { sector(b, 0, 1, .15, 1.35, .024, C(0), { rim: INK }); sector(b, 0, .74, .32, 1.62, .040, C(1), { rim: INK }); sector(b, 0, .46, .02, 1.95, .056, C(2), { rim: INK }); for (let i = 0; i < 7; i++) { const a = .2 + i * .19; stroke(b, 0, 0, Math.cos(a) * 1.12, Math.sin(a) * 1.12, .009, INK, .06); } });
  T.fRays = make(b => { for (let i = 0; i < 9; i++) { const a = .55 + i * .15, r = 1.75 - (i % 3) * .28, x = -.55 + Math.cos(a) * r, y = -.85 + Math.sin(a) * r; stroke(b, -.55 + i * .03, -.85, x, y, .012, INK, (i % 3 - 1) * .03, .030); disc(b, x, y, .055 + (i * 5 % 4) * .025, (i % 3 - 1) * .03, .030, C(i % 6), INK); } sector(b, .26, .36, .3, 2.4, .03, C(7), { c: [-.55, -.85, 0] }); });
  T.fWave = make(b => { for (const [k, z, r] of [[0, INK, .040], [1, C(0), .030], [2, C(1), .018]]) b.tube(Array.from({ length: N(60) }, (_, i, ) => { const u = i / (N(60) - 1); return [-1 + u * 2, .26 * Math.sin(u * TAU * 2.25) * (1 - u * .45) + k * .10 - .1, k * .02]; }), u => r * (.5 + Math.sin(u * Math.PI)), 8, z, { tu: 1, caps: true }); });
  T.fComb = make(b => { stroke(b, -1.05, -.12, 1.05, .06, .020); for (let i = 0; i < 8; i++) { const x = -.90 + i * .25, y = -.09 + i * .021, r = .115; sector(b, 0, r, i % 2 ? Math.PI : 0, i % 2 ? TAU : Math.PI, .026, i % 3 ? C(i % 5) : INK, { c: [x, y, 0], rim: INK }); } for (let i = 0; i < 4; i++) stroke(b, -.6 + i * .36, .20 + i * .02, -.42 + i * .36, .62 - i * .06, .012, i % 2 ? INK : C(5)); });
  T.fBoat = make(b => { sector(b, 0, .72, Math.PI, TAU, .030, C(0), { rim: INK, c: [0, -.2, 0] }); sector(b, 0, .42, Math.PI, TAU, .046, C(1), { rim: INK, c: [.12, -.2, 0] }); stroke(b, -.05, -.2, .10, 1, .020); slab(b, [[.12, -.10], [.66, -.10], [.13, .84]], .022, C(2), 0, INK); slab(b, [[-.52, -.10], [-.10, -.10], [.0, .60]], .022, WHITE, 0, INK); stroke(b, -.9, -.22, .95, -.18, .014); disc(b, -.55, .62, .16, 0, .03, C(3), INK); });
  T.fSteps = make(b => { for (let i = 0; i < 6; i++) { const x = -.84 + i * .28; slab(b, [[x, -.9], [x + .26, -.9], [x + .26, -.62 + i * .27], [x, -.62 + i * .27]], .03 + (i % 2) * .015, i === 3 ? INK : C(i), 0, INK); if (i % 2) disc(b, x + .13, -.50 + i * .27, .10, 0, .03, C(i + 3), INK); } });
  T.fDot = make(b => { disc(b, 0, 0, 1, 0, .09, INK); disc(b, 0, 0, .80, 0, .12, C(0)); disc(b, .14, .16, .34, 0, .15, C(1)); });
  return T;
}
const KINDS = ['fTarget', 'fRays', 'fMoons', 'fPeak', 'fWave', 'fBoard', 'fPie', 'fTarget', 'fComb', 'fRainbow', 'fBoat', 'fMoons', 'fSteps', 'fWave'], ROUND = new Set(['fTarget', 'fMoons', 'fPie', 'fRainbow']), DOTS = 9;
export class Canvas extends Way {
  get L() { return LONG; } get tall() { return 7; } get wide() { return 14; } get near() { return [2, 3]; } get fog() { return [12, 30, 1, 0]; } get sway() { return .16; } get ahead() { return 2.0; } get shade() { return 6; }
  road(z) { return .95 * Math.sin(z / LONG * TAU) + .22 * Math.sin(z / LONG * TAU * 2 + 1); }
  extra() { return figures(); }
  parts(kit) { const one = n => { const q = kit(1450); q.put(n, [0, 0, 0], X, UP, ZZ, 1, { seed: 0, tile: 1 }); return q.done(true, true); }; return { base: [0, 1, 2].map(k => this.piece(kit, k)), fig: [...new Set([...KINDS, 'fDot'])].map(one) }; }
  /* what floats along one length: the same list for the eye and for whoever flies by */
  float(k) {
    if (!this.lists) this.lists = [0, 1, 2].map(k => { const R = rng(1460 + k), n = KINDS.length; return KINDS.map((_, i) => { const kind = KINDS[(i * 3 + k * 5) % n], s = i % 2 ? 1 : -1, stand = kind === 'fPeak' || kind === 'fSteps', r = R.f(.42, .82) * (stand ? 1.2 : 1) * (i % 5 === 0 ? 1.35 : 1), z = (i + .5 + R.f(-.25, .25)) / n * LONG, d = 1.16 + r * 1.24 + (i % 3) * R.f(.35, 1.0), y = stand ? r * .92 : r + .15 + R.f(0, 1.9); return { kind, r, stand, p: [this.road(z) + s * d, y, z], turn: s * R.f(-.15, .60), t: R() * TAU, tint: 1 + R.i(0, 4000) }; }); }); return this.lists[k];
  }
  which(seed, j) { const n = 3; return (j % n + n + Math.floor(this.hash(seed + 2, 1, 1) * n)) % n; }
  piece(kit, k) {
    const q = kit(1440 + k), { R, B: b, put, who, pet } = q, W = this, n = N(56);
    const strip = (o0, o1, y, z, z0 = 0, z1 = LONG, m = n) => b.grid(m, 1, (u, v) => { const zz = mix(z0, z1, u), sl = W.slope(zz), w = 1 / Math.hypot(1, sl), o = v ? o0 : o1; return { p: [W.road(zz) + o * w, y, zz - o * w * sl], n: UP, uv: [0, 0] }; }, z);
    /* the ground, and paint on it */
    b.grid(n, 8, (u, v) => { const z = u * LONG; return { p: [W.road(z) + mix(FAR, -FAR, v), -.03, z], n: UP, uv: [0, 0] }; }, GROUND);
    const flat = (x, z, r0, r1, a0, a1, y, m) => { const c = N(40); b.grid(c, 1, (u, v) => { const a = mix(a0, a1, u), r = v ? r0 : r1; return { p: [x + Math.sin(a) * r, y, z + Math.cos(a) * r], n: UP, uv: [0, 0] }; }, m); };
    for (let i = 0; i < 7; i++) { const s = i % 2 ? 1 : -1, r = R.f(.8, 1.9), z = clamp((i + .5) / 7 * LONG, r + .05, LONG - r - .05), x = W.road(z) + s * R.f(1.1 + r, 5.5 + r * .5), y = -.026 + i * .0012; if (i % 3 === 2) { for (let j = 0; j < 5; j++) flat(x, z, r * (1 - (j + 1) * .16), r * (1 - j * .16), .3 + i, .3 + i + Math.PI * 1.2, y, j % 2 ? GROUND : WASH(j + i)); } else { flat(x, z, 0, r, 0, TAU, y, WASH(i)); flat(x + r * .2, z, 0, r * .55, 0, TAU, y + .0006, WASH(i + 3)); flat(x + r * .3, z + r * .1, 0, r * .2, 0, TAU, y + .0010, INK); } }
    for (let i = 0; i < 6; i++) { const s = i % 2 ? 1 : -1, z = R.f(.6, LONG - .6), x = W.road(z) + s * R.f(1.4, 6), a = R.f(-.9, .9), l = Math.min(R.f(.8, 2.4), (Math.min(z, LONG - z) - .1) / Math.max(.2, Math.abs(Math.cos(a)))), f = [Math.sin(a), 0, Math.cos(a)]; b.box([x, -.022, z], mul(cross(UP, f), .025), [0, .006, 0], mul(f, l), INK, 0, true); }
    /* the way: bars of paint, wide and narrow like notes that are held or short, between two black lines */
    { let z = 0, i = 0; while (z < LONG - 1e-3) { const w = Math.min(LONG - z, R.pick([.10, .16, .16, .28, .44])), e = LONG - z - w < .09 ? LONG : z + w; strip(-HW, HW, 0, i % 4 === 1 ? INK : i % 4 === 3 ? WHITE : C(R.i(0, 10)), z, e, 2); if (i % 5 === 2 && e - z > .2) { const c = lane(W, (z + e) / 2, R.f(-.3, .3), .0015); flat(c[0], c[2], 0, Math.min(.13, (e - z) * .4), 0, TAU, .0015, INK); } z = e; i++; } }
    for (const s of [1, -1]) { b.tube(Array.from({ length: n + 1 }, (_, i) => lane(W, i / n * LONG, s * (HW + .02), .002)), .026, 7, INK, { tu: 1 }); strip(s > 0 ? HW + .02 : -HW - .14, s > 0 ? HW + .14 : -HW - .02, -.012, C(s > 0 ? 3 : 7)); }
    /* a rainbow to go through, and long lines that cross high above it */
    { const s = W.slope(ARCH), w = 1 / Math.hypot(1, s), x = [w, 0, -w * s], f = [s * w, 0, w], o = b.mark(), c = [W.road(ARCH), -.03, ARCH]; for (let i = 0; i < 5; i++) sector(b, BIG - (i + 1) * .10, BIG - i * .10, 0, Math.PI, .05 + i * .016, i === 1 ? WHITE : i === 4 ? INK : C(i + 1)); b.warp(o, (p, m) => [add(add(c, mul(x, p[0])), add([0, p[1], 0], mul(f, p[2]))), add(add(mul(x, m[0]), [0, m[1], 0]), mul(f, m[2]))]); }
    for (let i = 0; i < 4; i++) { const s = i % 2 ? 1 : -1, z = (i + .6) / 4 * LONG, x = W.road(z); b.tube([[x + s * 3.4, -.02, z - .9], [x + s * .4, 3.2 + i * .15, z], [x - s * 2.8, 6.2, z + .9]], u => .036 - .022 * u, 6, i === 2 ? C(5) : INK, { tu: 1 }); }
    /* the great ones, far to the sides */
    const far = [['fTarget', 1, 1.4, 6.4, 3.4, 2.2], ['fMoons', -1, 3.6, 6.6, 3.9, 2.5], ['fRainbow', 1, 5.4, 7.4, .2, 3.0], ['fPeak', -1, 7.2, 6.2, 2.1, 2.3], ['fTarget', -1, 9.6, 7.2, 4.6, 1.9], ['fBoard', 1, 8.6, 6.4, 3.0, 1.9]]; far.forEach(([kind, s0, z, d, y, r], i) => { const s = k === 1 ? -s0 : s0, a = s * (.35 + .1 * (i % 3)), f = [Math.sin(a), 0, Math.cos(a)]; put(k === 2 && i % 2 === 0 && kind !== 'fRainbow' ? 'fMoons' : kind, [W.road(z) + s * d, y, z], cross(UP, f), UP, f, r, { tile: 1 }); });
    /* people and animals */
    const A = steps(W, .25, LONG - .25, .24, 0), D = steps(W, .25, LONG - .25, -.24, 0), m = SMALL ? 6 : 11; for (let i = 0; i < m; i++) { const Q = i % 2 ? A : D, a = Math.min(Q.length - 2, Math.floor((i + R()) / m * Q.length)), d = R.ok(.5) ? 1 : -1; who('stand', Q[a], [0, 0, d], { path: Q, at: a, dir: d }); } for (let i = 0; i < 6; i++) { const z = (i + .5) / 6 * LONG, s = i % 2 ? 1 : -1, g = norm([-s, 0, R.f(-.8, .8)]); put(R.pick(['groove', 'cheer', 'point', 'fever']), lane(W, z, s * .92, -.03), cross(UP, g), UP, g, .19 * R.f(.92, 1.08)); }
    for (let i = 0; i < 2; i++) { const Q = steps(W, .1, LONG - .1, i ? -.80 : .80, -.03), a = Math.floor((i + .4) / 2 * Q.length); pet(R.pick(WALKERS), Q[a], ZZ, { path: Q, at: a, dir: 1 }, null, 1); }
    return q.done(true, true);
  }
  more(g, o, j, p) {
    const t = o.t, k = this.which(o.seed, j), [low, mid, high] = o.ear || [0, 0, 0], names = this.names || (this.names = [...new Set([...KINDS, 'fDot'])]), H = i => this.hash(o.seed + 60 + i, j, 5);
    this.float(k).forEach((F, i) => {
      if (o.lean && i % 3 === 1 && !F.stand) return; const rnd = ROUND.has(F.kind), a = F.turn + .16 * Math.sin(t * .23 + F.t), roll = F.stand ? 0 : (F.kind === 'fPie' ? t * .10 + F.t : F.kind === 'fRainbow' ? .12 * Math.sin(t * .3 + F.t) : (.10 + .22 * mid) * Math.sin(t * (.42 + .2 * H(i)) + F.t)), s = F.r * (1 + (rnd ? .15 * low : .05 * mid) + .025 * Math.sin(t * .7 + F.t)), y = F.stand ? s * .92 - .03 : F.p[1] + .07 * Math.sin(t * .5 + F.t * 2) + .10 * mid * Math.sin(t * 1.1 + F.t);
      const f = [Math.sin(a), 0, Math.cos(a)], x = cross(UP, f), c = Math.cos(roll), q = Math.sin(roll), A = [add(mul(x, c), mul(UP, q)), add(mul(UP, c), mul(x, -q)), f], at = [p[0] + F.p[0], p[1] + y, p[2] + F.p[2]]; g.put(this.W.fig[names.indexOf(F.kind)], seat(A, at, s), at, s * 1.35, { scale: s, tint: F.tint });
    });
    /* dots, one over the other like notes: the high ones of a song lift them */
    for (let i = 0; i < (o.lean ? 5 : DOTS); i++) { const s = i % 2 ? 1 : -1, z = (i + .2 + .6 * H(i)) / DOTS * LONG, h = H(i + 20), r = .06 + .09 * H(i + 40), up = Math.max(0, Math.sin(t * (.8 + h) + h * TAU)), y = .35 + h * 1.5 + .16 * up * (1 + 3 * high), at = [p[0] + this.road(z) + s * (.86 + r + .35 * H(i + 30)), p[1] + y, p[2] + z], a = .5 * Math.sin(t * .4 + i); g.put(this.W.fig[names.indexOf('fDot')], seat([[Math.cos(a), 0, -Math.sin(a)], UP, [Math.sin(a), 0, Math.cos(a)]], at, r), at, r * 1.1, { scale: r, tint: 1 + Math.floor(h * 4000) }); }
  }
  lit(at, y) { return [this.road(at[2] + 20) * .4 - at[0], y + 4.4, 20, 11, .30]; }
  clear(seed, p) {
    const j = Math.floor(p[2] / LONG), z = p[2] - j * LONG; let d = p[1] + .03;
    for (const i of [-1, 0, 1]) { if (i < 0 && z > 2.2 || i > 0 && z < LONG - 2.2) continue; const w = z - i * LONG; for (const F of this.float(this.which(seed, j + i))) { const r = F.r * 1.32 + .08; d = Math.min(d, Math.hypot(p[0] - F.p[0], F.stand ? Math.max(0, p[1] - r * 1.2) : p[1] - F.p[1], w - F.p[2]) - r); } }
    /* the rainbow, and the dots beside the way */
    const s = this.slope(ARCH), e = 1 / Math.hypot(1, s), a = p[0] - this.road(ARCH), b = z - ARCH, u = Math.abs(a * e - b * e * s), v = Math.abs(a * s * e + b * e); d = Math.min(d, Math.max(Math.abs(Math.hypot(u, p[1] + .03) - BIG + .25) - .25, v - .12)); return d;
  }
  floor(p) { const s = this.slope(p[2]), e = 1 / Math.hypot(1, s); return Math.abs((p[0] - this.road(p[2])) * e) < HW + .03 ? 0 : -.03; }
  get low() { return -.03; } top() { return 9; } pace() { return 1.1; }
  high(s, seed) { return .90 + .36 * Math.sin(s * .16 + seed); } tip(s, h) { return .09 - .06 * (h - .9); }
  mode() {}
}
