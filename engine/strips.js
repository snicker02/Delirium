/* strips.js — two cities on a road that will not lie flat, and whoever goes along it has "down" wherever the road is.
   Möbius street: one street in the sky, closed to a loop, with half a turn in it, and through it a second one like it. After one round one stands on its underside,
   after two one is back. City wave: the ground rolls like the sea. Its waves come on slowly; the higher they are, the further
   they lean over, until whole blocks hang overhead. */
import { add, sub, mul, mad, dot, cross, norm, clamp, mix, smooth } from './vec.js?v=2.54.1';
import { Z, zone } from './build.js?v=2.54.1';
import { UP, X, ZZ, TAU, seat, unseat, gather } from './place.js?v=2.54.1';
import { Floats } from './folding.js?v=2.54.1';

const P = 5.4, H = P / 2, THICK = .47, EYE = .19;
/* a beam across a joint of the road, one half-width long to both sides, and a rail along its edge, one long */
function beam(kit) { const q = kit(1700), { B: b } = q; b.box([0, 0, 0], [1, 0, 0], [0, .52, 0], [0, 0, .24], zone(Z.BAND, 2), .06); for (const s of [1, -1]) for (const z of [.12, -.12]) b.tube([[-1, s * .53, z], [1, s * .53, z]], .035, 6, zone(Z.METAL, 3), { tu: 20 }); return q.done(true, true); }
function rail(kit) { const q = kit(1701), { B: b } = q; for (const [y, r, z] of [[0, .16, zone(Z.BAND, 4)], [.42, .075, zone(Z.METAL, 5)], [-.42, .075, zone(Z.METAL, 5)]]) b.tube([[0, y, -.5], [0, y, .5]], r, 8, z, { tu: 5 }); return q.done(true, true); }
/* a road made of cells: at(s, x) says where it is: p the place, T along it, U up from it, S across it */
export class Strip extends Floats {
  parts(kit) { return { ...super.parts(kit), beam: beam(kit), rail: rail(kit) }; }
  /* the cells of a row, each as wide and as long as it has to be there */
  row(j) {
    const M = this.memo ||= new Map(), key = this.key + j, was = M.get(key); if (was) return was; if (M.size > 900) M.clear();
    const L = [], [at, k] = this.which(j); for (let i = this.from; i < this.to; i++) { const x = (i + .5) * P, m = at((k + .5) * P, x), a = at(k * P, x), b = at((k + 1) * P, x), d = sub(b.p, a.p), l = Math.hypot(...d), f = mul(d, 1 / l), up = norm(sub(m.U, mul(f, dot(m.U, f)))); L.push({ i, j, c: mul(add(a.p, b.p), .5), A: [cross(up, f), up, mul(f, l / P)], l: l / P }); }
    M.set(key, L); return L;
  }
  /* the road that row j belongs to, and its number there */
  which(j) { return [this.at0 ||= (s, x) => this.at(s, x), j]; }
  told(o) { super.told(o); this.key = [this.t, this.fold, this.twist, this.pieces, ''].join('|'); }
  lay(g, o, j) {
    const off = [-o.at[0], 0, -o.at[2]]; for (const { i, c, A } of this.row(j)) { const p = add(c, off); if (!g.seen(p, 8)) continue; const m = mad(p, A[1], THICK); this.cellOn(g, o, i, this.name(j), A, m, { up: A[1], sun: false }); }
  }
  /* where the road bends inward the houses lean together, so none is larger than the city's plain ones */
  cell(seed, i, j) { const c = super.cell(seed, i, j); return c.s > 1 ? { ...c, s: 1 } : c; }
  /* the row's own number, wherever the road closes */
  name(j) { return j; }
  near2(seed, j, i, a, h, b) { return this.near(seed, i, this.name(j), a, h, b); }
  clear(seed, p) {
    let d = 9; for (const j of this.rows(p)) for (const { i, c, A, l } of this.row(j)) { const v = sub(p, c), D = Math.hypot(...v); if (D > 12) continue; const a = dot(v, A[0]), h = dot(v, A[1]), b = dot(v, A[2]) / l, box = [Math.abs(a) - H - .02, Math.abs(h) - THICK - .02, Math.abs(b) - H * l - .02], out = Math.hypot(...box.map(q => Math.max(0, q))); d = Math.min(d, out || Math.max(...box)); if (h > THICK && Math.abs(a) < 2.9 && Math.abs(b) < 2.9 * l) d = Math.min(d, Math.max(this.near2(seed, j, i, a, h - THICK, b / l), Math.abs(b) - 2.9 * l)); } return d;
  }
  step(seed, j, i, a, b) { const c = this.cell(seed, i, this.name(this.round(j))); return this.plinth(c, c.s, a, b); }
  /* how far one lane is ahead of the next, for every step across */
  get stag() { return 0; }
  lane(x) { return clamp(Math.floor(x / P), this.from, this.to - 1); }
  /* a row by the number it has where the road closes */
  round(j) { return j; }
  /* on top of the plates, which are flat: s along, x across. Where the next one lies higher, one goes up gently before it */
  foot(s, x) {
    const j = Math.floor(s / P), i = this.lane(x), b = s - (j + .5) * P, on = (k, b) => { const q = this.row(this.round(k))[i - this.from]; return mad(mad(mad(q.c, q.A[0], x - (i + .5) * P), q.A[1], THICK), q.A[2], b); }, e = H - Math.abs(b), n = b > 0 ? 1 : -1; if (e > 1) return on(j, b); const p = on(j, b), q = on(j + n, b - n * P), k = dot(sub(q, p), this.row(this.round(j))[i - this.from].A[1]) > 0 ? 1 - smooth(.05, 1, e) : 0; return add(mul(p, 1 - k), mul(q, k));
  }
  /* on foot. T.m: how far along and across, and which way one goes there */
  walk(T, dt, speed, seed) {
    let m = T.m; if (!m || m.w !== this) { m = T.m = { w: this, ...(T.back ? { s: T.back.a, x: T.back.b } : this.find(T.p)), v: [0, 0], tries: T.back ? 5 : 60 }; if (T.back) T.back = null; else { T.yaw = 0; m.x = clamp(m.x, -.3, .3); } }
    const w = T.wish(true), a = clamp(w.on * w.run + (T.nudge || 0) * .5, -3, 3), c = Math.cos(T.yaw), s = Math.sin(T.yaw), k = 1 - Math.exp(-dt * 6), top = .82 * speed; m.v[0] += ((c * a + s * w.side) * top - m.v[0]) * k; m.v[1] += ((s * a - c * w.side) * top - m.v[1]) * k; T.nudge = 0;
    const solid = (u, x) => { const j = Math.floor(u / P), i = this.lane(x), a = x - (i + .5) * P, b = u - (j + .5) * P; return this.near2(seed, this.round(j), i, a, .24 + this.step(seed, j, i, a, b), b); }; const s0 = m.s, x0 = m.x; m.s += m.v[0] * dt; m.x += m.v[1] * dt;
    for (let n = 0; n < m.tries; n++) { const d = solid(m.s, m.x); if (d >= .09) break; const e = .03, gx = solid(m.s, m.x + e) - solid(m.s, m.x - e), gs = solid(m.s + e, m.x) - solid(m.s - e, m.x), l = Math.hypot(gx, gs) || 1; m.s += gs / l * (.09 - d); m.x += gx / l * (.09 - d); }
    /* wedged between two things: back to where there was room */
    const d1 = solid(m.s, m.x); if (d1 < .05 && solid(s0, x0) > d1) { m.s = s0; m.x = x0; m.v = [0, 0]; }
    m.tries = 5; if (this.stag * P < .04) m.l = null; else m.l ??= this.lane(m.x); m.x = clamp(m.x, (m.l ?? this.from) * P + .3, (m.l == null ? this.to : m.l + 1) * P - .3);          // where the lanes lie at different heights, one stays in one's own
    /* how high the plates and plinths lie over the smooth line of the road: one rises and sinks with that gently, however long a frame takes */
    const stand = () => { const i = this.lane(m.x), mid = (i + .5) * P, q0 = this.at(m.s, mid), q = { ...q0, p: mad(q0.p, q0.S, m.x - mid) }, j = Math.floor(m.s / P), up = dot(sub(this.foot(m.s, m.x), q.p), q.U) + this.step(seed, j, i, m.x - (i + .5) * P, m.s - (j + .5) * P), h = m.h == null ? up : Math.max(up - .10, m.h + (up - m.h) * (1 - Math.exp(-dt * (up > m.h ? 9 : 6)))), f = add(mul(q.T, c), mul(q.S, s)), U = norm(sub(q.U, mul(f, dot(q.U, f)))); return { q, mid, h, f, U, p: mad(mad(q.p, q.U, h), U, EYE + .02) }; };
    /* a house of the next row can lean over one's own plate: no closer to that either */
    let at = stand(), room = this.clear(seed, at.p); if (room < .05 && m.room != null && room < m.room) { const s1 = m.s, x1 = m.x; m.s = s0; m.x = x0; const back = stand(), r0 = this.clear(seed, back.p); if (r0 > room) { at = back; room = r0; m.v = [0, 0]; } else { m.s = s1; m.x = x1; } } m.room = room; m.h = at.h;
    const { q, mid, f, U } = at, sp = Math.hypot(...m.v); T.bob += sp * dt * 14; T.p = mad(at.p, U, Math.sin(T.bob) * .006 * Math.min(1, sp * 3)); T.v = [s * sp, 0, c * sp]; const [sy, sp0] = this.tilt(m.s, mid); T.ride = { T: norm(f), U, sky: [T.yaw + sy, sp0 * c] }; T.ly = 0; T.lp = T.pitch; T.bank = 0; return true;
  }
  /* how far the road has turned there, and how far it has tipped, without a jump anywhere */
  tilt(s, x) { const { T } = this.at(s, x); return [Math.atan2(T[0], T[2]), Math.asin(clamp(T[1], -1, 1))]; }
  get sticks() { return true; }
  mode(T, how) { T.m = T.back = null; T.ride = null; if (how === 'fly') { const m = this.find(T.p), q = this.at(m.s, 0); if (Math.hypot(...sub(T.p, q.p)) > 30 || this.clear(0, T.p) < .1) T.p = mad(q.p, q.U, 2.6); } }
  /* the road a little ahead, seen from h above it */
  over(s, seed, h, x) { const q = this.at(s, x), a = this.at(s + 1.4, x), T = norm(sub(mad(a.p, a.U, h), mad(q.p, q.U, h))), U = norm(sub(q.U, mul(T, dot(q.U, T)))), p = mad(q.p, q.U, h + THICK), e = this.at(s + .1, x), v = Math.hypot(...sub(mad(e.p, e.U, h + THICK), p)) / .1; return { p, T, U, yaw: Math.atan2(T[0], T[2]), pitch: Math.asin(clamp(T[1], -1, 1)), bank: 0, pace: 1.25 / Math.max(.4, v) }; }
}

