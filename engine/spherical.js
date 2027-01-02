/* spherical.js — Inside-out city, after the variations spherical and spherical3D_wf of JWildfire. Written anew for this place.
   Both move a point to: the point * amount / (how far it is from the middle) ^ exponent. So what is far away comes close to the
   middle, and what is close goes far away. On a circle of the right size nothing moves at all: there the two sides meet.
   Flat: an ordinary city with a great ring in every square. Inside each ring lies all the city there is outside of it, with its
   houses getting smaller towards the middle, and in that the other rings again, with cities of their own.
   In space: over every ring hangs a plain without an end, turned inside out. That makes a ball that touches the middle.
   With other exponents than 2 the ball becomes a drop or a mushroom. render.js paints the ground of both */
import { add, sub, mul, mad, dot, cross, norm, clamp, mix, smooth } from './vec.js?v=2.67.0';
import { Z, zone } from './build.js?v=2.67.0';
import { RUN } from './accrete.js?v=2.67.0';
import { UP, X, ZZ, TAU, seat, unseat, gather, heading } from './place.js?v=2.67.0';
import { Folds } from './folding.js?v=2.67.0';

const D = 5.2, N = 8, P = D * N, HALF = P / 2, ROAD = .60, RING = 13.6, UNDER = 13, ROUND = 6.8, LEAST = .032, SIGHT = 60, B = 4, BN = 14, ARCS = 18, LAMPS = 12, wrap = (v, n) => ((v % n) + n) % n;
/* the shapes of the ball for some exponents; one in between takes the nearest */
const SHAPES = [1.4, 1.5, 1.62, 1.75, 1.87, 2, 2.15, 2.3, 2.5, 2.75, 3, 3.25, 3.5];
const lamp = put => { put('column', [0, 0, 0], X, UP, ZZ, [.030, .5 / 3.96, .030], { tile: 1 }); put('ball', [0, .555, 0], X, UP, ZZ, .06, { house: 3 }); };
/* what was asked for, ready to use */
export function sphere(f = {}, t = 0) {
  const n = (k, v) => Number.isFinite(+f[k]) && f[k] != null ? +f[k] : v, e = clamp(n('exponent', 2), 1.4, 3.5);
  return { r: clamp(RING * n('amount', 1) * (1 + .10 * n('breathe', .4) * Math.sin(t * .11)), 5, 18.6), e, phi: Math.PI * n('invert', 0), ball: clamp(n('ball', 1), 0, 1.4), t };
}
/* from outside the ring to its inside: how much closer to the middle; and the way back */
export const inward = (m, r) => Math.pow(m.r / r, m.e), outward = (m, r) => Math.pow(m.r / r, m.e / (m.e - 1));

