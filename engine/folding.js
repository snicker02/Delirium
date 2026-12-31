/* folding.js — two cities that fold. The houses and streets are those of the city; here only the ground they stand on moves.
   Kaleidoscope city: the way runs down the middle of a tube of twelve slices. Every second one is the mirror image of its
   neighbor, and in all of them the same street tilts, slides and rises. So whatever comes to a seam meets itself there.
   Folding city: a street with plates of city on both sides, hinged to one another, that close overhead and open again. */
import { add, mul, mad, dot, cross, sub, clamp, mix, smooth } from './vec.js?v=2.48.0';
import { Z, zone } from './build.js?v=2.48.0';
import { UP, X, ZZ, TAU, seat, unseat, gather, heading } from './place.js?v=2.48.0';
import { whole } from './ways.js?v=2.48.0';
import { cog } from './works.js?v=2.48.0';
import { pattern } from './temple.js?v=2.48.0';

const P = 5.4, SHELL = 15, BASE = 1.8, THICK = .46, H = P / 2, QUARTER = [[1, 0], [0, 1], [-1, 0], [0, -1]];
/* a plate that a piece of the city stands on: its underside and its edges */
function plate(kit, seed) {
  const q = kit(seed), { B: b } = q, O = k => zone(Z.ORN, k), M = k => zone(Z.METAL, k), n = 6;
  b.grid(n, n, (u, v) => ({ p: [mix(-H, H, u), -THICK, mix(-H, H, v)], n: [0, -1, 0], uv: [u * 5, v * 5] }), O(1));
  for (const [d, t] of [[[0, 0, 1], X], [[0, 0, -1], X], [X, ZZ], [[-1, 0, 0], ZZ]]) {
    const at = (u, y) => add(add(mul(d, H - .002), mul(t, mix(-H, H, u))), [0, y, 0]);
    b.grid(n, 1, (u, v) => ({ p: at(u, mix(-THICK, -.012, v)), n: d, uv: [u * 14, v] }), zone(Z.BAND, 3));
    for (const y of [-.05, -THICK + .03]) b.tube([at(0, y), at(1, y)], .034, 5, M(4), { tu: 1 });
  }
  for (const x of [-1, 1]) for (const z of [-1, 1]) b.lathe([[.95, 0], [.95, .05], [.80, .07], [.80, .07, zone(Z.MEDAL, 6 + x + z)], [0, .09]], 24, M(5), { c: [x * 1.35, -THICK, z * 1.35], Y: [0, -1, 0], X });
  return q.done(true, true);
}
/* the shaft of a hinge, with a wheel at each end and one in the middle. It lies along Z */
function shaft(kit) {
  const q = kit(1310), { B: b, put } = q; b.tube([[0, 0, -H + .02], [0, 0, H - .02]], .085, 10, zone(Z.METAL, 1), { tu: 4 });
  for (const [z, r] of [[-H + .16, .30], [0, .36], [H - .16, .30]]) put('fcog', [0, 0, z], X, ZZ, [0, -1, 0], [r, .055, r], { seed: 5 + Math.round(z), tile: 1 });
  return q.done(true, true);
}
/* what they have in common: which house stands where, and how to put it on a plate */
export class Folds {
  constructor(hash) { this.hash = hash; this.told({ t: 0 }); }
  /* what was asked for. pieces: 0 few, 1 as usual, 2 many */
  told({ t, fold }) { const f = fold || {}, u = (k, v) => f[k] == null ? v : f[k]; this.t = t * u('speed', 1); this.fold = u('much', .6); this.pieces = +u('pieces', 1); this.twist = u('twist', 0); this.way = u('way', 'over'); this.lift = u('rise', 1); this.wide = u('wide', 1); }
  extra() { return { fcog: cog(18, 5), fring: cog(96, 0, .955), fstar: whole(pattern(12, 5, 4, true)) }; }
  parts(kit) { return { plate: [plate(kit, 1301), plate(kit, 1302)], shaft: shaft(kit), ring: this.rim(kit), shell: this.shell(kit), star: this.star(kit) }; }
  rim(kit) { const q = kit(1320); q.put('fring', [0, 0, 0], X, ZZ, [0, -1, 0], [1, .016, 1], { seed: 8, tile: 2 }); return q.done(true, true); }
  /* what shows between two rows that lean apart */
  shell(kit) { const q = kit(1322), b = q.B; for (const [r, y0, y1, z] of [[1, 0, .30, Z.BAND], [1, .30, 1, Z.ORN]]) b.grid(72, 1, (u, v) => { const a = -u * TAU, n = [-Math.cos(a), -Math.sin(a), 0]; return { p: [-n[0] * SHELL * r, -n[1] * SHELL * r, mix(y0, y1, v) * P - H], n, uv: [u * (z === Z.BAND ? 48 : 24), v] }; }, zone(z, z === Z.BAND ? 2 : 1)); return q.done(true, true); }
  star(kit) { const q = kit(1321); for (const [r, z, w] of [[1, 0, .05], [.62, -.10, -.08], [.36, -.18, .12]]) q.put('fstar', [0, 0, z], X, [0, 0, -1], UP, r, { seed: 12 + Math.round(r * 10), spin: w }); q.put('ball', [0, 0, -.2], X, UP, ZZ, .10, { house: 3 }); return q.done(true, true); }
  cell(seed, i, j) { return this.city && this.city.b ? this.city.cell('city', seed, i, j) : { b: { field: null }, turn: 0, s: 1.15, tint: 1, side: 0 }; }
  /* how far a point, given on the plate, is from the house and the ground. a, b: from the middle of the cell */
  near(seed, i, j, a, y, b) { const c = this.cell(seed, i, j); return this.house(c, c.s, a, y, b); }
  house(c, s, a, y, b) {
    const u = a / s, w = b / s; let d = y; if (Math.max(Math.abs(u), Math.abs(w)) > 2.9 || y > 5.4 * s) return d; if (y < -THICK) return -THICK - y;
    if (!c.b.field) return Math.min(d, Math.max(Math.abs(a) - 1.8 * s, Math.abs(b) - 1.8 * s, y - 4 * s)); if (Math.max(Math.abs(u), Math.abs(w)) > 2.6) return d; const [ca, sa] = QUARTER[c.turn]; return Math.min(d, c.b.field.sd([ca * u - sa * w, y / s - BASE, sa * u + ca * w]) * s);
  }
  /* how high the plinth of a house lies under whoever walks there; one goes up to it gently */
  plinth(c, s, a, b) { return c.b.field ? .30 * s * (1 - smooth(1.8, 2.0, Math.max(Math.abs(a), Math.abs(b)) / s)) : 0; }
  /* one cell on a plate with the axes A, its middle at p */
  cellOn(g, o, i, j, A, p, x = {}) {
    const c = this.cell(o.seed, i, j), out = (m, r) => x.cut && x.cut.some(k => dot(k, m) - k[3] < -r); this.put(g, o, c, c.s, A, p, x);
    if (x.ground === false) return; const f = mad(p, A[1], BASE), m = mad(p, A[1], .2); if (x.pane && out(m, 3.9)) return; g.put(this.city.side[c.side], seat(A, f), m, 3.9, { tint: 7 + c.tint % 5, even: false, close: undefined, inv: unseat(A, f), ...x }); g.put(this.W.plate[(i + j) & 1], seat(A, p), m, 3.9, { tint: 40 + (c.tint % 7), ...x });
  }
  /* a house, s times its size */
  put(g, o, c, s, A, p, x = {}) {
    const [ca, sa] = QUARTER[c.turn], B = [sub(mul(A[0], ca), mul(A[2], sa)), A[1], add(mul(A[0], sa), mul(A[2], ca))], q = mad(p, A[1], BASE * s), mid = mad(p, A[1], (o.tall ? 3.1 : 2) * s), far = x.cut && x.cut.some(k => dot(k, mid) - k[3] < -2.7 * s);
    if (!far) g.put(c.b.W, seat(B, q, s), mid, (o.tall ? 4.9 : 3.1) * s, { scale: s, tint: c.tint, even: false, close: undefined, inv: unseat(B, q, s), ...x });
  }
  /* towers can lean together: whoever is between them is pushed away from both */
  get tight() { return 5; }
  pace() { return 1.1; } get eye() { return .19; }
}

