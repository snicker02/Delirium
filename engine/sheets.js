/* sheets.js — three cities on a sheet that a formula has bent, after the variations escher, hyperbolic tiles and helicoid of JWildfire. Written anew for this place.
   The traveller goes about on a flat plan, and the ground right under them always looks as flat and as large as ever. All the rest is
   laid out around them: spot() says where a point of the plan lies as seen from there. So none of these worlds has an end, and nothing ever has to be set back.
   Endless spiral: the plan is wound round a point, and every street is a spiral. Going round once shifts it by a few streets, and going on for eight blocks leads to the same place again, only smaller.
   Bowl without an edge: a plane with far more room in it than ours. All of it lies in one bowl, getting smaller and smaller towards the rim that nobody can reach.
   Spiral ramp: a ramp with houses on it, and others hanging under it, that winds round a shaft for ever. */
import { add, sub, mul, mad, dot, cross, norm, clamp, mix, smooth } from './vec.js?v=2.57.0';
import { Z, zone } from './build.js?v=2.57.0';
import { RUN } from './accrete.js?v=2.57.0';
import { whole } from './ways.js?v=2.57.0';
import { pattern } from './temple.js?v=2.57.0';
import { UP, X, ZZ, TAU, seat, unseat, gather } from './place.js?v=2.57.0';
import { Folds } from './folding.js?v=2.57.0';

const D = 5.4, H = D / 2, wrap = (v, n) => ((v % n) + n) % n;
const O = k => zone(Z.ORN, k), M = k => zone(Z.METAL, k), B4 = k => zone(Z.BAND, k);
export const num = (f, k, v, lo, hi) => { const x = f && f[k] != null ? +f[k] : v; return clamp(Number.isFinite(x) ? x : v, lo, hi); };
/* where a piece stands that lies at (u, v): its place, its axes and how large it is there */
export function standing(at, u = 0, v = 0, e = .02) { const a = at(u - e, v), b = at(u + e, v), c = at(u, v - e), d = at(u, v + e), x = mul(sub(b, a), .5 / e), z = mul(sub(d, c), .5 / e), Y = norm(cross(z, x)), A0 = norm(sub(x, mul(Y, dot(x, Y)))); return { p: at(u, v), A: [A0, Y, cross(A0, Y)], k: (Math.hypot(...x) + Math.hypot(...z)) / 2 }; }
/* the ground of a cell: half of the street on every side, a kerb, and a court. at(x, z): where a point of it lies. y: how high, over: seen from above or from below */
export function paved(q, at, { hx = H, hz = H, road = .55, y = 0, over = true, tone = 0 } = {}) {
  const b = q.B, line = h => { const c = h - road, L = [], n = 5; for (let i = 0; i <= n; i++) L.push(mix(-c, c, i / n)); return [-h, ...L.slice(0, 1).map(v => v - .05), ...L, c + .05, h]; }, xs = line(hx), zs = line(hz), z0 = [O(3 + tone), M(5), O(8 + tone)];
  const lift = (x, z) => { const s = standing(at, x, z); return { p: mad(s.p, s.A[1], y), n: over ? s.A[1] : mul(s.A[1], -1) }; }, P = xs.map(x => zs.map(z => lift(x, z)));
  for (let i = 0; i + 1 < xs.length; i++) for (let j = 0; j + 1 < zs.length; j++) {
    const m = Math.max(Math.abs(xs[i] + xs[i + 1]) / 2 - hx, Math.abs(zs[j] + zs[j + 1]) / 2 - hz) + road, k = m > .05 ? 0 : m > 0 ? 1 : 2, T = k === 0 ? 1.7 : 1.05, id = [[i, j], [i, j + 1], [i + 1, j + 1], [i + 1, j]].map(([a, c]) => b.vert(P[a][c].p, P[a][c].n, xs[a] * T + .5, zs[c] * T + .5, z0[k]));
    over ? (b.tri(id[0], id[1], id[2]), b.tri(id[0], id[2], id[3])) : (b.tri(id[0], id[2], id[1]), b.tri(id[0], id[3], id[2]));
  }
}
/* people who go to and fro on it, and lamps */
export function peopled(q, at, L) { for (const [x0, z0, x1, z1, n] of L) { const k = Math.max(3, Math.round(Math.hypot(x1 - x0, z1 - z0) / RUN)), path = Array.from({ length: k + 1 }, (_, i) => at(mix(x0, x1, i / k), mix(z0, z1, i / k))); for (let i = 0; i < n; i++) { const a = Math.min(k - 1, Math.floor((i + q.R()) / n * k)), d = q.R.ok(.5) ? 1 : -1, f = norm(mul(sub(path[a + 1], path[a]), d)); q.who('stand', path[a], [f[0], 0, f[2]], { path, at: a, dir: d }); } } }
export function lit(q, at, L) { for (const [x, z] of L) { const s = standing(at, x, z), t = (y, r) => [mad(s.p, s.A[1], y), ...s.A, r]; q.put('column', ...t(0, [.030, .5 / 3.96, .030]), { tile: 1, seed: 40 }); q.put('ball', ...t(.555, .06), { house: 3, seed: 41 }); } }

