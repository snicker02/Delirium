/* rooms.js — gravity rooms: a house without end in which every wall is somebody's floor.
   Rooms stand in a grid, in all three directions. All six sides are furnished as floors, with
   people on them, and have a square opening in the middle through which one sees, and flies, into
   the next. Between any two sides runs a staircase at 45 degrees: its treads are the risers for
   those who live on the wall. Whoever walks up one takes gravity along: the whole room rolls
   until that wall is the floor. At an opening one walks round the edge, onto the other side.
   turn holds how the house lies just now, as three axes; flying and gliding it lies as built. */
import { add, sub, mul, mad, norm, cross, dot, mix, clamp, smooth, rng, rotAbout } from './vec.js?v=2.55.1';
import { Z, zone } from './build.js?v=2.55.1';
import { RUN, to } from './accrete.js?v=2.55.1';
import { ODDITIES, WALKERS } from './critters.js?v=2.55.1';
import { UP, X, ZZ, I3, TAU, seat, unseat, gather } from './place.js?v=2.55.1';
export const ROOM = 3, IN = 1.42, HOLE = .62, STEP = .055, FLIGHT = 7; const LANE = .83, EYE = .24, REACH = FLIGHT * STEP;
/* the six floors: which way is up on each */
const FACES = [[X, UP, ZZ], [X, [0, -1, 0], [0, 0, -1]], [[0, 1, 0], [-1, 0, 0], ZZ], [[0, -1, 0], [1, 0, 0], ZZ], [X, ZZ, [0, -1, 0]], [X, [0, 0, -1], UP]];
const det = A => dot(cross(A[0], A[1]), A[2]); FACES.forEach(A => { if (det(A) < 0) A[0] = mul(A[0], -1); });
/* the 24 ways a cube can lie */
const LIES = []; for (const Y of [X, UP, ZZ, mul(X, -1), mul(UP, -1), mul(ZZ, -1)]) for (const A of [X, UP, ZZ, mul(X, -1), mul(UP, -1), mul(ZZ, -1)]) if (!dot(A, Y)) LIES.push([A, Y, cross(A, Y)]);
const back = (A, v) => A.map(a => dot(a, v));                       // the other way through `to`
function lane() { const P = [], c = .16, n = Math.round((LANE - c) * 2 / RUN); for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2, C = Math.cos(a), S = Math.sin(a), at = (x, z) => [C * x + S * z, -IN, C * z - S * x]; for (let i = 0; i < n; i++) P.push(at(LANE, mix(LANE - c, c - LANE, i / n))); for (let i = 0; i < 3; i++) { const b = i / 3 * Math.PI / 2; P.push(at(LANE - c + c * Math.cos(b), -(LANE - c) - c * Math.sin(b))); } } return { path: [P.at(-1), ...P, P[0], P[1]], n: P.length }; }
function room(kit, seed) {
  const q = kit(seed), { R, put, who, round, pet, B, zk } = q, ey = [], s0 = seed * 31, path = lane();
  FACES.forEach((M, f) => {
    const at = p => to(M, p), ax = A => A.map(v => to(M, v)), on = (part, p, s, o, yaw = 0) => { const c = Math.cos(yaw), d = Math.sin(yaw); put(part, at([p[0], p[1] - IN, p[2]]), ...ax([[c, 0, -d], UP, [d, 0, c]]), s, o); }, flat = (a, b, c, d, y, z, T) => B.quad(...[[a, y, c], [a, y, d], [b, y, d], [b, y, c]].map(at), z, [[a, c], [a, d], [b, d], [b, c]].map(v => v.map(x => x * T + .5)));
    /* the floor: a field, a border round the opening, and the edge of the slab */
    const field = zone(Z.ORN, zk()), band = zone(Z.BAND, zk()), W = HOLE + .13, y = -IN; for (let k = 0; k < 4; k++) { const e = [[W, IN, -IN, IN], [-IN, -W, -IN, IN], [-W, W, W, IN], [-W, W, -IN, -W]][k], b = [[HOLE, W, -W, W], [-W, -HOLE, -W, W], [-HOLE, HOLE, HOLE, W], [-HOLE, HOLE, -W, -HOLE]][k]; flat(e[0], e[1], e[2], e[3], y, field, f % 2 ? 3.2 : 2.4); flat(b[0], b[1], b[2], b[3], y, band, 7.7); }
    const d = IN - ROOM / 2 - IN, lip = zone(Z.BAND, zk()); for (const [p, r] of [[[HOLE, 0], [0, 1]], [[-HOLE, 0], [0, -1]], [[0, HOLE], [-1, 0]], [[0, -HOLE], [1, 0]]]) { const a = [p[0] - r[0] * HOLE, p[1] - r[1] * HOLE], b = [p[0] + r[0] * HOLE, p[1] + r[1] * HOLE]; B.quad(...[[a[0], y, a[1]], [a[0], d, a[1]], [b[0], d, b[1]], [b[0], y, b[1]]].map(at), lip, [[0, 0], [0, .5], [8, .5], [8, 0]]);
      on('cube', [p[0], .006, p[1]], [r[0] ? HOLE + .012 : .012, .010, r[1] ? HOLE + .012 : .012], { seed: s0 + 3, tile: 1 }); }
    for (const a of [1, -1]) for (const b of [1, -1]) { on('ball', [a * (HOLE + .005), .035, b * (HOLE + .005)], .030, { house: 3 }); on('medal', [a * 1.02, .002, b * 1.02], .30, { seed: s0 + 9 + f }); }
    /* people on their rounds, two lots of them against each other */
    for (let i = 0, n = 2 + f % 2; i < n; i++) round(R.pick(['stand', 'walk']) === 'walk' ? 'stand' : 'stand', path, (i + .3 * R()) / n * path.n, f % 2 ? 1 : -1, M);
    const w = R.pick(['point', 'sit']); who(w, [HOLE + (w === 'sit' ? .02 : .09), -IN + (w === 'sit' ? .012 : 0), R.f(-.4, .4)], [-1, 0, 0], { wave: 1 }, M); if (f % 3 === 0) pet(R.pick(WALKERS), [-.86, -IN, .5], [0, 0, 1], null, M);
  });
  /* the flights, one along each of the twelve edges: as good for one side as for the other */
  let n = 0; for (let a = 0; a < 6; a++) for (let b = a + 1; b < 6; b++) { const A = FACES[a][1], C = FACES[b][1]; if (dot(A, C)) continue; const S = cross(A, C), k = n++, corner = mul(add(A, C), -IN), w = .42;
    for (let i = 0; i < FLIGHT; i++) { const h = STEP, l = (FLIGHT - i) * STEP; put('cube', add(add(corner, mul(A, (i + .5) * h)), mul(C, l / 2)), S, A, C, [w, h / 2, l / 2], { seed: s0 + 40 + k * 7 + i % 3, tile: 1 }); }
    for (const v of [1, -1]) { const e = mul(S, v * (w + .02)), rail = [0, 1, 2, 3, 4, 5, 6].map(i => add(add(corner, e), add(mul(A, i / 6 * REACH + .10), mul(C, (1 - i / 6) * REACH + .10)))); B.tube(rail, .008, 6, zone(Z.METAL, 41), { tu: 1 }); for (const i of [0, 3, 6]) { const p = rail[i], u = norm(add(A, C)); put('rodm', mad(p, u, -.055), S, u, cross(S, u), [.006, .06, .006], { seed: s0 + 70 }); put('ball', p, S, u, cross(S, u), .017, { house: 3 }); }
      put('cube', add(add(corner, e), add(mul(A, REACH / 2), mul(C, REACH / 2))), S, norm(sub(A, C)), norm(add(A, C)), [.012, REACH * .70, .030], { seed: s0 + 71, tile: 1 }); }
    if (k % 2) { const up = k % 4 === 1 ? A : C, other = up === A ? C : A, i = 3; put('stand', add(add(corner, mul(S, .2)), add(mul(up, i * STEP + (up === A ? 0 : 0)), mul(other, (FLIGHT - i + .5) * STEP))), cross(up, mul(other, -1)), up, mul(other, -1), .205); } }
  /* each of the eight corners is furnished for one of the three floors that meet there */
  for (let i = 0; i < 8; i++) { const c = [i & 1 ? 1 : -1, i & 2 ? 1 : -1, i & 4 ? 1 : -1], a = (i + seed + (i >> 1)) % 3, up = [0, 0, 0]; up[a] = -c[a]; const p = c.map((v, j) => v * (j === a ? IN : IN - .30)), f = norm(c.map((v, j) => j === a ? 0 : -v)), S = cross(up, f), T = (h, r = 0, s = 0) => add(add(p, mul(up, h)), add(mul(f, r), mul(S, s))); const t = (i + seed) % 4;
    if (t === 0) { put('column', p, S, up, f, [.085, .52 / 3.96, .085], { tile: 1 }); put(R.pick(['eyeball', 'skull', 'sun']), T(.66), S, i % 2 ? f : up, i % 2 ? mul(up, -1) : f, .16, { tile: 1 }); }
    else if (t === 1) { put('cube', T(.16), S, up, f, [.17, .010, .17], { tile: 1 }); for (const u of [1, -1]) for (const v of [1, -1]) put('column', T(0, u * .13, v * .13), S, up, f, [.016, .15 / 3.96, .016], { tile: 1 }); put('teapot', T(.17), S, up, f, .055, { tile: 1 }); put('lantern', T(.52), S, up, f, .07, { house: 3 }); put('rodm', T(.80), S, up, f, [.005, .29, .005]); }
    else put(R.pick(ODDITIES), p, S, up, f, .185); }
  const g = q.done(true); g.eyeWide = ey; return g;
}
export class Rooms {
  constructor(hash) { this.hash = hash; this.turn = I3; this.roll = null; this.steps = null; }
  parts(kit) { return { room: [room(kit, 701), room(kit, 702)] }; }
  scene(o) {
    const { seed, at, eye, sea, t } = o, g = gather(o, o.lean ? 3 : 4.5), A = this.turn, B = back(A, at).map(v => Math.round(v / ROOM)), n = o.lean ? 2 : 3, y0 = at[1];
    for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) for (let k = -n; k <= n; k++) {
      if (Math.abs(i) + Math.abs(j) + Math.abs(k) > (o.lean ? 2 : 5) || o.lean && Math.abs(i) === 1 && Math.abs(j) === 1 && Math.abs(k) === 1) continue; const c = [B[0] + i, B[1] + j, B[2] + k], h = this.hash(seed + 17 + c[1] * 131, c[0], c[2]), m = this.hash(seed + 18 + c[1] * 137, c[2], c[0]), P = to(A, mul(c, ROOM)), p = [P[0] - at[0], P[1], P[2] - at[2]], L = LIES[Math.floor(h * 24)].map(v => to(A, v));
      const e = p.map((v, q) => Math.max(0, Math.abs(v - eye[q]) - ROOM / 2)), D = Math.max(.03, Math.hypot(...e)); g.put(this.W.room[m < .5 ? 0 : 1], seat(L, p), p, 2.5, { dist: D, tint: 3 + Math.floor(m * 997), inv: unseat(L, p) });
      if (sea && Math.abs(i) + Math.abs(j) + Math.abs(k) < 3) sea.jelly((W, M, q, r, s, tint) => { M[12] += p[0]; M[13] += p[1]; M[14] += p[2]; g.put(W, M, add(q, p), r, { scale: s, tint }); }, [.55 * Math.sin(h * 40), -.4 + m, .55 * Math.cos(h * 40)], .3, t, Math.floor(h * 90)); }
    return { items: g.list(), bend: [0, 0], at: [at[0], at[2]], near: .03, far: 40, fog: [4.5, 9.5, .88, 0], shadow: [0, y0, 0, 3.4] };
  }
  /* room round a spot. The spot is given as the house lies now */
  clear(seed, p) {
    const l = p.map(v => v - Math.round(v / ROOM) * ROOM), a = l.map(Math.abs); let d = 9; for (let i = 0; i < 3; i++) { const o = Math.max(a[(i + 1) % 3], a[(i + 2) % 3]); d = Math.min(d, Math.max(IN - a[i], HOLE - o)); }
    d = Math.min(d, Math.hypot(...a.map(v => Math.max(0, IN - .52 - v))) || -Math.min(...a.map(v => v - IN + .52)));                       // the furnished corners
    for (let i = 0; i < 3; i++) { const b = a[(i + 1) % 3], c = a[(i + 2) % 3]; if (a[i] < .46) d = Math.min(d, (2 * IN - REACH - .05 - b - c) * Math.SQRT1_2); } return d;
  }
  top() { return 1e6; } get low() { return -1e6; } pace() { return .7; }
  /* somebody starts to walk, or stops */
  mode(T, how) {
    const f = T.dir(); if (how !== 'walk') { if (this.turn === I3 && !this.roll) return; const p = back(this.turn, T.p), g = back(this.turn, f); this.turn = I3; this.roll = null; T.p = p; T.yaw = Math.atan2(g[0], g[2]); T.pitch = Math.asin(clamp(g[1], -1, 1)); return; }
    this.roll = null; const c = T.p.map(v => Math.round(v / ROOM) * ROOM); let x = T.p[0] - c[0], z = T.p[2] - c[2]; if (Math.abs(x) >= Math.abs(z)) { x = Math.sign(x || 1) * LANE; z = clamp(z, -.6, .6); } else { z = Math.sign(z) * LANE; x = clamp(x, -.6, .6); } T.p = [c[0] + x, c[1] - IN + EYE, c[2] + z];
  }
  /* the same view with the house as built: that is how keyframes and links are kept */
  base(v) { if (this.turn === I3) return v; const c = Math.cos(v[4]), f = back(this.turn, [Math.sin(v[3]) * c, Math.sin(v[4]), Math.cos(v[3]) * c]); return [...back(this.turn, v.slice(0, 3)), Math.atan2(f[0], f[2]), clamp(Math.asin(clamp(f[1], -1, 1)), -1.45, 1.45)]; }
  /* on foot */
  walk(T, dt, speed, seed) {
    if (this.roll) {
      const r = this.roll; r.t = Math.min(1, r.t + dt / r.time); const k = r.t * r.t * (3 - 2 * r.t), a = r.angle * k, q = r.wall ? add(r.o, add(mul(r.d, mix(-r.far, -EYE, k)), mul(UP, mix(EYE, r.far, k)))) : add(r.o, add(mul(r.d, EYE * Math.sin(Math.PI * k) - .05 * k), mul(UP, (EYE + .08) * Math.cos(Math.PI * k) - .08)));
      this.turn = r.from.map(v => rotAbout(v, r.axis, a)); T.p = rotAbout(q, r.axis, a); if (r.t >= 1) { this.turn = this.turn.map(v => v.map(Math.round)); this.roll = null; T.v = [0, 0, 0]; } return true;
    }
    const w = T.wish(true), f = [Math.sin(T.yaw), 0, Math.cos(T.yaw)], s = [-f[2], 0, f[0]], top = .62 * speed * w.run, k = 1 - Math.exp(-dt * 6); for (const i of [0, 2]) T.v[i] += ((f[i] * w.on + s[i] * w.side) * top - T.v[i]) * k; T.v[1] = 0;
    const c = T.p.map(v => Math.round(v / ROOM) * ROOM), p = T.p, n = Math.max(1, Math.ceil(Math.hypot(...T.v) * dt / .04)); p[1] = c[1] - IN + EYE;
    for (let m = 0; m < n; m++) for (const i of [0, 2]) {
      const j = 2 - i, v = T.v[i], g = Math.sign(v), l = p[i] - c[i], side = Math.abs(p[j] - c[j]); if (Math.abs(v) < .02) continue; const D = REACH + .03, d = [0, 0, 0]; d[i] = g;
      if (l * g > IN - D && side < .8) { const o = p.slice(); o[i] = c[i] + g * IN; o[1] = c[1] - IN; return this.begin(d, o, true, Math.max(EYE, IN - l * g)); }
      if (l * g < 0 && -l * g < HOLE + .03 && side < HOLE - .02) { const o = p.slice(); o[1] = c[1] - IN; return this.begin(d, o, false); }
      p[i] += v * dt / n;
    }
    /* round the furniture */
    for (const i of [0, 2]) { const j = 2 - i, l = p[i] - c[i], e = p[j] - c[j], lim = IN - .50; if (Math.abs(l) > lim && Math.abs(e) > lim) { if (Math.abs(l) < Math.abs(e)) p[i] = c[i] + Math.sign(l) * lim; else p[j] = c[j] + Math.sign(e) * lim; } p[i] = c[i] + clamp(p[i] - c[i], -(IN - .1), IN - .1); }
    const sp = Math.hypot(T.v[0], T.v[2]); T.bob += sp * dt * 14; T.bank *= Math.exp(-dt * 4); T.ly = T.lp = T.lift = 0; return w.on || w.side || sp > .002 || T.keys.size > 0;
  }
  /* d: the way one is going. At a wall the house turns so that it comes under the feet; at an opening it turns the other way, twice as far */
  begin(d, o, wall, far) { this.roll = { t: 0, time: wall ? 1.15 : 1.7, wall, d, o, far, from: this.turn, axis: norm(cross(d, UP)), angle: wall ? -Math.PI / 2 : Math.PI }; return true; }
  /* a flight from opening to opening. In every room it goes straight on, or turns to one of the four sides; when it turns up or down, gravity comes along */
  step(seed, s) {
    if (this.key !== seed || !this.steps) { this.key = seed; this.dice = rng(seed * 7 + 3); this.steps = [{ s: 0, l: ROOM, p: [0, -ROOM / 2 - 0, 0].map((v, i) => i === 2 ? -ROOM / 2 : 0), T: ZZ, U: UP, to: null, twist: 0 }]; }
    const L = this.steps, R = this.dice; while (L.at(-1).s + L.at(-1).l <= s) { const a = L.at(-1), e = this.along(a, a.l), l = L.at(-2), S = cross(e.T, e.U).map(Math.round), T = e.T.map(Math.round), U = e.U.map(Math.round), r = R(), b = { s: a.s + a.l, p: e.p, T, U, twist: 0, to: null }; if (r < .34 || a.to && l && l.to && r < .8) { b.l = ROOM; b.twist = !a.twist && R() < .6 ? (R() < .5 ? 1 : -1) : 0; } else { b.l = Math.PI * ROOM / 4; b.to = r < .56 ? mul(S, R() < .5 ? 1 : -1) : mul(U, R() < .72 ? 1 : -1); } L.push(b); }
    let a = 0, b = L.length; while (b - a > 1) { const m = a + b >> 1; L[m].s <= s ? a = m : b = m; } return this.along(L[a], s - L[a].s);
  }
  along(g, t) { if (!g.to) { const k = smooth(.1, .9, t / g.l); return { p: mad(g.p, g.T, t), T: g.T, U: g.twist ? rotAbout(g.U, g.T, g.twist * Math.PI / 2 * k) : g.U }; } const r = ROOM / 2, a = t / r, ax = cross(g.T, g.to); return { p: add(g.p, add(mul(g.T, Math.sin(a) * r), mul(g.to, (1 - Math.cos(a)) * r))), T: rotAbout(g.T, ax, a), U: rotAbout(g.U, ax, a) }; }
  tour(s, seed) {
    s = Math.max(0, s) + .9; let T = [0, 0, 0], U = [0, 0, 0]; const e = this.step(seed, s); let q = [0, 0, 0]; for (let i = -3; i <= 5; i++) { const a = this.step(seed, Math.max(0, s + i * .13)); T = add(T, a.T); U = add(U, a.U); if (Math.abs(i) < 4) q = add(q, a.U); } T = norm(T); U = norm(sub(U, mul(T, dot(U, T))));
    const p = mad(e.p, norm(q), -.22); return { p, T, U, yaw: Math.atan2(T[0], T[2]), pitch: Math.asin(clamp(T[1], -1, 1)), pace: 1 };
  }
}