/* ── Möbius street ── */
export class Mobius extends Strip {
  get from() { return -1; } get to() { return 1; }
  /* 1 or 3 half turns: always an odd number, or there would be two sides */
  get half() { return [1, 1, 3][this.pieces]; }
  /* how many cells once round */
  get N() { return [34, 44, 72][this.pieces]; } get long() { return this.N * P; } get rad() { return this.long / TAU; }
  spine(f) { const k = this.fold, t = this.t, r = this.rad * (1 + .10 * k * Math.sin(2 * f + t * .031)); return [Math.cos(f) * r, k * (8.5 * Math.sin(2 * f - t * .045 + .6) + 3.5 * Math.sin(3 * f + t * .037)), Math.sin(f) * r]; }
  at(s, x) {
    const f = s / this.rad, p = this.spine(f), T = norm(sub(this.spine(f + .004), this.spine(f - .004))), n = norm(sub(UP, mul(T, T[1]))), side = cross(n, T), a = f * this.half / 2 + this.t * .035 + this.twist * 1.3 * Math.sin(f), c = Math.cos(a), e = Math.sin(a), U = add(mul(n, c), mul(side, e)), S = cross(U, T); return { p: mad(p, S, x), T, U, S };
  }
  /* the second road goes round the first one, upright, like a link of a chain */
  get N2() { return [24, 28, 32][this.pieces]; }
  spin(f) { const k = this.fold, t = this.t, r = this.N2 * P / TAU * (1 + .05 * k * Math.sin(2 * f - t * .04)); return [this.rad + Math.cos(f) * r, Math.sin(f) * r, k * 2.4 * Math.sin(2 * f + t * .05)]; }
  at2(s, x) {
    const f = s / (this.N2 * P / TAU), p = this.spin(f), T = norm(sub(this.spin(f + .004), this.spin(f - .004))), n = norm(sub(ZZ, mul(T, T[2]))), side = cross(n, T), a = f / 2 - this.t * .045 + 1, c = Math.cos(a), e = Math.sin(a), U = add(mul(n, c), mul(side, e)), S = cross(U, T); return { p: mad(p, S, x), T, U, S };
  }
  tilt(s, x) { const [y, p] = super.tilt(s, x), f = s / this.rad; return [Math.atan2(Math.sin(y + f), Math.cos(y + f)) - f, p]; }
  round(j) { const n = 2 * this.N; return ((j % n) + n) % n; }
  which(j) { const n = 2 * this.N; return j < n ? super.which(j) : [this.at1 ||= (s, x) => this.at2(s, x), j - n]; }
  name(j) { const n = 2 * this.N; return j >= n ? j + 4000 : ((j % n) + n) % n; }
  rows() { const n = 2 * (this.N + this.N2); return this.all && this.all.length === n ? this.all : this.all = Array.from({ length: n }, (_, j) => j); }
  scene(o) {
    this.told(o); const g = gather(o, 0), off = [-o.at[0], 0, -o.at[2]]; for (const j of this.rows()) this.lay(g, o, j);
    for (const [N, at] of [[this.N, this.which(0)[0]], [this.N2, this.which(2 * this.N)[0]]]) for (let j = 0; j < N; j++) { const q = at(j * P, 0), p = add(q.p, off), A = [q.S, q.U, q.T]; g.put(this.W.beam, seat([mul(q.S, P + .1), q.U, q.T], p), p, 5.7, { tint: 40 + (j % 5), up: q.U, sun: false, inv: unseat(A, p) }); for (const s of [1, -1]) { const a = at(j * P, s * (P + .1)).p, b = at((j + 1) * P, s * (P + .1)).p, d = sub(b, a), l = Math.hypot(...d), f = mul(d, 1 / l), c = add(mul(add(a, b), .5), off), m = at((j + .5) * P, 0).U, S = norm(cross(m, f)); g.put(this.W.rail, seat([S, cross(f, S), mul(f, l + .06)], c), c, l * .55, { tint: 50, up: m, sun: false, inv: unseat([S, cross(f, S), f], c) }); } }
    return { items: g.list(), bend: [0, 0], at: [o.at[0], o.at[2]], near: .035, far: 150, fog: [38, 125, .6, 0], shadow: [0, 0, 0, 8] };
  }
  find(p) { let b = null, l = 1e9; for (let j = 0; j < 8 * this.N; j++) { const s = j * P / 4, q = this.at(s, 0), v = sub(p, q.p), h = dot(v, q.U), d = Math.hypot(...v) + (h < 0 ? 2 : 0); if (d < l) { l = d; b = { s, x: dot(v, q.S) }; } } return b; }
  tour(s, seed) { const u = s + 130 + seed * 31, a = u / this.rad; const e = this.over(u, seed, 2.2 + .7 * Math.sin(a * 2), .2 * Math.sin(a * 5)), w = .20 + .08 * Math.sin(a * 3), c = Math.cos(w), k = Math.sin(w), T = add(mul(e.T, c), mul(e.U, k)), U = sub(mul(e.U, c), mul(e.T, k)); return { ...e, T, U, sky: (([y, p]) => [y, p + w])(this.tilt(u, 0)), yaw: Math.atan2(T[0], T[2]), pitch: Math.asin(clamp(T[1], -1, 1)) }; }
}