export class Sheet extends Folds {
  told(o) { super.told(o); this.ask = o.fold || {}; this.pieces = [0, 1, 2].includes(this.pieces) ? this.pieces : 1; this.now = o.t; }
  extra() { return { fstar: whole(pattern(12, 5, 4, true)) }; }
  /* pieces whose form depends on a setting are made when they are first wanted, and the last few are kept */
  made(key, make) {
    const L = this.W.made ||= []; let w = L.find(x => x.key === key); if (w) L.splice(L.indexOf(w), 1); else { while (L.length > 40) L.shift().free(); const g = make(); w = this.city.up(g, g.tone || 1970); w.key = key; } L.push(w); return w;
  }
  /* a house from any distance: what lies further off than its own field reaches counts as a box */
  outside(c, s, a, y, b) { const u = Math.max(Math.abs(a), Math.abs(b)) - 2.5 * s, h = y - 5.3 * s, far = Math.hypot(Math.max(0, u), Math.max(0, h)); return far > .3 * Math.min(1, s) ? far : y < 0 ? 9 : this.house(c, s, a, y, b); }
  /* how far a point is from a house that stands like that */
  beside(c, s, q, v) { const d = sub(v, q.p); return this.outside(c, s, dot(d, q.A[0]) / q.k, dot(d, q.A[1]) / q.k, dot(d, q.A[2]) / q.k) * q.k; }
}