export class Spherical extends Folds {
  told(o) { super.told(o); this.ask = o.fold || {}; this.now = o.t; this.m1 = this.laid = this.orbs = this.box = null; }
  get m() { return this.m1 ||= sphere(this.ask, this.now); }
  parts(kit) {
    const lane = (seed, n, off, len) => { const q = kit(seed), { R, who } = q, k = Math.max(3, Math.round(len / RUN)), h = len / 2; for (const x of [off, -off]) { const path = Array.from({ length: k + 1 }, (_, i) => [x, 0, mix(-h, h, i / k)]); for (let i = 0; i < n; i++) { const at = Math.min(k - 1, Math.floor((i + R()) / n * k)), d = R.ok(.5) ? 1 : -1; who('stand', path[at], [0, 0, d], { path, at, dir: d }); } } return q.done(true); };
    const one = (seed, f) => { const q = kit(seed); f(q); return q.done(true, true); };
    return {
      ground: one(1950, q => q.B.grid(16, 16, (u, v) => ({ p: [mix(-HALF, HALF, u), 0, mix(-HALF, HALF, v)], n: UP, uv: [u, v] }), zone(19, 0))),
      lane: [1951, 1952, 1953].map(s => lane(s, 3, .30, 3.6)), arc: [1954, 1955].map(s => lane(s, 2, .28, 3.6)), lamp: one(1956, q => lamp(q.put)),
      rim: one(1957, q => { for (const [r, w] of [[1 - .75 / RING, .0038], [1 + .75 / RING, .0038]]) q.B.tube(Array.from({ length: 121 }, (_, i) => [r * Math.cos(i / 120 * TAU), .002, r * Math.sin(i / 120 * TAU)]), w, 6, zone(Z.METAL, 1), { tu: 60 }); }),
      hub: one(1958, q => { q.put('fstar', [0, .06, 0], X, UP, ZZ, 1.1, { seed: 14, spin: .05 }); q.put('ball', [0, .22, 0], X, UP, ZZ, .16, { house: 3 }); }),
      pearl: one(1959, q => q.put('ball', [0, 0, 0], X, UP, ZZ, 1, { house: 3 })),
      /* a surface of revolution about its middle, hanging down from it, 1 long */
      orb: SHAPES.map((e, i) => one(1960 + i, q => q.B.grid(26, 48, (u, v) => { const th = Math.pow(u, .8) * TAU / 4 * .999, a = v * TAU, r = Math.pow(Math.cos(th), e - 1), f = this.up(th, e); return { p: [Math.sin(th) * Math.cos(a) * r, -Math.cos(th) * r, Math.sin(th) * Math.sin(a) * r], n: [f[0] * Math.cos(a), f[1], f[0] * Math.sin(a)], uv: [u, v] }; }, zone(19, 1))))
    };
  }
  /* which way is up on the ball, for an angle from straight down: outwards, up */
  up(th, e) { const s = Math.sin(th), c = Math.cos(th), p = e - 1, n = [s * c * (1 + p), p * s * s - c * c], l = Math.hypot(...n); return [n[0] / l, n[1] / l]; }

