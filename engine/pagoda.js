/* pagoda.js — a sky full of tiered towers. Each floats by itself: roofs that turn up at the corners above, and below the deck a
   smaller tower upside down, down to a drop at its tip. A bridge winds up among them, through great ribbed hoops.
   Dozens stand far off and near, high and low, between golden stars. */
import { add, mul, mad, cross, clamp, mix, norm, rng } from './vec.js?v=2.59.0';
import { Builder, Z, zone } from './build.js?v=2.59.0';
import { RUN } from './accrete.js?v=2.59.0';
import { WALKERS } from './critters.js?v=2.59.0';
import { UP, X, ZZ, TAU, seat, unseat } from './place.js?v=2.59.0';
import { Way, dark, SMALL } from './ways.js?v=2.59.0';

const LONG = 12, HW = .46, ring = a => [Math.cos(a), 0, Math.sin(a)], O = k => zone(Z.ORN, k), B = k => zone(Z.BAND, k), M = k => zone(Z.METAL, k), P = k => zone(Z.PLAIN, k), D = k => zone(Z.DARK, k);
/* one tower around the origin; its main deck is one wide and lies at 0. n: storeys above, m: below, sides: corners of its roofs */
function tower(seed, n, m, sides, slim) {
  const b = new Builder(), R = rng(seed), q = SMALL ? 14 : 22, pearls = (r, y, k, s, z) => { for (let i = 0; i < k; i++) b.sphere(add(mul(ring((i + .5) / k * TAU), r), [0, y, 0]), s, 4, 6, z); };
  const deck = (r, y, k) => { b.lathe([[r * .80, y - r * .16], [r * .97, y - r * .09], [r, y - r * .03], [r * .98, y], [r * .5, y + .002]], q, k % 2 ? O(3 + k) : B(3 + k), { tu: 10, tv: 1.4 }); b.lathe([[r * .99, y - r * .055], [r * 1.045, y - r * .03], [r * .99, y]], q, M(4)); pearls(r * .96, y + r * .035, SMALL ? 10 : Math.round(14 + r * 8), r * .036, P(5)); };
  const roof = (r, y, h, k) => { const N = sides || q, S = 5; for (let i = 0; i < N; i++) { const a0 = i / N * TAU, a1 = (i + 1) / N * TAU, at = (u, v) => { const e = sides ? Math.abs(v * 2 - 1) ** 2.4 : 0, rr = mix(r * .34, r * (1 + .10 * e), u), yy = y + h * (1 - u) ** 1.7 + (.10 + .20 * e) * h * u ** 5, A = ring(a0), C = ring(a1); return add(mul(add(mul(A, 1 - v), mul(C, v)), rr), [0, yy, 0]); };
      b.grid(S, sides ? 6 : 2, (u, v) => { const e = .02, p = at(u, v), du = add(at(Math.min(1, u + e), v), mul(at(Math.max(0, u - e), v), -1)), dv = add(at(u, Math.min(1, v + e)), mul(at(u, Math.max(0, v - e)), -1)); let nn = norm(cross(dv, du)); if (nn[1] < 0) nn = mul(nn, -1); return { p, n: nn, uv: [v * 2 + i, u * 3] }; }, k % 2 ? B(8 + k) : O(8 + k));
      if (sides) { const L = Array.from({ length: S + 1 }, (_, j) => add(at(j / S, 0), [0, .008, 0])); b.tube(L, r * .022, 5, M(4), { tu: 1 }); const tip = at(1, 0); b.sphere(add(tip, [0, r * .05, 0]), r * .045, 5, 7, M(4)); b.lathe([[r * .008, 0], [r * .008, -r * .10], [r * .05, -r * .13], [r * .05, -r * .20], [0, -r * .25]], 6, P(6), { c: tip }); } }
    b.lathe([[r * .98, y + (sides ? .08 : .10) * h], [r * .40, y + h * .02]], sides || q, B(20), { tu: 12, tv: 2 }); if (!sides) { b.lathe([[r, y + .08 * h], [r * 1.05, y + .12 * h], [r, y + .17 * h]], q, M(4)); pearls(r * 1.0, y + .02 * h, SMALL ? 8 : 16, r * .035, P(6)); } };
  const room = (r, y, h, k) => { b.lathe([[r, y], [r * .94, y + h]], sides ? sides * 2 : q, k % 2 ? O(12 + k) : B(12 + k), { tu: 8, tv: 1.4 }); const w = sides || 7; for (let i = 0; i < w; i++) { const d = ring((i + .5) / w * TAU); dark(b, add(mul(d, r * .93), [0, y + h * .10, 0]), d, r * .16, h * .55, D(60 + (i + k) % 6)); } b.lathe([[r * 1.02, y], [r * 1.05, y + h * .06], [r * 1.0, y + h * .10]], q, M(4)); };
  deck(1, 0, 0); let y = 0, r = slim ? .46 : .66; for (let i = 0; i < n; i++) { const h = r * (slim ? .95 : .62); room(r * .82, y, h, i); roof(r * 1.42, y + h * .90, r * .62, i); y += h * .90 + r * .50; if (i < n - 1) { deck(r * .80, y + r * .10, i + 1); y += r * .10; } r *= slim ? .80 : .70; }
  b.lathe([[r * .5, y - r * .1], [r * .62, y + r * .4], [r * .30, y + r * .9], [r * .12, y + r * 1.1], [r * .20, y + r * 1.4], [r * .06, y + r * 1.7], [0, y + r * 3.4]], 10, M(4)); const top = y + r * 3.4;
  y = -.12; r = .80; for (let i = 0; i < m; i++) { b.turn(u => [mix(r, r * .46, u) * (1 + .22 * Math.sin(u * Math.PI)), y - r * .62 * u], 7, q, i % 2 ? O(30 + i) : B(30 + i), { tu: 9, tv: 2 }); y -= r * .62; r *= .46; b.lathe([[r * 1.5, y + r * .10], [r * 1.62, y - r * .04], [r * 1.5, y - r * .18]], q, M(4)); pearls(r * 1.55, y - r * .22, SMALL ? 6 : 10, r * .14, P(6)); r *= 1.30; }
  b.turn(u => [r * .60 * Math.sin(Math.PI * (.35 + .65 * u)) , y - r * 1.3 * u], 6, 10, M(4)); return Object.assign(b.done(), { top, low: y - r * 1.3 });
}
function star() { const b = new Builder(), p = [], n = 4; for (let i = 0; i < n * 2; i++) { const a = i / n / 2 * TAU, r = i % 2 ? .16 : i % 4 ? .62 : 1; p.push([Math.cos(a) * r, Math.sin(a) * r, 0]); } for (const s of [1, -1]) for (let i = 0; i < n * 2; i++) { const a = p[i], c = p[(i + 1) % (n * 2)], m = [0, 0, .14 * s], nn = norm(cross(add(c, mul(a, -1)), add(m, mul(a, -1)))), k = nn[2] * s < 0 ? mul(nn, -1) : nn, z = M(4); b.tri(b.vert(a, k, 0, 0, z), b.vert(c, k, 1, 0, z), b.vert(m, k, .5, 1, z)); } return b.done(); }
const KINDS = [[3, 2, 6, false], [2, 2, 0, false], [4, 3, 8, true], [1, 3, 0, false], [5, 2, 6, true]];
export class Pagodas extends Way {
  get L() { return LONG; } get climb() { return 1.7; } get tall() { return 16; } get wide() { return 14; } get near() { return [1, 2]; } get fog() { return [8, 27, .93, 0]; } get sway() { return .14; } get ahead() { return 2.2; } get shade() { return 8; }
  road(z) { const a = z / LONG * TAU; return 1.25 * Math.sin(a) + .4 * Math.sin(a * 2 + 1); }
  extra() { return { ...Object.fromEntries(KINDS.map((k, i) => ['pag' + i, tower(31 + i * 7, ...k)])), spark: star() }; }
  parts(kit) { return { base: [0, 1, 2].map(k => Object.assign(this.piece(kit, k), { tone: 700 })), one: KINDS.map((_, k) => this.one(kit, k)) }; }
  /* a tower one meets close by: lanterns, and people round its deck */
  one(kit, k) { const q = kit(985 + k), { R, put, who } = q; put('pag' + k, [0, 0, 0], X, UP, ZZ, 1, { tile: 1 }); const n = SMALL ? 4 : 8; for (let i = 0; i < n; i++) { const a = (i + .3 * R()) / n * TAU, d = ring(a); who(R.pick(['stand', 'point', 'stand', 'sit']), mul(d, .84), d, { idle: 1 }); } for (let i = 0; i < 6; i++) { const d = ring((i + .5) / 6 * TAU); put('lantern', add(mul(d, .97), [0, -.20, 0]), X, UP, ZZ, .055, { house: 3 }); } return q.done(true, true); }
  /* the small ones of a piece: they stand in it once and for all */
  dots(k) { const L = this.D ||= []; if (L[k]) return L[k]; const R = rng(4100 + k), out = L[k] = []; for (let i = 0; i < 900 && out.length < (SMALL ? 34 : 78); i++) { const s = out.length < 14 ? R.f(.45, .80) : R.f(.10, .34), z = R.f(s, LONG - s), d = (R.ok(.5) ? 1 : -1) * R.f(1.15 + s * 1.5, 11), x = this.road(z) + d, y = this.level(z) + R.f(-5.5, 7); if (out.every(q => Math.hypot(q[0] - x, q[2] - z) > (q[3] + s) * 1.15 || Math.abs(q[1] - y) > (q[3] + s) * 2.6)) out.push([x, y, z, s, R.i(0, 4), R() * TAU]); } return out; }
  piece(kit, k) {
    const q = kit(970 + k), { R, B: b, put, who, pet } = q, W = this, L = LONG, side = z => norm([1, 0, -W.slope(z)]), at = (z, o, h) => add(mad([W.road(z), W.level(z), z], side(z), o), [0, h, 0]);
    for (const [x, y, z, s, kind, a] of this.dots(k)) { const f = [Math.sin(a), 0, Math.cos(a)]; put('pag' + kind, [x, y, z], cross(UP, f), UP, f, s, { tile: 1 }); }
    for (let i = 0; i < (SMALL ? 40 : 110); i++) { const z = R() * L, d = (R.ok(.5) ? 1 : -1) * R.f(1.2, 9), a = R.f(-.5, .5), f = [Math.sin(a), 0, Math.cos(a)]; put('spark', [W.road(z) + d, W.level(z) + R.f(-4.5, 6.5), z], cross(UP, f), UP, f, R.f(.07, .22), { tile: 1 }); }
    /* the bridge: steps on it, a carved belly under it, rails with small roofs on their posts */
    const N = Math.round(L / RUN / 1.02), A = [], C = []; for (let i = 0; i < N; i++) { const z = (i + .5) / N * L, s = side(z), T = norm([W.slope(z), 0, 1]), p = [W.road(z), W.level(z), z]; put('cube', add(p, [0, -.03, 0]), s, UP, T, [HW, .03, L / N * .55], { seed: 30 + i % 4, tile: 1 }); A.push(mad(p, s, .20)); C.push(mad(p, s, -.20)); if (i % 6 === 0) for (const e of [1, -1]) { put('rodm', at(z, e * HW, .08), s, UP, T, [.009, .09, .009]); if (i % 24 === 0) put('lantern', at(z, e * HW, .22), X, UP, ZZ, .055, { house: 3 }); } }
    const m = 60; for (const e of [1, -1]) b.tube(Array.from({ length: m + 1 }, (_, i) => at(i / m * L, e * HW, .17)), .014, 6, M(6), { tu: 1 });
    b.grid(m, 8, (u, v) => { const a = v * Math.PI, z = u * L, c = Math.cos(a), s = Math.sin(a); return { p: at(z, c * (HW + .05), -.05 - s * .24), n: norm(add(mul(side(z), c), [0, -s, 0])), uv: [u * 40, v * 3] }; }, O(41)); for (const e of [1, -1]) b.tube(Array.from({ length: m + 1 }, (_, i) => at(i / m * L, e * (HW + .05), -.05)), .035, 6, B(42), { tu: 1 });
    /* great ribbed hoops round the way */
    for (let h = 0; h < 2; h++) { const z = (h + .5) / 2 * L, s = side(z), c = at(z, 0, .75), r = 2.0 + .35 * h, on = (a, e) => add(add(c, mul(s, Math.cos(a) * (r + e))), [0, Math.sin(a) * (r + e), 0]), n = SMALL ? 36 : 60; for (const e of [-.11, .11]) b.tube(Array.from({ length: n }, (_, i) => on(i / n * TAU, e)), .030, 6, M(6), { closed: true, tu: 1 }); for (let i = 0; i < n; i++) b.tube([on(i / n * TAU, -.13), on(i / n * TAU, .13)], .020, 4, zone(Z.BONE, 44), { tu: 1 }); for (let i = 0; i < 8; i++) put('ball', on(i / 8 * TAU, .2), X, UP, ZZ, .085, { seed: 60 + i % 3 }); }
    const n = SMALL ? 7 : 14; for (let i = 0; i < n; i++) { const Q = i % 2 ? A : C, a = Math.min(Q.length - 2, Math.floor((i + R()) / n * Q.length)), d = R.ok(.6) ? 1 : -1; who('stand', Q[a], [0, 0, d], { path: Q, at: a, dir: d }); } { const G = A.map((p, i) => mul(add(p, C[i]), .5)), a = 24 + k * 30; pet(R.pick(WALKERS), G[a], ZZ, { path: G, at: a, dir: 1 }, null, 1); }
    return q.done(true, true);
  }
  /* the large ones of length j: [x, y, z, size, kind], where the way begins at z = 0 */
  large(seed, j) { const key = seed + '|' + j; if (!this.G || this.G.size > 60) this.G = new Map(); let L = this.G.get(key); if (L) return L; const H = k => this.hash(seed + 60 + k, j, 11); L = []; for (let i = 0; i < 8; i++) { const giant = i === 7 && H(90) < .75, s = giant ? 2.5 + .7 * H(91) : .85 + .75 * H(i), e = i % 2 ? 1 : -1, z = (i % 4 + .2 + .6 * H(i + 10)) / 4 * LONG, d = giant ? 5.6 + 1.5 * H(92) : 1.35 + s * 1.05 + (i < 4 ? .5 : 3.2) * H(i + 20); L.push([this.road(z) + e * d, this.level(z) + (giant ? -1.2 + 2 * H(93) : -1.9 + 3.6 * H(i + 30)), z, s, Math.floor(H(i + 40) * 5), H(i + 50) * TAU]); } this.G.set(key, L); return L; }
  more(g, o, j, p) { this.large(o.seed, j).forEach(([x, y, z, s, k, a], i) => { const b = a + .10 * Math.sin(o.t * .11 + i), f = [Math.sin(b), 0, Math.cos(b)], A = [cross(UP, f), UP, f], c = [x + p[0], y + p[1] + .07 * s * Math.sin(o.t * .30 + i * 1.7 + j), z + p[2]]; g.put(this.W.one[k], seat(A, c, s), add(c, [0, s * .3, 0]), s * 3.1, { scale: s, tint: 11 + (i * 37 + j * 53 & 1023), inv: unseat(A, c, s) }); }); }
  lit(at, y) { return [this.road(at[2] + 20) * .4 - at[0], y + 4.2, 20, 11, .42]; }
  clear(seed, p) {
    const z = p[2], x = Math.abs(p[0] - this.road(z)) / Math.hypot(1, this.slope(z)), h = p[1] - this.level(z), box = (a, b, w, t) => { const u = Math.abs(a) - w, v = Math.abs(b) - t; return Math.hypot(Math.max(u, 0), Math.max(v, 0)) + Math.min(0, Math.max(u, v)); };
    let d = Math.min(box(x, h + .15, HW + .08, .15), box(x - HW, h + .05, .02, .24)); const j = Math.floor(z / LONG), post = ([a, b, c, s], y0) => { const e = p[1] - b - y0; if (e > s * 2.4 || e < -s * 1.9) return; d = Math.min(d, Math.hypot(p[0] - a, z - c) - s * (e > 0 ? 1.06 - .30 * e / s : 1.06 + .42 * e / s)); };
    for (let i = j - 1; i <= j + 1; i++) for (const q of this.large(seed, i)) post([q[0], q[1], q[2] + i * LONG, q[3]], i * this.climb); return d;
  }
  floor(p) { return this.level(p[2]); } get low() { return -1e6; } top() { return 1e6; } pace() { return 1.2; }
  high(s, seed) { return .95 + .55 * Math.sin(s * .16 + seed); } tip(s, h) { return .03 - .05 * (h - .9); }
}