/* ── the endless spiral ── */
const ARMS = [[9, 5], [13, 6], [19, 8]], AGAIN = 8;
export class Spiral extends Sheet {
  parts(kit) { const q = kit(1971); q.put('fstar', [0, .02, 0], X, UP, ZZ, .5, { seed: 14 }); return { hub: q.done(true, true) }; }
  told(o) { super.told(o); const c = num(this.ask, 'depth', .5, -.75, .75), sg = Math.sqrt(1 - c * c), [a, b] = ARMS[this.pieces], n = a * a + b * b, m = TAU * sg / Math.sqrt(n), l = Math.sqrt(n); this.g = { c, sg, a, b, al: [-b / l, -a / l], m, r0: D / m }; }
  /* where the point lies that is that far away on the plan */
  spot(dx, dz) {
    const { c, sg, al, m, r0 } = this.g, zr = dz / D * m, zi = dx / D * m, u = al[0] * zr - al[1] * zi, v = (al[0] * zi + al[1] * zr) / sg, r = r0 * Math.exp(u), x = sg * r * Math.cos(v) - sg * r0, y = sg * r * Math.sin(v), h = c * (r - r0);
    const e = x * sg + h * c, f = y, n = h * sg - x * c; return [f * al[0] - e * al[1], n, e * al[0] + f * al[1]];
  }
  who(seed, i, j) { const { a, b } = this.g, k = Math.floor(i / b); return this.cell(seed, i - k * b, wrap(j - k * a, AGAIN)); }
  patch(k) { const c = Math.round(this.g.c * 40) / 40; return this.made('s' + c + '|' + this.pieces + '|' + k, () => { const was = this.g, me = Object.create(this); me.told({ t: 0, fold: { ...this.ask, depth: c } }); const at = (x, z) => me.spot(x, z), q = this.kit(1972 + k); paved(q, at, { tone: k * 3 }); lit(q, at, [[2.0, 2.0], [-2.0, -2.0]]); peopled(q, at, [[2.42, -1.8, 2.42, 1.8, 2], [-2.42, -1.8, -2.42, 1.8, 2], [-1.8, 2.42, 1.8, 2.42, 1]]); void was; return q.done(true); }); }
  scene(o) {
    this.told(o); const { seed, at } = o, G = this.g, g = gather(o, 5), R = o.lean ? 44 : 72, i0 = Math.round(at[0] / D), j0 = Math.round(at[2] / D), lo = Math.log(o.lean ? .05 : .022), hi = Math.log(1 + R / G.r0);
    for (let i = 0; i < G.b; i++) { const x = (i0 + i) * D - at[0], per = -G.al[0] * G.m / D, z = v => (-v - G.al[1] * G.m / D * x) / per, a = Math.floor((z(hi) + at[2]) / D), b = Math.ceil((z(lo) + at[2]) / D);
      for (let j = a; j <= b; j++) {
        const dz = j * D - at[2], q = standing((u, v) => this.spot(x + u, dz + v)), d = Math.hypot(...sub(q.p, o.eye)); if (d - 4 * q.k > R || q.k < .012) continue; const c = this.who(seed, i0 + i, j), odd = wrap(i0 + i + j - Math.floor((i0 + i) / G.b) * (G.a + G.b), 2);
        g.put(this.patch(odd), seat(q.A, q.p, q.k), q.p, 3.9 * q.k, { scale: q.k, tint: 9 + c.tint % 40, inv: unseat(q.A, q.p, q.k), sun: q.k < 2.5 });
        const s = .80 * c.s * q.k * (1 - smooth(R - 8, R + 2, d)); if (s > .012) this.put(g, o, c, s, q.A, q.p, { sun: q.k < 2.5 });
        if (q.k > .1) { const h = standing((u, v) => this.spot(x + H + u, dz + H + v)); g.put(this.W.hub, seat(h.A, h.p, h.k), h.p, .6 * h.k, { scale: h.k, tint: c.tint, even: true }); }
      } }
    return { items: g.list(), bend: [0, 0], at: [at[0], at[2]], near: .035, far: 160, fog: [R * .42, R, .80, 0], shadow: [o.view.f[0] * 4, 0, o.view.f[2] * 4, 8.5] };
  }
  clear(seed, p) {
    let d = Math.min(1.2, p[1]); const i0 = Math.round(p[0] / D), j0 = Math.round(p[2] / D), v = [0, p[1], 0], n = p[1] > 3 ? 2 : 1; for (let i = i0 - n; i <= i0 + n; i++) for (let j = j0 - n; j <= j0 + n; j++) { const c = this.who(seed, i, j), x = i * D - p[0], z = j * D - p[2]; d = Math.min(d, this.beside(c, .80 * c.s, standing((a, b) => this.spot(x + a, z + b)), v)); } return d;
  }
  floor(p, seed = 0) { const i = Math.round(p[0] / D), j = Math.round(p[2] / D), c = this.who(seed, i, j); return this.plinth(c, .80 * c.s, p[0] - i * D, p[2] - j * D); }
  top() { return this.g.c > 0 ? Math.min(8, this.g.r0 * .5) : 11; }
  /* down the street that leads inwards, now and then with a look to the middle */
  tour(s, seed) { const { a, b } = this.g, k = .5 - .5 * Math.cos(s * .045 + seed); return { p: [H + .25 * Math.sin(s * .11 + seed), 1.3 + 3.0 * (.5 + .5 * Math.cos(s * .083 + seed * 2)), s], yaw: k * .86 * Math.atan2(-a, b), pitch: -.08 - .26 * k, bank: -.10 * k, pace: 1.15 }; }
}