  /* ── the flat one ── everything in one square, measured from the middle of its ring. The squares are all alike; only who lives where differs */
  size(i, j) { return .80 + .20 * this.hash(931, wrap(i, N), wrap(j, N)); }
  lay() {
    if (this.laid) return this.laid; const m = this.m, { r: R, phi } = m, cp = Math.cos(phi), sp = Math.sin(phi), homes = [], ways = [], flatter = Math.min(1, m.e - 1);
    /* how large a house next to a ring can be */
    const fit = (s, room) => { const k = (room - .85) / 2.85; return k <= .08 ? 0 : Math.min(s, k) * smooth(.08, .28, k); };
    const near = v => v - P * Math.round(v / P), own = (x, z, s) => fit(s, Math.hypot(near(x), near(z)) - R);
    const into = (x, z, a) => { const r = Math.hypot(x, z), k = inward(m, r), u = x * k, w = z * k; return { x: cp * u - sp * w, z: sp * u + cp * w, a: 2 * Math.atan2(z, x) - a + phi, k: k * flatter, r: r * k }; };
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const x = (i + .5) * D - HALF, z = (j + .5) * D - HALF, s = own(x, z, this.size(i, j)); if (s > .02) homes.push({ x, z, a: 0, s, i, j, deep: 0 }); }
    const n = 14, first = []; for (let i = -n; i < N + n; i++) for (let j = -n; j < N + n; j++) { const x = (i + .5) * D - HALF, z = (j + .5) * D - HALF, s0 = Math.hypot(x, z) > R ? own(x, z, this.size(i, j)) : 0; if (s0 <= .02) continue; const q = into(x, z, 0), s = fit(s0 * q.k * .95, R - q.r) * smooth(LEAST * .8, LEAST * 1.3, s0 * q.k); if (s > LEAST * .4) { const h = { x: q.x, z: q.z, a: q.a, s, i, j, deep: 1 }; homes.push(h); first.push(h); } }
    for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) if (a || b) for (const h of first) { const k = Math.pow(R / Math.hypot(a * P, b * P), m.e) * 1.6; if (h.s * k < LEAST * .8) continue; const q = into(a * P + h.x, b * P + h.z, h.a), s = fit(h.s * q.k * .95, R - q.r) * smooth(LEAST * .8, LEAST * 1.3, h.s * q.k); if (s > LEAST * .4) homes.push({ x: q.x, z: q.z, a: q.a, s, i: h.i + a * N, j: h.j + b * N, deep: 2 }); }
    /* the people in the streets, a block at a time */
    for (let i = -6; i < N + 6; i++) for (let j = -6; j < N + 6; j++) for (const t of [0, 1]) { const x = (i + (t ? .5 : 0)) * D - HALF, z = (j + (t ? 0 : .5)) * D - HALF, room = Math.hypot(near(x), near(z)) - R, z0 = smooth(3, 3.5, room), r = Math.hypot(x, z); if (z0 <= .02) continue; const a = t ? 0 : TAU / 4; if (i >= 0 && i < N && j >= 0 && j < N) ways.push({ x, z, a, s: z0, k: i * 3 + j * 5 + t }); if (r < R) continue; const q = into(x, z, a), s = q.k * z0 * smooth(.75 + 2.2 * q.k, .75 + 2.7 * q.k, R - q.r); if (s > .16) ways.push({ x: q.x, z: q.z, a: q.a, s: s * smooth(.16, .22, s), k: i * 3 + j * 5 + t }); }
    return this.laid = { m, homes, ways };
  }
  /* the houses, sorted by where they are, to find those near a point */
  chart() { if (this.box) return this.box; const L = new Map(); for (const h of this.lay().homes) for (const ox of h.deep ? [0] : [-P, 0, P]) for (const oz of h.deep ? [0] : [-P, 0, P]) { const x = h.x + ox, z = h.z + oz, r = 2.6 * h.s * 1.42 + 1.2; if (Math.max(Math.abs(x), Math.abs(z)) > HALF + r) continue; const q = ox || oz ? { ...h, x, z, i: h.i + ox / D, j: h.j + oz / D } : h; for (let i = Math.floor((x - r) / B); i <= (x + r) / B; i++) for (let j = Math.floor((z - r) / B); j <= (z + r) / B; j++) { const k = i * 64 + j; L.has(k) ? L.get(k).push(q) : L.set(k, [q]); } } return this.box = L; }
  /* the ring a place belongs to, and where the place is, seen from the middle of that ring */
  square(p) { const a = Math.round(p[0] / P), b = Math.round((p[2] - HALF) / P); return { a, b, x: p[0] - a * P, z: p[2] - HALF - b * P }; }
  who(seed, h, a, b) { return this.cell(seed, h.i + a * N, h.j + b * N); }
  around(p) { const { a, b, x, z } = this.square(p), L = this.chart().get(Math.floor(x / B) * 64 + Math.floor(z / B)) || []; return L.map(h => { const c = Math.cos(h.a), s = Math.sin(h.a), u = x - h.x, w = z - h.z; return { h, a, b, u: u * c + w * s, w: w * c - u * s }; }); }

  /* ── the one in space ── as it hangs, before it is turned */
  hung() {
    if (this.orbs) return this.orbs; const m = this.m, long = ROUND * m.ball, k0 = long / UNDER, homes = [], p = m.e - 1; if (long > .3) for (let i = -9; i < 9; i++) for (let j = -9; j < 9; j++) {
      const x = (i + .5) * D, z = (j + .5) * D, r = Math.hypot(x, z), l = Math.hypot(r, UNDER), th = Math.atan2(r, UNDER), far = long * Math.pow(Math.cos(th), p), s0 = this.size(i + 3, j + 5) * far / l * Math.min(1, p) * .95, s = s0 * smooth(.035, .06, s0); if (s < .02) continue;
      const d = [x / r, 0, z / r], u = this.up(th, m.e), n = [d[0] * u[0], u[1], d[2] * u[0]], out = [-d[0] * u[1], u[0], -d[2] * u[1]], side = [-d[2], 0, d[0]], e = norm(add(mul(out, d[0]), mul(side, -d[2])));
      homes.push({ p: [d[0] * Math.sin(th) * far, -Math.cos(th) * far, d[2] * Math.sin(th) * far], A: [e, n, cross(e, n)], s, i, j }); }
    return this.orbs = { long, homes, high: 3.2 + long * (1 + 5.4 / UNDER), shape: SHAPES.reduce((b, e, i) => Math.abs(e - m.e) < Math.abs(SHAPES[b] - m.e) ? i : b, 0) };
  }
  /* it turns slowly about itself, and upside down when it is inverted */
  spin(a, b) { const { phi, t } = this.m, w = t * .035 * ((a + b) & 1 ? -1 : 1) + a * 2.1 + b * 1.3, c = Math.cos(w), s = Math.sin(w), C = Math.cos(phi), S = Math.sin(phi); return { turn: v => { const x = v[0] * c - v[2] * s, z = v[0] * s + v[2] * c; return [x, v[1] * C - z * S, v[1] * S + z * C]; }, back: v => { const y = v[1] * C + v[2] * S, z = v[2] * C - v[1] * S; return [v[0] * c + z * s, y, z * c - v[0] * s]; } }; }

  scene(o) {
    this.told(o); const { seed, at } = o, { m, homes, ways } = this.lay(), O = this.hung(), g = gather(o, 5), I = [X, UP, ZZ], R = o.lean ? 46 : SIGHT, c0 = this.square(at), n = Math.ceil((R + 75 + HALF) / P);
    for (let a = c0.a - n; a <= c0.a + n; a++) for (let b = c0.b - n; b <= c0.b + n; b++) {
      const c = [a * P - at[0], 0, HALF + b * P - at[2]], far = Math.hypot(Math.max(0, Math.abs(c[0]) - HALF), Math.max(0, Math.abs(c[2]) - HALF)); if (far > R + 75) continue; const tone = (a * 5 + b * 3 & 63);
      g.put(this.W.ground, seat(I, c), c, HALF * 1.42, { dist: Math.max(.05, Math.hypot(far, at[1])), sun: false, inv: unseat(I, c) }); if (far > R) continue;
      for (const h of homes) { const p = [c[0] + h.x, 0, c[2] + h.z], d = Math.hypot(p[0], p[2]); if (d > R) continue; const s = h.s * (1 - smooth(R - 10, R - 1, d)) * smooth(.016, .024, h.s * 5.3 / Math.max(2, d)); if (s < .012) continue; const x = Math.cos(h.a), z = Math.sin(h.a); this.put(g, o, this.who(seed, h, a, b), s, [[x, 0, z], UP, [-z, 0, x]], p); }
      for (const w of ways) { const p = [c[0] + w.x, 0, c[2] + w.z]; if (Math.hypot(p[0], p[2]) > 32 * Math.min(1, w.s * 2)) continue; const x = Math.cos(w.a), z = Math.sin(w.a), A = [[-z, 0, x], UP, [-x, 0, -z]]; g.put(this.W.lane[wrap(w.k + a + b, 3)], seat(A, p, w.s), p, 2.3 * w.s, { scale: w.s, tint: w.k + 90 + tone, inv: unseat(A, p, w.s) }); }
      const near = Math.hypot(c[0], c[2]); if (near - m.r > R) continue; const V = [[m.r, 0, 0], [0, m.r, 0], [0, 0, m.r]]; g.put(this.W.rim, seat(V, c), c, m.r * 1.1, { scale: m.r, dist: Math.max(.05, Math.hypot(Math.max(0, near - m.r), at[1])), even: true, tint: 3, sun: false }); g.put(this.W.hub, seat(I, c), c, 1.3, { tint: tone, even: true });
      for (let i = 0; i < ARCS; i++) { const f = (i + .5) / ARCS * TAU, x = Math.cos(f), z = Math.sin(f), p = [c[0] + x * m.r, 0, c[2] + z * m.r], A = [[-x, 0, -z], UP, [z, 0, -x]]; if (Math.hypot(p[0], p[2]) < 32) g.put(this.W.arc[i & 1], seat(A, p), p, 2, { tint: tone + i * 7, inv: unseat(A, p) }); }
      for (let i = 0; i < LAMPS; i++) for (const r of [m.r - .75, m.r + .75]) { const f = (i + .5) / LAMPS * TAU, p = [c[0] + Math.cos(f) * r, 0, c[2] + Math.sin(f) * r]; if (Math.hypot(p[0], p[2]) < 40) g.put(this.W.lamp, seat(I, p), mad(p, UP, .3), .4, { tint: i, even: true }); }
      if (O.long <= .3) continue; const top = [c[0], O.high, c[2]], q = this.spin(a, b), w = 1 - smooth(R - 6, R + 4, near); if (w < .02) continue;
      const A = I.map(q.turn), mid = add(top, q.turn([0, -O.long / 2, 0])); g.put(this.W.orb[O.shape], seat(A, top, O.long * w), mid, O.long * .85, { scale: O.long, tint: tone, even: true, inv: unseat(A, top, O.long * w) }); g.put(this.W.pearl, seat(I, top, .22 * w), top, .3, { scale: .22, tint: 5 });
      for (const h of O.homes) { const p = add(top, q.turn(mul(h.p, w))), d = Math.hypot(p[0], p[1] - at[1], p[2]), s = h.s * w * smooth(.016, .024, h.s * 5.3 / Math.max(2, d)); if (s < .012) continue; const E = h.A.map(q.turn); this.put(g, o, this.cell(seed, h.i + a * 5, h.j + b * 7), s, E, p, { up: E[1], sun: false }); }
    }
    return { items: g.list(), bend: [0, 0], at: [at[0], at[2]], near: .035, far: 190, fog: [22, 62, .85, 0], modulus: { uDm: [m.r, m.e, m.phi, P], uDs: [D, UNDER, HALF, ROAD], uDc: [0, 0, 0, 0], uDn: [0, 2, .45, 0] }, shadow: [o.view.f[0] * 4, 0, o.view.f[2] * 4, 8.5] };
  }
  clear(seed, p) {
    let d = Math.min(1.2, p[1]); if (p[1] < 6.8) for (const { h, a, b, u, w } of this.around(p)) d = Math.min(d, this.outside(this.who(seed, h, a, b), h.s, u, p[1], w));
    const O = this.hung(); if (O.long > .3) { const { a, b, x, z } = this.square(p), v0 = [x, p[1] - O.high, z], l = Math.hypot(...v0); if (l < O.long * 1.5 + 1.5) { const v = this.spin(a, b).back(v0), th = Math.acos(clamp(-v[1] / Math.max(l, 1e-6), -1, 1)), r = th < TAU / 4 ? O.long * Math.pow(Math.cos(th), this.m.e - 1) : 0; d = Math.min(d, (l - r) * .55, l - .25); for (const h of O.homes) { const q = sub(v, h.p), y = dot(q, h.A[1]); if (Math.abs(y) < 5.6 * h.s + 1 && Math.hypot(...q) < 6.6 * h.s + 1.3) d = Math.min(d, this.outside(this.cell(seed, h.i + a * 5, h.j + b * 7), h.s, dot(q, h.A[0]), Math.max(y, .01) + (y < 0 ? 9 : 0), dot(q, h.A[2]))); } } }
    return d;
  }
  /* a house from any distance: what lies further off than its own field reaches counts as a box */
  outside(c, s, a, y, b) { const u = Math.max(Math.abs(a), Math.abs(b)) - 2.5 * s, h = y - 5.3 * s, far = Math.hypot(Math.max(0, u), Math.max(0, h)); return far > .3 * Math.min(1, s) ? far : this.house(c, s, a, y, b); }
  floor(p, seed = 0) { let y = 0; for (const { h, a, b, u, w } of this.around(p)) y = Math.max(y, this.plinth(this.who(seed, h, a, b), h.s, u, w)); return y; }
  top() { return 30; }
  mode(T, how) { if (how === 'walk' && Math.hypot(T.p[0], T.p[2]) < 40) { T.p[0] = 0; T.p[2] = 0; T.p[1] = Math.min(T.p[1], 1); } }
  /* down the long street, straight through one ring after the other: from above the roofs down into the middle, where they are tiny, and up again */
  tour(s, seed) {
    const at = u => { const v = wrap(u, P) - HALF, y = 1.05 + 3.7 * (1 - Math.cos(v / HALF * Math.PI)); return { p: [0, y, u] }; }, e = heading(at, s, .8, 3.4), v = wrap(s, P) - HALF;
    return { p: at(s).p, yaw: .22 * Math.sin(s * TAU / P / 2 + seed), pitch: clamp(e.pitch * .55 - .13 * smooth(0, 11, -v) * (1 - smooth(11, 20, -v)) + .16 * smooth(-9, -1, v) * (1 - smooth(1, 10, v)), -.6, .4), bank: .05 * Math.sin(s * TAU / P), pace: 1.3 };
  }
}
