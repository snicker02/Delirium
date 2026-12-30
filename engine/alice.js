/* alice.js — a hallway of rooms that are all the same room, only not the same size. The
   doors between them are always just right for the traveller; the rooms are not. One is a
   doll's house in which the head brushes the ceiling, and behind the next door the chairs
   are towers. Nothing here is a trick of the drawing: the rooms really are that big.
   A room is 1.3 wide, 1 high and 1.9 long, times its size; it lies along z with its
   floor at y = 0, and 1 is the size that suits the traveller. */
import { add, mul, norm, cross, dot, mix, clamp, smooth } from './vec.js?v=2.39.0';
import { Z, zone } from './build.js?v=2.39.0';
import { FIG, RUN } from './accrete.js?v=2.39.0';
import { face } from './faces.js?v=2.39.0';
import { WALKERS } from './critters.js?v=2.39.0';
const UP = [0, 1, 0], X = [1, 0, 0], ZZ = [0, 0, 1], I3 = [X, UP, ZZ], O = { tile: 1 };
export const HX = .65, HY = 1, LONG = 1.9, GAP = .10, HOLE = { w: .11, h: .245 };
const SMALL = .32, BIG = 8, SIZES = [1, BIG, SMALL, 1, SMALL, BIG], KINDS = [SMALL, 1, BIG];
/* where every room begins, over one round of sizes */
const STARTS = SIZES.reduce((L, s) => [...L, L.at(-1) + s * LONG + GAP], [0]), ROUND = STARTS.at(-1), N = SIZES.length;
export const sizeOf = k => SIZES[((k % N) + N) % N], startOf = k => Math.floor(k / N) * ROUND + STARTS[((k % N) + N) % N];
/* the room at z. The passage behind a room counts as part of it */
export const roomAt = z => { const n = Math.floor(z / ROUND), w = z - n * ROUND; let i = 0; while (i < N - 1 && STARTS[i + 1] <= w) i++; return n * N + i; };
/* what stands in the way, in the measures of the room: from, to */
const SOLID = [[-.42, .165, .50, -.25, .185, .70], [-.65, 0, .88, -.48, .62, 1.10], [-.65, 0, 1.24, -.52, .62, 1.70], [.22, .145, .92, .48, .175, 1.36], [.27, .085, .70, .43, .10, .84], [.27, .085, 1.44, .43, .10, 1.58], [.40, 0, .12, .65, .12, .44]], HOUSE = { s: .098, p: [.50, .12, .28] };

