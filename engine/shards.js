/* shards.js — Shard world: a street in empty space, and across the way, again and again, a great mirror that is broken. Every
   piece of it is a window onto the street behind, and each shows it from another side: turned, tipped, upside down. The nearer
   one comes, the more the pieces find together again, and at the last moment they agree. So one can fly through any of them.
   What is seen through a window is really there, cut off at the window's edges for the eye that looks (render.js, cutting). */
import { add, mul, mad, dot, sub, cross, norm, clamp, mix, smooth, len } from './vec.js?v=2.51.0';
import { Z, zone } from './build.js?v=2.51.0';
import { UP, X, ZZ, TAU, seat, unseat, gather, heading, through } from './place.js?v=2.51.0';
import { Floats } from './folding.js?v=2.51.0';

const P = 5.4, H = P / 2, ROWS = 6, LONG = ROWS * P, DOWN = 4.1, WIDE = 18, SIDE = 3, RINGS = [[4, 6], [6, 9], [7, 14]];
const turnZ = (v, c, s) => [v[0] * c - v[1] * s, v[0] * s + v[1] * c, v[2]];
/* turned about x, y and z, one after the other */
const turner = ([x, y, z]) => { const a = Math.cos(x), b = Math.sin(x), c = Math.cos(y), d = Math.sin(y), e = Math.cos(z), f = Math.sin(z); return v => { const q = [v[0] * e - v[1] * f, v[0] * f + v[1] * e, v[2]], r = [q[0], q[1] * a - q[2] * b, q[1] * b + q[2] * a]; return [r[0] * c + r[2] * d, r[1], -r[0] * d + r[2] * c]; }; };
/* a disc broken into pieces: whatever is nearest to each of these points */
function broken(points) {
  return points.map((c, i) => { let L = Array.from({ length: 10 }, (_, k) => [Math.cos(k * TAU / 10) * WIDE, Math.sin(k * TAU / 10) * WIDE]);
    points.forEach((o, k) => { if (k === i) return; const n = [o[0] - c[0], o[1] - c[1]], m = (o[0] * o[0] + o[1] * o[1] - c[0] * c[0] - c[1] * c[1]) / 2, s = p => p[0] * n[0] + p[1] * n[1] - m, Q = []; L.forEach((a, j) => { const b = L[(j + 1) % L.length], u = s(a), v = s(b); if (u <= 0) Q.push(a); if (u < 0 !== v < 0) { const t = u / (u - v); Q.push([mix(a[0], b[0], t), mix(a[1], b[1], t)]); } }); L = Q; });
    L = L.filter((a, j) => { const b = L[(j + 1) % L.length]; return Math.hypot(a[0] - b[0], a[1] - b[1]) > .05; }); const m = mul(L.reduce((a, b) => [a[0] + b[0], a[1] + b[1]]), 1 / L.length); return { m, L, r: Math.max(...L.map(a => Math.hypot(a[0] - m[0], a[1] - m[1]))) }; });
}
/* the rail along an edge, one long, along x */
function rail(kit) { const q = kit(1500), { B: b } = q; b.tube([[-.5, 0, 0], [.5, 0, 0]], .085, 8, zone(Z.METAL, 1), { tu: 6 }); b.tube([[-.5, 0, .10], [.5, 0, .10]], .045, 6, zone(Z.BAND, 2), { tu: 12 }); b.tube([[-.5, 0, -.10], [.5, 0, -.10]], .045, 6, zone(Z.BAND, 2), { tu: 12 }); return q.done(true, true); }
function knob(kit) { const q = kit(1501); q.put('ball', [0, 0, 0], X, UP, ZZ, .17, { tile: 1 }); return q.done(true, true); }
/* a splinter that drifts about */
function splinter(kit, k) {
  const q = kit(1510 + k), { B: b, R } = q, n = 3 + k, L = Array.from({ length: n }, (_, i) => { const a = (i + R.f(-.25, .25)) / n * TAU, r = R.f(.55, 1); return [Math.cos(a) * r, Math.sin(a) * r]; });
  for (const s of [1, -1]) for (let i = 0; i < n; i++) { const a = L[i], c = L[(i + 1) % n], z = zone(i % 2 ? Z.METAL : Z.ORN, 1 + i), T = [[0, 0, .10 * s], [a[0], a[1], .03 * s], [c[0], c[1], .03 * s]]; b.quad(T[0], T[s > 0 ? 1 : 2], T[s > 0 ? 2 : 1], T[0], z, [[.5, .5], [a[0] + .5, a[1] + .5], [c[0] + .5, c[1] + .5], [.5, .5]]); }
  b.tube([...L, L[0]].map(a => [a[0], a[1], 0]), .035, 6, zone(Z.METAL, 9), { tu: 2 }); return q.done(true, true);
}
export class Shards extends Floats {
  constructor(hash) { super(hash); this.walls = new Map(); }
  parts(kit) { return { ...super.parts(kit), rail: rail(kit), knob: knob(kit), splinter: [0, 1, 2].map(k => splinter(kit, k)) }; }
  h(seed, k, i, n) { return this.hash(seed * 31 + 700 + n, k, i); }
  /* the mirror at k * LONG, whole: its pieces, and how each will be turned */
  wall(seed, k) {
    const key = seed + '|' + k + '|' + this.pieces; let w = this.walls.get(key); if (w) return w; const pts = [[0, 0]], h = (i, n) => this.h(seed, k, i, n); RINGS[this.pieces].forEach((n, r) => { for (let i = 0; i < n; i++) { const a = (i + .5 * r + .30 * (h(i + r * 20, 1) - .5)) / n * TAU + h(0, 2) * TAU, d = (r ? 12.8 : 6.6) * (1 + .18 * (h(i + r * 20, 3) - .5)); pts.push([Math.cos(a) * d, Math.sin(a) * d]); } });
    w = broken(pts).map((q, i) => ({ ...q, i, tip: [h(i, 4) - .5, h(i, 5) - .5], roll: (h(i, 6) < .5 ? -1 : 1) * mix(.7, 2.9, h(i, 7)), phase: h(i, 8) * TAU, off: h(i, 9) - .5 })); if (this.walls.size > 12) this.walls.delete(this.walls.keys().next().value); this.walls.set(key, w); return w;
  }
  /* how the street lies in row j */
  lean(j, seed) { const k = Math.floor(j / ROWS); return seed * 1.3 + k * 2.25 + .7 * this.h(seed, k, 0, 11) + this.twist * .20 * (j - k * ROWS); }
  scene(o) {
    this.told(o); const { seed, at } = o, g = gather(o, 0), eye = o.eye || [0, at[1], 0], here = Math.floor(at[2] / LONG), axis = [-at[0], 0, 0], k = this.fold;
    /* the street between two mirrors, as it is, or as a window shows it */
    const street = (sec, by, x) => { for (let j = sec * ROWS; j < (sec + 1) * ROWS; j++) { const r = this.lean(j, seed), c = Math.cos(r), s = Math.sin(r); for (let i = -SIDE; i < SIDE; i++) { const p = add(axis, [...turnZ([(i + .5) * P, -DOWN, 0], c, s).slice(0, 2), (j + .5) * P - at[2]]), A = [[c, s, 0], [-s, c, 0], ZZ], B = by ? A.map(by.turn) : A; this.cellOn(g, o, i, j, B, by ? by.move(p) : p, { ...x, up: B[1], sun: false }); } } };
    street(here, null, {});
    for (const w of [here, here + 1]) {
      const zw = w * LONG - at[2], away = Math.abs(zw), apart = smooth(2.4, 17, away), born = 1 - smooth(23, 31.5, away); if (born < .02) continue; const beyond = zw > 0 ? w : w - 1, O = [axis[0], 0, zw], dir = zw > 0 ? 1 : -1, lie = this.lean((beyond + (dir > 0 ? .3 : .6)) * ROWS, seed), cl = Math.cos(lie), sl = Math.sin(lie);
      for (const q of this.wall(seed, w)) {
        const f = q.phase + this.t * .21, b = apart * (.45 + .55 * k), m = [q.m[0] * (1 + .10 * b), q.m[1] * (1 + .10 * b), (q.off * 3.2 + .35 * Math.sin(f)) * b], size = born * mix(.994, .80, apart), tilt = turner([(.22 * Math.sin(f * .8) + q.tip[0] * .35) * b, (.22 * Math.cos(f * .9) + q.tip[1] * .35) * b, .10 * Math.sin(f * .7) * b]), C = add(O, m);
        const V = q.L.map(a => add(C, tilt([(a[0] - q.m[0]) * size, (a[1] - q.m[1]) * size, 0]))), R = q.r * size; if (!g.seen(C, R + .3)) continue;
        /* the street behind is moved to where this window looks, tipped up to face it, and turned */
        const u = apart * Math.min(1, k * 2.2), roll = q.roll * apart * k * (1 + .18 * Math.sin(this.t * .10 + q.phase)), t1 = turner([-dir * mix(.62, 1.22, q.tip[0] + .5) * u, q.tip[1] * .8 * u, 0]), t2 = turner([-dir * q.m[1] / 16 * .8 * u, dir * q.m[0] / 16 * .8 * u, roll]), rx = v => t2(turnZ(t1(turnZ(v, cl, -sl)), cl, sl)), shift = [q.m[0] * u, q.m[1] * u, dir * 6 * u], by = { turn: rx, move: p => add(add(rx(sub(p, O)), O), shift) };
        const cut = through(V, eye); street(beyond, by, { pane: V, cut });
        const E = norm(cross(sub(V[1], V[0]), sub(V[2], V[0]))); V.forEach((a, i) => { const c = V[(i + 1) % V.length], l = len(sub(c, a)), T = mul(sub(c, a), 1 / l), M = [mul(T, l), cross(E, T), E], z = mul(add(a, c), .5), y = [T, M[1], E]; g.put(this.W.rail, seat(M, z), z, l / 2 + .1, { tint: 70 + (w & 3) * 9 + q.i % 5, sun: false, up: M[1], inv: unseat(y, z) }); g.put(this.W.knob, seat(y, a), a, .15, { tint: 70 + (w & 3) * 9, sun: false, inv: unseat(y, a) }); });
      }
    }
    /* splinters, all the way along */
    const S = 3.6, i0 = Math.floor(at[2] / S), num = [1, 2, 3][this.pieces]; for (let i = i0 - 9; i <= i0 + 9; i++) for (let n = 0; n < num; n++) { const h = m => this.h(seed, i, n, 20 + m), a = h(0) * TAU + this.t * .02 * (h(1) - .5), r = 8.4 + 5 * h(2), z = (i + h(3)) * S, s = (.35 + .75 * h(4)) * (1 - smooth(22, 31, Math.abs(z - at[2]))); if (s < .03 || Math.abs(z / LONG - Math.round(z / LONG)) < .07) continue; const T = turner([this.t * .13 * (h(5) - .5) + h(6) * 6, this.t * .17 * (h(7) - .5) + h(8) * 6, h(9) * 6]), A = [X, UP, ZZ].map(T), p = add(axis, [Math.cos(a) * r, Math.sin(a) * r, z - at[2]]); g.put(this.W.splinter[Math.floor(h(10) * 3)], seat(A, p, s), p, s * 1.1, { scale: s, tint: 80 + Math.floor(h(11) * 40), sun: false, inv: unseat(A, p, s) }); }
    return { items: g.list(), bend: [0, 0], at: [at[0], at[2]], near: .03, far: 95, fog: [26, 90, .5, 0], shadow: [0, 0, 0, 8] };
  }
  clear(seed, p) {
    const j = Math.floor(p[2] / P), b = p[2] - (j + .5) * P; let d = 9.2 - Math.hypot(p[0], p[1]);
    for (const n of [0, b > 0 ? 1 : -1]) { const r = -this.lean(j + n, seed), [x, y] = turnZ(p, Math.cos(r), Math.sin(r)), h = y + DOWN; if (n) { d = Math.min(d, Math.max(h, H - Math.abs(b))); continue; } const i = clamp(Math.floor(x / P), -SIDE, SIDE - 1); d = Math.min(d, h < .02 ? h : this.near(seed, i, j, x - (i + .5) * P, h, b)); }
    return d;
  }
  tour(s, seed) { const at = u => ({ p: [.25 * Math.sin(u * .09 + seed), .25 * Math.cos(u * .07 + seed * 2), u] }), e = heading(at, s, .3, 2.6); return { p: at(s).p, yaw: e.yaw, pitch: e.pitch, bank: .22 * Math.sin(s * .045 + seed), pace: 1.3 }; }
}