/* ── the bowl without an edge ── lengths on the plan are divided by K. A tile of the plan is as wide as it is far from the horizon, so every row has twice as many as the next one up */
const K = 11, LN2 = Math.LN2, ROWS = [.25, .75];
export class Bowl extends Sheet {
  told(o) { super.told(o); this.c = num(this.ask, 'dish', 1, -1, 1); }
  extra() { return {}; }
  parts(kit) { const small = i => { const q = kit(1980 + i), { put } = q; put('block', [0, 0, 0], X, UP, ZZ, [1.5, 1.2 + i * .3, 1.5]); if (i !== 1) put('turret', [0, 1.9 + i * .5, 0], X, UP, ZZ, [.62, .75, .62]); else put('dome', [0, 2.6, 0], X, UP, ZZ, [.9, 1.2, .9]); for (const [x, z] of [[1, 1], [-1, -1], [1, -1], [-1, 1]]) put('finial', [x * 1.25, 0, z * 1.25], X, UP, ZZ, [.3, .7, .3]); return q.done(true, true); }; return { small: [0, 1, 2].map(small) }; }
  /* from the disc, which is 1 wide, onto the bowl */
  dish(a, b, c = this.c) { const x = 2 * K * a, z = 2 * K * b, q = c / 2 / K, r2 = x * x + z * z, d = 1 / (1 + q * q * r2); return [x * d, q * r2 * d, z * d]; }
  /* a point x beside and y times as far from the horizon as the traveller: where it is in the disc */
  disc(x, y) { const d = x * x + (y + 1) * (y + 1); return [2 * x / d, (x * x + y * y - 1) / d]; }
  spotAt(x, y) { return (u, v) => { const [a, b] = this.disc(x + y * u / K, y * Math.exp(v / K)); return this.dish(a, b); }; }
  /* the lots that are at least that large from here */
  lots(p, least, f) {
    const h = p[0] / K, L = p[2] / K / LN2, span = Math.ceil(Math.log2(4 / least)) + 1; for (let n = Math.floor(L) - span; n <= Math.floor(L) + span; n++) for (const [r, row] of ROWS.entries()) { const w = 2 ** (n - L), y = w * 2 ** row, e = 4 * y / least - (y + 1) ** 2; if (e <= 0) continue; const m = Math.sqrt(e), a = Math.ceil(((h - m) / w - .25) * 2), b = Math.floor(((h + m) / w - .25) * 2); for (let i = a; i <= b; i++) f((i / 2 + .25) * w - h, y, i, n, r); }
  }
  size(c, r) { return c.s * (r ? .54 : .66); }
  who(seed, i, n, r) { return this.cell(seed, wrap(i, 8), n * 2 + r); }
  ground() { const c = Math.round(this.c * 30) / 30; return this.made('b' + c, () => { const q = this.kit(1984), b = q.B; b.grid(48, 96, (u, v) => { const r = 1 - (1 - u) ** 1.5 * .999 - .001 * (1 - u), t = v * TAU, a = r * Math.cos(t), e = r * Math.sin(t), s = .001, k = Math.max(0, 1 - s / Math.max(r, s)), p = this.dish(a, e, c), f = 1 / (1 + (c * r) ** 2); return { p, n: [-2 * c * a * f, (1 - (c * r) ** 2) * f, -2 * c * e * f], uv: [a, e] }; }, zone(19, 2)); b.tube(Array.from({ length: 145 }, (_, i) => this.dish(1.004 * Math.cos(i / 144 * TAU), 1.004 * Math.sin(i / 144 * TAU), c)), .11, 8, M(4), { tu: 60 }); return q.done(true, true); }); }
  scene(o) {
    this.told(o); const { seed, at } = o, g = gather(o, 5), I = [X, UP, ZZ], L = at[2] / K / LN2, fl = Math.floor(L); g.put(this.ground(), seat(I, [0, 0, 0]), [0, 0, 0], 2.3 * K, { dist: Math.max(.05, at[1]), sun: false, tint: 5, even: true });
    this.lots(at, o.lean ? .17 : .085, (x, y, i, n, r) => { const f = 4 * y / (x * x + (y + 1) ** 2), q = standing(this.spotAt(x, y)), c = this.who(seed, i, n, r), s = this.size(c, r) * q.k * smooth(o.lean ? .17 : .085, o.lean ? .25 : .125, f); if (s < .012) return; if (f > (o.lean ? .4 : .26)) this.put(g, o, c, s, q.A, q.p); else g.put(this.W.small[c.tint % 3], seat(q.A, q.p, s), mad(q.p, q.A[1], 2 * s), 3 * s, { scale: s, tint: c.tint, even: true }); });
    return { items: g.list(), bend: [0, 0], at: [at[0], at[2]], near: .035, far: 120, fog: [26, 90, .5, 0], modulus: { uDm: [at[0] / K, L - fl, K, 1], uDs: [wrap(fl, 10), 0, 0, 0], uDc: [0, 0, 0, 0], uDn: [0, 3, .45, 0] }, shadow: [o.view.f[0] * 4, 0, o.view.f[2] * 4, 8.5] };
  }
  near(seed, p, f) { this.lots(p, 2.2, (x, y, i, n, r) => { const c = this.who(seed, i, n, r); f(c, this.size(c, r), x, y); }); }
  clear(seed, p) { let d = Math.min(1.2, p[1]); const v = [0, p[1], 0]; this.near(seed, p, (c, s, x, y) => { d = Math.min(d, this.beside(c, s, standing(this.spotAt(x, y)), v)); }); return d; }
  floor(p, seed = 0) { let f = 0; this.near(seed, p, (c, s, x, y) => { f = Math.max(f, this.plinth(c, s, x / y * K, Math.log(y) * K)); }); return f; }
  top() { return this.c > .3 ? 7.5 : 12; }
  /* roads side by side do not stay so here: ahead they draw together, behind they part. Far out to the side the plan repeats itself, so the numbers never grow large */
  settle(T, from) { T.p[0] *= Math.exp((from[2] - T.p[2]) / K); const L = T.p[2] / K / LN2, w = K * 2 ** (Math.floor(L) + 12 - L); if (Math.abs(T.p[0]) > w) T.p[0] -= w * Math.round(T.p[0] / w); }
  tour(s, seed) { return { p: [.12 * Math.sin(s * .13 + seed), 1.2 + 1.8 * (1 - this.c) + 2.6 * (.5 - .5 * Math.cos(s * .075 + seed)), s], yaw: .55 * Math.sin(s * .041 + seed * 2), pitch: .10 - .28 * (1 - this.c) + .10 * Math.sin(s * .057), bank: .08 * Math.sin(s * .041 + seed * 2), pace: 1.15 }; }
}