/* ── Kaleidoscope city ── */
const AHEAD = 47;
/* worlds without a ground to stand on */
export class Floats extends Folds {
  /* nobody can stand here: whoever walks floats, wherever they look */
  walk(T, dt, speed, seed) { T.hover = (T.hover || 0) + dt; const w = T.wish(true), f = T.dir(), r = cross(f, UP), k = 1 - Math.exp(-dt * 2.5), a = clamp(w.on * w.run + (T.nudge || 0) * .3, -3, 3); T.nudge = 0; for (let i = 0; i < 3; i++) { T.v[i] += ((f[i] * a + r[i] * w.side + (i === 1 ? .10 * Math.sin(T.hover * .7) : 0)) * .8 * speed - T.v[i]) * k; T.p[i] += T.v[i] * dt; } const skin = .12; for (let t = 0; t < 5; t++) { const d = this.clear(seed, T.p); if (d >= skin) break; const g = [0, 1, 2].map(i => { const u = T.p.slice(), v = T.p.slice(); u[i] += .03; v[i] -= .03; return this.clear(seed, u) - this.clear(seed, v); }), l = Math.hypot(...g) || 1; for (let i = 0; i < 3; i++) T.p[i] += g[i] / l * (skin - d); } T.bank *= Math.exp(-dt * 4); T.ly = T.lp = 0; return true; }
  floor() { return -1e6; } get low() { return -1e6; } top() { return 1e6; }
}
export class Kaleido extends Floats {
  get slices() { return [8, 12, 16][this.pieces]; }
  /* how the street in row j lies just now: tilted by a, slid along by u, raised by v, and the whole row turned by w */
  row(j, seed) { const t = this.t, k = this.fold, p = seed * 1.7; return { a: k * .95 * Math.sin(t * .11 + j * .46 + p) * (.75 + .25 * Math.sin(t * .037 + p)), u: j * 1.9 + k * (t * .20 + 1.5 * Math.sin(t * .083 + j * .6)), v: k * .85 * Math.sin(t * .071 + j * .9 + p), w: k * .42 * Math.sin(t * .053 + j * .38 + p) + this.twist * .24 * j }; }
  scene(o) {
    this.told(o); const N = this.slices, WEDGE = TAU / N, HALF = WEDGE / 2, RAD = 8.6 * this.wide, { seed, at } = o, g = gather(o, 0), j0 = Math.floor(at[2] / P), axis = [-at[0], 0, 0], n = o.lean ? 5 : 8;
    for (let j = j0 - n; j <= j0 + n; j++) {
      const { a, u, v, w } = this.row(j, seed), z = (j + .5) * P - at[2], R = RAD - v, ca = Math.cos(a), sa = Math.sin(a), edge = f => { const r = R * ca / Math.cos(f - a); return r * Math.sin(f) * ca + (R - r * Math.cos(f)) * sa + u; }, x0 = Math.min(edge(-HALF), edge(HALF)), x1 = Math.max(edge(-HALF), edge(HALF));
      for (let k = 0; k < N; k++) {
        const f = k * WEDGE + w, m = k & 1 ? -1 : 1, down = [Math.sin(f), -Math.cos(f), 0], e = [Math.cos(f) * m, Math.sin(f) * m, 0], up = mul(down, -1), A = [add(mul(e, ca), mul(up, sa)), sub(mul(up, ca), mul(e, sa)), ZZ], O = add(mad(axis, down, R), [0, 0, z]);
        const wall = s => { const q = add(mul(down, Math.sin(HALF)), mul(e, s * Math.cos(HALF))); return [...q, dot(q, axis)]; }, cut = [wall(1), wall(-1)];
        for (let i = Math.floor((x0 - 2.1) / P + .5); i <= Math.floor((x1 + 2.1) / P + .5); i++) this.cellOn(g, o, i, j, A, mad(O, A[0], i * P - u), { cut, sun: false, ground: i * P + H > x0 && i * P - H < x1 });
      }
      { const c = Math.cos(w), s = Math.sin(w), B = [[c, s, 0], [-s, c, 0], ZZ], q = [axis[0], 0, z]; const D = [mul(B[0], this.wide), mul(B[1], this.wide), ZZ]; g.put(this.W.shell, seat(D, q), q, SHELL * this.wide + 1, { tint: 30 + (((j % 3) + 3) % 3), sun: false, dist: Math.max(6, Math.abs(z)), inv: unseat(B, q) }); }
      /* the ring between two rows turns against them */
      const f = -w * 2.5 + this.fold * this.t * .02, c = Math.cos(f), s = Math.sin(f), B = [[c, s, 0], [-s, c, 0], ZZ], q = [axis[0], 0, z + H], r = RAD * 1.012; g.put(this.W.ring, seat(B, q, r), q, r * 1.05, { tint: 60 + (j & 3), sun: false, dist: Math.max(.5, Math.hypot(RAD - 1, Math.abs(z + H)) - 1), inv: unseat(B, q, r) });
    }
    for (const s of [1, -1]) { const B = [mul(X, s), UP, mul(ZZ, s)], q = [axis[0], 0, s * AHEAD]; g.put(this.W.star, seat(B, q, 6.4), q, 8, { tint: 66, sun: false, scale: 6.4, inv: unseat(B, q, 6.4) }); }
    const fz = o.view.f[2], side = clamp(fz * 2.5, -1, 1); return { items: g.list(), bend: [0, 0], at: [at[0], at[2]], near: .035, far: 90, fog: [14, 47, .82, 0], glow: [axis[0], 0, (fz < 0 ? -1 : 1) * (AHEAD - 3), 13, .5], tube: [axis[0], 0, side, 1], shadow: [0, 0, 0, 8] };
  }
  /* the same reflections the other way round: from anywhere in the tube to the one street */
  clear(seed, p) {
    const WEDGE = TAU / this.slices, RAD = 8.6 * this.wide, j = Math.floor(p[2] / P), b = p[2] - (j + .5) * P, r = Math.hypot(p[0], p[1]), th = Math.atan2(p[0], -p[1]); let d = 9;
    for (const n of [0, b > 0 ? 1 : -1]) { const { a, u, v, w } = this.row(j + n, seed), k = Math.round((th - w) / WEDGE), f = (th - w - k * WEDGE) * (k & 1 ? -1 : 1), x = r * Math.sin(f), y = RAD - v - r * Math.cos(f), ca = Math.cos(a), sa = Math.sin(a), q = x * ca + y * sa + u, h = y * ca - x * sa; if (n) { d = Math.min(d, Math.max(h, H - Math.abs(b))); continue; } const i = Math.round(q / P); d = Math.min(d, h < .02 ? h : this.near(seed, i, j, q - i * P, h, b)); }
    return d;
  }
  tour(s, seed) { const at = u => ({ p: [1.0 * Math.sin(u * .085 + seed), .9 * Math.cos(u * .067 + seed * 2), u] }), e = heading(at, s, .3, 2.6); return { p: at(s).p, yaw: e.yaw, pitch: e.pitch, bank: .5 * Math.sin(s * .045 + seed), pace: 1.35 }; }
}

