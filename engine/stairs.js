/* stairs.js — the endless staircase: four flights round a square that always go up and still
   come back to where they began. They are built as an ordinary flight that climbs all the way
   round, one turn of a square spiral. The drawing (render.js, ring) takes the climb out again:
   where the traveller stands the steps are just as steep as they were built, and on the far
   side the whole flight sinks, so that its end meets its beginning. As one walks, the place
   where it sinks walks too, and is always on the other side.
   The traveller moves over flat ground: the stairs underfoot are always at y = 0. */
import { add, mul, norm, cross, dot, mix, clamp, smooth } from './vec.js?v=2.53.0';
import { Z, zone } from './build.js?v=2.53.0';
import { FIG, RISE, RUN, TREAD } from './accrete.js?v=2.53.0';
import { face } from './faces.js?v=2.53.0';
import { ODDITIES } from './critters.js?v=2.53.0';
const TAU = Math.PI * 2, UP = [0, 1, 0], X = [1, 0, 0], ZZ = [0, 0, 1], I3 = [X, UP, ZZ];
export const SIDE = 2, HALF = .27, STEPS = 48, LIFT = STEPS * RISE, CLIMB = 4 * LIFT, APART = 9.6;
const T0 = STEPS * RUN / 2, DEEP = .95, PAR = .127;
/* how far round the square a spot is, from 0 to 1. The same sum as in render.js */
export const around = (x, z) => { const s = Math.abs(x) >= Math.abs(z), r = s ? z / (x || 1e-9) : -x / (z || 1e-9); return ((s ? (x > 0 ? 0 : 2) : z > 0 ? 1 : 3) + .5 + .5 * r) * .25; };
const turnBy = k => [[[1, 0], [0, 1]], [[0, -1], [1, 0]], [[-1, 0], [0, -1]], [[0, 1], [-1, 0]]][k];            // (x, z) of side 0 -> side k
/* a quarter of the round for somebody who keeps o away from the middle of the stairs: one point more before, two after */
function lane(o) {
  const r = SIDE + o, n0 = Math.max(2, Math.round((r - T0) / RUN / 2) * 2), c = Math.min(.20, r - T0), at = u => {        // u: from -r to r along the side
    const e = r - Math.abs(u); if (e >= c) return [r, u]; const a = (1 - e / c) * Math.PI / 4, s = Math.sign(u); return [r - c + c * Math.cos(a), s * (r - c + c * Math.sin(a))]; };
  const P = []; const e0 = T0 + RUN / 2; for (let i = 0; i <= n0; i++) P.push([mix(-r, -e0, i / n0), 0]); for (let i = 1; i <= STEPS; i++) P.push([-T0 + (i - .5) * RUN, i * RISE]); for (let i = 1; i <= n0; i++) P.push([mix(e0 - RUN, r, i / n0), LIFT]);          // every point in the middle of its step
  const L = P.map(([u, y]) => { const [x, z] = at(u); return [x, y, z]; }), N = L.length - 1, [m] = [turnBy(1)], on = p => [m[0][0] * p[0] + m[0][1] * p[2], p[1] + LIFT, m[1][0] * p[0] + m[1][1] * p[2]], back = p => [p[2], p[1] - LIFT, -p[0]];
  return { path: [back(L[N - 1]), ...L, on(L[1]), on(L[2])].map(p => [p[0], p[1] + TREAD, p[2]]), n: N };
}
function stairParts(kit) {
  const side = seed => {
    const q = kit(seed), { R, put, who, B, zk } = q, ey = [], y = i => i * RISE, z = i => -T0 + (i - .5) * RUN, s0 = 900, wall = [zone(Z.ORN, zk()), zone(Z.BAND, zk()), zone(Z.ORN, zk())];
    for (let i = 1; i <= STEPS; i++) { put('cube', [SIDE, y(i) - .055, z(i)], ...I3, [HALF, .055, RUN / 2 + .002], { seed: s0 + i % 4, tile: 1 }); put('cube', [SIDE, y(i) + .002, z(i) - .004], ...I3, [HALF + .022, .009, RUN * .56], { seed: s0 + 10 + i % 2, tile: 1 }); }
    /* the corner the flight starts from */
    const C = [SIDE, 0, -SIDE], w = SIDE - T0, ends = [-SIDE - HALF, -T0]; put('cube', [SIDE, -.055, (ends[0] + ends[1]) / 2], ...I3, [HALF, .055, (ends[1] - ends[0]) / 2], { seed: s0 + 1, tile: 2 }); put('medal', [SIDE, .003, -SIDE], ZZ, UP, X, .20, { seed: s0 + 20 });
    /* what carries it: walls that climb with the steps, and a floor below */
    const cols = []; for (let i = 0; i <= STEPS; i++) cols.push([-T0 + i * RUN, y(i)]); const L = [[ends[0], 0], [-SIDE, 0], ...cols], T = 5.6, down = [[-.10, -.24, 1], [-.24, -.74, 0], [-.74, -DEEP, 1]];
    for (let i = 0; i + 1 < L.length; i++) { const [a, h0] = L[i], [b, h1] = L[i + 1]; for (const v of [1, -1]) for (const [t0, t1, k] of down) { const x = SIDE + v * (HALF - (k ? 0 : .012)); if (v < 0 && b <= -SIDE + HALF + .001 && a < -SIDE + HALF) continue; const P = [[x, h0 + t0, a], [x, h0 + t1, a], [x, h1 + t1, b], [x, h1 + t0, b]], uv = [[a, t0], [a, t1], [b, t1], [b, t0]].map(e => [e[0] * T, e[1] * T]); v > 0 ? B.quad(P[0], P[3], P[2], P[1], wall[k ? 1 : 0], [uv[0], uv[3], uv[2], uv[1]]) : B.quad(...P, wall[k ? 1 : 0], uv); }
      B.quad([SIDE - HALF, h0 - DEEP, a], [SIDE + HALF, h0 - DEEP, a], [SIDE + HALF, h1 - DEEP, b], [SIDE - HALF, h1 - DEEP, b], wall[2], [[0, a * T], [HALF * 2 * T, a * T], [HALF * 2 * T, b * T], [0, b * T]]); }
    { const a = SIDE - HALF, b = SIDE + HALF, zz = -b; for (const [t0, t1, k] of down) B.quad([a, t1, zz], [a, t0, zz], [b, t0, zz], [b, t1, zz], wall[k], [[a, t1], [a, t0], [b, t0], [b, t1]].map(e => [e[0] * T, e[1] * T])); }
    /* arches with somebody in them, faces, wheels and lamps along both walls */
    const slope = norm([0, RISE, RUN]); for (let i = 0; i < 8; i++) { const zz = -T0 + (i + .5) * T0 / 4, h = (zz + T0) / RUN * RISE - .50; for (const v of [1, -1]) { const f = [v, 0, 0], x = SIDE + v * HALF, M = [cross(UP, f), UP, f], F = [cross([0, -1, 0], f), f, [0, -1, 0]];
      if (i % 4 === 1) { face(q, [x + v * .10, h + .02, zz], f, UP, .20, ey); put('drum', [x - v * .02, h + .02, zz], ...F.map((e, j) => j === 1 ? f : e), [.17, .10, .205], { tile: 1 }); }
      else if (i % 2 === 0) { B.quad(...(v > 0 ? [[x + .002, h - .15, zz + .075], [x + .002, h - .15, zz - .075], [x + .002, h + .13, zz - .075], [x + .002, h + .13, zz + .075]] : [[x - .002, h - .15, zz - .075], [x - .002, h - .15, zz + .075], [x - .002, h + .13, zz + .075], [x - .002, h + .13, zz - .075]]), zone(Z.DARK, 40)); for (const e of [1, -1]) put('column', [x + v * .012, h - .15, zz + e * .09], ...I3, [.016, .28 / 3.96, .016], { tile: 1 }); put('cube', [x + v * .02, h + .145, zz], ...I3, [.03, .014, .115], { tile: 1 }); put('cube', [x + v * .03, h - .162, zz], ...I3, [.05, .010, .115], { tile: 1 }); { const w = R.pick(['point', 'sit', 'stand']); who(w, [x + v * (w === 'sit' ? .064 : .035), h - .152, zz], f, { wave: 1 }); } put('sun', [x, h + .20, zz], ...F, .055); }
      else { put('gear20', [x, h, zz], ...F, .13); put('eyeball', [x + v * .02, h, zz], ...F, .06, { tile: 1 }); ey.push(.5); } } put('ball', [SIDE + HALF + .05, h - .32, zz + .2], ...I3, .036, { house: 3 }); put('lantern', [SIDE, h - .455, zz], ...I3, .055, { house: 3 }); }
    /* rails: posts, a bar that follows the steps, and round the corner */
    const post = (x, h, zz, ball) => { put('rodm', [x, h + PAR / 2, zz], ...I3, [.0055, PAR / 2, .0055], { seed: s0 + 30 }); if (ball) put('ball', [x, h + PAR + .016, zz], ...I3, .017, { seed: s0 + 31, house: 3 }); }, bar = P => B.tube(P, .0095, 6, zone(Z.METAL, 41), { tu: 1 });
    for (const v of [1, -1]) { const x = SIDE + v * (HALF - .012); for (let i = 1; i <= STEPS; i += 3) post(x, y(i), z(i), i % 12 === 1); const lip = v > 0 ? -SIDE - HALF + .012 : -SIDE + HALF - .012, F = [[x, PAR, lip]]; for (let i = 0; i <= STEPS; i += 2) F.push([x, y(i) + PAR, -T0 + i * RUN]); F.push([x, LIFT + PAR, v > 0 ? SIDE + HALF - .012 : SIDE - HALF + .012]); bar(F); }
    for (let i = 0; i < 7; i++) post(SIDE + HALF - .012 - i * .085, 0, -SIDE - HALF + .012, i % 3 === 0);
    /* people: two lanes up, one lane down, all of them for ever */
    for (const [o, d, n] of [[.13, 1, 5], [0, 1, 3], [-.13, -1, 4]]) { const l = lane(o), roll = o < 0 ? q.flight({ path: lane(-.15).path, loop: lane(-.15).n, hw: .2, r: .095 }) : null; for (let i = 0; i < n; i++) { const at = (i + .25 + .5 * R()) / n * l.n; q.round('stand', l, at, d); if (roll) q.on(roll); } }
    const g = q.done(true); g.eyeWide = ey; return g; };
  /* on the outer corner a pier, and on each of the four something else, so that one knows where one is */
  const pier = (seed, id) => { const q = kit(seed), { put, B } = q, ey = [], c = SIDE + HALF + .13, p = (x, h, zz) => [c + x, h, -c + zz], out = norm([1, 0, -1]), f = [out, UP, cross(out, UP)], D = [cross([0, -1, 0], out), out, [0, -1, 0]];
    B.lathe([[0, -2.5], [.05, -2.35], [.17, -2.0], [.17, -1.9], [.11, -1.8], [.11, -.2], [.19, -.08], [.19, .02], [.13, .06], [.12, .34], [.20, .42], [.20, .47], [0, .47]], 8, zone(Z.ORN, 1), { c: p(0, 0, 0), tu: 8, tv: 5 }); for (const h of [-1.4, -.9, -.4]) put('flange', p(0, h, 0), ...I3, .15);
    const at = p(0, .47, 0), M = [cross(UP, out), UP, out], O = { tile: 1 }; if (id === 0) { put('clock', add(at, [0, .30, 0]), ...D, .27, O); put('cube', add(at, [0, .02, 0]), ...M, [.16, .02, .05], O); } if (id === 1) { put('eyeball', add(at, [0, .27, 0]), ...D, .27, O); ey.push(1.2); } if (id === 2) put('skull', add(at, [0, .27, 0]), ...M, .27, O); if (id === 3) { face(q, add(at, [0, .36, 0]), out, UP, .34, ey); }
    put('ball', p(0, -2.55, 0), ...I3, .07, { house: 3 }); const g = q.done(true); g.eyeWide = ey; return g; };
  /* what holds up the one in the middle */
  const core = seed => { const q = kit(seed), { put, B } = q, y0 = -1.35; B.lathe([[0, y0 - 2.4], [.12, y0 - 2.1], [.5, y0 - .9], [1.05, y0 - .38], [1.18, y0 - .30], [1.18, y0 - .16], [1.05, y0 - .10], [1.05, y0]], 48, zone(Z.ORN, 1), { tu: 26, tv: 4 }); B.lathe([[1.05, y0], [0, y0]], 48, zone(Z.BAND, 2), { tu: 24, tv: 5 });
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, d = [Math.sin(a), 0, Math.cos(a)]; put('ball', add(mul(d, 1.19), [0, y0 - .23, 0]), ...I3, .045, { house: 3 }); if (i % 2) put(q.R.pick(ODDITIES), add(mul(d, .92), [0, y0, 0]), cross(UP, d), UP, d, .10); else q.who(q.R.pick(['point', 'stand', 'rest']), add(mul(d, .95), [0, y0, 0]), d, { wave: 1 }); } put('eyeball', [0, y0 - 2.45, 0], X, [0, -1, 0], [0, 0, -1], .2, { tile: 1 }); const g = q.done(true); g.eyeWide = [1.2]; return g; };
  return { side: side(501), pier: [0, 1, 2, 3].map(i => pier(511 + i, i)), core: core(521) };
}
/* how far the stairs rise and sink, seen from a spot. In the open middle they lie level, so that nothing whirls round there,
   and from well outside nearly so: then one sees steps that all go up, on a flight that does not */
