/* ways.js — three worlds along a winding way: a canyon of towers with a shining road that climbs through it,
   a forest of giant mushrooms, and halls that look grown rather than built, like coral or the inside of a bone.
   Each is a piece of land one length long that fits onto itself, in a few versions. */
import { add, mul, mad, cross, clamp, mix, norm, smooth, rng } from './vec.js?v=2.39.0';
import { Builder, Z, zone, surfaceNets, dress } from './build.js?v=2.39.0';
import { RUN, FIG } from './accrete.js?v=2.39.0';
import { ODDITIES, WALKERS } from './critters.js?v=2.39.0';
import { UP, X, ZZ, TAU, seat, unseat, gather } from './place.js?v=2.39.0';
/* openwork: it keeps all its corners, near and far */
export const whole = m => Object.assign(m, { whole: true });
export const SMALL = typeof screen !== 'undefined' && Math.min(screen.width, screen.height) < 700, ring = a => [Math.cos(a), 0, Math.sin(a)], turned = a => { const f = [Math.sin(a), 0, Math.cos(a)]; return [cross(UP, f), UP, f]; };
/* what they have in common. L: one length, climb: how much higher the next one lies, road(z): where the way runs */
export class Way {
  constructor(hash) { this.hash = hash; }
  get climb() { return 0; }
  level(z) { return z / this.L * this.climb; }
  slope(z) { return (this.road(z + .05) - this.road(z - .05)) / .1; }
  scene(o) {
    const { seed, at, eye, sea, t } = o, g = gather(o, 4), L = this.L, j0 = Math.floor(at[2] / L), n = o.lean ? this.near[0] : this.near[1], N = this.W.base.length;
    for (let j = j0 - n; j <= j0 + n; j++) {
      const z = j * L - at[2], h = this.hash(seed + 7, j, 3), p = [-at[0], j * this.climb, z], m = add(p, [0, this.tall / 2 + this.climb / 2, L / 2]), dz = Math.max(0, Math.abs(z + L / 2) - L / 2), k = (j % N + N + Math.floor(this.hash(seed + 2, 1, 1) * N)) % N;
      g.put(this.W.base[k], seat([X, UP, ZZ], p), m, this.wide, { dist: Math.max(.03, dz), tint: 3 + seed * 37 % 900, inv: unseat([X, UP, ZZ], p) });
      if (this.more) this.more(g, o, j, p, m, h);
      if (sea) sea.jelly((W, M, q, r, s, tint) => { const c = [this.road(j * L + L / 2) - at[0] + .7, this.level(j * L + L / 2) + 2.2, z + L / 2]; M[12] += c[0]; M[13] += c[1]; M[14] += c[2]; g.put(W, M, add(q, c), r, { scale: s, tint }); }, [0, 0, 0], .30, t, (j & 31) + 2);
    }
    const y = this.level(at[2]), G = this.lit(at, y, t); return { items: g.list(), bend: [0, 0], at: [at[0], at[2]], near: .03, far: 60, fog: this.fog, glow: G, shadow: [0, y + .5, o.view.f[2] < 0 ? -2.5 : 2.5, this.shade || 7] };
  }
  floor(p) { return this.level(p[2]) + (this.ground ? this.ground(p[0] - this.road(p[2]), p[2]) : 0); }
  pace() { return 1; } get eye() { return .19; }
  mode(T) { const z = T.p[2]; if (Math.abs(T.p[0] - this.road(z)) > .4) T.p[0] = this.road(z); }
  /* how far along z one has come after going s of the way: the same speed in the bends as on the straight */
  along(s) { const n = 240, L = this.L; if (!this.arc) { const A = this.arc = [0]; for (let i = 1; i <= n; i++) A.push(A[i - 1] + L / n * Math.hypot(1, this.slope((i - .5) / n * L), this.climb / L)); } const A = this.arc, all = A[n], k = Math.floor(s / all), w = s - k * all; let lo = 0, hi = n; while (hi - lo > 1) { const m = lo + hi >> 1; A[m] <= w ? lo = m : hi = m; } return (k + (lo + (w - A[lo]) / (A[hi] - A[lo])) / n) * L; }
  tour(s, seed) {
    const z = this.along(s), h = this.high(s, seed), side = this.sway * Math.sin(s * .21 + seed), at = v => [this.road(v) + side, this.level(v) + h, v], p = at(z), q = at(z + this.ahead), yaw = Math.atan2(q[0] - p[0], q[2] - p[2]), was = Math.atan2(at(z + this.ahead - .5)[0] - at(z - .5)[0], this.ahead);
    return { p, yaw, pitch: Math.atan2(q[1] - p[1], this.ahead) + this.tip(s, h), bank: .20 * Math.tanh((yaw - was) * 1.6), pace: 1 };
  }
}
/* somebody going along the way: points a step apart */
export const lane = (W, z, off, lift) => { const s = W.slope(z), k = 1 / Math.hypot(1, s); return [W.road(z) + off * k, W.level(z) + (W.ground ? W.ground(off, z) : 0) + lift, z - off * k * s]; };      // just where pave() lays the ground
export const steps = (W, z0, z1, off, lift) => { const P = []; let q = null; for (let z = z0; z < z1; z += .004) { const p = lane(W, z, off, lift); if (!q || Math.hypot(p[0] - q[0], p[2] - q[2]) >= RUN) P.push(q = p); } return P; };
function crowd(W, q, n, off, lift, beasts) {
  const { R, who, pet } = q, P = steps(W, .25, W.L - .25, off[0], lift), Q = steps(W, .25, W.L - .25, off[1], lift);
  for (let i = 0; i < n; i++) { const L = i % 2 ? P : Q, at = Math.min(L.length - 2, Math.floor((i + R()) / n * L.length)), d = R.ok(.5) ? 1 : -1; who('stand', L[at], [0, 0, d], { path: L, at, dir: d }); }
  for (let i = 0; i < beasts; i++) { const M = steps(W, .1, W.L - .1, (off[0] + off[1]) / 2, lift), at = Math.floor((i + .5) / beasts * M.length); pet(R.pick(WALKERS), M[at], [0, 0, 1], { path: M, at, dir: 1 }, null, 1); }
}
/* the way itself: n strips across, each with its own cloth. bands: [from, to, zone, repeats per length across, along] */
function pave(W, B, bands, lift) {
  const n = 64, L = W.L; const len = [0]; for (let i = 1; i <= n; i++) len.push(len[i - 1] + L / n * Math.hypot(1, W.slope((i - .5) / n * L)));
  for (const [a, b, z, across, along] of bands) { const reps = Math.round(len[n] * along); B.grid(n, 1, (u, v) => { const i = Math.round(u * n), zz = u * L, s = W.slope(zz), k = 1 / Math.hypot(1, s), off = v ? a : b; return { p: [W.road(zz) + off * k, W.level(zz) + (W.ground ? W.ground(off, zz) : 0) + lift, zz - off * k * s], n: norm([0, 1, -W.climb / L]), uv: [len[i] / len[n] * reps, (v ? 0 : 1) * across] }; }, z); }
}
/* ── the canyon ── */
export const dark = (b, c, d, w, h, z) => { const t = cross(UP, d); b.box(add(c, [0, h * .4, 0]), mul(t, w), [0, h * .6, 0], mul(d, .05), z, 0); b.lathe([[w, 0], [w, .05], [0, .05]], 10, z, { c: add(c, [0, h, 0]), X: t, Y: d }); };
export function towers() {
  const O = k => zone(Z.ORN, k), P = k => zone(Z.PLAIN, k), M = k => zone(Z.METAL, k), B = k => zone(Z.BAND, k), D = k => zone(Z.MEDAL, k), K = k => zone(Z.DARK, k), T = {};
  const windows = (b, rows, r, n, w, h, k = 0) => rows.forEach((y, j) => { for (let i = 0; i < n; i++) { const d = ring((i + (j & 1) * .5 + k) / n * TAU); dark(b, add(mul(d, r(y)), [0, y, 0]), d, w, h, K(70 + (i * 3 + j) % 9)); } });
  const cornice = (b, r, y) => { b.lathe([[r, y], [r * 1.16, y + .07], [r * 1.16, y + .16], [r, y + .2]], 24, M(3)); for (let i = 0; i < 16; i++) b.sphere(add(mul(ring(i / 16 * TAU), r * 1.16), [0, y + .11, 0]), .045, 4, 6, P(5)); };
  const make = f => { const b = new Builder(); f(b); return b.done(); };
  T.cany0 = make(b => { b.lathe([[1, 0], [.94, 1.5]], 26, O(1), { tu: 6, tv: 1.2 }); cornice(b, .94, 1.5); b.lathe([[.82, 1.7], [.78, 3.1]], 26, B(2), { tu: 8, tv: 2 }); cornice(b, .78, 3.1); b.lathe([[.62, 3.3], [.60, 4.2]], 22, O(4), { tu: 5, tv: 1.4 }); b.turn(u => [.80 * Math.cos(u * 1.55) * (1 + .34 * Math.sin(u * 3.1)), 4.15 + 1.35 * u], 12, 26, B(6), { tu: 9, tv: 4 }); b.lathe([[.06, 5.4], [.02, 6.1], [0, 6.1]], 6, M(3)); b.sphere([0, 5.75, 0], .10, 6, 8, M(3)); windows(b, [.55], () => .97, 7, .17, .42); windows(b, [1.95, 2.5], () => .80, 7, .11, .28); windows(b, [3.5], () => .61, 6, .10, .32); });
  T.cany1 = make(b => { let y = 0; for (let i = 0; i < 5; i++) { const r = 1 - i * .13, h = 1.0 - i * .05; b.lathe([[r, y], [r * .96, y + h]], 8, i % 2 ? B(1 + i) : O(1 + i), { tu: 8, tv: 1.6 }); b.lathe([[r * .96, y + h], [r * 1.14, y + h + .05], [r * 1.14, y + h + .12], [r * .8, y + h + .13]], 8, M(8)); for (let k = 0; k < 8; k++) { const d = ring((k + .5) / 8 * TAU); if ((k + i) % 2) dark(b, add(mul(d, r * .90), [0, y + h * .30, 0]), d, .14 - i * .01, .34, K(60 + k)); else b.lathe([[.17, 0], [.17, .06], [.13, .08], [.13, .08, D(20 + i)], [0, .08]], 14, M(9), { c: add(mul(d, r * .89), [0, y + h * .5, 0]), Y: d, X: cross(UP, d) }); } y += h + .12; } b.lathe([[.52, y], [.06, y + 1.4], [0, y + 1.5]], 8, B(12), { tu: 8, tv: 4 }); });
  T.cany2 = make(b => { b.lathe([[.7, 0], [.52, .4], [.46, 3.4], [.62, 3.7]], 20, O(1), { tu: 5, tv: 1.1 }); for (const y of [1.0, 2.2]) b.lathe([[.50, y], [.95, y + .16], [.95, y + .24], [.50, y + .25]], 24, B(3), { tu: 14, tv: 3 }); b.turn(u => [1.12 * Math.cos(u * 1.55), 3.66 + .72 * Math.sin(u * 1.55)], 8, 30, O(7), { tu: 9, tv: 3 }); b.lathe([[1.12, 3.66], [.55, 3.62]], 30, B(8), { tu: 18, tv: 2 }); for (let i = 0; i < 9; i++) { const d = ring(i / 9 * TAU); b.lathe([[.17, 0], [.17, .05], [.13, .06, D(24)], [0, .06]], 14, M(9), { c: add(mul(d, .86), [0, 4.08, 0]), Y: norm(add(d, [0, 1.0, 0])), X: cross(UP, d) }); } windows(b, [.4, 1.5, 2.7], () => .48, 5, .11, .36); });
  T.cany3 = make(b => { const n = 8; for (let i = 0; i < n; i++) { const d = ring(i / n * TAU); b.lathe([[.17, 0], [.13, .15], [.12, 1.35], [.18, 1.5]], 10, O(2 + i % 2), { c: mul(d, .82), tu: 3, tv: 1.4 }); } b.lathe([[.55, 0], [.55, 1.5]], 16, K(9)); b.lathe([[1.05, 1.5], [1.12, 1.56], [1.12, 1.74], [1.0, 1.8]], 26, B(5), { tu: 20, tv: 4 }); b.turn(u => [1.0 * Math.cos(u * 1.55), 1.78 + 1.05 * Math.sin(u * 1.55)], 9, 30, O(6), { tu: 8, tv: 4 }); b.lathe([[.32, 2.72], [.30, 3.3]], 14, B(7), { tu: 8, tv: 3 }); windows(b, [2.82], () => .30, 6, .07, .30); b.turn(u => [.40 * Math.cos(u * 1.55) * (1 + .3 * Math.sin(u * 3.1)), 3.28 + .7 * u], 8, 18, B(8), { tu: 7, tv: 3 }); b.lathe([[.04, 3.9], [0, 4.5]], 6, M(3)); });
  T.cany4 = make(b => { for (let i = 0; i < 4; i++) { const a = i * .42, c = Math.cos(a), s = Math.sin(a), w = .72 - i * .10; b.box([0, .5 + i * 1.02, 0], [w * c, 0, w * s], [0, .5, 0], [-w * s, 0, w * c], O(1 + i), .05); for (let k = 0; k < 4; k++) { const e = a + k * TAU / 4, d = ring(e); if ((k + i) % 2) dark(b, add(mul(d, w - .03), [0, .28 + i * 1.02, 0]), d, .17, .40, K(80 + k)); else b.lathe([[.32, 0], [.32, .05], [.26, .08], [.26, .08, D(30 + i)], [0, .08]], 18, M(9), { c: add(mul(d, w), [0, .5 + i * 1.02, 0]), Y: d, X: cross(UP, d) }); } } b.sphere([0, 4.55, 0], .46, 14, 22, B(9), { tu: 8, tv: 6 }); b.lathe([[.05, 4.95], [0, 5.6]], 6, M(3)); });
  return T;
}
const TALL = [6.1, 6.6, 4.4, 4.5, 5.6];
export class Canyon extends Way {
  get L() { return 9; } get climb() { return 3.0; } get tall() { return 9; } get wide() { return 9.5; } get near() { return [2, 3]; } get fog() { return [10, 24, 1, 0]; } get sway() { return .12; } get ahead() { return 1.9; }
  road(z) { const a = z / 9 * TAU; return 1.15 * Math.sin(a * 2) + .75 * Math.sin(a + 1.3); }
  /* the sides climb steeply away from the road */
  ground(d, z) { const e = Math.max(0, Math.abs(d) - .50); return e * e * .22 / (1 + e * .10) + (e > 0 ? .10 * Math.sin(z / 9 * TAU * 3 + d * 2.1) * Math.min(1, e) : 0); }
  extra() { return towers(); }
  parts(kit) { return { base: [0, 1, 2].map(k => Object.assign(this.piece(kit, k), { tone: 700 })) }; }
  piece(kit, k) {
    const q = kit(870 + k), { R, B, put, who, zk } = q, W = this, L = this.L, far = 7.2;
    pave(W, B, [[-.36, .36, zone(15, 1), 5, 6.5], [.36, .43, zone(Z.METAL, 60), 1, 2], [-.43, -.36, zone(Z.METAL, 60), 1, 2]], .05); for (const s of [1, -1]) { B.grid(64, 1, (u, v) => { const zz = u * L, x = W.slope(zz), e = 1 / Math.hypot(1, x), off = s * .43; return { p: [W.road(zz) + off * e, W.level(zz) + (s > 0 === v > .5 ? .05 : -.25), zz - off * e * x], n: [s * e, 0, -s * e * x], uv: [u * 60, s > 0 === v > .5 ? 1 : 0] }; }, zone(Z.BAND, 62)); }
    /* the slopes */
    for (const s of [1, -1]) B.grid(36, 20, (u, v) => { const zz = u * L, d = s * mix(.42, far, (s > 0 ? v : 1 - v) ** 1.0), f = (a, b) => W.level(b) + W.ground(a - W.road(b), b), x = W.road(zz) + d, y = f(x, zz) - .02; return { p: [x, y, zz], n: norm([f(x - .05, zz) - f(x + .05, zz), .1, f(x, zz - .05) - f(x, zz + .05)]), uv: [x * 1.55, zz / L * 14] }; }, zone(Z.ORN, 63));
    /* towers, the great ones first, and everything smaller in between. What stands near an end keeps clear of what the next piece has there */
    const T = [], spot = (d0, d1, r) => { for (let i = 0; i < 50; i++) { const z = R.f(0, L), d = (R.ok(.5) ? 1 : -1) * R.f(d0, d1), x = W.road(z) + d; let ok = z > r * .7 && z < L - r * .7; for (let v = -r; v <= r && ok; v += .15) if (Math.abs(x - W.road(z + v)) < r + .50) ok = false; if (ok && T.every(t => Math.hypot(t[0] - x, t[1] - z) > (t[2] + r) * .90)) { T.push([x, z, r]); return [x, W.level(z) + W.ground(d, z) - .12 - r * .2, z, r, d]; } } return null; };
    const build = (n, d0, d1, r0, r1, h0, h1) => { for (let i = 0; i < n; i++) { const r = R.f(r0, r1), p = spot(d0, d1, r); if (!p) continue; const kind = R.i(0, 4), h = R.f(h0, h1) * (.8 + Math.abs(p[4]) * .14), A = turned(R() * TAU); put('cany' + kind, p.slice(0, 3), A[0], A[1], A[2], [r, h * r * 5 / TALL[kind] , r], { tile: 1 }); if (r > .3 && R.ok(.5)) { const a = R() * TAU, top = [2, 3].includes(kind); if (!top) who(R.pick(['stand', 'point']), add(p.slice(0, 3), [Math.sin(a) * r * 1.1, h * r * 5 / TALL[kind] * (kind ? 1.12 : 1.70), Math.cos(a) * r * 1.0]), [Math.sin(a), 0, Math.cos(a)]); } } };
    build(9, 1.1, 2.6, .34, .52, .9, 1.5); build(16, 2.2, 6.6, .50, .85, 1.0, 1.9); build(SMALL ? 26 : 46, .8, 5.2, .16, .30, .9, 1.7); build(SMALL ? 14 : 34, .66, 3.2, .09, .15, .8, 1.5);
    const small = ['shroom', 'parasol', 'agave', 'thistle', 'dome', 'ball', 'medal', 'finial', ...ODDITIES]; for (let i = 0; i < (SMALL ? 20 : 54); i++) { const r = R.f(.06, .15), p = spot(.62, 2.6, r); if (p) { const A = turned(R() * TAU); put(R.pick(small), add(p.slice(0, 3), [0, .10, 0]), A[0], A[1], A[2], r, { tile: 1 }); } }
    /* round places at the bends, a lamp here and there, and people everywhere */
    for (let i = 0; i < 8; i++) { const z = (i + .5) / 8 * L, s = i % 2 ? 1 : -1, x = W.road(z) + s * .52, y = W.level(z) + .05; put('rodm', [x, y + .16, z], X, UP, ZZ, [.012, .20, .012]); put('ball', [x, y + .40, z], X, UP, ZZ, .062, { house: 3 }); if (i % 2) who('point', lane(W, z, s * .29, .05), [-s, 0, 0], { wave: 1 }); }
    crowd(W, q, SMALL ? 9 : 17, [.17, -.17], .05, 3); for (let i = 0; i < 4; i++) { const z = R.f(.3, L - .3), a = R() * TAU, A = turned(a); put('balloon', [W.road(z) + R.f(1.2, 2.6) * (i % 2 ? 1 : -1), W.level(z) + R.f(3.4, 5.5), z], A[0], A[1], A[2], R.f(.24, .42), { tile: 1 }); } return q.done(true, true);
  }
  lit(at, y) { return [this.road(at[2] + 21) * .3 - at[0], y + 10.2, 22, 13, .35]; }
  clear(seed, p) { const d = Math.abs(p[0] - this.road(p[2])) / Math.hypot(1, this.slope(p[2]) * .8), h = p[1] - this.level(p[2]); return Math.max(.54 + Math.max(0, h - .6) * .30 - d, h - 6.4); }
  top(p) { return this.level(p[2]) + 9; } floor(p) { return this.level(p[2]) + .05; }
  high(s, seed) { return .62 + 1.5 * smooth(.35, 1, .5 + .5 * Math.sin(s * .13 + seed)); } tip(s, h) { return .10 - .22 * smooth(.8, 2, h); }
}
/* ── the mushroom forest ── */
export class Shroom extends Way {
  get L() { return 9; } get tall() { return 6; } get wide() { return 9.6; } get near() { return [1, 2]; } get fog() { return [5, 17, 1, 0]; } get sway() { return .16; } get ahead() { return 2.2; }
  road(z) { const a = z / 9 * TAU; return .95 * Math.sin(a) + .28 * Math.sin(a * 3 + 1); }
  ground(d, z) { const e = Math.max(0, Math.abs(d) - .45); return .16 * Math.min(1, e) * (1 + Math.sin(d * 1.3 + 1) * Math.sin(z / 9 * TAU * 2)) + e * e * .012; }
  parts(kit) { return { base: [0, 1].map(k => Object.assign(this.piece(kit, k), { tone: 700 })) }; }
  piece(kit, k) {
    const q = kit(880 + k), { R, B, put, who, pet } = q, W = this, L = this.L, far = 7.5;
    pave(W, B, [[-.30, .30, zone(Z.ORN, 60), 1, 1.8], [.30, .38, zone(Z.BAND, 61), 1, 10], [-.38, -.30, zone(Z.BAND, 61), 1, 10]], .02);
    B.grid(40, 48, (u, v) => { const zz = u * L, x = mix(-far, far, v), f = (a, b) => W.ground(a - W.road(b), b), y = f(x, zz); return { p: [x, y, zz], n: norm([f(x - .05, zz) - y, .05, f(x, zz - .05) - y]), uv: [x * 1.33, zz / L * 12] }; }, zone(Z.ORN, 62));
    const T = [], spot = (d0, d1, foot, capR, h) => { for (let i = 0; i < 60; i++) { const z = R.f(0, L), d = (R.ok(.5) ? 1 : -1) * R.f(d0, d1), x = W.road(z) + d; let ok = true; for (let v = -foot - .1; v <= foot + .1 && ok; v += .12) if (Math.abs(x - W.road(z + v)) < foot + .48) ok = false; if (h < 1.5 && ok) for (let v = -capR; v <= capR && ok; v += .15) if (Math.abs(x - W.road(z + v)) < capR + .40) ok = false; if (ok && T.every(t => { const dz = Math.min(Math.abs(t[1] - z), L - Math.abs(t[1] - z)), D = Math.hypot(t[0] - x, dz); return D > t[2] + foot + .05 && (Math.abs(t[4] - h) > .55 || D > (t[3] + capR) * .82); })) { T.push([x, z, foot, capR, h]); return [x, W.ground(d, z) - .05, z]; } } return null; };
    const KIND = [['shroom', 1.96, 1.96, .26], ['parasol', 2.1, 1.6, .17], ['morel', 2.5, 1.7, .30], ['shroomtown', 2.5, 1.2, .32], ['button', 1.96, 1.96, .26]], grow1 = (n, d0, d1, s0, s1, kinds) => { for (let i = 0; i < n; i++) { const [id, , capY, st] = KIND[kinds[i % kinds.length]], s = R.f(s0, s1), t = id === 'parasol' ? 1.35 : 1, p = spot(d0, d1, s * st * 1.3, s, capY * s * t); if (!p) continue; const A = turned(R() * TAU); put(id, p, A[0], A[1], A[2], [s, s * t, s], { tile: s > .8 ? 2 : 1 });
      if (s > .7) { /* somebody lives in the stem */ const a = Math.atan2(W.road(p[2]) - p[0], .2), d = [Math.sin(a), 0, Math.cos(a)], t1 = cross(UP, d), c = add(p, add(mul(d, s * st * 1.08), [0, .05, 0])); dark(B, c, d, .10, .30, zone(Z.DARK, 70)); put('ball', add(c, add(mul(d, .10), [0, .46, 0])), t1, UP, d, .045, { house: 3 }); for (const y of [.62, .95]) dark(B, add(p, add(mul(d, s * st * .96), [0, y * s * 1.05, 0])), d, .06, .15, zone(Z.DARK, 71)); who(R.pick(['stand', 'rest', 'point']), add(c, add(mul(d, .16), [0, -.04, 0])), d, { idle: 1 }); if (R.ok(.6)) for (let e = 0; e < 5; e++) { const h = .3 + e * .16, aa = a + e * .7 - 1.4, g = [Math.sin(aa), 0, Math.cos(aa)]; put('lantern', add(p, add(mul(g, s * .80), [0, capY * s * t * .57 - .05 - .1 * (e % 2), 0])), t1, UP, d, .06, { house: 3 }); } } } };
    grow1(9, 1.2, 6.2, 1.15, 1.9, [0, 1, 3, 0, 2]); grow1(14, .95, 6.5, .55, .95, [1, 0, 2, 3, 1]); grow1(30, .62, 5, .20, .42, SMALL ? [4, 1, 4, 2, 4] : [0, 1, 2, 0]); grow1(SMALL ? 30 : 84, .44, 3.4, .05, .15, [4]);
    for (let i = 0; i < (SMALL ? 26 : 64); i++) { const s = R.f(.10, .30), p = spot(.5, 5, s * .5, s, .3); if (p) { const A = turned(R() * TAU); put(R.pick(['agave', 'thistle', 'agave', 'corkscrew', 'octo', ...ODDITIES]), p, A[0], A[1], A[2], s * .7, { tile: 1 }); } }
    crowd(W, q, 8, [.14, -.14], .02, 5); for (let i = 0; i < 6; i++) { const z = (i + .5) / 6 * L, s = i % 2 ? 1 : -1, x = W.road(z) + s * .47, y = W.ground(.47, z); put('rodm', [x, y + .14, z], X, UP, ZZ, [.010, .16, .010]); put('lantern', [x, y + .42, z], X, UP, ZZ, .062, { house: 3 }); } return q.done(true, true);
  }
  lit(at) { return [this.road(at[2] + 15) - at[0], 2.0, 15.5, 7, .55]; }
  clear(seed, p) { const d = Math.abs(p[0] - this.road(p[2])) / Math.hypot(1, this.slope(p[2]) * .8); return Math.max(.62 + .10 * Math.max(0, p[1] - .5) - d, p[1] - 5); }
  top() { return 7; } floor(p) { return this.ground(p[0] - this.road(p[2]), p[2]) + .02; }
  high(s, seed) { return .34 + .75 * smooth(.45, 1, .5 + .5 * Math.sin(s * .12 + seed * 1.7)); } tip(s, h) { return .20 - .12 * h; }
}
/* ── the halls of bone ── a shell round a shell round the way, both full of round openings with soft rims */
const BL = 7.2; export class Bones extends Way {
  get L() { return BL; } get tall() { return 4; } get wide() { return 6.4; } get near() { return [2, 3]; } get fog() { return [7, 19, .98, 0]; } get sway() { return .18; } get ahead() { return 1.7; }
  road(z) { return .42 * Math.sin(z / BL * TAU); }
  shell(k) {      // where a wall runs at an angle a round the middle: r(a, z); and the openings in it
    const R = rng(900 + k), H = [], r = (a, z) => (k % 2 ? 3.05 : 1.62) + (k % 2 ? .22 : .20) * Math.sin(z / BL * TAU * 2 + a * 2) + .13 * Math.sin(a * 3 - z / BL * TAU + k); const c = z => [this.road(z), 1.18, z];
    for (let i = 0; i < 1500 && H.length < (k % 2 ? 56 : 46); i++) { const a = R.f(-.62, Math.PI + .62), z = R.f(0, BL), big = H.length < 14, q = big ? R.f(.44, .62) : R.f(.13, .36), w = (k % 2 ? 1.35 : 1) * q, rr = r(a, z), x = [Math.cos(a) * rr, Math.sin(a) * rr]; if (x[1] - w < -1.02 && x[1] < -.2) continue; if (H.every(h => { const dz = Math.min(Math.abs(h.z - z), BL - Math.abs(h.z - z)), d = Math.hypot((h.a - a) * rr, dz); return d > h.w + w + .11; })) H.push({ a, z, w, tall: R.f(1, 1.35), p: [this.road(z) + x[0], 1.18 + x[1], z], d: [Math.cos(a), Math.sin(a), 0] }); }
    return { H, r, c };
  }
  parts(kit) { return { base: [0, 1].map(k => Object.assign(this.piece(kit, k), { tone: 700 })) }; }
  piece(kit, k) {
    const q = kit(890 + k), { R, B, put, who, zk } = q, W = this, S = [this.shell(k * 2), this.shell(k * 2 + 1)], cell = SMALL ? .095 : .066, near = S.map(({ H }) => { const G = Array.from({ length: 24 }, () => []); H.forEach(h => { for (let i = -5; i <= 5; i++) { const j = Math.floor(h.z / BL * 24) + i; G[(j % 24 + 24) % 24].push({ ...h, z: h.z + (j < 0 ? BL : j > 23 ? -BL : 0), p: [h.p[0], h.p[1], h.z + (j < 0 ? BL : j > 23 ? -BL : 0)] }); } }); return G; });
    const soft = (a, b, w) => { const h = Math.max(w - Math.abs(a - b), 0) / w; return Math.max(a, b) + h * h * w * .25; };
    const wall = n => p => { const { r } = S[n], x = p[0] - W.road(p[2]), y = p[1] - 1.18, a = Math.atan2(y, x), aa = a < -Math.PI / 2 ? a + TAU : a, L = Math.hypot(x, y), rr = r(aa, p[2]); let d = Math.abs(L - rr) - (n ? .10 : .085); if (d > .5) return d * .8; for (const h of near[n][Math.min(23, Math.max(0, Math.floor(p[2] / BL * 24)))]) { const u = p[0] - h.p[0], v = p[1] - h.p[1], w = p[2] - h.p[2], along = u * h.d[0] + v * h.d[1], across = -u * h.d[1] + v * h.d[0], o = h.w - Math.hypot(across / h.tall, w); if (Math.abs(along) < 1) d = soft(d, o, .16); } return d * .8; };
    const walls = [wall(0), wall(1)], bone = [0, 1].map(n => { const m = 3.75 - (n ? 0 : 1.55), low = n ? -.45 : -.35, mesh = surfaceNets(walls[n], [-m, low, 0], [m, 1.18 + m - .2, BL + 1e-3], cell * (n ? 1.25 : 1)); const Zs = [zone(n ? Z.ORN : Z.BONE, 64 + n), zone(Z.ORN, 66 + n), zone(Z.PLAIN, 68 + n)]; return dress(mesh, (p, nn) => { const x = p[0] - W.road(p[2]), y = p[1] - 1.18, L = Math.hypot(x, y) || 1, face = (nn[0] * x + nn[1] * y) / L; return face > .80 ? Zs[1] : Zs[0]; }); });
    for (const m of bone) { const o = B.v.length / 9; for (let i = 0; i < m.v.length; i++) B.v.push(m.v[i]); for (let i = 0; i < m.i.length; i++) B.i.push(m.i[i] + o); }
    /* the floor, and one for the space between the walls */
    pave(W, B, [[-.34, .34, zone(Z.ORN, 60), 1, 1.6], [.34, .40, zone(Z.METAL, 61), 1, 2], [-.40, -.34, zone(Z.METAL, 61), 1, 2], [.40, 1.7, zone(Z.ORN, 62), 2, 1.5], [-1.7, -.40, zone(Z.ORN, 62), 2, 1.5], [1.7, 4.3, zone(Z.ORN, 63), 2, .8], [-4.3, -1.7, zone(Z.ORN, 63), 2, .8]], .0);
    S.forEach(({ H, r }, n) => H.forEach((h, i) => {
      const N = Math.max(7, Math.round(h.w * (SMALL ? 24 : 42))), t = [-h.d[1], h.d[0], 0], inw = mul(h.d, -1), big = h.w > .3, sd = 100 + i % 5; for (let j = 0; j < N; j++) { const e = j / N * TAU; const P = (w, k) => { const z = h.z + Math.sin(e) * w, a2 = h.a + Math.asin(clamp(Math.cos(e) * w * h.tall / r(h.a, h.z), -1, 1)), rr = r(a2, z) - k; return [W.road(z) + Math.cos(a2) * rr, 1.18 + Math.sin(a2) * rr, z]; }; let w1 = h.w - .02; while (w1 < h.w + .3 && walls[n](P(w1, 0)) > -.028) w1 += .012; const p = P(w1, n ? .062 : .052); if (p[1] > .01 && w1 < h.w + .3 && p[2] > 0 && p[2] < BL) put('pearl', p, t, inw, ZZ, n ? .036 : .024, { seed: sd + (j % 3 ? 0 : 7) }); }
      /* who sits or stands in it, or what hangs there */
      const foot = [h.p[0], h.p[1] - h.w * h.tall * Math.abs(h.d[0]) - .005, h.z]; if (big && Math.abs(h.d[0]) > .75 && foot[1] > .06) { const f = [-Math.sign(h.d[0]), 0, 0], L = R(); if (L < .75) { foot[1] += .03; put('cube', add(foot, [0, -.02, 0]), X, UP, ZZ, [.15, .018, .13], { seed: sd, tile: 1 }); } if (L < .55) who(R.pick(['stand', 'point', 'sit', 'stand']), foot, f, { idle: 1 }); else if (L < .75) put(R.pick(ODDITIES), foot, cross(UP, f), UP, f, .11, { tile: 1 }); else put('lantern', add(foot, [0, .16, 0]), cross(UP, f), UP, f, .08, { house: 3 }); }
      else if (h.d[1] > .55 && i % 3 === 0) { const up = [h.p[0], h.p[1] + .05, h.z], L = R.f(.25, .7); put('rodm', add(up, [0, -L / 2, 0]), X, UP, ZZ, [.005, L / 2, .005]); put(i % 2 ? 'bauble' : 'lantern', add(up, [0, -L, 0]), X, UP, ZZ, i % 2 ? .085 : .075, { house: i % 2 ? 0 : 3, tile: 1 }); } }));
    /* arches of ribs from floor to floor, and a small bridge high up */
    for (let i = 0; i < 6; i++) { const z = (i + .5) / 6 * BL, r0 = 1.42, P = Array.from({ length: 33 }, (_, j) => { const a = mix(-.88, Math.PI + .88, j / 32); return [W.road(z) + Math.cos(a) * r0, 1.18 + Math.sin(a) * r0 * 1.0, z + .10 * Math.sin(j / 32 * TAU)]; }); B.tube(P, u => .030 + .055 * Math.pow(Math.abs(u - .5) * 2, 2), 8, zone(Z.BONE, 70 + i % 2), { tu: 2 }); }
    { const z = BL * .5, r0 = 1.45, P = Array.from({ length: Math.round(2 * r0 / RUN) + 1 }, (_, i, ) => { const u = i / Math.round(2 * r0 / RUN); return [W.road(z) + mix(-r0, r0, u), 1.80 + .30 * Math.sin(u * Math.PI), z + .3 * Math.sin(u * TAU)]; }), T = P.map((p, i) => norm(add(P[Math.min(P.length - 1, i + 1)], mul(P[Math.max(0, i - 1)], -1)))), side = T.map(t => norm(cross(t, UP))), out = T.map((t, i) => cross(side[i], t)); B.strap(P, out, side, .15, .03, [zone(Z.ORN, 75), zone(Z.METAL, 76), zone(Z.BAND, 77), zone(Z.METAL, 76)]); const top = P.map((p, i) => mad(p, out[i], .032)); for (const at of [6, 20, 31]) who('stand', top[at], [1, 0, 0], { path: top, at, dir: at % 2 ? 1 : -1 }); }
    crowd(W, q, 8, [.16, -.16], 0, 3); for (const s of [1, -1]) { const P = steps(W, .2, BL - .2, s * 2.2, 0); for (let i = 0; i < 3; i++) { const at = Math.floor((i + .5) / 3 * P.length); who('stand', P[at], ZZ, { path: P, at, dir: i % 2 ? 1 : -1 }); } } return q.done(true, true);
  }
  lit(at, y, t) { return [this.road(at[2] + 13) - at[0], 1.5, 13.5, 7.5, .75]; }
  clear(seed, p) { const x = p[0] - this.road(p[2]), y = p[1] - 1.18; return 1.24 - Math.hypot(x, y); }
  top() { return 2.35; }
  high(s, seed) { return .62 + .62 * (.5 + .5 * Math.sin(s * .19 + seed)); } tip() { return .06; }
}
