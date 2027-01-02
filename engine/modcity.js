/* modcity.js — two worlds on the ground that modulus.js cuts up.
   Modulus city: one plane without an end. Streets run along the two largest squares, and every piece inside them carries a house.
   Mirror cube: the same ground on all six sides of a cube, folded so that every side is the mirror image of each of its
   neighbors, seen from the inside or, as many cubes that float in rows, from the outside. */
import { add, sub, mul, mad, dot, cross, norm, clamp, mix, smooth } from './vec.js?v=2.66.1';
import { Z, zone } from './build.js?v=2.66.1';
import { RUN } from './accrete.js?v=2.66.1';
import { UP, X, ZZ, seat, unseat, gather, heading, way } from './place.js?v=2.66.1';
import { Folds } from './folding.js?v=2.66.1';
import { Cubes, FACES, frame } from './cubes.js?v=2.66.1';
import { moduli, pieces, plots, ROAD } from './modulus.js?v=2.66.1';

const GROUND = zone(19, 0), LANE = 4.6, WALL = 12;
const lamp = (put, x, y, z, s = .5) => { put('column', [x, y, z], X, UP, ZZ, [.030, s / 3.96, .030], { tile: 1 }); put('ball', [x, y + s + .055, z], X, UP, ZZ, .06, { house: 3 }); };
/* people who go up and down along x, or along z */
function strollers(q, n, off, from, to, turn) { const { R, who } = q, m = Math.max(3, Math.round((to - from) / RUN)), path = Array.from({ length: m + 1 }, (_, i) => { const t = mix(from, to, i / m); return turn ? [off, 0, t] : [t, 0, off]; }); for (let i = 0; i < n; i++) { const at = Math.min(m - 1, Math.floor((i + R()) / n * m)), d = R.ok(.5) ? 1 : -1; who('stand', path[at], turn ? [0, 0, d] : [d, 0, 0], { path, at, dir: d }); } }
const flat = (b, h, n) => b.grid(n, n, (u, v) => ({ p: [mix(-h, h, u), 0, mix(-h, h, v)], n: UP, uv: [u, v] }), GROUND);
/* the numbers that render.js paints the ground with */
const paints = (m, cube) => ({ uDm: [m.X, m.Y, m.c, m.s], uDs: [...m.sh, ...m.go], uDc: [...m.c1, ...m.c2], uDn: [m.least, cube ? 1 : 0, m.paint, cube || 0] });