const swell = (x, z) => { const m = Math.max(Math.abs(x), Math.abs(z)); return CLIMB / TAU * smooth(.25, SIDE * .84, Math.hypot(x, z)) * (1 - .66 * smooth(SIDE + HALF + .1, 4.4, m)); };
const SC = .37, BASE = -1.35;                                    // the object in the middle
export class Stairs {
  constructor(hash) { this.hash = hash; this.memo = new Map(); }
  parts(kit) { return stairParts(kit); }
  tower(seed, i, j) { const h = k => this.hash(seed + 340 + k, i, j); return { b: this.houses[Math.floor(h(1) * this.houses.length)], turn: Math.floor(h(2) * 4), tint: 1 + Math.floor(h(3) * 60000), y: i || j ? (h(4) - .5) * 4.4 : 0 }; }
  /* the tower one is at, and how high the stairs are at a spot near it (seen from there, always 0) */
  scene(o) {
    const { seed, at, view, eye, sea, t } = o, { f, X: Xv, Y, fov, aspect } = view, tn = Math.tan(fov * Math.PI / 360), ty = Math.hypot(1, tn), tx = Math.hypot(1, tn * aspect), items = [], eyes = [{ eye, f, X: Xv, Y }, ...(o.past || [])], ci = Math.round(at[0] / APART), cj = Math.round(at[2] / APART), reach = o.lean ? 1 : 2;
    const put = (W, M, p, r, x) => { const d = p.map((v, i) => v - eye[i]), D = Math.hypot(...d), seen = D < r * 1.1 || eyes.some(e => { const d = p.map((v, i) => v - e.eye[i]), w = dot(d, e.f); return !(w < -r || Math.abs(dot(d, e.X)) - w * tn * aspect > r * tx || Math.abs(dot(d, e.Y)) - w * tn > r * ty); }), sun = Math.hypot(p[0], p[2]) < 6; if (seen || sun) items.push({ W, M, dist: Math.max(.05, D - r), scale: 1, out: !seen, even: true, sun, ...x }); };
    for (let i = ci - reach; i <= ci + reach; i++) for (let j = cj - reach; j <= cj + reach; j++) for (const up of [0, 1]) {
      if (up && Math.hypot(i + .5 - at[0] / APART, j + .5 - at[2] / APART) > reach + .1) continue;      // between four of them another one, high above or far below
      const c = [(i + up / 2) * APART - at[0], (j + up / 2) * APART - at[2]], w = this.tower(seed, up ? i + 1000 : i, j), y0 = up ? ((i + j) & 1 ? 1 : -1) * (4.7 + .4 * w.y) - this.height(seed, at) : w.y - this.height(seed, at), u = around(-c[0], -c[1]), amp = swell(c[0], c[1]), rung = { a: [c[0], c[1], u, amp], b: [CLIMB, y0] };
      for (let k = 0; k < 4; k++) { const m = turnBy(k), M = new Float32Array([m[0][0], 0, m[1][0], 0, 0, 1, 0, 0, m[0][1], 0, m[1][1], 0, c[0], k * LIFT, c[1], 1]), at2 = (x, z) => [m[0][0] * x + m[0][1] * z + c[0], m[1][0] * x + m[1][1] * z + c[1]], lift = v => y0 + amp * Math.sin((v - u) * TAU), inv = v => { const x = v[0] - c[0], z = v[2] - c[1]; return [m[0][0] * x + m[1][0] * z, v[1] - lift((k + .5) / 4) + LIFT / 2, m[0][1] * x + m[1][1] * z]; };
        { const [x, z] = at2(SIDE, 0); put(this.W.side, M, [x, lift((k + .5) / 4) - .3, z], 2.75, { ring: rung, tint: 9 + k * 3 + (w.tint % 7) * 16, inv }); } { const [x, z] = at2(SIDE + .4, -SIDE - .4); put(this.W.pier[k], M, [x, lift(k / 4) - .7, z], 2.0, { ring: rung, tint: 3 + k, inv }); } }
      const y = y0 + BASE, R1 = [[[1, 0, 0], [0, 0, 1]], [[0, 0, -1], [1, 0, 0]], [[-1, 0, 0], [0, 0, -1]], [[0, 0, 1], [-1, 0, 0]]][w.turn]; put(this.W.core, new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, c[0], y0, c[1], 1]), [c[0], y - .9, c[1]], 1.9, { tint: 4 });
      put(w.b.W, new Float32Array([...mul(R1[0], SC), 0, 0, SC, 0, 0, ...mul(R1[1], SC), 0, c[0], y + 1.8 * SC, c[1], 1]), [c[0], y + 2 * SC, c[1]], 3.1 * SC, { scale: SC, tint: w.tint, inv: v => { const d = [v[0] - c[0], v[1] - y - 1.8 * SC, v[2] - c[1]]; return [dot(d, R1[0]) / SC, d[1] / SC, dot(d, R1[1]) / SC]; } });
      if (sea) { const swim = (W, M, p, r, s, tint) => { M[12] += c[0]; M[14] += c[1]; put(W, M, [p[0] + c[0], p[1], p[2] + c[1]], r, { scale: s, tint }); }; sea.jelly(swim, [3.2, 1.2, 1.4], .55, t, 3 + i * 5 + j); sea.jelly(swim, [-1.0, 1.9, -3.4], .42, t, 8 + i + j * 7); sea.school(swim, [0, 1.3, 0], 1.9, 1.9, 14, .15, t, 4 + i * 3 + j); }
    }
    items.sort((a, b) => a.W === b.W ? a.dist - b.dist : 0); const by = new Map(); for (const it of items) by.has(it.W) ? by.get(it.W).push(it) : by.set(it.W, [it]);
    return { items: [...by.values()].flat(), bend: [0, 0], at: [at[0], at[2]], near: .03, far: 60, fog: [9, 30, .9, 0], shadow: [f[0] * 2, -.4, f[2] * 2, 5.2] };
  }
  /* between two towers the ground passes gently from the level of one to that of the other */
  height(seed, p) { const x = p[0] / APART, z = p[2] / APART, i = Math.floor(x), j = Math.floor(z), e = v => smooth(.30, .70, v), a = e(x - i), b = e(z - j), y = (m, n) => this.tower(seed, i + m, j + n).y; return mix(mix(y(0, 0), y(1, 0), a), mix(y(0, 1), y(1, 1), a), b); }
  /* the stairs are drawn as they look from one spot, where they are at 0. How high another spot lies then */
  seenFrom(seed, from, to) { const a = this.local(from), b = a.map((v, i) => v + to[i] - from[i]); return this.height(seed, to) - this.height(seed, from) + swell(a[0], a[2]) * Math.sin((around(b[0], b[2]) - around(a[0], a[2])) * TAU); }
  /* the corners are level and the flights steeper than the way round as a whole, so the step underfoot lies a little over or under it */
  tread(p) {
    const [x, y, z] = this.local(p), k = Math.floor(around(x, z) * 4) & 3, m = turnBy(k), t = m[0][1] * x + m[1][1] * z, i = clamp((t + T0) / RUN, 0, STEPS), n = Math.floor(i), up = Math.min(STEPS, n + smooth(0, .3, i - n));
    return Math.abs(Math.max(Math.abs(x), Math.abs(z)) - SIDE) > HALF ? 0 : (up * RISE + TREAD - (t + SIDE) / (2 * SIDE) * LIFT) * (1 - smooth(.35, .9, y));
  }
  /* a camera may look over the rails */
  gap(seed, p) { return this.clear(seed, [p[0], p[1] > 0 ? Math.max(p[1], .33) : p[1], p[2]]); }
  local(p) { return [p[0] - Math.round(p[0] / APART) * APART, p[1], p[2] - Math.round(p[2] / APART) * APART]; }
  clear(seed, p0) {
    const p = this.local(p0), m = Math.max(Math.abs(p[0]), Math.abs(p[2])), l = Math.abs(m - SIDE) - HALF, y = p[1];
    if (y > 0 && y < .32 && l < .03) return -l;                    // between the rails
    let d = Math.hypot(Math.max(0, l), Math.max(0, y > 0 ? y - .1 : -DEEP - y)); if (l < 0 && y < 0 && y > -DEEP) d = -Math.min(-l, -y, y + DEEP); const T = this.tower(seed, Math.round(p0[0] / APART), Math.round(p0[2] / APART));
    if (T.b.field) { const q = T.turn, x = p[0], z = p[2], [u, w] = [[x, z], [-z, x], [-x, -z], [z, -x]][q], v = [u / SC, (y - BASE) / SC - 1.8, w / SC]; if (Math.max(...v.map(Math.abs)) < 2.6) d = Math.min(d, T.b.field.sd(v) * SC); } const r = Math.hypot(p[0], p[2]); if (y < BASE) d = Math.min(d, Math.hypot(Math.max(0, r - 1.18), Math.max(0, BASE - 2.4 - y)));
    return Math.min(d, 9);
  }
  top() { return 6; } pace() { return .62; } get low() { return -4; } get eye() { return .235; }
  /* how steeply the way ahead goes up, for somebody on foot: the view lifts with it */
  rise(p0, yaw) { const [x, , z] = this.local(p0), k = Math.floor(around(x, z) * 4) & 3, m = turnBy(k), up = m[0][1] * Math.sin(yaw) + m[1][1] * Math.cos(yaw), t = m[0][1] * x + m[1][1] * z; return Math.abs(t) > T0 + .1 ? 0 : .50 * up; }
  /* onto the stairs, for somebody who starts to walk */
  step(p) { const c = [Math.round(p[0] / APART) * APART, Math.round(p[2] / APART) * APART]; let x = p[0] - c[0], z = p[2] - c[1]; if (Math.hypot(x, z) < .1) x = SIDE; const m = Math.max(Math.abs(x), Math.abs(z)); if (Math.abs(m - SIDE) < HALF - .07 && p[1] < .5) return false; if (Math.abs(x) >= Math.abs(z)) x = Math.sign(x) * SIDE, z = clamp(z, -SIDE, SIDE); else z = Math.sign(z) * SIDE, x = clamp(x, -SIDE, SIDE); p[0] = c[0] + x; p[1] = .19; p[2] = c[1] + z; return true; }
  /* once and a bit round on foot, then off the stairs and round the outside, from where one sees that they close */
  tour(s) {
    const L = SIDE * 8 - 8 * .3 + TAU * .3, r = .3, one = (SIDE - r) * 2, arc = r * Math.PI / 2, Q = L / 4, at = v => { const n = Math.floor(v / Q), w = v - n * Q, k = ((n % 4) + 4) % 4; let x, z, dx = 0, dz = 1; if (w < one) { x = SIDE; z = w - one / 2; } else { const a = (w - one) / r; x = SIDE - r + r * Math.cos(a); z = one / 2 + r * Math.sin(a); dx = -Math.sin(a); dz = Math.cos(a); } const m = turnBy(k); return { p: [m[0][0] * x + m[0][1] * z, m[1][0] * x + m[1][1] * z], d: [m[0][0] * dx + m[0][1] * dz, m[1][0] * dx + m[1][1] * dz] }; };
    const f = ((s / L) % 4 + 4) % 4, away = smooth(1.55, 2.0, f) * (1 - smooth(3.45, 3.9, f)), lift = smooth(1.5, 1.75, f) * (1 - smooth(3.70, 3.95, f)), a = at(s), b = at(s + .28), e = Math.hypot(...a.p), out = a.p.map(v => v / e), far = 4.7 + .5 * Math.sin(f * 5), g = mix(e, far, away), p = [out[0] * g, mix(.30, 1.75 + .55 * Math.sin(f * 7), lift), out[1] * g];
    const on = norm([a.d[0] + b.d[0], .62, a.d[1] + b.d[1]]), to = norm([-p[0], -p[1] - .25, -p[2]]), k = smooth(.12, .75, away), F = norm([0, 1, 2].map(i => mix(on[i], to[i], k))); return { p, yaw: Math.atan2(F[0], F[2]), pitch: Math.asin(clamp(F[1], -1, 1)), pace: 1 + .9 * away };
  }
}
