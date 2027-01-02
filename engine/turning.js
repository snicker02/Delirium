/* turning.js — two cities that take themselves apart and never fall down.
   Clockwork city: the ground is cut into great rings, one inside the other, that turn against each other like the wheels of a
   clock. Two hoops with houses on their inside swing round the whole of it.
   Slicing city: every tower is cut into layers, and each layer slides out, turns by a quarter and slides back in, so towers
   come apart and are put together anew. The houses are those of the city; they are only cut and moved. */
import { add, mul, mad, dot, cross, norm, clamp, mix, smooth, perp, rng } from './vec.js?v=2.65.0';
import { Z, zone } from './build.js?v=2.65.0';
import { RUN } from './accrete.js?v=2.65.0';
import { UP, X, ZZ, TAU, seat, unseat, gather, heading } from './place.js?v=2.65.0';
import { whole } from './ways.js?v=2.65.0';
import { cog } from './works.js?v=2.65.0';
import { pattern } from './temple.js?v=2.65.0';
import { Folds } from './folding.js?v=2.65.0';

const O = k => zone(Z.ORN, k), M = k => zone(Z.METAL, k), B = k => zone(Z.BAND, k), P = k => zone(Z.PLAIN, k), D = k => zone(Z.MEDAL, k);
const dirOf = a => [Math.cos(a), 0, Math.sin(a)], alongOf = a => [-Math.sin(a), 0, Math.cos(a)];
/* a square that four houses stand on: a crossing in the middle, pavements, a rim, lamps, people, and an underside. h: half as wide as it is */
export function square(kit, seed, h, thick, road = 0) {
  const q = kit(seed), { B: b, R, put, who } = q, w = road ? 0 : .52, out = h + road, line = road ? [-h, .22 - h, ...Array.from({ length: 5 }, (_, i) => mix(-h + .22, h - .22, (i + 1) / 6)), h - .22, h] : [-h, -h + .22, ...Array.from({ length: 7 }, (_, i) => mix(-h + .22, -w, (i + 1) / 7)), 0, ...Array.from({ length: 7 }, (_, i) => mix(w, h - .22, i / 7)), h - .22, h];
  for (let i = 0; i + 1 < line.length; i++) for (let j = 0; j + 1 < line.length; j++) { const x0 = line[i], x1 = line[i + 1], z0 = line[j], z1 = line[j + 1], mx = Math.abs(x0 + x1) / 2, mz = Math.abs(z0 + z1) / 2, e = Math.max(mx, mz), k = e > h - .22 ? 2 : Math.min(mx, mz) < w ? 1 : 0; b.quad([x0, 0, z0], [x0, 0, z1], [x1, 0, z1], [x1, 0, z0], [O(1), B(2), M(3)][k], [[x0, z0], [x0, z1], [x1, z1], [x1, z0]].map(v => [v[0] * [1.5, 2.6, 2][k] + .5, v[1] * [1.5, 2.6, 2][k] + .5])); }
  for (const s of [1, -1]) for (const turn of [0, 1]) { const at = (u, y) => turn ? [s * h, y, u * h] : [u * h, y, s * h]; b.grid(12, 1, (u, v) => ({ p: at(mix(-1, 1, u), mix(-thick, 0, v)), n: turn ? [s, 0, 0] : [0, 0, s], uv: [u * h * 5, v] }), B(4)); b.tube([at(-1, 0), at(1, 0)], .05, 6, M(5), { tu: 2 }); if (thick > .3) b.tube([at(-1, -thick), at(1, -thick)], .05, 6, M(5), { tu: 2 }); }
  if (road) for (let i = 0; i < 4; i++) { const c = [[1, 0], [0, 1], [-1, 0], [0, -1]][i], to = v => [v[0] * c[0] - v[2] * c[1], v[1], v[0] * c[1] + v[2] * c[0]]; for (const [a, d, z, T] of [[h, h + road * .16, B(6), 3], [h + road * .16, out - .34, O(7), 1.1], [out - .34, out - .22, M(8), 3], [out - .22, out, B(9), 4]]) b.grid(18, a === h + road * .16 ? 3 : 1, (u, v) => { const x = mix(d, a, v), p = [x, -.05, mix(-x, x, u)]; return { p: to(p), n: UP, uv: [p[2] * T + .5, p[0] * T + .5] }; }, z); }
  else b.grid(8, 8, (u, v) => ({ p: [mix(-h, h, u), -thick, mix(-h, h, v)], n: [0, -1, 0], uv: [u * h * 1.1, v * h * 1.1] }), O(10));
  for (const x of [-1, 1]) for (const z of [-1, 1]) for (const [a, c] of road ? [[h - .14, h - .14]] : [[h - .5, h - .5], [w + .16, w + .16]]) { const s = R.f(.44, .56); put('column', [x * a, 0, z * c], X, UP, ZZ, [.030, s / 3.96, .030], { tile: 1 }); put('ball', [x * a, s + .055, z * c], X, UP, ZZ, .06, { house: 3 }); }
  const m = Math.round((2 * h - .6) / RUN); for (const [off, n] of road ? [[h - .24, 3], [.24 - h, 3], [h + road * .55, 2]] : [[.34, 3], [-.34, 3], [h - .42, 2], [-h + .42, 2]]) for (const turn of [0, 1]) { const path = Array.from({ length: m + 1 }, (_, i) => { const t = mix(-h + .3, h - .3, i / m); return turn ? [off, off > h ? -.05 : 0, t] : [t, off > h ? -.05 : 0, off]; }); for (let i = 0; i < n; i++) { const at = Math.min(m - 1, Math.floor((i + R()) / n * m)), d = R.ok(.5) ? 1 : -1; who('stand', path[at], turn ? [0, 0, d] : [d, 0, 0], { path, at, dir: d }); } }
  return q.done(true, true);
}