/* ── Modulus city ── */
export class Modulus extends Folds {
  told(o) { super.told(o); this.ask = o.fold || {}; this.laid = this.net = null; }
  parts(kit) {
    const ground = q => { flat(q.B, 1, 10); return q.done(true, true); }, lane = seed => { const q = kit(seed); strollers(q, 3, .34, -LANE / 2, LANE / 2); strollers(q, 3, -.34, -LANE / 2, LANE / 2); lamp(q.put, 0, 0, .72); lamp(q.put, LANE / 2 - .2, 0, -.72); return q.done(true); };
    return { ground: ground(kit(1900)), lane: [1901, 1902, 1903].map(lane) };
  }
  /* where a place lies on the plan, whatever the angle and the size are, and the place where that is now. So a camera can stay with
     its houses while the plan changes under it. Past 45 degrees the other corner is the first one, two squares further on */
  plan(p) { const { un, o, near } = this.grid(), u = un([p[0], p[2]]), k = near ? 0 : 2; return [u[0] + o[0] + k, p[1], u[1] + o[1] - k]; }
  onPlan(q) { const { turn, o, near } = this.grid(), k = near ? 0 : 2, v = turn([q[0] - o[0] - k, q[2] - o[1] + k]); return [v[0], q[1], v[1]]; }
  /* everything about the ground at this moment: the pieces of one large square, which come again and again, and the streets */
  grid() {
    if (this.net) return this.net; const m = moduli(this.ask, this.t), { X: x, Y: y, c, s } = m, phi = Math.atan2(s * x, c * y), cp = Math.cos(phi), sp = Math.sin(phi), turn = v => [v[0] * x * cp - v[1] * y * sp, v[0] * x * sp + v[1] * y * cp];
    /* one begins at a corner of the larger square, and the way goes up its side and along its top to the next one */
    const near = c >= s, k = near ? c : s, side = v => [c * v[0] + s * v[1], c * v[1] - s * v[0]], mid = near ? [1 + m.sh[0], m.sh[1] - 1] : m.sh.slice(), e = side(near ? [1, -1] : [-1, -1]), o = [mid[0] + k * e[0], mid[1] + k * e[1]], un = v => [(v[0] * cp + v[1] * sp) / x, (v[1] * cp - v[0] * sp) / y];
    return this.net = { m, c, s, cp, sp, turn, un, near, k, side, o };
  }
  lay() {
    if (this.laid) return this.laid; const { m, c, s, cp, sp, turn, near, k, side, o } = this.grid(), to = v => turn([v[0] - o[0], v[1] - o[1]]), up = side([0, 1]);
    const L = pieces(m), rot = v => [v[0] * cp - v[1] * sp, v[0] * sp + v[1] * cp], base = turn(o), lots = L.flatMap(q => plots(m, q, [0, ROAD, .10])).map(q => { const a = rot(q.at); return { ...q, at: [a[0] - base[0], a[1] - base[1]], e: rot(q.e) }; });
    const a = turn([2, 0]), b = turn([0, 2]), D = a[0] * b[1] - a[1] * b[0], cell = v => [(v[0] * b[1] - v[1] * b[0]) / D, (a[0] * v[1] - a[1] * v[0]) / D];
    /* the right and the upper side of both squares: that is every street, once */
    const lanes = []; for (const [q, w] of [[c, [1 + m.sh[0], m.sh[1] - 1]], [s, m.sh]]) for (const t of [0, 1]) { const f = to(add2(w, side(t ? [-1, 1] : [1, -1]), q)), g = to(add2(w, side([1, 1]), q)), l = Math.hypot(g[0] - f[0], g[1] - f[1]), n = Math.floor((l - .6) / LANE), d = [(g[0] - f[0]) / l, (g[1] - f[1]) / l], r = (l - .6) / LANE - n, z = smooth(0, .05, r) * (1 - smooth(.95, 1, r));      // the people of a street that is about to get longer or shorter step aside first
      for (let i = 0; i < n; i++) { const u = l * (i + .5) / n; lanes.push({ at: [f[0] + d[0] * u, f[1] + d[1] * u], d, z }); } }
    const p1 = turn([up[0] * 2 * k, up[1] * 2 * k]), next = near ? b : a; return this.laid = { m, near, lots, lanes, a, b, cell, mid: to([0, 0]), A: [rot([1, 0]), rot([0, 1])], p1, next };
  }
  scene(o) {
    this.told(o); const { seed, at } = o, G = this.lay(), { m, a, b } = G, g = gather(o, 5), R = o.lean ? 40 : 66, reach = Math.hypot(m.X, m.Y), e = G.cell([at[0] - G.mid[0], at[2] - G.mid[1]]), i0 = Math.round(e[0]), j0 = Math.round(e[1]), tall = Math.abs(a[0] * b[1] - a[1] * b[0]), n = Math.ceil(R * Math.max(Math.hypot(...a), Math.hypot(...b)) / tall) + 1, V = [[G.A[0][0] * m.X, 0, G.A[0][1] * m.X], UP, [G.A[1][0] * m.Y, 0, G.A[1][1] * m.Y]], I = [[G.A[0][0] / m.X, 0, G.A[0][1] / m.X], UP, [G.A[1][0] / m.Y, 0, G.A[1][1] / m.Y]];
    for (let i = i0 - n; i <= i0 + n; i++) for (let j = j0 - n; j <= j0 + n; j++) {
      const w = [i * a[0] + j * b[0] - at[0], i * a[1] + j * b[1] - at[2]], c = [w[0] + G.mid[0], 0, w[1] + G.mid[1]], far = Math.hypot(c[0], c[2]) - reach; if (far > R) continue;
      g.put(this.W.ground, seat(V, c), c, reach, { dist: Math.max(.05, Math.hypot(Math.max(0, far), at[1])), sun: false, inv: p => { const d = sub(p, c); return I.map(q => dot(d, q)); } });
      for (const q of G.lots) { const p = [w[0] + q.at[0], 0, w[1] + q.at[1]], d = Math.hypot(p[0], p[2]); if (d > R) continue; const k = this.kindOf(seed, q.id, i, j), z = q.small ? 1 - smooth(R * .5, R * .62, d) : 1 - smooth(R - 9, R - 1, d); if (z > .02) this.put(g, o, k, q.s * z, [[q.e[0], 0, q.e[1]], UP, [-q.e[1], 0, q.e[0]]], p); }
      G.lanes.forEach((q, k) => { const p = [w[0] + q.at[0], 0, w[1] + q.at[1]]; if (Math.hypot(p[0], p[2]) > 30 || q.z < .02) return; const A = [[q.d[0], 0, q.d[1]], UP, [-q.d[1], 0, q.d[0]]]; g.put(this.W.lane[(k + i + 2 * j) % 3 + ((k + i + 2 * j) % 3 < 0 ? 3 : 0)], seat(A, p, q.z), p, 2.6 * q.z, { ...(q.z < 1 ? { scale: q.z } : {}), tint: k * 3 + i * 7 + j, inv: unseat(A, p, q.z) }); });
    }
    return { items: g.list(), bend: [0, 0], at: [at[0], at[2]], near: .035, far: 110, fog: [20, 62, .85, 0], modulus: paints(m, 0), shadow: [o.view.f[0] * 4, 0, o.view.f[2] * 4, 8.5] };
  }
  kindOf(seed, id, i, j) { if (!this.grid().near) { i++; j--; } return this.cell(seed, id % 9973 + i * 131, (id >>> 14) % 997 + j * 57); }
  /* the lots around a place, each the nearest of all that are alike */
  around(p) { const G = this.lay(); return G.lots.map(q => { const v = [p[0] - q.at[0], p[2] - q.at[1]], c = G.cell(v), i = Math.round(c[0]), j = Math.round(c[1]), x = v[0] - i * G.a[0] - j * G.b[0], z = v[1] - i * G.a[1] - j * G.b[1]; return { q, i, j, a: x * q.e[0] + z * q.e[1], b: z * q.e[0] - x * q.e[1] }; }); }
  clear(seed, p) { let d = Math.min(9, p[1]); if (p[1] > 5.3 * 1.6 + 9) return d; const { lots, a: A, b: B } = this.lay(), D = A[0] * B[1] - A[1] * B[0];
    for (const q of lots) { const u = p[0] - q.at[0], v = p[2] - q.at[1], i = Math.round((u * B[1] - v * B[0]) / D), j = Math.round((A[0] * v - A[1] * u) / D), x = u - i * A[0] - j * B[0], z = v - i * A[1] - j * B[1], a = x * q.e[0] + z * q.e[1], b = z * q.e[0] - x * q.e[1], m = Math.max(Math.abs(a), Math.abs(b));
      if (m < 5.5 && m - 2.5 * q.s < d) d = Math.min(d, this.outside(this.kindOf(seed, q.id, i, j), q.s, a, p[1], b)); } return d; }
  /* a house from any distance: what lies further off than its own field reaches counts as a box */
  outside(c, s, a, y, b) { const u = Math.max(Math.abs(a), Math.abs(b)) - 2.5 * s, h = y - 5.3 * s, far = Math.hypot(Math.max(0, u), Math.max(0, h)); return far > .3 ? far : this.house(c, s, a, y, b); }
  floor(p, seed = 0) { let y = 0; for (const { q, i, j, a, b } of this.around(p)) y = Math.max(y, this.plinth(this.kindOf(seed, q.id, i, j), q.s, a, b)); return y; }
  top() { return 26; }
  mode(T, how) { if (how === 'walk' && Math.hypot(T.p[0], T.p[2]) < 40) { T.p[0] = 0; T.p[2] = 0; T.p[1] = Math.min(T.p[1], 1); } }
  tour(s, seed) {
    const G = this.lay(), key = [G.p1, G.next].flat().map(v => v.toFixed(5)).join(); if (this.road1 !== key) { this.road1 = key; this.road = way([[0, 0, 0], [G.p1[0], 0, G.p1[1]]], 2.2, [G.next[0], 0, G.next[1]]); }
    const at = u => { const { p } = this.road.at(u); return { p: [p[0], 3.5 + 2.3 * Math.sin(u * .047 + seed - 1.2), p[2]] }; }, e = heading(at, s, .8, 3.4), f = heading(at, s + 3.5, .8, 3.4), w = Math.atan2(Math.sin(f.yaw - e.yaw), Math.cos(f.yaw - e.yaw)); return { p: at(s).p, yaw: e.yaw + w * .25, pitch: e.pitch * .6 - .10, bank: clamp(w * .18, -.2, .2), pace: 1.35 };
  }
}
const add2 = (o, v, k) => [o[0] + v[0] * k, o[1] + v[1] * k];