/* ── Folding city ── */
const FLAT = 9.5;
export class Folding extends Folds {
  /* how far the plates beside row j are closed: 0 flat, 1 all the way over the street */
  shut(j, seed, s = 1) { const u = .5 + .5 * Math.sin(this.t * .125 + j * .40 + seed * 2.1 - .9 + (this.way === 'turns' && s < 0 ? Math.PI : 0)); return this.fold * smooth(.02, .98, u); }
  /* the street itself rises, far ahead and far behind */
  rears(seed) { return this.fold * this.lift * .062 * (.62 + .38 * Math.sin(this.t * .06 + seed)); }
  along(s, k) { const a = Math.abs(s), e = Math.sign(s); if (a <= FLAT || k < 1e-4) return [0, 0, s]; const w = (a - FLAT) * k; return [0, (1 - Math.cos(w)) / k, e * (FLAT + Math.sin(w) / k)]; }
  /* the plates on one side, from the street outwards: where the hinge is, which way the plate goes on, and which way is up on it */
  chain(j, seed, s = 1) { const n = [3, 4, 6][this.pieces], w = this.shut(j, seed, s) * TAU / 2 / n, L = []; let h = [P, 0], a = 0; for (let k = 0; k < n; k++) { a = this.way === 'waves' ? this.fold * .95 * Math.sin(this.t * .16 + (k + .6) * 1.25 + j * .45 + (s < 0 ? 2.1 : 0) + seed) * smooth(-.5, 1.2, k) + this.fold * .12 : a + w; const d = [Math.cos(a), Math.sin(a)]; L.push({ h, d, a }); h = [h[0] + d[0] * P, h[1] + d[1] * P]; } return L; }
  scene(o) {
    this.told(o); const { seed, at } = o, g = gather(o, 5), j0 = Math.floor(at[2] / P), K = this.rears(seed), n = o.lean ? 6 : 10;
    for (let j = j0 - n; j <= j0 + n; j++) {
      const a = this.along(j * P - at[2], K), b = this.along((j + 1) * P - at[2], K), f = mul(sub(b, a), 1 / Math.hypot(...sub(b, a))), up0 = [0, f[2], -f[1]], far = (j + .5) * P - at[2], tw = this.twist * .042 * Math.sign(far) * Math.max(0, Math.abs(far) - FLAT), ct = Math.cos(tw), st = Math.sin(tw), side = add(mul(X, ct), mul(up0, st)), up = sub(mul(up0, ct), mul(X, st)), O = add(mul(add(a, b), .5), [-at[0], 0, 0]), to = (x, y) => add(O, add(mul(side, x), mul(up, y))), dir = (x, y) => add(mul(side, x), mul(up, y));
      for (const i of [-1, 0]) this.cellOn(g, o, i, j, [side, up, f], to((i + .5) * P, 0));
      for (const s of [1, -1]) this.chain(j, seed, s).forEach(({ h, d, a: w }, k) => {
        this.cellOn(g, o, s > 0 ? k + 1 : -2 - k, j, [dir(d[0], d[1] * s), dir(-d[1] * s, d[0]), f], to(s * (h[0] + d[0] * H), h[1] + d[1] * H));
        const c = Math.cos(w * 3), e = Math.sin(w * 3), q = to(s * h[0], h[1] - .16), B = [dir(c, e * s), dir(-e * s, c), f]; g.put(this.W.shaft, seat(B, q), q, 2.8, { tint: 50 + k, inv: unseat(B, q) });
      });
    }
    return { items: g.list(), bend: [0, 0], at: [at[0], at[2]], near: .035, far: 95, fog: [18, 60, .72, 0], shadow: [o.view.f[0] * 4, 1, o.view.f[2] * 4, 8.5] };
  }
  clear(seed, p) {
    const j = Math.floor(p[2] / P), b = p[2] - (j + .5) * P, y = p[1]; let d = 9; if (Math.abs(p[0]) < P + .4) { const i = Math.floor(p[0] / P); d = Math.min(d, this.near(seed, i, j, p[0] - (i + .5) * P, y, b)); } d = Math.min(d, Math.max(P - .35 - Math.abs(p[0]), y - .5));
    const s = p[0] < 0 ? -1 : 1, x = Math.abs(p[0]); for (const n of [0, b > 0 ? 1 : -1]) this.chain(j + n, seed, s).forEach(({ h, d: q }, k) => { const u = x - h[0], v = y - h[1], c = Math.hypot(u, v + THICK / 2) - .42; d = Math.min(d, n ? Math.max(c, H - Math.abs(b)) : c); const a = u * q[0] + v * q[1] - H, e = v * q[0] - u * q[1]; if (a > -H - .8 && a < H + .8) { const z = Math.abs(a) - H, w = Math.abs(e + THICK / 2) - THICK / 2, box = Math.hypot(Math.max(z, 0), Math.max(w, 0)) + Math.min(0, Math.max(z, w)); d = Math.min(d, n ? Math.max(box, H - Math.abs(b)) : box); if (!n && e > 0) d = Math.min(d, this.near(seed, s > 0 ? k + 1 : -2 - k, j, a * s, e, b)); } });
    return d;
  }
  floor(p, seed = 0) { const c = this.city; return c && c.b && Math.abs(p[0]) < P ? c.ground('city', seed, [p[0] - H, p[1], p[2] - H]) : 0; }
  top() { return 15; }
  mode(T, how) { if (how === 'walk' && Math.abs(T.p[0]) > .3) { T.p[0] = 0; T.p[1] = Math.min(T.p[1], 1); } }
  tour(s, seed) { const at = u => ({ p: [.12 * Math.sin(u * .11 + seed), 2.5 + 1.7 * Math.sin(u * .06 + seed), u] }), e = heading(at, s, .3, 2.6); return { p: at(s).p, yaw: e.yaw, pitch: e.pitch * .7 + .13, bank: .05 * Math.sin(s * .07), pace: 1.2 }; }
}