/* ── Clockwork city ── */
const HUB = 7, WIDE = 7.2, SKIRT = 1.3, MOST = 5, HOOP = 44, BROAD = 3.3, inner = k => HUB + k * WIDE, mid = k => inner(k) + WIDE / 2, many = k => Math.floor(TAU * (mid(k) - 2) / 5.6);
/* one ring of ground: pavements on both edges, a mosaic between them, teeth all round, and people who walk in circles */
function disc(kit, k) {
  const q = kit(1600 + k), { B: b, R, put, who } = q, r0 = inner(k) + .26, r1 = inner(k + 1) - .26, n = Math.round(48 + k * 26), wave = r => Math.round(r * 3), th = SKIRT;
  b.lathe([[r1, -th, B(1)], [r1, -.05, M(2)], [r1 - .05, 0, B(3)], [r1 - .5, 0, O(4)], [r1 - 1.15, 0, M(5)], [r1 - 1.25, 0, O(6)], [r0 + 1.25, 0, M(5)], [r0 + 1.15, 0, O(4)], [r0 + .5, 0, B(3)], [r0 + .05, 0, M(2)], [r0, -.05, B(1)], [r0, -th, O(7)], [r1, -th]], n, O(6), { tu: wave(mid(k)), tv: 1.1 });
  for (const [r, s] of [[r1, 1], [r0, -1]]) { const m = Math.round(r * 2.1); for (let i = 0; i < m; i++) { const a = (i + (s > 0 ? 0 : .5)) / m * TAU, e = dirOf(a), t = alongOf(a); b.box(add(mul(e, r + s * .15), [0, -.42, 0]), mul(t, TAU * r / m * .24), [0, .26, 0], mul(e, .17), M(8 + (i & 1)), .03); } }
  for (const [r, s] of [[r1 - .30, 1], [r0 + .30, -1]]) { const m = Math.round(r * TAU / 4.4); for (let i = 0; i < m; i++) { const a = (i + .5) / m * TAU, e = dirOf(a), h = R.f(.44, .58); put('column', mul(e, r), e, UP, alongOf(a), [.030, h / 3.96, .030], { tile: 1 }); put('ball', add(mul(e, r), [0, h + .055, 0]), e, UP, alongOf(a), .06, { house: 3 }); }
    const w = r - s * .42, c = Math.floor(TAU * w / RUN), path = Array.from({ length: c + 1 }, (_, i) => mul(dirOf(i / c * TAU), w)), f = Math.round(4 + k * 3); for (let i = 0; i < f; i++) { const at = Math.min(c - 1, Math.floor((i + R()) / f * c)), d = R.ok(.5) ? 1 : -1; who('stand', path[at], mul(alongOf(at / c * TAU), d), { path, at, dir: d }); } }
  return q.done(true, true);
}
/* a hoop round the y axis; the houses stand on its inside */
function hoop(kit) {
  const q = kit(1610), { B: b, put } = q, R = HOOP, w = BROAD; b.lathe([[R, w, B(1)], [R, w - .45, O(2)], [R, .5, B(3)], [R, -.5, O(2)], [R, -w + .45, B(1)], [R, -w, M(4)], [R + .6, -w, O(5)], [R + .6, w, M(4)], [R, w]], 132, O(2), { tu: 150, tv: 1.1 });
  for (const s of [1, -1]) for (let i = 0; i < 88; i++) { const a = i / 88 * TAU, e = dirOf(a); b.box(add(mul(e, R + .3), [0, s * (w + .14), 0]), mul(alongOf(a), .62), [0, .16, 0], mul(e, .26), M(6 + (i & 1)), .04); if (i % 4 === 0) put('ball', add(mul(e, R - .16), [0, s * (w - .2), 0]), alongOf(a), mul(e, -1), [0, 1, 0], .12, { house: 3 }); }
  return q.done(true, true);
}
/* what stands in the middle: a tower with a clock on every side */
function heart(kit) {
  const q = kit(1611), { B: b, put } = q; b.lathe([[HUB - .1, -SKIRT, B(1)], [HUB - .1, 0, M(2)], [HUB - .5, 0, O(3)], [4.2, 0, B(4)], [4.2, .35, O(5)], [3.3, .35, B(4)], [3.3, .7, M(2)], [2.9, .7]], 72, O(3), { tu: 60, tv: 1.1 });
  b.lathe([[2.5, .7, O(6)], [2.2, 4.4, M(2)], [2.6, 4.7, B(7)], [2.6, 5.1, M(2)], [2.0, 5.3, O(8)], [1.8, 8.4, M(2)], [2.2, 8.7, B(7)], [2.2, 9.0, M(2)], [1.5, 9.1, O(9)], [1.3, 10.3, M(2)], [1.6, 10.5, B(7)], [1.6, 10.7, M(2)], [0, 10.7]], 32, O(6), { tu: 12, tv: 1.1 });
  b.turn(u => [1.1 * Math.cos(u * 1.55) * (1 + .3 * Math.sin(u * 3.1)), 12.2 + 2.6 * u], 12, 28, B(10), { tu: 10, tv: 5 }); b.lathe([[.09, 14.7], [0, 16.2]], 8, M(2)); b.sphere([0, 15.1, 0], .22, 8, 12, M(2));
  for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, e = dirOf(a); put('column', mul(e, 3.8), alongOf(a), UP, e, [.10, 1.9 / 3.96, .10], { tile: 1 }); put('ball', add(mul(e, 3.8), [0, 2.05, 0]), alongOf(a), UP, e, .16, { house: 3 }); put('fcog', add(mul(e, 5.6), [0, .10, 0]), e, UP, alongOf(a), [1.05, .07, 1.05], { seed: 4 + i, tile: 1, spin: i * .2 }); }
  for (let i = 0; i < 4; i++) { const a = i / 4 * TAU, e = dirOf(a), t = cross(UP, e); for (const [y, r, z] of [[6.9, 1.35, 1.95], [2.6, 1.55, 2.42]]) { b.lathe([[r, 0], [r, .16, M(2)], [r * .84, .20, D(20 + i)], [0, .22]], 36, B(11), { c: add(mul(e, z), [0, y, 0]), Y: e, X: t, tu: 24 }); put('eyeball', add(mul(e, z + .22), [0, y, 0]), t, e, cross(t, e), r * .30, { tile: 1 }); } }
  return q.done(true, true);
}
/* a hand of the great clock, one long, along x */
function hand(kit, k) { const q = kit(1615 + k), { B: b, put } = q, w = k ? .030 : .022; b.box([.44, 0, 0], [.44, 0, 0], [0, .009, 0], [0, 0, w * .5], O(1 + k), .004); b.box([-.10, 0, 0], [.10, 0, 0], [0, .009, 0], [0, 0, w * .7], B(3), .004); for (const [x, r] of [[.62, .055], [.30, .04]]) put('fcog', [x, 0, 0], X, UP, ZZ, [r, .010, r], { seed: 9 + k, tile: 1 }); b.lathe([[w, 0], [0, .12]], 4, M(4), { c: [.88, 0, 0], Y: X, X: UP }); b.lathe([[.05, -.02], [.05, .02], [0, .02]], 20, M(5)); return q.done(true, true); }
export class Clockwork extends Folds {
  parts(kit) { return { disc: Array.from({ length: MOST }, (_, k) => disc(kit, k)), hoop: hoop(kit), heart: heart(kit), hand: [hand(kit, 0), hand(kit, 1)] }; }
  get rings() { return [3, 4, 5][this.pieces]; }
  get edge() { return inner(this.rings); }
  /* how far ring k has turned, and how high it stands */
  turn(k, seed) { return (k & 1 ? -1 : 1) * this.t * .52 / mid(k) + seed * 2.3 + k * 1.1; }
  high(k, seed) { return this.fold * 1.05 * Math.sin(this.t * .09 + k * 1.9 + seed) + this.twist * 2.2 * k; }
  /* hoop h: its axis, and how far it has turned */
  swing(h, seed) { const s = h ? -1 : 1, b = 1.15 + h * .25 + this.fold * .62 * Math.sin(this.t * .043 * s + h * 2 + seed), g = this.t * .031 * s + h * 2.1 + seed, n = [Math.sin(b) * Math.cos(g), Math.cos(b), Math.sin(b) * Math.sin(g)], x = norm(cross(UP, n)); return { r: this.edge + 8 + h * 8.4, B: [x, n, cross(x, n)], w: this.t * .022 * s }; }
  around(h, seed) { const { r } = this.swing(h, seed); return Math.floor(TAU * r / 5.9); }
  scene(o) {
    this.told(o); const { seed, at } = o, g = gather(o, 5), c = [-at[0], 0, -at[2]], from = Math.hypot(at[0], at[2]), I = [X, UP, ZZ];
    g.put(this.W.heart, seat(I, c), add(c, [0, 6, 0]), 11, { dist: Math.max(.05, from - HUB), tint: 5, inv: unseat(I, c) });
    for (const [k, l, w] of [[0, 27, .050], [1, 17, -.017]]) { const a = this.t * w + seed + k * 2, A = [dirOf(a), UP, alongOf(a)], p = add(c, [0, 11.2 + k * .5, 0]); g.put(this.W.hand[k], seat(A, p, l), mad(p, A[0], l / 2), l * .6, { scale: l, dist: Math.max(1, Math.abs(11 - at[1])), tint: 9 + k, inv: unseat(A, p, l) }); }
    for (let k = 0; k < this.rings; k++) {
      const n = many(k), w = this.turn(k, seed), h = this.high(k, seed), A = [dirOf(w), UP, alongOf(w)], q = add(c, [0, h, 0]), near = Math.max(0, inner(k) - from, from - inner(k + 1)); g.put(this.W.disc[k], seat(A, q), q, inner(k + 1) + 1, { dist: Math.max(.03, Math.hypot(near, at[1] - h) - .3), tint: 20 + k * 3, inv: unseat(A, q) });
      for (let i = 0; i < n; i++) { const a = w + i / n * TAU, e = dirOf(a), L = [e, UP, alongOf(a)], e1 = this.cell(seed, i, k); this.put(g, o, e1, Math.min(1, e1.s), L, mad(q, e, mid(k))); }
    }
    for (let h = 0; h < 2; h++) {
      const { r, B: V, w } = this.swing(h, seed), n = this.around(h, seed), at1 = a => add(mul(V[0], Math.cos(a)), mul(V[2], Math.sin(a))), k = r / HOOP, H = [at1(w), V[1], cross(at1(w), V[1])], off = [at[0], at[1], at[2]], y = dot(off, V[1]), rr = Math.sqrt(Math.max(0, dot(off, off) - y * y)); g.put(this.W.hoop, seat([H[0], H[1], H[2]], c, k), c, r + 2, { scale: k, sun: false, dist: Math.max(.5, Math.hypot(rr - r, Math.max(0, Math.abs(y) - BROAD * k)) - .5), tint: 60 + h, inv: unseat(H, c, k) });
      for (let i = 0; i < n; i++) { const a = w + i / n * TAU, e = at1(a), t = add(mul(V[0], -Math.sin(a)), mul(V[2], Math.cos(a))), up = mul(e, -1), L = [cross(up, t), up, t], e1 = this.cell(seed, i, 40 + h); this.put(g, o, e1, Math.min(1, e1.s), L, mad(c, e, r), { up, sun: false }); }
    }
    return { items: g.list(), bend: [0, 0], at: [at[0], at[2]], near: .035, far: 150, fog: [34, 118, .62, 0], shadow: [o.view.f[0] * 4, 1, o.view.f[2] * 4, 8.5] };
  }
  /* which ring lies there. On foot one goes up gently before a higher one */
  ringAt(r) { return r < HUB || r >= this.edge ? -1 : Math.floor((r - HUB) / WIDE); }
  clear(seed, p) {
    const r = Math.hypot(p[0], p[2]), th = Math.atan2(p[2], p[0]), y = p[1]; let d = 9; if (Math.abs(y) < 18) d = Math.min(d, y < 0 ? Math.max(-SKIRT - .1 - y, r - HUB) : Math.max(r < 7 ? Math.min(y, Math.max(r - (y < 1 ? 4.3 : y < 5.3 ? 2.75 : y < 9.2 ? 2.35 : 1.7), y < 2.3 ? 3.4 - r : -9)) : 9, y - 16.5));
    const k = this.ringAt(r); for (const n of [k, k - 1, k + 1]) { if (n < 0 || n >= this.rings || k < 0 && r > this.edge + 9) continue; const h = this.high(n, seed), off = Math.max(inner(n) - r, r - inner(n + 1)); if (off > 0) { d = Math.min(d, Math.hypot(off + .05, Math.max(0, y - h, h - SKIRT - y))); continue; } if (y < h - SKIRT / 2) { d = Math.min(d, h - SKIRT - y); continue; } const m = many(n), w = this.turn(n, seed), i = Math.round((th - w) / TAU * m), a = w + i / m * TAU, e = dirOf(a), t = alongOf(a), u = p[0] * e[0] + p[2] * e[2] - mid(n), v = p[0] * t[0] + p[2] * t[2], c = this.cell(seed, ((i % m) + m) % m, n); d = Math.min(d, y - h < .02 ? y - h : this.house(c, Math.min(1, c.s), u, y - h, v)); }
    if (Math.hypot(r, y) > this.edge - 2) for (let h = 0; h < 2; h++) { const { r: R, B: V, w } = this.swing(h, seed), x = dot(p, V[1]), a0 = dot(p, V[0]), a1 = dot(p, V[2]), rr = Math.hypot(a0, a1); d = Math.min(d, Math.hypot(Math.max(0, Math.abs(x) - 4), Math.max(0, R - rr, rr - R - .8)) || -.1); if (rr < R && R - rr < 8 && Math.abs(x) < 4) { const n = this.around(h, seed), i = Math.round((Math.atan2(a1, a0) - w) / TAU * n), a = w + i / n * TAU, c = this.cell(seed, ((i % n) + n) % n, 40 + h), e = Math.cos(a) * a0 + Math.sin(a) * a1, t = Math.cos(a) * a1 - Math.sin(a) * a0; d = Math.min(d, R - e < .02 ? R - e : this.house(c, Math.min(1, c.s), x, R - e, t)); } }
    return d;
  }
  floor(p, seed = 0) { const r = Math.hypot(p[0], p[2]), k = this.ringAt(r); if (k < 0) return 0; let y = this.high(k, seed); const h = y; for (const [n, d] of [[k - 1, r - inner(k)], [k + 1, inner(k + 1) - r]]) { const up = n < 0 ? 0 : n < this.rings ? this.high(n, seed) : -99; if (up > h) y = Math.max(y, mix(h, up, 1 - smooth(.10, 1.4, d))); } const m = many(k), th = Math.atan2(p[2], p[0]), w = this.turn(k, seed), i = Math.round((th - w) / TAU * m), a = w + i / m * TAU, e = dirOf(a), t = alongOf(a), c = this.cell(seed, ((i % m) + m) % m, k); return y + this.plinth(c, Math.min(1, c.s), p[0] * e[0] + p[2] * e[2] - mid(k), p[0] * t[0] + p[2] * t[2]); }
  /* whoever stands on a ring turns with it */
  tick(T, seed, walk) { const k = walk ? this.ringAt(Math.hypot(T.p[0], T.p[2])) : -1, a = k < 0 ? 0 : this.turn(k, seed); if (k >= 0 && T.on === k && T.held != null) { const w = a - T.held; if (w && Math.abs(w) < .2) { const c = Math.cos(w), s = Math.sin(w), [x, , z] = T.p; T.p[0] = x * c - z * s; T.p[2] = x * s + z * c; T.yaw -= w; } } T.on = k; T.held = k < 0 ? null : a; }
  get low() { return -1e6; } top() { return 1e6; }
  mode(T) { T.on = null; T.held = null; const r = Math.hypot(T.p[0], T.p[2]); if (r > this.edge - 1 || r < 7.2) { T.p[0] = inner(1); T.p[2] = 0; T.p[1] = clamp(T.p[1], .4, 3); } }
  /* along the seams between two rings, over the roofs, and down into the next seam */
  tour(s, seed) {
    const LEG = 115, n = this.rings - 1, seam = i => { const m = Math.max(1, 2 * (n - 1)), k = ((i % m) + m) % m; return n < 2 ? 1 : 1 + (k < n ? k : m - k); };
    const at = u => { const i = Math.floor(u / LEG), f = u / LEG - i, a = seam(i), b = seam(i + 1), r = mix(inner(a), inner(b), smooth(.48, .88, f)) + .15 * Math.sin(u * .1), up = smooth(.34, .52, f) * (1 - smooth(.84, 1, f)) * (a === b ? 0 : 1), th = u / 25 + seed, hs = j => Math.max(this.high(j, seed), this.high(j - 1, seed)), low = mix(hs(a), hs(b), smooth(.48, .88, f)), c = dirOf(th); return { p: [c[0] * r, low + mix(2.5 + .8 * Math.sin(u * .05), 7.4 + Math.abs(this.twist) * 1.5, up), c[2] * r] }; };
    const e = heading(at, s, .3, 2.6), v = Math.hypot(...at(s + .1).p.map((q, i) => q - at(s - .1).p[i])) / .2; return { p: at(s).p, yaw: e.yaw, pitch: e.pitch * .6 + .03, bank: -.10, pace: 1.25 / Math.max(.3, v) };
  }
}

