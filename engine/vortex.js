/* vortex.js — two ways down without end. One is a funnel woven of patterned bands that winds toward a light;
   the other a pit into which hundreds of patterned blocks are falling. Both are made of lengths of the same shape,
   each smaller than the one before by the same share, and the traveller shrinks along with them, so nobody ever arrives. */
import { add, mul, mad, cross, clamp, mix, norm } from './vec.js?v=2.63.0';
import { Builder, Z, zone } from './build.js?v=2.63.0';
import { FIG, RUN } from './accrete.js?v=2.63.0';
import { ODDITIES } from './critters.js?v=2.63.0';
import { UP, X, ZZ, TAU, seat, unseat, gather } from './place.js?v=2.63.0';
/* the well runs down along -y; a length is LONG deep. At height y the way in the middle swings a little */
export const LONG = 7.2, WIDE = 2.9; const SW = .62, mid = y => [SW * Math.sin(y / LONG * TAU / 2), 0, SW * Math.cos(y / LONG * TAU / 3)], ring = a => [Math.cos(a), 0, Math.sin(a)];
/* the axis swings with a period of six lengths, so every piece is bent to its own place: k = 0..5 */
const axis = (k, y) => mid(y - k * LONG);
function woven(kit, k, lean) {
  const q = kit(810 + k), { R, B, put, who, zk } = q, N = 16, H = 8, z = Array.from({ length: 16 }, (_, i) => zone(i % 3 ? Z.BAND : Z.ORN, 20 + i)), edge = [zone(Z.METAL, 50), zone(Z.METAL, 51)];
  const at = (a, y, r) => { const c = axis(k, y); return [c[0] + Math.cos(a) * r, y, c[2] + Math.sin(a) * r]; };
  /* bands that run round and down, over and under those that run round and up */
  const band = (dir, i, w) => { const n = lean ? 26 : 44, rows = 1, T = TAU / N, id = Math.floor(i) % 8 + (dir > 0 ? 0 : 8);
    const pt = (u, v, lift = 0) => { const y = -u * LONG, a = i * T + dir * u * H * T, cr = u * 2 * H, r = WIDE + (dir > 0 ? 1 : -1) * .10 * Math.sin(cr * Math.PI) - lift; return at(a + (v - .5) * w * T, y, r); };
    const nrm = (u, v) => { const a = i * T + dir * u * H * T + (v - .5) * w * T; return mul(ring(a), -1); };
    B.grid(n, rows, (u, v) => ({ p: pt(u, dir > 0 ? v : 1 - v), n: nrm(u, v), uv: [u * 9, v] }), z[id]);
    for (const v of [0, 1]) B.tube(Array.from({ length: n + 1 }, (_, j) => pt(j / n, v, .01)), .022, lean ? 4 : 5, edge[v], { tu: 1 }); };
  for (let i = 0; i < N; i++) { band(1, i, .80); band(-1, i + .5, .80); }
  /* what is caught in it: people on ledges, eyes, lamps, stairs that go round */
  const n = 40, a0 = R() * TAU; for (let i = 0; i < n; i++) { const u = (i + .5) / n, a = a0 + u * TAU * .8, y = -u * LONG, d = ring(a), t = cross(UP, d), p = at(a, y, WIDE - .30); put('cube', p, t, UP, d, [.20, .035, .17], { tile: 1, seed: 40 + i % 3 }); if (i % 4 === 1) who(R.pick(['stand', 'point', 'sit']), add(p, [0, .036, 0]), mul(d, -1)); if (i % 8 === 6) put('ball', add(p, [0, .14, 0]), t, UP, d, .075, { house: 3 }); if (i % 10 === 3) put(R.pick(ODDITIES), add(p, [0, .035, 0]), t, UP, d, .085); }
  for (let i = 0; i < 9; i++) { const a = R() * TAU, y = -R.f(.05, .95) * LONG, d = ring(a), nn = mul(d, -1), t = cross(UP, nn), r = R.f(.22, .42); put(i % 3 ? 'medal' : 'port', at(a, y, WIDE - .13), t, nn, UP, r, { tile: 1 }); if (i % 3 === 0) put('eyeball', at(a, y, WIDE - .13 - r * .35), t, nn, UP, r * .62, { tile: 1 }); }
  return q.done(true, true);
}
/* the pit: square, its walls of drawers and windows; blocks tumble in the middle of it */
const PIT = 2.7, SMALL = typeof screen !== 'undefined' && Math.min(screen.width, screen.height) < 700;
function pit(kit, k) {
  const q = kit(830 + k), { R, B, put, who } = q, n = 6, m = 8;
  for (let s = 0; s < 4; s++) { const a = s * TAU / 4, d = [Math.round(Math.cos(a)), 0, Math.round(Math.sin(a))], t = cross(UP, d), nn = mul(d, -1); for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
    const w = PIT / n, h = LONG / m / 2, x = -PIT + (2 * i + 1) * w, y = -(2 * j + 1) * h, out = R.ok(.34) ? R.f(.12, .50) : R.f(0, .07), c = add(add(mul(d, PIT + .16 - out / 2), mul(t, x)), [0, y, 0]), back = out / 2 + .16; put('cube', c, t, UP, d, [w * .985, h * (s % 2 ? .985 : .968), back], { tile: R.ok(.4) ? 2 : 1 });
    const f = add(add(mul(d, PIT - out), mul(t, x)), [0, y, 0]), kind = R(); if (kind < .16) put('medal', f, t, nn, UP, w * .62, { tile: 1 }); else if (kind < .26) { put('port', f, t, nn, UP, w * .55, { tile: 1 }); } else if (kind < .32) put('eyeball', f, t, nn, UP, w * .45, { tile: 1 }); else if (out > .22) { const p = add(f, add(mul(d, .10), [0, h * .985, 0])); if (kind < .72) who(R.pick(['stand', 'point', 'sit']), p, nn); else if (kind < .85) put('ball', add(p, [0, .07, 0]), t, UP, d, .06, { house: 3 }); else put(R.pick(ODDITIES), p, t, UP, d, .08); } } }
  return q.done(true, true);
}
function cube(kit, k) {      // round its own middle, a side of 2
  const q = kit(850 + k), { R, put, who } = q; put('cube', [0, 0, 0], X, UP, ZZ, 1, { tile: k % 2 ? 2 : 3, house: 0 });
  const faces = [[X, UP, ZZ], [UP, X, ZZ], [X, ZZ, UP]].flatMap(([a, n, b]) => [[a, n], [a, mul(n, -1)]]);
  faces.forEach(([a, n], i) => { const b = cross(a, n), z = (k + i) % 6; if (z === 0) put('medal', mul(n, .99), a, n, b, .74, { tile: 1 }); else if (z === 1) { put('port', mul(n, .99), a, n, b, .52, { tile: 1 }); } else if (z === 2) for (const [u, v] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 0]]) put('dome', add(mul(n, .99), add(mul(a, u * .5), mul(b, v * .5))), a, n, b, .17); else if (z === 3) put('sun', mul(n, .99), a, n, b, .58, { tile: 1 }); else if (z === 4) { put('medal', mul(n, .98), a, n, b, .84, { tile: 2 }); put('eyeball', mul(n, .92), a, n, b, .40, { tile: 1 }); } });
  for (const x of [1, -1]) for (const y of [1, -1]) for (const w of [1, -1]) put('ball', [x * .96, y * .96, w * .96], X, UP, ZZ, .11, { seed: 3 });
  if (k < 4) { who('stand', [.45, 1.01, .1], [0, 0, 1]); if (k % 2) who('point', [-.35, 1.01, -.3], [0, 0, -1]); } return q.done(true, true);
}
/* the light at the bottom is always this far away */
const DEEP = 27; export class Well {
  constructor(hash, kind) { this.hash = hash; this.blocks = kind === 'blocks'; }
  parts(kit) { return this.blocks ? { wall: [0, 1, 2].map(k => pit(kit, k)), cube: Array.from({ length: 7 }, (_, k) => cube(kit, k)) } : { wall: Array.from({ length: 6 }, (_, k) => woven(kit, k, SMALL)) }; }
  /* the way down the middle. y falls without end */
  center(y) { return this.blocks ? [0, 0, 0] : mid(y); }
  scene(o) {
    const { seed, at, eye, sea, t } = o, g = gather(o, 4), y0 = at[1], k0 = Math.floor(-y0 / LONG), n = o.lean ? 3 : 4, up1 = this.blocks ? 2 : 2; const bottom = -DEEP;
    /* funnel: whatever is further down is drawn narrower, so the walls close in on the light */
    for (let j = k0 - up1; j <= k0 + n; j++) {
      const y = -j * LONG, kind = this.blocks ? ((j % 3) + 3) % 3 : ((j % 6) + 6) % 6, p = [-at[0], y, -at[2]], turn = this.blocks ? Math.floor(this.hash(seed + 3, j, 1) * 4) : 0, c = [1, 0, -1, 0][turn], s = [0, 1, 0, -1][turn], A = [[c, 0, s], UP, [-s, 0, c]], m = [p[0], y - LONG / 2, p[2]], d = Math.max(0, Math.abs(m[1] - eye[1]) - LONG / 2), tint = 3 + Math.floor(this.hash(seed + 5, j, 2) * 900);
      g.put(this.W.wall[kind], seat(A, p), m, 5.6, { dist: Math.max(.03, d), tint: this.blocks ? tint : seed % 90 + 5, inv: unseat(A, p) });
    }
    if (this.blocks) { const per = 13, v = .34; for (let j = k0 * per - (o.lean ? 5 : 10); j < (k0 + n) * per; j++) {      // they fall a little slower than we do, and turn over as they go
      const h = i => this.hash(seed + 60 + i, j, 9), y = -(j + h(1)) * LONG / per + 0 , a = h(2) * TAU + t * .05 * (h(3) - .5), r = .78 + 1.25 * Math.sqrt(h(4)), s = .13 + .30 * h(5) * h(5) + .06, fall = Math.sin(t * v * (.6 + h(6)) + h(7) * TAU) * .35, p = [Math.cos(a) * r - at[0], y + fall, Math.sin(a) * r - at[2]], ax = norm([h(8) - .5, h(9) - .5, h(10) - .5]), w = t * (.10 + .22 * h(11)) * (h(12) < .5 ? 1 : -1) + h(13) * TAU, C = Math.cos(w), S = Math.sin(w), rot = u => { const x = cross(ax, u), e = (ax[0] * u[0] + ax[1] * u[1] + ax[2] * u[2]) * (1 - C); return u.map((q, i) => q * C + x[i] * S + ax[i] * e); }, A = [rot(X), rot(UP), rot(ZZ)], cube = Math.floor(h(14) * 7);
      g.put(this.W.cube[cube], seat(A, p, s), p, s * 1.8, { scale: s, tint: 7 + Math.floor(h(15) * 900), inv: unseat(A, p, s) }); } }
    if (sea) for (let j = k0 - 1; j <= k0 + 2; j++) if (this.hash(seed + 31, j, 2) < .8) sea.jelly((W, M, q, r, s, tint) => { const c = [Math.cos(j * 2.1) * 1.3 - at[0], -j * LONG - 2, Math.sin(j * 2.1) * 1.3 - at[2]]; M[12] += c[0]; M[13] += c[1]; M[14] += c[2]; g.put(W, M, add(q, c), r, { scale: s, tint }); }, [0, 0, 0], .26, t, j & 31);
    const l = this.center(y0 + bottom); return { items: g.list(), bend: [0, 0], at: [at[0], at[2]], near: .03, far: 44, fog: [6, 17, 1, 0], glow: [l[0] - at[0], y0 + bottom, l[2] - at[2], 17, .85], shadow: [0, eye[1] - 2, 0, 5.2], light: norm([.35, .8, .3]) };
  }
  clear(seed, p) { const c = this.center(p[1]); return this.blocks ? PIT - .36 - Math.max(Math.abs(p[0]), Math.abs(p[2])) : WIDE - .55 - Math.hypot(p[0] - c[0], p[2] - c[2]); }
  get low() { return -1e6; } floor() { return -1e6; } top() { return 1e6; } pace() { return 1.1; }
  /* on foot there is no floor: one sinks, as in a dream, and steers */
  walk(T, dt, speed) { const w = T.wish(true), f = [Math.sin(T.yaw), 0, Math.cos(T.yaw)], r = cross(f, UP), k = 1 - Math.exp(-dt * 3), a = clamp(w.on + (T.nudge || 0) * .3, -2, 2), want = [0, 1, 2].map(i => i === 1 ? -.55 * w.run * speed : (f[i] * a + r[i] * w.side) * .9 * speed); T.nudge = 0; for (let i = 0; i < 3; i++) { T.v[i] += (want[i] - T.v[i]) * k; T.p[i] += T.v[i] * dt; } const d = this.clear(0, T.p); if (d < .1) { const c = this.center(T.p[1]), q = norm([c[0] - T.p[0], 0, c[2] - T.p[2]]); for (const i of [0, 2]) T.p[i] += q[i] * (.1 - d); } T.bank *= 1 - k; T.lift = 0; return true; }
  mode(T, how) { if (how === 'walk') T.pitch = -.95; }
  /* head first, looking down into it, and slowly turning over */
  tour(s, seed) {
    const y = .5 - s, a = s * .16 + seed, at = v => { const c = this.center(v); return [c[0] + .34 * Math.cos(a), v, c[2] + .34 * Math.sin(a)]; }, p = at(y), q = this.center(y - 5.5), tip = .16 + .12 * Math.sin(s * .11), side = [Math.cos(s * .07 + seed), 0, Math.sin(s * .07 + seed)], T = norm(add(add(q, mul(side, 5.5 * tip * 1.7)), [-p[0], -5.5, -p[2]])), U = norm(add([Math.cos(s * .07 + seed + .4), 0, Math.sin(s * .07 + seed + .4)], mul(T, -(T[0] * Math.cos(s * .07 + seed + .4) + T[2] * Math.sin(s * .07 + seed + .4)))));
    return { p, T, U, yaw: Math.atan2(T[0], T[2]), pitch: Math.asin(clamp(T[1], -1, 1)), pace: 1 };
  }
}