/* ── the spiral ramp ── */
const RINGS = [6.5, 11.9, 17.3], COUNT = [8, 14, 20], MID = 14.6, EDGE = 20, THICK = .42, SHAFT = 6;
export class Ramp extends Sheet {
  told(o) { super.told(o); const m = [1, 2, 3][this.pieces], gap = num(this.ask, 'gap', 12, 9, 20); this.g = { m, gap, h: m * gap, first: m > 2 ? 1 : 0, inner: m > 2 ? 9.2 : 3.8 }; }
  extra() { return {}; }
  parts(kit) { const q = kit(1990), b = q.B; for (const [r, y0, y1, z, t] of [[2.2, 0, 2.6, O(2), 5], [2.32, 2.6, 3.4, B4(3), 24], [2.2, 3.4, 6, O(6), 5]]) b.lathe([[r, y0], [r, y1]], 48, z, { tu: t, tv: 1 }); for (const y of [.05, 2.6, 3.4, 5.95]) b.tube(Array.from({ length: 49 }, (_, i) => [2.34 * Math.cos(i / 48 * TAU), y, 2.34 * Math.sin(i / 48 * TAU)]), .07, 6, M(4), { tu: 20 }); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, f = [Math.cos(a), 0, Math.sin(a)], x = cross(UP, f).map(v => v); q.put(i & 1 ? 'medal' : 'port', mad([0, 1.3, 0], f, 2.18), x, f, cross(x, f), i & 1 ? .55 : .42); q.put('eyeball', mad([0, 4.7, 0], f, 2.1), x, f, cross(x, f), .38, { tile: 1 }); } return { shaft: q.done(true) }; }
  /* the ramp around somebody who stands r out: at the angle f from there, and v above it (or below) */
  frame(r) { const h = this.g.h / TAU, t = norm([0, h / r, 1]); return { e: X, n: cross(t, X), t, P: [r, 0, 0] }; }
  inThis(F, w) { const d = sub(w, F.P); return [dot(d, F.e), dot(d, F.n), dot(d, F.t)]; }
  spot(F, r, f, y = 0) { return this.inThis(F, [r * Math.cos(f), this.g.h * f / TAU + y, r * Math.sin(f)]); }
  /* a cell: k: which of the ramps, q: which ring, j: how far round. a: the angle of the traveller */
  lies(F, k, q, j, a) { const r = RINGS[q], f = (j + .5) * TAU / COUNT[q] - a; return standing((u, v) => this.spot(F, r + u, f + v / r, k * this.g.gap)); }
  sector(q) { const gap = Math.round(this.g.gap * 4) / 4; return this.made('r' + gap + '|' + this.g.m + '|' + q, () => {
    const me = Object.create(this); me.told({ t: 0, fold: { ...this.ask, gap } }); const r = RINGS[q], F0 = me.frame(r), at = (u, v) => me.spot(F0, r + u, v / r), hz = Math.PI * r / COUNT[q], k = this.kit(1991 + q), b = k.B, side = (u, z) => { const n = 8, L = Array.from({ length: n + 1 }, (_, i) => { const s = standing(at, u, mix(-hz, hz, i / n)); return s; }), o = Math.sign(u); b.grid(n, 1, (a, c) => { const s = L[Math.round(a * n)], w = o > 0 ? c : 1 - c; return { p: mad(s.p, s.A[1], -THICK * (1 - w)), n: mul(s.A[0], o), uv: [a * 10, w] }; }, z); for (const y of [0, -THICK]) b.tube(L.map(s => mad(s.p, s.A[1], y)), .05, 6, M(4), { tu: 1 }); };
    paved(k, at, { hz, tone: q }); paved(k, at, { hz, y: -THICK, over: false, tone: q + 2 }); lit(k, at, [[2.0, hz - .7]]);
    if (q === 2) { side(EDGE - r, B4(3)); const L = Array.from({ length: 9 }, (_, i) => standing(at, EDGE - r - .08, mix(-hz, hz, i / 8))); b.tube(L.map(s => mad(s.p, s.A[1], .34)), .022, 6, M(6), { tu: 1 }); for (const s of L.slice(0, 8)) k.put('rodm', mad(s.p, s.A[1], .17), ...s.A, [.012, .17, .012]); } if (q === this.g.first) side(this.g.inner - r, B4(5));
    peopled(k, at, [[2.42, -hz + .4, 2.42, hz - .4, 2], [-2.42, -hz + .4, -2.42, hz - .4, 1]]); return k.done(true); }); }
  size(c) { return .62 * c.s; }
  scene(o) {
    this.told(o); const { seed, at } = o, G = this.g, g = gather(o, 5), r0 = MID + at[0], a = at[2] / MID, F = this.frame(r0), R = o.lean ? 40 : 62, S = o.lean ? 26 : 44;
    for (let k = 0; k < G.m; k++) for (let q = G.first; q < 3; q++) { const n = COUNT[q], mid = -k * G.gap / G.h * TAU, w = S / G.h * TAU, j0 = Math.floor((a + mid - w) / TAU * n), j1 = Math.ceil((a + mid + w) / TAU * n);
      for (let j = j0; j <= j1; j++) { const s = this.lies(F, k, q, j, a), d = Math.hypot(...sub(s.p, o.eye)); if (d > R) continue; const c = this.cell(seed, q + k * 3, j), c2 = this.cell(seed + 5, q + k * 3, j), f = 1 - smooth(R - 9, R, d); g.put(this.sector(q), seat(s.A, s.p), s.p, 4.2, { tint: 9 + c.tint % 40, inv: unseat(s.A, s.p), sun: d < 14 });
        this.put(g, o, c, this.size(c) * f, s.A, s.p, { sun: d < 14 }); const u = mul(s.A[1], -1), A = [s.A[0], u, cross(s.A[0], u)]; this.put(g, o, c2, this.size(c2) * f, A, mad(s.p, s.A[1], -THICK), { up: u, sun: false }); } }
    const w = [0, F.n[1], F.t[1]], y0 = -G.h * a / TAU, c = Math.cos(this.now * .03), s = Math.sin(this.now * .03), x = X, z = cross(x, w), A = [add(mul(x, c), mul(z, s)), w, add(mul(x, -s), mul(z, c))]; for (let i = Math.floor((-S - 8 - y0) / SHAFT); i <= (S + 8 - y0) / SHAFT; i++) { const p = this.inThis(F, [0, y0 + i * SHAFT, 0]); g.put(this.W.shaft, seat(A, p), mad(p, w, SHAFT / 2), 4, { tint: 30 + wrap(i, 3), sun: false, inv: unseat(A, p) }); }
    return { items: g.list(), bend: [0, 0], at: [at[0], at[2]], near: .035, far: 130, fog: [24, R, .78, 0], shadow: [o.view.f[0] * 4, 0, o.view.f[2] * 4, 8.5] };
  }
  clear(seed, p) {
    const G = this.g, r0 = MID + p[0], a = p[2] / MID, F = this.frame(r0), v = [0, p[1], 0], w = add(F.P, mul(F.n, p[1])), r = Math.hypot(w[0], w[2]), f = Math.atan2(w[2], w[0]), y = w[1] - G.h * f / TAU, co = 1 / Math.hypot(1, G.h / TAU / r); let d = Math.min(1.2, y * co, (G.gap - THICK - y) * co, r - G.inner - .3, EDGE - .3 - r);
    for (let q = G.first; q < 3; q++) { if (Math.abs(RINGS[q] - r) > 4.4) continue; const j0 = Math.floor((a + f) / TAU * COUNT[q]); for (let j = j0 - 1; j <= j0 + 1; j++) for (const up of [0, 1]) { if (up ? y < G.gap - 5.5 : y > 5.5) continue; /* the ramp overhead is the next one, or the same one a turn further on */ const k = up && G.m > 1 ? 1 : 0, l = up && G.m === 1 ? COUNT[q] : 0, s = this.lies(F, k, q, j + l, a), c = this.cell(seed + (up ? 5 : 0), q + k * 3, j + l); if (up) { const u = mul(s.A[1], -1); d = Math.min(d, this.beside(c, this.size(c), { p: mad(s.p, s.A[1], -THICK), A: [s.A[0], u, cross(s.A[0], u)], k: s.k }, v)); } else d = Math.min(d, this.beside(c, this.size(c), s, v)); } }
    return d;
  }
  floor(p, seed = 0) { const r = MID + p[0], a = p[2] / MID; let y = 0; for (let q = this.g.first; q < 3; q++) { const j = Math.floor(a / TAU * COUNT[q]), c = this.cell(seed, q, j); y = Math.max(y, this.plinth(c, this.size(c), r - RINGS[q], ((a / TAU * COUNT[q]) - j - .5) * TAU / COUNT[q] * r)); } return y; }
  top() { return this.g.gap - THICK; }
  /* further out the same step turns one less round the shaft */
  settle(T, from) { T.p[2] = from[2] + (T.p[2] - from[2]) * MID / Math.max(3, MID + T.p[0]); }
  tour(s, seed) { return { p: [.22 * Math.sin(s * .12 + seed), 1.15 + (this.g.gap * .40 - 1.15) * (.5 - .5 * Math.cos(s * .08 + seed)), s], yaw: .5 * Math.sin(s * .047 + seed), pitch: -.04 + .20 * Math.sin(s * .061 + seed * 3), bank: 0, pace: 1.2 }; }
}