/* ── Slicing city ── */
const SIZE = 1.36, HALF = 3.1, STEP = 8.7, THIN = .04, TRAY = 2.52, SEQ = [0, 1, 2, 3, 2, 1, 0, -1];
/* what lies between two layers of a tower */
function tray(kit) {
  const q = kit(1630), { B: b } = q, h = TRAY; for (const s of [1, -1]) for (const [a, c, z, T, n] of [[0, h * .62, O(1), 1.3, 4], [h * .62, h * .70, M(2), 2, 1], [h * .70, h * .92, O(3), 1.9, 1], [h * .92, h, B(4), 4, 1]]) for (let i = 0; i < (a ? 4 : 1); i++) { const e = [[1, 0], [0, 1], [-1, 0], [0, -1]][i], to = v => [v[0] * e[0] - v[2] * e[1], v[1], v[0] * e[1] + v[2] * e[0]], uv = p => [p[0] * T + .5, p[2] * T + .5]; b.grid(a ? 6 : 4, n, (u, v) => { const x = a ? mix(...(s > 0 ? [c, a] : [a, c]), v) : mix(s > 0 ? c : -c, s > 0 ? -c : c, v), p = a ? [x, s * THIN, mix(-x, x, u)] : [x, s * THIN, mix(-c, c, u)]; return { p: to(p), n: [0, s, 0], uv: uv(p) }; }, z); }
  for (const s of [1, -1]) for (const l of [[[s * h, 0, -h], [s * h, 0, h]], [[-h, 0, s * h], [h, 0, s * h]]]) b.tube(l, .042, 6, M(5), { tu: 3 }); for (const x of [1, -1]) for (const z of [1, -1]) q.put('ball', [x * h, 0, z * h], X, UP, ZZ, .075, { house: 3 });
  return q.done(true, true);
}
export class Slices extends Folds {
  parts(kit) { return { block: [square(kit, 1620, HALF, .3, STEP / 2 - HALF), square(kit, 1621, HALF, .3, STEP / 2 - HALF)], tray: tray(kit) }; }
  get layers() { return [3, 5, 8][this.pieces]; }
  /* half as wide as most of the house is at this height, both in its own measures */
  girth(c, y) { const F = c.b.field, k = (c.b.id || '') + Math.round(y * 50), M = this.wides ||= new Map(); if (!F) return 1.4; let w = M.get(F); if (!w) M.set(F, w = new Map()); let r = w.get(k); if (r) return r; r = 0; for (let a = -2.5; a <= 2.5; a += .125) for (let b = -2.5; b <= 2.5; b += .125) if (F.sd([a, y - 1.8, b]) < .02) r++; r = clamp(Math.sqrt(r) * .0625 * 1.12, .35, 2); w.set(k, r); return r; }
  size(c) { return clamp(c.s, .92, 1.06) * SIZE; }
  /* the layers of a tower: from where to where, how high they are lifted, how far they are turned and pushed aside */
  stack(I, J, seed) {
    const key = [I, J, seed, this.t, this.fold, this.twist, this.pieces].join(); this.memo ||= new Map(); const old = this.memo.get(key); if (old) return old; if (this.memo.size > 900) this.memo.clear();
    const n = this.layers, L = [], tall = 5.0, c = this.cell(seed, I, J), s0 = this.size(c); let lift = 0; for (let l = 0; l < n; l++) { const h = k => this.hash(seed * 13 + 40 + l * 7 + k, I, J), u = this.t * .05 * (.8 + .5 * h(1)) + h(2) * 8, m = Math.floor(u), f = u - m, a = SEQ[((m % 8) + 8) % 8], b = SEQ[((m + 1) % 8 + 8) % 8], act = Math.sin(Math.PI * clamp((f - .20) / .75, 0, 1)), k = Math.min(1, this.fold / .5); if (l) lift += this.fold * (.12 + .40 * act * act) * 5 / n; const w = h(3) * TAU, s = l ? this.fold * .7 * act * act : 0; L.push({ r: l ? this.girth(c, l * tall / n / s0) * s0 + .10 : 0, y0: l * tall / n, y1: l === n - 1 ? 1e3 : (l + 1) * tall / n, lift, a: l ? mix(a, b, smooth(.20, .95, f)) * k * TAU / 4 + this.twist * 1.1 * l / n * 4 / 3 : 0, x: Math.cos(w) * s, z: Math.sin(w) * s }); }
    this.memo.set(key, L); return L;
  }
  scene(o) {
    this.told(o); const { seed, at } = o, g = gather(o, 6), I0 = Math.round(at[0] / STEP), J0 = Math.round(at[2] / STEP), n = this.layers, I1 = [X, UP, ZZ];
    for (let I = I0 - 6; I <= I0 + 6; I++) for (let J = J0 - 6; J <= J0 + 6; J++) {
      const c = [I * STEP - at[0], 0, J * STEP - at[2]], far = Math.hypot(Math.max(0, Math.abs(c[0]) - 3.5), Math.max(0, Math.abs(c[2]) - 3.5)); if (far > 47 || !g.seen(add(c, [0, 4, 0]), 9) && far > 6) continue; g.put(this.W.block[(I + J) & 1], seat(I1, c), c, 6.2, { dist: Math.max(.03, Math.hypot(far, Math.max(0, at[1] - .3))), tint: 3 + ((I * 5 + J * 3) & 15), inv: unseat(I1, c) });
      const w = this.cell(seed, I, J), s = this.size(w); this.stack(I, J, seed).forEach((q, l, L) => {
        const ca = Math.cos(q.a), sa = Math.sin(q.a), A = [[ca, 0, -sa], UP, [sa, 0, ca]], p = add(c, [q.x, q.lift, q.z]), b = q.y0 + q.lift, t = q.y1 + q.lift, cut = [[0, 1, 0, l ? b + .02 : -1], [0, -1, 0, -(t > 100 ? 99 : t - .02)]];
        for (const [y, on, r] of [[b + .05, l > 0, q.r / TRAY], [t - .05, l < n - 1, l < n - 1 ? L[l + 1].r / TRAY : 0]]) if (on) { const m = add(p, [0, y - q.lift, 0]); g.put(this.W.tray, seat([mul(A[0], r), UP, mul(A[2], r)], m), m, 3.7 * r, { dist: Math.max(.05, Math.hypot(far, Math.max(0, Math.abs(at[1] - y)))), tint: 30 + l * 5 + (y > b + .1 ? 2 : 0) + ((I * 3 + J) & 7), inv: unseat(A, m) }); }
        this.put(g, o, w, s, A, p, l ? { cut, sun: false } : { cut });
      });
    }
    return { items: g.list(), bend: [0, 0], at: [at[0], at[2]], near: .035, far: 90, fog: [16, 46, .95, 0], shadow: [o.view.f[0] * 4, 1, o.view.f[2] * 4, 8.5] };
  }
  clear(seed, p) {
    const I = Math.round(p[0] / STEP), J = Math.round(p[2] / STEP), x = p[0] - I * STEP, z = p[2] - J * STEP, y = p[1]; let d = y + .05; if (Math.max(Math.abs(x), Math.abs(z)) < HALF) d = Math.min(d, y);
    const L = this.stack(I, J, seed), n = L.length, w = this.cell(seed, I, J), s = this.size(w); L.forEach((q, l) => {
      const ca = Math.cos(q.a), sa = Math.sin(q.a), u = x - q.x, v = z - q.z, a = u * ca - v * sa, b = u * sa + v * ca, side = Math.max(Math.abs(a), Math.abs(b)), lo = q.y0 + q.lift, hi = q.y1 + q.lift; for (const [h, on, r] of [[lo + .05, l > 0, q.r], [hi - .05, l < n - 1, l < n - 1 ? L[l + 1].r : 0]]) if (on) d = Math.min(d, Math.hypot(Math.max(0, side - r - .05), Math.max(0, Math.abs(y - h) - .07)) || -.02);
      if (side > 5) return; const dy = Math.max(0, lo - y, y - hi), h = clamp(y, lo, hi) - q.lift, e = this.house(w, s, a, h, b); if (e < h - 1e-6 || !l) d = Math.min(d, dy ? Math.hypot(Math.max(0, e), dy) : e);
    });
    return d;
  }
  floor(p, seed = 0) { const I = Math.round(p[0] / STEP), J = Math.round(p[2] / STEP), x = p[0] - I * STEP, z = p[2] - J * STEP, c = this.cell(seed, I, J); return (Math.max(Math.abs(x), Math.abs(z)) < HALF ? .02 : -.03) + this.plinth(c, this.size(c), x, z); }
  top() { return 16; }
  tour(s, seed) { const at = u => ({ p: [STEP / 2 + .18 * Math.sin(u * .09 + seed), 2.9 + 1.9 * Math.sin(u * .055 + seed), u] }), e = heading(at, s, .3, 2.6); return { p: at(s).p, yaw: e.yaw + .22 * Math.sin(s * .045 + seed * 2), pitch: e.pitch * .7 + .12, bank: .06 * Math.sin(s * .07), pace: 1.2 }; }
}
