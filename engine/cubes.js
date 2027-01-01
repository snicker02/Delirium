/* cubes.js — Cube city: great cubes float in rows in every direction, with houses on all six sides. Now and then one rolls over
   by a quarter, slowly. For whoever walks there, down is where the cube is: one can go over an edge and on along the next side. */
import { add, sub, mul, mad, dot, cross, norm, clamp, mix, smooth } from './vec.js?v=2.63.1';
import { Z, zone } from './build.js?v=2.63.1';
import { UP, X, ZZ, TAU, seat, unseat, gather, heading } from './place.js?v=2.63.1';
import { Floats } from './folding.js?v=2.63.1';
import { square } from './turning.js?v=2.63.1';

const A = 5.5, Q = 2.7, EYE = .21, TURN = .7, QUARTER = TAU / 4, SEQ = [0, 1, 2, 3, 2, 1, 0, -1], GONE = .16;
export const FACES = [[0, 1, 0], [0, -1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]].map(n => { const f = n[2] ? [1, 0, 0] : [0, 0, 1]; return [cross(n, f), n, f]; });
const swing = (v, c, s) => [v[0] * c - v[1] * s, v[0] * s + v[1] * c, v[2]], tip = (v, c, s) => [v[0], v[1] * c - v[2] * s, v[1] * s + v[2] * c];
/* the edges and corners of a cube */
export function frame(kit, A0 = A, seed = 1802) {
  const q = kit(seed), { B: b, put } = q, a = A0 - .02; for (let i = 0; i < 3; i++) for (const s of [1, -1]) for (const t of [1, -1]) { const at = v => { const p = [0, 0, 0]; p[i] = v; p[(i + 1) % 3] = s * a; p[(i + 2) % 3] = t * a; return p; }; b.tube([at(-a), at(a)], .13, 8, zone(Z.BAND, 2), { tu: 3 }); for (const v of [-a * .5, 0, a * .5]) put('ball', at(v), X, UP, ZZ, .20, { tile: 1 }); }
  for (const x of [1, -1]) for (const y of [1, -1]) for (const z of [1, -1]) put('eyeball', [x * a, y * a, z * a], norm([x, -y, 0]), norm([x, y, z]), norm(cross(norm([x, -y, 0]), norm([x, y, z]))), .36, { tile: 1 });
  return q.done(true, true);
}
export class Cubes extends Floats {
  parts(kit) { return { face: [square(kit, 1800, A, .1), square(kit, 1801, A, .1)], frame: frame(kit) }; }
  /* half as wide as a cube is; and whether one walks on its outside (1) or its inside (-1) */
  get A() { return A; } get side() { return 1; }
  get apart() { return [30, 25, 22][this.pieces]; }
  h(seed, i, j, k, n) { return this.hash(seed * 17 + 300 + n, i * 91 + j, k); }
  there(seed, i, j, k) { return this.h(seed, i, j, k, 1) > GONE; }
  /* one cube: where its middle is, and how it is turned: first about x, then about z */
  cube(seed, i, j, k) {
    const M = this.memo ||= new Map(), key = [i, j, k, seed, this.t, this.fold, this.twist, this.pieces].join(), was = M.get(key); if (was) return was; if (M.size > 900) M.clear();
    const u = this.t * .040 * (.8 + .4 * this.h(seed, i, j, k, 2)) + this.h(seed, i, j, k, 3) * 16, n = Math.floor(u), e = smooth(.35, .95, u - n), step = m => SEQ[((m % 8) + 8) % 8], a = n >> 1, amt = Math.min(1, this.fold / .5) * QUARTER, one = n & 1, z = (one ? step(a + 1) : mix(step(a), step(a + 1), e)) * amt + this.twist * .30 * k, x = (one ? mix(step(a + 3), step(a + 4), e) : step(a + 3)) * amt, D = this.apart, f = this.h(seed, i, j, k, 4) * TAU, bob = .8 * this.fold;
    const cx = Math.cos(x), sx = Math.sin(x), cz = Math.cos(z), sz = Math.sin(z), turn = v => swing(tip(v, cx, sx), cz, sz), back = v => tip(swing(v, cz, -sz), cx, -sx), r = { c: [i * D + bob * Math.sin(this.t * .11 + f), j * D + bob * Math.sin(this.t * .13 + f * 2), k * D + bob * Math.sin(this.t * .09 + f * 3)], turn, back }; M.set(key, r); return r;
  }
  lot(seed, i, j, k, f, a, b) { const c = this.cell(seed, (i * 5 + j * 3) * 2 + a + f, k * 6 + f * 2 + b); return { c, s: Math.min(1.02, c.s) }; }
  scene(o) {
    this.told(o); const { seed, at } = o; this.last = seed; const D = this.apart, g = gather(o, 0), eye = [0, at[1], 0], c0 = at.map(v => Math.round(v / D)), R = 64;
    for (let i = c0[0] - 3; i <= c0[0] + 3; i++) for (let j = c0[1] - 3; j <= c0[1] + 3; j++) for (let k = c0[2] - 3; k <= c0[2] + 3; k++) {
      if (!this.there(seed, i, j, k)) continue; const q = this.cube(seed, i, j, k), c = sub(q.c, [at[0], 0, at[2]]), far = Math.hypot(...sub(c, eye)); if (far > R || !g.seen(c, 15)) continue; const tone = Math.floor(this.h(seed, i, j, k, 6) * 40), I = [X, UP, ZZ].map(q.turn), z = 1 - smooth(R - 14, R - 1, far), look = norm(sub(eye, c));
      if (z < .02) continue; const Az = this.A * z; g.put(this.W.frame, seat(I, c, z), c, this.A * 1.8, { scale: z, dist: Math.max(.1, far - this.A * 1.7), tint: 60 + tone, sun: false, inv: unseat(I, c, z) });
      FACES.forEach((F, f) => {
        const V = F.map(q.turn), m = mad(c, V[1], Az), d = dot(V[1], look), x = { up: V[1], sun: false }, v = sub(eye, m), h = dot(v, V[1]); if (h > 0) g.put(this.W.face[(f + i + k) & 1], seat(V, m, z), m, this.A * 1.45, { scale: z, dist: Math.max(.03, Math.hypot(Math.max(0, Math.abs(dot(v, V[0])) - this.A), h, Math.max(0, Math.abs(dot(v, V[2])) - this.A))), tint: tone + f * 3, inv: unseat(V, m, z), ...x });
        if (d < -.93) return; for (const a of [0, 1]) for (const b of [0, 1]) { const { c: w, s } = this.lot(seed, i, j, k, f, a, b); this.put(g, o, w, s * z, V, mad(mad(m, V[0], a ? Q * z : -Q * z), V[2], b ? Q * z : -Q * z), x); }
      });
    }
    return { items: g.list(), bend: [0, 0], at: [at[0], at[2]], near: .035, far: 95, fog: [22, 62, .9, 0], shadow: [0, 0, 0, 8] };
  }
  /* how far a point, given in the cube's own measures, is from it */
  off(seed, i, j, k, q) {
    const box = q.map(v => Math.abs(v) - this.A), out = Math.hypot(...box.map(v => Math.max(0, v))), [e0, e1, e2] = box.slice().sort((a, b) => b - a); let d = (out || Math.max(...box)) - .02; if (out > 8) return out - 5.4; d = Math.min(d, Math.hypot(e0, e1, Math.max(0, e2)) - .16, Math.hypot(e0, e1, e2) - .37);
    FACES.forEach((F, f) => { const h = dot(q, F[1]) - this.A; if (h < 0 || h > 7) return; const a = dot(q, F[0]), b = dot(q, F[2]); if (Math.max(Math.abs(a), Math.abs(b)) > 6) return; const x = a > 0 ? 1 : 0, y = b > 0 ? 1 : 0, { c, s } = this.lot(seed, i, j, k, f, x, y); d = Math.min(d, this.house(c, s, a - (x ? Q : -Q), h, b - (y ? Q : -Q))); }); return d;
  }
  clear(seed, p) {
    const D = this.apart, c = p.map(v => Math.floor(v / D)); let d = 9; for (let n = 0; n < 8; n++) { const i = c[0] + (n & 1), j = c[1] + (n >> 1 & 1), k = c[2] + (n >> 2); if (!this.there(seed, i, j, k)) continue; const q = this.cube(seed, i, j, k), v = sub(p, q.c), l = Math.hypot(...v); if (l - 14 > d) continue; d = Math.min(d, this.off(seed, i, j, k, q.back(v))); } return d;
  }
  get sticks() { return true; }
  mode(T) { T.m = T.back = null; T.ride = null; if (this.clear(this.last ?? 0, T.p) < .6) T.p = [this.apart / 2, this.apart / 2, T.p[2]]; }
  /* the cube one stands on, and where on it, in its own measures: q the foot, n up, h ahead */
  land(T, seed) {
    const D = this.apart, c = T.p.map(v => Math.floor(v / D)); let b = null, l = 1e9; for (let n = 0; n < 8; n++) { const w = [c[0] + (n & 1), c[1] + (n >> 1 & 1), c[2] + (n >> 2)]; if (!this.there(seed, ...w)) continue; const d = Math.hypot(...sub(this.cube(seed, ...w).c, T.p)); if (d < l) { l = d; b = w; } } if (!b) return null;
    const C = this.cube(seed, ...b), v = C.back(sub(T.p, C.c)), F = FACES.reduce((a, f) => dot(f[1], v) > dot(a[1], v) ? f : a), u = T.back && T.back.U ? C.back(T.back.U) : F[1], v1 = mad(v, u, (this.A - dot(v, F[1])) / Math.max(.5, dot(u, F[1]))), q = add(mul(F[1], this.A), add(mul(F[0], clamp(dot(v1, F[0]), T.back ? -this.A : -.25, T.back ? this.A : .25)), mul(F[2], clamp(dot(v1, F[2]), T.back ? -this.A : .4 - this.A, T.back ? this.A : this.A - .4)))), d = C.back(T.back ? T.back.T : [Math.sin(T.yaw), 0, Math.cos(T.yaw)]), h = sub(d, mul(F[1], dot(d, F[1]))); return T.m = { w: this, c: b, q, n: F[1], h: Math.hypot(...h) > .2 ? norm(h) : F[2], y: T.yaw, v: [0, 0, 0], tries: T.back ? 5 : 60, ...(T.back ? { s: T.back.a, x: T.back.b } : {}) };
  }
  /* for whoever stands at u, v on side f: how near the next wall is, and how high the ground lies */
  underfoot(seed, at, f, u, v) { const x = u > 0 ? 1 : 0, z = v > 0 ? 1 : 0, { c, s } = this.lot(seed, ...at, f, x, z), a = u - (x ? Q : -Q), b = v - (z ? Q : -Q), up = this.plinth(c, s, a, b); return { d: this.house(c, s, a, .24 + up, b), up }; }
  walk(T, dt, speed, seed) {
    let m = T.m; if (!m || m.w !== this) { m = this.land(T, seed); if (!m) return super.walk(T, dt, speed, seed); if (T.back) T.back = null; else T.pitch = 0; }
    const C = this.cube(seed, ...m.c), w = T.wish(true), y = T.yaw - m.y, a = clamp(w.on * w.run + (T.nudge || 0) * .5, -3, 3); m.y = T.yaw; T.nudge = 0; m.h = norm(add(mul(m.h, Math.cos(y)), mul(cross(m.n, m.h), Math.sin(y) * this.side))); const r = cross(m.h, mul(m.n, this.side)), k = 1 - Math.exp(-dt * 6), q0 = m.q.slice();
    for (let i = 0; i < 3; i++) { m.v[i] += ((m.h[i] * a + r[i] * w.side) * .82 * speed - m.v[i]) * k; m.q[i] += m.v[i] * dt; }
    const F = () => FACES.find(f => dot(f[1], m.n) > .9), feel = q => { const f = F(), r = this.underfoot(seed, m.c, FACES.indexOf(f), dot(q, f[0]), dot(q, f[2])); if (q === m.q) m.up = r.up; return r.d; };
    for (let n = m.tries; n > 0; n--) { const d = feel(m.q); if (d >= .09) break; const f = F(), e = .03, gx = feel(mad(m.q, f[0], e)) - feel(mad(m.q, f[0], -e)), gz = feel(mad(m.q, f[2], e)) - feel(mad(m.q, f[2], -e)), l = Math.hypot(gx, gz) || 1; m.q = mad(mad(m.q, f[0], gx / l * (.09 - d)), f[2], gz / l * (.09 - d)); }
    /* wedged between two things: back to where there was room */
    const d1 = feel(m.q); if (d1 < .05 && feel(q0) > d1) { m.q = q0; m.v = [0, 0, 0]; }
    m.tries = 5; feel(m.q); m.hi = m.hi == null ? m.up : Math.max(m.up - .10, m.hi + (m.up - m.hi) * (1 - Math.exp(-dt * (m.up > m.hi ? 9 : 6))));
    /* over an edge: what was ahead is now down */
    for (let i = 0; i < 3; i++) if (Math.abs(m.n[i]) < .5 && Math.abs(m.q[i]) > this.A) { const e = [0, 0, 0]; e[i] = Math.sign(m.q[i]); const was = m.n, over = v => { const u = dot(v, e); return norm(add(sub(v, mul(e, u)), mul(was, -u))); }, sp = Math.hypot(...m.v); m.h = over(m.h); if (sp > 1e-4) m.v = mul(over(m.v), sp); m.q = m.q.map((v, j) => j === i ? e[i] * this.A : Math.abs(was[j]) > .5 ? was[j] * this.A : v); m.n = e; break; }
    /* up is the side one stands on, and close to an edge it leans over to the side beyond, half way at the edge itself: so nothing jumps there */
    const sp = Math.hypot(...m.v); let u = m.n, edge = 0, nook = 0; for (let i = 0; i < 3; i++) if (Math.abs(m.n[i]) < .5) { const g = Math.max(0, 1 - (this.A - Math.abs(m.q[i])) / TURN); if (g <= 0) continue; const e = [0, 0, 0]; e[i] = Math.sign(m.q[i]) * Math.tan(TAU / 8 * g); u = add(u, e); nook = Math.max(nook, edge * g); edge = Math.max(edge, g); }
    const U = C.turn(mul(norm(u), this.side)), h = C.turn(m.h), flat = v => norm(sub(v, mul(U, dot(v, U)))), f1 = flat(h), f0 = m.f && flat(add(mul(m.f, Math.cos(y)), mul(cross(U, m.f), Math.sin(y)))), f = f0 && dot(f0, f1) < .99999 ? flat(add(f0, mul(sub(f1, f0), 1 - Math.exp(-dt * 7)))) : f1; T.bob += sp * dt * 14;
    T.p = add(C.c, add(C.turn(m.q), mul(U, EYE * (1 + .8 * smooth(0, 1, edge) + 1.3 * smooth(0, 1, nook)) + m.hi + Math.sin(T.bob) * .006 * Math.min(1, sp * 3)))); T.v = [Math.sin(T.yaw) * sp, 0, Math.cos(T.yaw) * sp]; 
    /* m.s, m.x: how far one has turned and tipped so far, for the sky */
    if (m.f) { const d = sub(f, m.f); m.s -= dot(d, cross(f, U)); m.x += dot(d, U); } else if (m.s == null) { m.s = Math.atan2(f[0], f[2]); m.x = Math.asin(clamp(f[1], -1, 1)); } m.f = f; T.ride = { T: f, U, sky: [m.s, m.x] }; T.ly = 0; T.lp = T.pitch; T.bank = 0; return true;
  }
  tour(s, seed) { const D = this.apart / 2, at = u => ({ p: [D + 1.1 * Math.sin(u * .075 + seed), D + 1.1 * Math.cos(u * .06 + seed * 2), u] }), e = heading(at, s, .3, 2.6); return { p: at(s).p, yaw: e.yaw + .30 * Math.sin(s * .05 + seed), pitch: e.pitch + .22 * Math.sin(s * .037 + seed * 2), bank: .20 * Math.sin(s * .045 + seed), pace: 1.5 }; }
}