/* ── Mirror cube ── */
export class Mirrors6 extends Cubes {
  told(o) { super.told(o); const f = this.ask = o.fold || {}; this.out = f.side === 'out'; this.memo6 = null; }
  get A() { return WALL; } get side() { return this.out ? 1 : -1; } get apart() { return this.out ? 44 : 1e4; }
  parts(kit) {
    const side = seed => { const q = kit(seed); flat(q.B, WALL, 8); for (const t of [0, 1]) { for (const o of [.3, -.3]) for (const s of [0, 1]) strollers(q, 4, o, s ? .8 : -WALL + 1, s ? WALL - 1 : -.8, t); for (const o of [WALL - .4, .4 - WALL]) strollers(q, 5, o, 1 - WALL, WALL - 1, t); } for (const x of [-1, 1]) for (const z of [-1, 1]) { for (const d of [.95, 6.4]) { lamp(q.put, x * d, 0, z * .74); lamp(q.put, x * .74, 0, z * d); } lamp(q.put, x * (WALL - .9), 0, z * (WALL - .9)); } return q.done(true, true); };
    return { face: [side(1910), side(1911)], frame: frame(kit, WALL, 1912) };
  }
  cube(seed, i, j, k) { return this.out ? super.cube(seed, i, j, k) : { c: [0, 0, 0], turn: v => v, back: v => v }; }
  there(seed, i, j, k) { return this.out ? super.there(seed, i, j, k) : !(i || j || k); }
  /* where the houses stand on one side: one eighth of it is laid out, and the rest are its mirror images. a, b: along the side; p, q: the axes of the house */
  lots6() {
    if (this.memo6) return this.memo6; const f = this.ask, m = { ...moduli(f, this.t) }; const A = WALL, w = [[[0, -1], 0, .86], [[-m.X, m.Y], 0, .20], [[1, 0], A / m.X, .80]], n = Math.ceil(A / m.X / 2 + 1), k = Math.ceil(A / m.Y / 2 + 1), S = pieces(m, { i0: -1, i1: n, j0: -1, j1: k, within: w }).flatMap(q => plots(m, q, [0, .16, .10], w)), L = [];
    for (const { at: [x, y], e, s, id } of S) for (let t = 0; t < 8; t++) { const u = t & 1 ? -1 : 1, v = t & 2 ? -1 : 1, M = t & 4 ? r => [r[1] * u, r[0] * v] : r => [r[0] * u, r[1] * v], [a, b] = M([x, y]); L.push({ a, b, p: M(e), q: M([-e[1], e[0]]), s, id }); }
    return this.memo6 = { m, L };
  }
  who6(seed, id, i, j, k) { return this.cell(seed, id % 9973 + i * 31, (id >>> 14) % 997 + j * 57 + k * 11); }
  scene(o) {
    this.told(o); const { seed, at } = o; this.last = seed; const { m, L } = this.lots6(), g = gather(o, 0), eye = [0, at[1], 0], A = WALL, paint = { modulus: paints(m, A), at: [at[0], at[2]], bend: [0, 0], near: .035, shadow: [0, 0, 0, 8] };
    const face = (c, turn, f, z, x, i, j, k, tone) => {
      const F = FACES[f].map(turn), up = mul(F[1], this.side), V = [F[0], up, F[2]], w = mad(c, F[1], A * z), v = sub(eye, w), h = dot(v, up), wide = Math.hypot(Math.max(0, Math.abs(dot(v, V[0])) - A), h, Math.max(0, Math.abs(dot(v, V[2])) - A)); if (h > 0) g.put(this.W.face[f & 1], seat(V, w, z), w, A * 1.45, { scale: z, dist: Math.max(.03, wide), tint: tone + f * 3, inv: unseat(V, w, z), up, sun: false });
      if (this.out && h < -9) return; for (const q of L) { const p = add(w, add(mul(V[0], q.a * z), mul(V[2], q.b * z))), tall = 5.4 * q.s, cut = []; if (!this.out) for (const [n, u] of [[0, q.a], [2, q.b]]) if (A - Math.abs(u) < tall + 2.6 * q.s) { const N = mul(sub(F[1], mul(F[n], Math.sign(u))), Math.SQRT1_2); cut.push([...N, dot(N, c)]); }
        const B = r => add(mul(V[0], r[0]), mul(V[2], r[1])); this.put(g, o, this.who6(seed, q.id, i, j, k), q.s * z, [B(q.p), up, B(q.q)], p, { up, sun: false, ...(cut.length ? { cut } : {}) }); }
    };
    if (!this.out) { const c = [-at[0], 0, -at[2]], I = [X, UP, ZZ]; for (let f = 0; f < 6; f++) face(c, v => v, f, 1, {}, 0, 0, 0, 0); g.put(this.W.frame, seat(I, c), c, A * 1.8, { dist: Math.max(.1, A * 1.41 - Math.hypot(...at)), tint: 60, sun: false, inv: unseat(I, c) }); return { items: g.list(), far: 60, fog: [16, 50, .45, 0], room: [c, A * .45], ...paint }; }
    const D = this.apart, R = 104, c0 = at.map(v => Math.round(v / D)); for (let i = c0[0] - 3; i <= c0[0] + 3; i++) for (let j = c0[1] - 3; j <= c0[1] + 3; j++) for (let k = c0[2] - 3; k <= c0[2] + 3; k++) {
      if (!this.there(seed, i, j, k)) continue; const q = this.cube(seed, i, j, k), c = sub(q.c, [at[0], 0, at[2]]), far = Math.hypot(...sub(c, eye)), z = 1 - smooth(R - 22, R - 2, far); if (z < .02 || !g.seen(c, 27)) continue; const tone = Math.floor(this.h(seed, i, j, k, 6) * 40), I = [X, UP, ZZ].map(q.turn);
      g.put(this.W.frame, seat(I, c, z), c, A * 1.8, { scale: z, dist: Math.max(.1, far - A * 1.7), tint: 60 + tone, sun: false, inv: unseat(I, c, z) }); for (let f = 0; f < 6; f++) face(c, q.turn, f, z, {}, i, j, k, tone);
    }
    return { items: g.list(), far: 140, fog: [34, 100, .9, 0], ...paint };
  }
  /* how far a point over side f is from the houses there: u, v along it, h over it */
  homes(seed, at, u, v, h) { let d = 9; if (h > 8) return d; const { L } = this.lots6(); for (const q of L) { const x = u - q.a, y = v - q.b, r = 2.6 * q.s; if (Math.abs(x) > r * 1.5 + 2 || Math.abs(y) > r * 1.5 + 2) continue; const a = x * q.p[0] + y * q.p[1], b = x * q.q[0] + y * q.q[1], e = Math.hypot(Math.max(0, Math.abs(a) - r), Math.max(0, Math.abs(b) - r), Math.max(0, h - 5.4 * q.s)); d = Math.min(d, e > .3 ? e : this.house(this.who6(seed, q.id, ...at), q.s, a, h, b)); } return d; }
  off(seed, i, j, k, q) {
    const A = WALL, box = q.map(v => Math.abs(v) - A), [e0, e1, e2] = box.slice().sort((a, b) => b - a); let d; if (this.out) { const out = Math.hypot(...box.map(v => Math.max(0, v))); d = (out || Math.max(...box)) - .02; if (out > 9) return out - 5.4; } else d = -Math.max(...box) - .02;
    d = Math.min(d, Math.hypot(e0, e1, this.out ? Math.max(0, e2) : 0) - .16, Math.hypot(e0, e1, e2) - .37); for (const F of FACES) { const h = (dot(q, F[1]) - A) * this.side; if (h < 0 || h > 8) continue; const a = dot(q, F[0]), b = dot(q, F[2]); if (Math.max(Math.abs(a), Math.abs(b)) < A + 1) d = Math.min(d, this.homes(seed, [i, j, k], a, b, h)); } return d;
  }
  clear(seed, p) { return this.out ? super.clear(seed, p) : this.off(seed, 0, 0, 0, p); }
  underfoot(seed, at, f, u, v) { let up = 0; const { L } = this.lots6(); for (const q of L) { const x = u - q.a, y = v - q.b; if (Math.hypot(x, y) < 3.2 * q.s) up = Math.max(up, this.plinth(this.who6(seed, q.id, ...at), q.s, x * q.p[0] + y * q.p[1], x * q.q[0] + y * q.q[1])); } return { d: this.homes(seed, at, u, v, .24 + up), up }; }
  mode(T) { if (this.out) return super.mode(T); T.m = T.back = null; T.ride = null; if (Math.max(...T.p.map(Math.abs)) > WALL - .3 || this.clear(this.last ?? 0, T.p) < .3) T.p = [0, 0, 0]; }
  land(T, seed) { if (this.out) return super.land(T, seed); if (Math.max(...T.p.map(Math.abs)) > WALL + 1) T.p = [0, .3 - WALL, 0]; return super.land(T, seed); }
  tour(s, seed) {
    if (this.out) return super.tour(s, seed); const at = u => { const a = u * .16 + seed, r = 3.9 + 1.1 * Math.sin(u * .041 + seed); return { p: [r * Math.cos(a), 3.4 * Math.sin(u * .057 + seed * 2), r * Math.sin(a)] }; }, e = heading(at, s, .3, 1.8); return { p: at(s).p, yaw: e.yaw - .45 + .35 * Math.sin(s * .05), pitch: e.pitch * .5 + .30 * Math.sin(s * .036 + seed), bank: .16 * Math.sin(s * .047 + seed), pace: 1.1 };
  }
}