function aliceParts(kit) {
  const patch = (B, o, U, V, a, b, z, T) => { const n = Math.max(1, Math.ceil(a / .3)), m = Math.max(1, Math.ceil(b / .3)), at = (i, j) => add(add(o, mul(U, a * i / n)), mul(V, b * j / m)); for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) B.quad(at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1), z, [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(q => [q[0] * a / n * T, q[1] * b / m * T])); };
  const shell = seed => {
    const q = kit(seed), { put, B, zk } = q, a = zone(Z.PLAIN, 3), b = zone(Z.PLAIN, 5), n = 10, m = 15, dx = 2 * HX / n, dz = LONG / m;
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const x = -HX + i * dx, z = j * dz; B.quad([x, 0, z], [x, 0, z + dz], [x + dx, 0, z + dz], [x + dx, 0, z], (i + j) & 1 ? a : b, [[.5, .5], [.5, .5], [.5, .5], [.5, .5]]); }
    patch(B, [-HX, HY, 0], X, ZZ, 2 * HX, LONG, zone(Z.ORN, zk()), 5); const paper = zone(Z.ORN, zk()), skirt = zone(Z.BAND, zk()), frieze = zone(Z.BAND, zk());
    for (const s of [1, -1]) for (const [y0, y1, z, T] of [[0, .16, skirt, 9], [.16, .88, paper, 5.6], [.88, HY, frieze, 9]]) s > 0 ? patch(B, [HX, y0, 0], ZZ, UP, LONG, y1 - y0, z, T) : patch(B, [-HX, y0, LONG], [0, 0, -1], UP, LONG, y1 - y0, z, T);
    for (const s of [1, -1]) { for (const [y, t] of [[.16, .011], [.88, .013], [.012, .014], [.985, .016]]) put('cube', [s * (HX - t / 2), y, LONG / 2], ...I3, [t, t, LONG / 2], O); }
    put('sun', [0, HY - .002, .95], X, [0, -1, 0], ZZ, .30); return q.done(true); };
  const chair = (q, x, z, f, tall) => { const { put } = q, r = cross(UP, f), at = (a, y, b) => [x + r[0] * a + f[0] * b, y, z + r[2] * a + f[2] * b], M = [r, UP, f], h = tall ? .175 : .092, w = tall ? .075 : .062;
    put('cube', at(0, h, 0), ...M, [w, .010, w], O); put('cube', at(0, h + .014, .004), ...M, [w * .9, .008, w * .88], O); for (const a of [1, -1]) for (const b of [1, -1]) { put('column', at(a * w * .84, 0, b * w * .84), ...M, [.0105, h / 3.96, .0105], O); }
    const top = tall ? .50 : .245; put('cube', at(0, (h + top) / 2 + .02, -w * .9), ...M, [w * .86, (top - h) / 2 - .02, .008], O); for (const a of [1, -1]) { put('column', at(a * w * .92, h, -w * .9), ...M, [.010, (top - h) / 3.96, .010], O); put('ball', at(a * w * .92, top + .012, -w * .9), ...M, .014, { house: 3 }); }
    put('medal', at(0, h + (top - h) * .62, -w * .9 + .009), r, f, [0, -1, 0], w * .55); if (tall) { put('eyeball', at(0, top + .035, -w * .9), r, f, [0, -1, 0], .036, O); for (const a of [1, -1]) { put('cube', at(a * w * .92, h + .085, 0), ...M, [.009, .008, w * .85], O); put('rodm', at(a * w * .92, h + .045, w * .75), ...M, [.008, .042, .008]); } } };
  const stuff = seed => {
    const q = kit(seed), { R, put, who, pet, B, zk } = q, ey = [];
    /* a great chair with an eye on it */ chair(q, -.335, .60, X, true); ey.push(.6);
    /* a grandfather clock */ put('cube', [-.565, .035, .99], ...I3, [.082, .035, .105], O); put('cube', [-.575, .25, .99], ...I3, [.062, .20, .075], O); put('cube', [-.565, .53, .99], ...I3, [.078, .085, .10], O); put('clock', [-.482, .53, .99], ZZ, X, [0, -1, 0], .078, O); put('gear20', [-.51, .30, .99], ZZ, X, [0, -1, 0], .052); put('gear12', [-.51, .17, .99], ZZ, X, [0, -1, 0], .035); put('finial', [-.565, .615, .99], ...I3, .035); for (const s of [1, -1]) { put('column', [-.50, .07, .99 + s * .085], ...I3, [.012, .38 / 3.96, .012], O); put('ball', [-.565, .63, .99 + s * .09], ...I3, .016, { house: 3 }); }
    /* a case full of things */ put('cube', [-.640, .31, 1.47], ...I3, [.008, .31, .23], O); for (const s of [1, -1]) put('cube', [-.585, .31, 1.47 + s * .225], ...I3, [.062, .31, .010], O); for (let i = 0; i < 5; i++) { const y = .012 + i * .149; put('cube', [-.585, y, 1.47], ...I3, [.064, .009, .23], O); if (i < 4) for (let k = 0; k < 5; k++) { const id = R.pick(['skull', 'turret', 'teapot', 'hourglass', 'bell', 'nautilus', 'horn', 'telly', 'scope', 'cuckoo', 'block', 'block', 'gauge', 'cat', 'frog']), z = 1.47 + (k - 2) * .083, p = [-.585, y + .009, z]; if (id === 'skull') put(id, add(p, [0, .040, 0]), cross(UP, X), UP, X, .034); else if (id === 'block') for (let b = 0; b < 3; b++) put('cube', add(p, [0, .044, (b - 1) * .020]), ...I3, [.030, .044 - b * .004, .008], O); else if (id === 'cat' || id === 'frog') pet(id, p, X, null, null, .6); else put(id === 'nautilus' ? 'horn' : id, p, cross(UP, X), UP, X, id === 'turret' ? .020 : .040); } }
    /* the table is laid */ const tx = .35, tz = 1.14; put('cube', [tx, .162, tz], ...I3, [.125, .008, .215], O); put('cube', [tx, .150, tz], ...I3, [.108, .010, .195], O); for (const a of [1, -1]) for (const b of [1, -1]) put('column', [tx + a * .10, 0, tz + b * .19], ...I3, [.013, .142 / 3.96, .013], O); put('teapot', [tx, .170, tz], cross(UP, [-1, 0, 0]), UP, [-1, 0, 0], .046, O);
    for (const [a, b] of [[-.07, .13], [.07, .10], [-.075, -.10], [.06, -.14], [0, -.165]]) { put('drum', [tx + a, .170, tz + b], ...I3, [.020, .004, .020], O); B.lathe([[.006, .174], [.012, .180], [.0145, .196], [.0125, .196], [.010, .182]], 14, zone(Z.ORN, zk()), { c: [tx + a, 0, tz + b], tu: 4, tv: 9 }); } B.lathe([[.034, .170], [.034, .190], [.026, .191], [.026, .206], [.017, .207], [.017, .220], [0, .221]], 24, zone(Z.BAND, zk()), { c: [tx + .055, 0, tz + .02], tu: 12, tv: 20 }); put('ball', [tx + .055, .226, tz + .02], ...I3, .007, { house: 3 });
    chair(q, tx, .79, ZZ); chair(q, tx, 1.49, [0, 0, -1]);
    /* the one the room is about stands on this */ B.lathe([[.21, 0], [.21, .03], [.17, .045], [.155, .085], [.19, .10], [.19, .12], [0, .12]], 40, zone(Z.ORN, zk()), { c: [HOUSE.p[0] - .02, 0, HOUSE.p[2]], tu: 16, tv: 6 });
    /* faces on the walls, and a lamp */ for (const [x, z, s] of [[1, .98, .17], [1, 1.52, .10], [-1, .28, .17], [-1, .66, .10]]) { const f = [-x, 0, 0], d = s * .52; face(q, [x * (HX - d), s > .12 ? .60 : .56, z], f, UP, s, ey); const n = 28; B.grid(1, n, (u, v) => { const a = v * Math.PI * 2, c = Math.cos(a), e = Math.sin(a); return { p: [x * (HX - d * (1 - u)), (s > .12 ? .60 : .56) + e * s * .985, z + c * s * .735], n: [0, e, c], uv: [v * 16, u] }; }, zone(Z.BAND, zk())); }
    put('rodm', [0, .91, .95], ...I3, [.006, .09, .006]); B.tube(Array.from({ length: 32 }, (_, i) => [Math.sin(i / 32 * Math.PI * 2) * .13, .80, .95 + Math.cos(i / 32 * Math.PI * 2) * .13]), .008, 6, zone(Z.METAL, zk()), { closed: true, tu: 1 }); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; put('ball', [Math.sin(a) * .13, .822, .95 + Math.cos(a) * .13], ...I3, .020, { house: 3 }); if (i % 2) put('rodm', [Math.sin(a) * .065, .815, .95 + Math.cos(a) * .065], cross(UP, [Math.sin(a), 0, Math.cos(a)]), [Math.sin(a), 0, Math.cos(a)], [0, -1, 0], [.004, .065, .004]); }
    /* who lives here is as big as the furniture */
    const walk = (x, a, b, k, d) => { const m = Math.round((b - a) / RUN), P = Array.from({ length: m + 1 }, (_, i) => [x, 0, mix(a, b, i / m)]); return { P, at: Math.floor(k * m), d }; }; for (const [x, k, d] of [[-.17, .3, 1], [.17, .7, -1]]) { const w = walk(x, .16, 1.74, k, d); who('stand', w.P[w.at], [0, 0, d], { path: w.P, at: w.at, dir: d }); }
    who('sit', [-.276, .197, .60], X, null); who('sit', [tx, .112, .836], ZZ, null); who('point', [.10, 0, .30], norm([1, 0, 0]), { wave: 1 }); who('stand', [-.42, 0, 1.24], norm([-1, 0, .4]), { idle: 1 });
    { const w = walk(-.07, .2, 1.7, .55, -1); pet(WALKERS[2], w.P[w.at], [0, 0, -1], { path: w.P, at: w.at, dir: -1 }); pet('bird', [.52, 0, 1.72], norm([-1, 0, -.6]), null); }
    const g = q.done(true); g.eyeWide = ey; return g; };
  /* the wall at the end of a room of size s, with the door in it, in real measures. It faces -z */
  const end = (seed, s) => {
    const q = kit(seed), { put, B } = q, { w, h } = HOLE, T = 5.6 / s, W = HX * s, H = HY * s, dw = .22 * s, dh = .64 * s, big = s > .5, cut = L => [...new Set(L.map(v => +v.toFixed(5)))].filter(v => v >= -W && v <= Math.max(W, H)).sort((a, b) => a - b), xs = cut([-W, W, -w, w, ...(big ? [-dw, dw] : [])]).filter(v => v <= W), ys = cut([0, H, h, .16 * s, .88 * s, ...(big ? [dh] : [])]).filter(v => v >= 0 && v <= H), wall = zone(Z.ORN, 21), band = zone(Z.BAND, 22), top = zone(Z.BAND, 23), leaf = zone(Z.ORN, 24);
    for (let i = 0; i + 1 < xs.length; i++) for (let j = 0; j + 1 < ys.length; j++) { const x = (xs[i] + xs[i + 1]) / 2, y = (ys[j] + ys[j + 1]) / 2; if (Math.abs(x) < w && y < h) continue; const door = big && Math.abs(x) < dw && y < dh; patch(B, [xs[i + 1], ys[j], 0], [-1, 0, 0], UP, xs[i + 1] - xs[i], ys[j + 1] - ys[j], door ? leaf : y < .16 * s ? band : y > .88 * s ? top : wall, (door ? 9 : y < .16 * s || y > .88 * s ? 9 : 5.6) / s); }
    /* a door as big as the room, which nobody opens: the small one is cut into its foot */
    if (big) { const t = .02 * s; for (const v of [1, -1]) { put('cube', [v * (dw + t), dh / 2, -t * .5], ...I3, [t, dh / 2, t], O); put('ball', [v * (dw + t), dh + t * 2.6, -t * .5], ...I3, t * 1.3, { house: 3 }); for (const [y, b] of [[.47, .11]]) put('cube', [v * .10 * s, y * s, -.004 * s], ...I3, [.075 * s, b * s, .010 * s], O); } put('cube', [0, dh + t * .6, -t * .5], ...I3, [dw + t * 2, t * .7, t], O); put('sun', [0, dh + .095 * s, -.004 * s], [-1, 0, 0], [0, 0, -1], [0, -1, 0], .075 * s); put('ball', [.17 * s, .33 * s, -.026 * s], ...I3, .016 * s, { house: 3 }); }
    /* the way through. Each of the two rooms lines its own half of it: two linings in the same place would flicker */ const r = .016, lining = e => [(GAP / 2 - e) / 2, (GAP / 2 + e) / 2], [jz, jd] = lining(.018), [lz, ld] = lining(.022), [sz, sd] = lining(.010); for (const v of [1, -1]) { put('cube', [v * (w + r), h / 2, jz], ...I3, [r, h / 2, jd], O); put('column', [v * (w + .028), 0, -.020], ...I3, [.013, h / 3.96, .013], O); } put('cube', [0, h + r * .7, lz], ...I3, [w + r * 2.4, r * .7, ld], O); put('cube', [0, -.002, sz], ...I3, [w + r, .006, sd], O); if (s >= 1) { put('eyeball', [0, h + .050, -.014], [-1, 0, 0], [0, 0, -1], [0, -1, 0], .030, O); for (const v of [1, -1]) put('gear12', [v * .07, h + .034, -.008], [-1, 0, 0], [0, 0, -1], [0, -1, 0], .028); }
    const g = q.done(true); g.eyeWide = [.6]; return g; };
  return { shell: shell(601), stuff: stuff(602), end: KINDS.map((s, i) => end(611 + i, s)) };
}
export class Alice {
  constructor(hash) { this.hash = hash; }
  parts(kit) { return aliceParts(kit); }
  /* how big things are round about z, without a step at the doors */
  scale(z) { const k = roomAt(z), a = startOf(k), b = startOf(k + 1), s = Math.log(sizeOf(k)), w = .55, to = (e, o) => mix((s + Math.log(sizeOf(o))) / 2, s, smooth(0, w, e)); return Math.exp(z - a < b - z ? to(z - a, k - 1) : to(b - z, k + 1)); }
  scene(o) {
    const { seed, at, view, eye, sea, t } = o, { f, X: Xv, Y, fov, aspect } = view, tn = Math.tan(fov * Math.PI / 360), ty = Math.hypot(1, tn), tx = Math.hypot(1, tn * aspect), items = [], eyes = [{ eye, f, X: Xv, Y }, ...(o.past || [])], k0 = roomAt(at[2]), x = -at[0], big = this.scale(at[2]), reach = clamp(2.9 * big, 1.9, 12);
    const put = (W, M, p, r, e) => { const d = p.map((v, i) => v - eye[i]), D = Math.hypot(...d), seen = D < r * 1.1 || eyes.some(e => { const d = p.map((v, i) => v - e.eye[i]), w = dot(d, e.f); return !(w < -r || Math.abs(dot(d, e.X)) - w * tn * aspect > r * tx || Math.abs(dot(d, e.Y)) - w * tn > r * ty); }), sun = !!e.sun && D < reach + r; if (seen || sun) items.push({ W, M, dist: Math.max(.03, D - r), scale: 1, out: !seen, even: true, close: .3, ...e, sun }); };
    for (let k = k0 - 3; k <= k0 + 3; k++) {
      const s = sizeOf(k), z = startOf(k) - at[2], M = new Float32Array([s, 0, 0, 0, 0, s, 0, 0, 0, 0, s, 0, x, 0, z, 1]), mid = [x, s * HY / 2, z + s * LONG / 2], r = s * 1.27, inv = v => [(v[0] - x) / s, v[1] / s, (v[2] - z) / s], tint = 5 + ((k % 4) + 4) % 4 * 11, h = this.houses[Math.floor(this.hash(seed + 71, k, 4) * this.houses.length)], hs = HOUSE.s * s, hp = [x + HOUSE.p[0] * s, HOUSE.p[1] * s + 1.8 * hs, z + HOUSE.p[2] * s];
      put(this.W.shell, M, mid, r, { scale: s, tint }); put(this.W.stuff, M, mid, r, { scale: s, tint, sun: true, inv }); put(h.W, new Float32Array([0, 0, hs, 0, 0, hs, 0, 0, -hs, 0, 0, 0, ...hp, 1]), [hp[0], hp[1] + .2 * hs, hp[2]], 3 * hs, { scale: hs, tint: 1 + Math.floor(this.hash(seed + 72, k, 5) * 60000), sun: true, inv: v => [(v[2] - hp[2]) / hs, (v[1] - hp[1]) / hs, -(v[0] - hp[0]) / hs] });
      const E = this.W.end[KINDS.indexOf(s)], R = Math.hypot(HX, HY / 2) * s; put(E, new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, 0, z + s * LONG, 1]), [x, s / 2, z + s * LONG], R, { tint, inv: v => [v[0] - x, v[1], v[2] - z - s * LONG] }); put(E, new Float32Array([-1, 0, 0, 0, 0, 1, 0, 0, 0, 0, -1, 0, x, 0, z, 1]), [x, s / 2, z], R, { tint, inv: v => [x - v[0], v[1], z - v[2]] });
      if (sea && s >= 1) { const swim = (W, M, p, r, q, tint) => { M[12] += x; M[14] += z; put(W, M, [p[0] + x, p[1], p[2] + z], r, { scale: q, tint }); }; sea.jelly(swim, [-.22 * s, .66 * s, 1.35 * s], .11 * s, t, k + 40); sea.school(swim, [0, .60 * s, .95 * s], .34 * s, .6 * s, 10, .045 * s, t, k + 41); }
    }
    items.sort((a, b) => a.W === b.W ? a.dist - b.dist : 0); const by = new Map(); for (const it of items) by.has(it.W) ? by.get(it.W).push(it) : by.set(it.W, [it]);
    return { items: [...by.values()].flat(), bend: [0, 0], at: [at[0], at[2]], shift: at[0], near: .012, far: 70, fog: [11, 38, .8, 0], shadow: [f[0] * reach * .45, reach * .2, f[2] * reach * .45, reach] };
  }
  clear(seed, p) {
    const k = roomAt(p[2]), s = sizeOf(k), z = p[2] - startOf(k), w = HOLE.w - Math.abs(p[0]), h = HOLE.h - .01 - p[1], through = Math.min(w, h), end = s * LONG; let d = Math.min(HX * s - Math.abs(p[0]), HY * s - p[1], z, end - z);
    if (z < .12 || z > end - .12) d = Math.max(d, through); if (d < 0) return d; const u = [p[0] / s, p[1] / s, z / s]; for (const b of SOLID) { const e = [0, 1, 2].map(i => Math.max(b[i] - u[i], u[i] - b[i + 3])), o = Math.hypot(...e.map(v => Math.max(0, v))); d = Math.min(d, (o || Math.max(...e)) * s); }
    const g = this.houses[Math.floor(this.hash(seed + 71, k, 4) * this.houses.length)], q = [(u[2] - HOUSE.p[2]) / HOUSE.s, (u[1] - HOUSE.p[1]) / HOUSE.s - 1.8, -(u[0] - HOUSE.p[0]) / HOUSE.s]; if (g.field && Math.max(...q.map(Math.abs)) < 2.6) d = Math.min(d, g.field.sd(q) * HOUSE.s * s); return d;
  }
  top(p) { const k = roomAt(p[2]), s = sizeOf(k), z = p[2] - startOf(k); return z < .02 || z > s * LONG - .02 ? HOLE.h - .05 : s * HY - .05; }
  pace(p) { return .5 * Math.pow(this.scale(p[2]), .5); }
  /* into the next door without having to aim at it exactly */
  lead(p, v, dt) { const k = roomAt(p[2]), z = p[2] - startOf(k), e = sizeOf(k) * LONG - z, near = Math.min(v[2] < 0 ? z : 9, v[2] > 0 ? e : 9); if (near < .5 && Math.abs(p[0]) < .3) { const a = 1 - Math.exp(-dt * 5 * Math.min(1, Math.abs(v[2]) * 6)); p[0] -= p[0] * a; if (p[1] > .19) p[1] += (.19 - p[1]) * a; } }
  /* from door to door. Where the rooms are big it goes between the legs of the great chair, and up for a look at the table */
  tour(s) {
    const at = s => { const k = roomAt(s), a = sizeOf(k), z = s - startOf(k), L = a * LONG, u = z / L, end = Math.min(z, L - z), free = smooth(.10, Math.min(.9, L * .32), end), y0 = .165; if (a < .5) return [0, mix(y0, .215, free), s]; if (a < 2) return [-.02 * free, mix(y0, .30, free), s];
      const under = Math.exp(-(((u - .316) / .10) ** 2)), over = smooth(.46, .62, u) * (1 - smooth(.72, .93, u)); return [free * a * (-.335 * under + .02 * over), mix(y0, y0 + .20 + a * (.055 * under + .30 * over), free), s]; };
    const k = Math.sqrt(this.scale(s)), p = at(s), b = at(s + .16 * k), c = at(s - .10 * k), d = [b[0] - c[0], b[1] - c[1], b[2] - c[2]], a = sizeOf(roomAt(s)), u = (s - startOf(roomAt(s))) / a / LONG, look = a > 2 ? .16 * smooth(.02, .10, u) * (1 - smooth(.12, .30, u)) - .30 * smooth(.50, .62, u) * (1 - smooth(.70, .84, u)) : 0, side = a > 2 ? .55 * smooth(.50, .60, u) * (1 - smooth(.66, .80, u)) : 0;
    return { p, yaw: Math.atan2(d[0], d[2]) + side, pitch: Math.atan2(d[1], Math.hypot(d[0], d[2])) * .7 + look, pace: Math.pow(this.scale(s), .55) };
  }
}
