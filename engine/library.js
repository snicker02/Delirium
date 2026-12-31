/* library.js — a library without end: six-sided rooms side by side and one above the other,
   each with a gallery round a shaft that goes up and down forever. The walls are full of books
   and curiosities; some of them have an arch in the middle. Whoever steps off the gallery sinks
   slowly, and can step onto any floor on the way.
   Rooms lie on a grid of hexagons, A from the middle to a wall; floors are H apart. */
import { add, mul, mad, dot, cross, clamp, mix, norm, smooth } from './vec.js?v=2.46.0';
import { Z, zone } from './build.js?v=2.46.0';
import { RUN } from './accrete.js?v=2.46.0';
import { ODDITIES, WALKERS } from './critters.js?v=2.46.0';
import { UP, I3, TAU, X, ZZ, seat, unseat, gather } from './place.js?v=2.46.0';
export const A = 1.35, H = 1.2, SLAB = .1, WELL = .60; const EDGE = A * 2 / Math.sqrt(3), OW = .34, OH = .62, TOP = H - SLAB, DEEP = .13, EYE = .25, Q3 = Math.sqrt(3) / 2;
const DIR = [0, 1, 2, 3, 4, 5].map(k => [Math.cos(k * TAU / 6), 0, Math.sin(k * TAU / 6)]), NEXT = [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]], mid = (i, j) => [2 * A * (i + j / 2), 0, 2 * A * Q3 * j];
const cellOf = (x, z) => { const j = z / (2 * A * Q3), i = x / (2 * A) - j / 2, a = Math.round(i), b = Math.round(j), c = Math.round(-i - j), da = Math.abs(a - i), db = Math.abs(b - j), dc = Math.abs(c + i + j); return da > db && da > dc ? [-b - c, b] : db > dc ? [a, -a - c] : [a, b]; };
/* the floor of one room, which is the ceiling of the one below */
function gallery(kit, seed) {
  const q = kit(seed), { R, put, who, round, pet, B, zk } = q, c = r => k => { const a = (k + .5) * TAU / 6; return [r / Q3 * Math.cos(a), r / Q3 * Math.sin(a)]; }, inn = c(WELL), mid1 = c(WELL + .10), out = c(A), sides = [0, 1, 2, 3, 4, 5];
  const ring = (p, r, y, up, z, T) => sides.forEach(k => { const v = [p(k), r(k), r(k + 1), p(k + 1)], w = up ? v.slice().reverse() : v; B.quad(...w.map(e => [e[0], y, e[1]]), z, w.map(e => [e[0] * T + .5, e[1] * T + .5])); });
  ring(mid1, out, 0, true, zone(Z.ORN, zk()), 2.6); ring(inn, mid1, 0, true, zone(Z.BAND, zk()), 6); ring(inn, out, -SLAB, false, zone(Z.ORN, zk()), 1.9);
  const lip = zone(Z.BAND, zk()); sides.forEach(k => { const a = inn(k), b = inn(k + 1); B.quad([a[0], 0, a[1]], [b[0], 0, b[1]], [b[0], -SLAB, b[1]], [a[0], -SLAB, a[1]], lip, [[0, 0], [5, 0], [5, .5], [0, .5]]); });
  /* a balustrade, with a lantern under every corner */
  const rail = c(WELL + .03); B.tube([...sides, 0, 1].map(k => [rail(k)[0], .125, rail(k)[1]]), .010, 6, zone(Z.METAL, 41), { tu: 1 });
  sides.forEach(k => { const a = rail(k), b = rail(k + 1); put('ball', [a[0], .145, a[1]], X, UP, ZZ, .024, { house: 3 }); put('rodm', [a[0], .06, a[1]], X, UP, ZZ, [.012, .06, .012]); for (let i = 1; i < 6; i++) put('rodm', [mix(a[0], b[0], i / 6), .06, mix(a[1], b[1], i / 6)], X, UP, ZZ, [.006, .06, .006], { seed: seed + 5 });
    const l = c(WELL + .16)(k); if (k % 2 === seed % 2) { put('lantern', [l[0], -SLAB - .30, l[1]], X, UP, ZZ, .085, { house: 3 }); put('rodm', [l[0], -SLAB - .10, l[1]], X, UP, ZZ, [.005, .10, .005]); }
    const d = DIR[k], m = mul(d, .5 * (WELL + .10 + A - .15)); put('medal', add(m, [0, .002, 0]), X, UP, ZZ, [.20, .02, .20], { tile: 1, seed: seed + 9 + k % 2 }); put('medal', add(m, [0, -SLAB - .002, 0]), X, [0, -1, 0], [0, 0, -1], .22, { seed: seed + 12 }); });
  /* the two corners that are ours: a column where three rooms meet */
  for (const s of [1, -1]) { const p = [0, 0, s * EDGE]; put('column', p, X, UP, ZZ, [.13, TOP / 3.96, .13], { tile: 1 }); put('ball', add(p, [0, TOP - .04, 0]), X, UP, ZZ, .15, { house: 3 }); }
  /* those who live here: some walk round, some read on the edge, some just look down */
  const r = (WELL + A) / 2 - .07, n = Math.round(TAU * r / RUN), at = i => { const a = -i / n * TAU; return [r * Math.cos(a), 0, r * Math.sin(a)]; }, path = { n, path: [at(-1), ...Array.from({ length: n + 2 }, (_, i) => at(i))] };
  for (let i = 0, m = 2 + seed % 2; i < m; i++) round('stand', path, (i + .4 * R()) / m * n, seed % 2 ? 1 : -1);
  { const k = Math.floor(R() * 6), d = DIR[k]; who('rest', mad([0, 0, 0], d, WELL + .11), mul(d, -1)); const e = DIR[(k + 3) % 6]; who('point', mad([0, 0, 0], e, WELL + .12), mul(e, -1), { wave: 1 }); }
  { const a = (Math.floor(R() * 6) + .5) * TAU / 6, p = [Math.cos(a) * 1.17, 0, Math.sin(a) * 1.17], f = norm(mul(p, -1)); put(R.pick(ODDITIES), p, cross(UP, f), UP, f, .22); const b = a + TAU / 6 * 2, s = [Math.cos(b) * 1.15, 0, Math.sin(b) * 1.15], g = norm(mul(s, -1)); put('cube', add(s, [0, .13, 0]), cross(UP, g), UP, g, [.15, .010, .10], { tile: 1 }); put('column', s, cross(UP, g), UP, g, [.05, .12 / 3.96, .05], { tile: 1 }); put(R.pick(['skull', 'gauge', 'clock', 'teapot', 'hourglass']), add(s, [0, .14, 0]), cross(UP, g), UP, g, .055); if (R.ok(.6)) { const w = [Math.cos(b + .22) * .98, 0, Math.sin(b + .22) * .98]; pet(R.pick(WALKERS), w, cross(UP, norm(w)), null, null, .8); } }
  return q.done(true);
}
/* a wall between two rooms, the same on both sides but for what stands on the shelves. The way through is along Z */
function wall(kit, seed, open) {
  const q = kit(seed), { R, put, who, B, zk } = q, W = EDGE / 2 - .10, ROW = 7, RH = (TOP - .07) / ROW, cloth = Array.from({ length: 16 }, () => zone(R.ok(.5) ? Z.ORN : R.ok(.6) ? Z.BAND : Z.PLAIN, zk())), page = zone(Z.PLAIN, zk()), board = zone(Z.BAND, zk()), backing = zone(Z.ORN, zk());
  const face = (s, x0, x1, y0, y1, z, m, T = 3) => B.quad(...(s > 0 ? [[x0, y0], [x1, y0], [x1, y1], [x0, y1]] : [[x1, y0], [x0, y0], [x0, y1], [x1, y1]]).map(v => [v[0], v[1], s * z]), m, (s > 0 ? [[x0, y0], [x1, y0], [x1, y1], [x0, y1]] : [[x1, y0], [x0, y0], [x0, y1], [x1, y1]]).map(v => [v[0] * T + .5, v[1] * T + .5]));
  const flat = (s, x0, x1, y, z0, z1, m, up) => { const v = [[x0, z0], [x0, z1], [x1, z1], [x1, z0]].map(e => [e[0], y, s * e[1]]); if ((s > 0) !== up) v.reverse(); B.quad(...v, m, [[x0 * 4, 0], [x0 * 4, .5], [x1 * 4, .5], [x1 * 4, 0]]); };
  const upright = (s, x, y0, y1, z0, z1, m, sgn) => { const v = [[y0, z0], [y1, z0], [y1, z1], [y0, z1]].map(e => [x, e[0], s * e[1]]); if (sgn * s < 0) v.reverse(); B.quad(...v, m, [[0, 0], [2, 0], [2, .5], [0, .5]]); };
  const books = (s, x0, x1, r) => {
    const y = .05 + r * RH; let x = x0 + .008; const top = y + RH - .022;
    while (x < x1 - .02) {
      if (R.ok(.030) && x < x1 - .14 && r < ROW - 1) { const w = .12, part = R.pick(['skull', 'eyeball', 'clock', 'teapot', 'hourglass', 'gauge', 'bell', 'nautilus', 'medal', 'telly', 'romanesco', 'sun']), k = part === 'medal' || part === 'sun' || part === 'gauge' || part === 'eyeball' ? .045 : .042, stand = part === 'medal' || part === 'sun' || part === 'gauge' || part === 'eyeball'; put(part, [x + w / 2, stand ? y + .055 : y, s * (DEEP - .045)], [s, 0, 0], stand ? [0, 0, s] : UP, stand ? [0, -1, 0] : [0, 0, s], k, { tile: 1 }); x += w; continue; }
      if (R.ok(.05)) { x += R.f(.02, .05); continue; }
      const w = Math.min(R.f(.016, .038), x1 - x - .004), h = (top - y) * R.f(.66, .97), d = DEEP - R.f(.012, .040), m = R.pick(cloth); if (w < .012) break;
      face(s, x, x + w - .002, y, y + h, d, m, 9); flat(s, x, x + w - .002, y + h, .02, d, page, true); upright(s, x, y, y + h, .04, d, m, -1); upright(s, x + w - .002, y, y + h, .04, d, m, 1); x += w;
    }
  };
  for (const s of [1, -1]) {
    const parts = open ? [[-W, -OW - .05], [OW + .05, W]] : [[-W, -W / 3 - .01], [-W / 3 + .01, W / 3 - .01], [W / 3 + .01, W]];
    for (const [a, b] of parts) { face(s, a, b, 0, TOP, .02, backing, 2.2); for (let r = 0; r <= ROW; r++) { const y = .05 + r * RH; flat(s, a, b, y, .02, DEEP, board, true); flat(s, a, b, y - .022, .02, DEEP, board, false); face(s, a, b, y - .022, y, DEEP, board, 4); if (r < ROW) books(s, a + .012, b - .012, r); } face(s, a, b, 0, .03, DEEP, board, 4);
      for (const x of [a, b]) put('cube', [x, TOP / 2, s * (DEEP / 2 + .012)], X, UP, ZZ, [.013, TOP / 2, DEEP / 2 + .012], { seed: seed + 21, tile: 1 }); }
    if (!open) { const x = R.f(-.45, .45), z = s * (DEEP + .09); for (const u of [1, -1]) B.tube([[x + u * .045, 0, z + s * .05], [x + u * .045, TOP - .04, s * (DEEP + .01)]], .007, 5, zone(Z.METAL, 43), { tu: 1 }); for (let i = 1; i < 15; i++) { const k = i / 15; put('rodm', [x, k * (TOP - .04), mix(z + s * .05, s * (DEEP + .01), k)], UP, X, ZZ, [.004, .045, .004], { seed: seed + 22 }); }
      if (R.ok(.6)) who('climb', [x, 0, z + s * .035], [0, 0, -s], { ladder: [x, 0, z + s * .035], y0: .3, lo: .05, hi: .55 }); }
  }
  if (open) {
    /* the arch */
    const n = 14, P = [[-OW, 0]]; for (let i = 0; i <= n; i++) { const a = Math.PI * (1 - i / n); P.push([OW * Math.cos(a), OH + OW * .86 * Math.sin(a)]); } P.push([OW, 0]); const lip = zone(Z.BAND, zk()), front = zone(Z.ORN, zk()), T = DEEP + .025, wide = OW + .05; let l = 0;
    for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], d = Math.hypot(b[0] - a[0], b[1] - a[1]); B.quad([a[0], a[1], -T], [a[0], a[1], T], [b[0], b[1], T], [b[0], b[1], -T], lip, [[l * 5, 0], [l * 5, .5], [(l + d) * 5, .5], [(l + d) * 5, 0]]); l += d;
      for (const s of [1, -1]) { const o = v => [Math.abs(v[1]) < .01 || v[1] <= OH ? Math.sign(v[0]) * wide : clamp(v[0] * 1.25, -wide, wide), v[1] <= OH ? v[1] : TOP], e = [a, b, i === 1 || i === P.length - 1 ? o(b) : o(b), o(a)], w = (s > 0 ? e.slice().reverse() : e); B.quad(...w.map(v => [v[0], v[1], s * T]), front, w.map(v => [v[0] * 2.6 + .5, v[1] * 2.6])); if (i > 1 && i < P.length - 1 && o(a)[0] === o(b)[0] && false) void 0; } }
    for (const s of [1, -1]) { for (const u of [1, -1]) { B.quad(...(s * u > 0 ? [[u * OW, OH, s * T], [u * wide, OH, s * T], [u * wide, TOP, s * T], [u * wide, TOP, s * T]] : [[u * wide, OH, s * T], [u * OW, OH, s * T], [u * wide, TOP, s * T], [u * wide, TOP, s * T]]), front, [[0, 0], [.1, 0], [.1, 1], [.1, 1]]); put('column', [u * (OW + .025), 0, s * (T + .03)], X, UP, ZZ, [.030, OH / 3.96, .030], { tile: 1, seed: seed + 30 }); put('ball', [u * (OW + .025), OH + .02, s * (T + .03)], X, UP, ZZ, .035, { house: 3 }); }
      B.tube(P.slice(1, -1).map(v => [v[0] * 1.04, v[1] + .012, s * (T + .004)]), .016, 6, zone(Z.METAL, 44), { tu: 1 }); put(seed % 2 ? 'eyeball' : 'clock', [0, seed % 2 ? 1.0 : .955, s * (T + .012)], [s, 0, 0], seed % 2 ? [0, 0, s] : UP, seed % 2 ? [0, -1, 0] : [0, 0, s], seed % 2 ? .055 : .06, { tile: 1 }); }
  }
  return q.done(true);
}
export class Library {
  constructor(hash) { this.hash = hash; this.legs = null; }
  parts(kit) { return { floor: [1, 2, 3].map(i => gallery(kit, 720 + i)), wall: [wall(kit, 731, false), wall(kit, 732, false)], arch: [wall(kit, 741, true), wall(kit, 742, true)] }; }
  /* the wall on side k of a room. The one opposite belongs to the neighbour */
  side(i, j, k) { return k < 3 ? [i, j, k] : [i + NEXT[k][0], j + NEXT[k][1], k - 3]; }
  opened(seed, i, j, l, k) { const [a, b, c] = this.side(i, j, k); return c === 0 || this.hash(seed + 401 + c * 13 + l * 59, a, b) < .42; }
  scene(o) {
    const { seed, at, eye, sea, t } = o, g = gather(o, o.lean ? 2.2 : 4.5), [ci, cj] = cellOf(at[0], at[2]), l0 = Math.floor(at[1] / H), done = new Set(), many = [o.lean ? 4 : 8, o.lean ? 1 : 2, o.lean ? 0 : 1, 0], n = o.lean ? 2 : 3;
    for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) { const ring = Math.max(Math.abs(i), Math.abs(j), Math.abs(i + j)); if (ring > n) continue; const a = ci + i, b = cj + j, c = mid(a, b), p0 = [c[0] - at[0], 0, c[2] - at[2]];
      for (let l = l0 - many[ring]; l <= l0 + many[ring] + 1; l++) {
        const p = [p0[0], l * H, p0[2]], h = this.hash(seed + 3 + l * 71, a, b), r = Math.floor(h * 6), M = [DIR[r], UP, cross(DIR[r], UP)]; g.put(this.W.floor[Math.floor(this.hash(seed + 5 + l * 73, b, a) * 3)], seat(M, p), p, 1.6, { tint: 3 + Math.floor(h * 997), inv: unseat(M, p) }); if (l > l0 + many[ring]) continue;
        for (let k = 0; k < 6; k++) { const [x, y, d] = this.side(a, b, k), key = x + '|' + y + '|' + d + '|' + l; if (done.has(key)) continue; done.add(key); const u = this.hash(seed + 7 + l * 79 + d, x, y), Zv = DIR[d], N = u < .5 ? Zv : mul(Zv, -1), q = add(p, mul(DIR[k], A)), M = [cross(UP, N), UP, N]; g.put(this.W[this.opened(seed, a, b, l, k) ? 'arch' : 'wall'][Math.floor(u * 4) % 2], seat(M, q), add(q, [0, H / 2, 0]), .98, { tint: 3 + Math.floor(u * 991), inv: unseat(M, q) }); }
        if (sea && ring < 2 && Math.abs(l - l0) < 3) sea.jelly((W, M, q, r, s, tint) => { M[12] += p[0]; M[13] += p[1]; M[14] += p[2]; g.put(W, M, add(q, p), r, { scale: s, tint }); }, [.36 * Math.cos(h * 50), .3 + .5 * h, .36 * Math.sin(h * 50)], .22, t, Math.floor(h * 90));
      } }
    return { items: g.list(), bend: [0, 0], at: [at[0], at[2]], near: .025, far: 30, fog: [3.4, 7.6, .90, 0], shadow: [0, at[1], 0, 3.2] };
  }
  /* which way out of the middle, how far, and what is there */
  clear(seed, p) {
    const [i, j] = cellOf(p[0], p[2]), c = mid(i, j), x = p[0] - c[0], z = p[2] - c[2], l = Math.floor(p[1] / H), y = p[1] - l * H, hs = DIR.map(d => d[0] * x + d[2] * z), h = Math.max(...hs); let d = Math.max(Math.min(y, TOP - y), WELL - h);
    for (let k = 0; k < 6; k++) { if (hs[k] < 0) continue; let e = A - .16 - hs[k]; if (e < .6 && this.opened(seed, i, j, l, k)) { const w = Math.abs(DIR[k][0] * z - DIR[k][2] * x); e = Math.max(e, Math.min(OW - w, OH + OW * .86 * Math.sqrt(Math.max(0, 1 - (w / OW) ** 2)) - y)); } d = Math.min(d, e); } return d;
  }
  top() { return 1e6; } get low() { return -1e6; } pace() { return .5; }
  mode(T, how) { if (how === 'walk') { const l = Math.floor(T.p[1] / H); T.p[1] = l * H + EYE; if (this.clear(this.seed0 || 1, T.p) < .05) { const [i, j] = cellOf(T.p[0], T.p[2]), c = mid(i, j); T.p[0] = c[0] + .8; T.p[2] = c[2]; } } }
  /* on foot: over the shaft one sinks like a feather, and steps onto whichever floor is at hand. In a game nobody leaves the floor (T.flat) */
  walk(T, dt, speed, seed) {
    this.seed0 = seed; const w = T.wish(true), f = [Math.sin(T.yaw), 0, Math.cos(T.yaw)], s = [-f[2], 0, f[0]], top = .55 * speed * w.run, k = 1 - Math.exp(-dt * 6); for (const i of [0, 2]) T.v[i] += ((f[i] * w.on + s[i] * w.side) * top - T.v[i]) * k;
    const p = T.p, into = () => { const [i, j] = cellOf(p[0], p[2]), c = mid(i, j), hs = DIR.map(d => d[0] * (p[0] - c[0]) + d[2] * (p[2] - c[2])), h = Math.max(...hs); return { h, d: DIR[hs.indexOf(h)] }; }, n = Math.max(1, Math.ceil(Math.hypot(T.v[0], T.v[2]) * dt / .04)); let over = into().h < WELL - .03;
    for (let m = 0; m < n; m++) { for (const i of [0, 2]) p[i] += T.v[i] * dt / n; let e = into(); if (T.flat != null && !over && e.h < WELL + .02) { const o = WELL + .02 - e.h; p[0] += e.d[0] * o; p[2] += e.d[2] * o; T.held = true; e = into(); } const y = p[1] - Math.floor(p[1] / H) * H, now = e.h < WELL - .03; if (over && !now && (y < .10 || y > .62)) { const o = e.h - (WELL - .035); p[0] -= e.d[0] * o; p[2] -= e.d[2] * o; } else { over = now; if (!now) { const flat = [p[0], Math.floor(p[1] / H) * H + EYE, p[2]], d = this.clear(seed, flat); if (d < .07) { const a = .03, G = (x, z) => this.clear(seed, [p[0] + x, flat[1], p[2] + z]), g = norm([G(a, 0) - G(-a, 0), 0, G(0, a) - G(0, -a)]); p[0] += g[0] * (.07 - d); p[2] += g[2] * (.07 - d); } } } }
    const sp = Math.hypot(T.v[0], T.v[2]); T.v[1] += ((over ? -.34 : 0) - T.v[1]) * (1 - Math.exp(-dt * 2.2)); if (over) p[1] += T.v[1] * dt; else { T.v[1] = 0; T.bob += sp * dt * 14; const y = Math.floor(p[1] / H) * H + EYE + Math.sin(T.bob) * .006 * Math.min(1, sp * 3); p[1] += (y - p[1]) * (1 - Math.exp(-dt * 7)); }
    T.bank *= Math.exp(-dt * 4); T.ly = T.lp = T.lift = 0; return over || w.on || w.side || sp > .002 || T.keys.size > 0 || Math.abs(p[1] - Math.floor(p[1] / H) * H - EYE) > .01;
  }
  /* down a shaft for a few floors, out through an arch, over to the next shaft. leg by leg, from arch to arch */
  leg(seed, s) {
    if (this.key !== seed || !this.legs) { this.key = seed; this.legs = [{ s: 0, i: 0, j: 0, l: 0, from: 3, ...this.plan(seed, 0, 0, 0, 3, 0) }]; }
    const L = this.legs; while (L.at(-1).s + L.at(-1).len <= s) { const a = L.at(-1), i = a.i + NEXT[a.to][0], j = a.j + NEXT[a.to][1], from = (a.to + 3) % 6; L.push({ s: a.s + a.len, i, j, l: a.l - a.drop, from, ...this.plan(seed, i, j, a.l - a.drop, from, L.length) }); }
    let a = 0, b = L.length; while (b - a > 1) { const m = a + b >> 1; L[m].s <= s ? a = m : b = m; } return L[a];
  }
  plan(seed, i, j, l, from, n) { const h = k => this.hash(seed + 900 + k, i + n * 7, j); const drop = 3 + Math.floor(h(1) * 3); let to = Math.floor(h(2) * 6); for (let q = 0; q < 6; q++, to = (to + 1) % 6) if (to !== from && this.opened(seed, i, j, l - drop, to)) break; return { drop, to, len: 2 * (A - BEND) + Math.PI * BEND + drop * H - 2 * BEND }; }
  spot(seed, s) {
    const g = this.leg(seed, s), c = mid(g.i, g.j), a = DIR[g.from], b = DIR[g.to], y = g.l * H + FLY; let t = s - g.s, p; const r = BEND, q = Math.PI / 2 * r, f = g.drop * H - 2 * r, e = A - r;
    if (t < e) p = [a, A - t, 0]; else if ((t -= e) < q) p = [a, r - r * Math.sin(t / r), -(r - r * Math.cos(t / r))]; else if ((t -= q) < f) p = [a, 0, -r - t]; else if ((t -= f) < q) p = [b, r - r * Math.cos(t / r), -r - f - r * Math.sin(t / r)]; else p = [b, r + t - q, -g.drop * H];
    return { g, p: [c[0] + p[0][0] * p[1], y + p[2], c[2] + p[0][2] * p[1]] };
  }
  tour(s, seed) {
    s = Math.max(0, s) + A; const { g, p } = this.spot(seed, s), t = s - g.s, a = DIR[g.from], b = DIR[g.to], h1 = Math.atan2(-a[0], -a[2]), d = Math.atan2(b[0], b[2]) - h1, turn = Math.atan2(Math.sin(d), Math.cos(d)), k = smooth(A, g.len - A * .75, t), down = smooth(A * .35, A + 1.0, t) * (1 - smooth(g.len - A * 1.6, g.len - A * .5, t));
    return { p, yaw: h1 + turn * k, pitch: -.92 * down, pace: 1 - .18 * down };
  }
}
const BEND = .45, FLY = .44;