/* ── City wave ── */
const CELLS = 480;
export class Wave extends Strip {
  get from() { return -5; } get to() { return 5; }
  get wide1() { return [140, 112, 88][this.pieces]; }
  get stag() { return Math.abs(1.1 * this.twist); }
  get lean() { return this.fold * [1.95, 1.9, 1.6][this.pieces]; }
  /* the outline of one wave: how far along and how high after going u over it */
  get line() {
    const w = this.lean, L = this.wide1, key = w + '|' + L; if (this.lk === key) return this.lv; const z = [0], y = [0]; for (let i = 0; i < CELLS; i++) { const a = w * Math.sin((i + .5) / CELLS * TAU); z.push(z[i] + Math.cos(a) * L / CELLS); y.push(y[i] + Math.sin(a) * L / CELLS); } this.lk = key; return this.lv = { z, y, on: z[CELLS] / L };
  }
  at(s, x) {
    const { z, y, on } = this.line, L = this.wide1, u = s + this.t * .8 + x * 1.1 * this.twist, k = Math.floor(u / L), f = (u / L - k) * CELLS, i = Math.min(CELLS - 1, Math.floor(f)), e = f - i, a = this.lean * Math.sin(u / L * TAU), c = Math.cos(a), n = Math.sin(a), go = mix(z[i], z[i + 1], e) - f / CELLS * L * on;
    return { p: [x, mix(y[i], y[i + 1], e), s * on + go], T: [0, n, c], U: [0, c, -n], S: X };
  }
  tilt(s, x) { const { T } = this.at(s, x); return [0, Math.atan2(T[1], T[2])]; }
  /* the rows that can be anywhere near z */
  rows(p) { const s = p[2] / this.line.on, j = Math.floor(s / P), n = Math.ceil(this.wide1 * .30 / this.line.on / P) + 2; const L = []; for (let i = j - n; i <= j + n; i++) if (Math.abs(this.at((i + .5) * P, 0).p[2] - p[2]) < 13) L.push(i); return L; }
  scene(o) {
    this.told(o); const g = gather(o, 0), { at } = o, m = this.find([at[0], at[1], at[2]]), j0 = Math.floor(m.s / P), n = 24; for (let j = j0 - n; j <= j0 + n; j++) { const c = this.at((j + .5) * P, 0).p; if (Math.hypot(c[1] - at[1], c[2] - at[2]) < 66) this.lay(g, o, j); }
    return { items: g.list(), bend: [0, 0], at: [at[0], at[2]], near: .035, far: 95, fog: [22, 64, .85, 0], shadow: [0, 0, 0, 8] };
  }
  find(p) { const s0 = p[2] / this.line.on, n = Math.ceil(this.wide1 * .32 / this.line.on); let b = null, l = 1e9; for (let u = -n; u <= n; u++) { const q = this.at(s0 + u, clamp(p[0], -26, 26)), v = sub(p, q.p), d = Math.hypot(v[1], v[2]) + (dot(v, q.U) < -.6 ? 3 : 0); if (d < l) { l = d; b = { s: s0 + u, x: p[0] }; } } return b; }
  /* whoever flies stays over the city */
  tick(T, seed, walk) { if (!walk) T.p[0] = clamp(T.p[0], -24, 24); }
  tour(s, seed) { const e = this.over(s, seed, 2.7 + .9 * Math.sin(s * .07 + seed), .3 * Math.sin(s * .09 + seed)); return { ...e, sky: [Math.asin(clamp(e.T[0], -1, 1)), Math.atan2(e.T[1], e.T[2])] }; }
}
