/* nave.js — a cathedral with no end. Its windows are kaleidoscopes: the drawing makes their
   pattern (render.js, glass) and lets the sun carry it onto the floor, the pillars and the people.
   Bays lie BAY apart along z, a window in the middle of each; every ROW bays a screen with a rose
   window crosses the nave. The sizes of the windows are written down here and in the shader. */
import { add, mul, mad, cross, clamp, mix, norm, smooth } from './vec.js?v=2.49.0';
import { Z, zone } from './build.js?v=2.49.0';
import { RUN } from './accrete.js?v=2.49.0';
import { ODDITIES } from './critters.js?v=2.49.0';
import { UP, X, ZZ, TAU, seat, unseat, gather, heading } from './place.js?v=2.49.0';
export const BAY = 4, ROW = 5; const PX = 2.1, WX = 3.9, SPRING = 6.2, CROWN = 8.55, GLASS = zone(11, 0), G = { w: 1.15, sill: 1.0, up: 3.9, k: 1.6 }, ROSE = { y: 5.6, r: 1.35 }, DOOR = { w: 1.35, up: 2.3 };
/* a pointed arch: half as wide as this at height h above the spring line */
const ogive = (w, h, k = 1.6) => { const R = w * k; return Math.max(0, Math.sqrt(Math.max(0, R * R - h * h)) - (R - w)); }, rise = (w, k = 1.6) => w * Math.sqrt(k * k - (k - 1) * (k - 1));
const arch = (w, up, n = 9, k = 1.6) => Array.from({ length: n + 1 }, (_, i) => { const h = rise(w, k) * Math.sin(i / n * Math.PI / 2); return [up + h, i === n ? 0 : ogive(w, h, k)]; });
function bay(kit, seed) {
  const q = kit(seed), { R, put, who } = q, shell = kit(seed + 40), { B, zk } = shell, H = BAY / 2, c5 = [[.5, .5], [.5, .5], [.5, .5], [.5, .5]];
  /* a panel in the plane x = c, seen from the side s; a is along z */
  const pan = (c, s, a0, a1, y0, y1, m, T, b0 = a0, b1 = a1) => { const v = [[a0, y0], [a1, y0], [b1, y1], [b0, y1]]; if (s > 0) v.reverse(); B.quad(...v.map(p => [c, p[1], p[0]]), m, v.map(p => [p[0] * T + .5, p[1] * T])); };
  const flat = (x0, x1, z0, z1, y, m, T, up = true) => { const v = [[x0, z0], [x0, z1], [x1, z1], [x1, z0]]; if (!up) v.reverse(); B.quad(...v.map(p => [p[0], y, p[1]]), m, v.map(p => [p[0] * T + .5, p[1] * T + .5])); };
  /* the floor: a carpet of tiles, two borders, and one great medallion */
  flat(-1.55, 1.55, -H, H, 0, zone(Z.ORN, zk()), 1.25); for (const s of [1, -1]) { flat(...[s * 1.55, s * 1.80].sort((a, b) => a - b), -H, H, 0, zone(Z.BAND, 60), 4); flat(...[s * 1.80, s * WX].sort((a, b) => a - b), -H, H, 0, zone(Z.ORN, 61), 1.5); } put('medal', [0, .003, 0], X, UP, ZZ, [1.25, .012, 1.25], { tile: 1 });
  for (const s of [1, -1]) {
    /* the outer wall, its window and the splay round it */
    const m = zone(Z.ORN, zk()), low = zone(Z.BAND, zk()), prof = [[G.sill, G.w], ...arch(G.w, G.up, 10)], out = s * (WX + .20); pan(s * WX, -s, -H, H, 0, G.sill - .14, zone(Z.ORN, 62), 2); pan(s * WX, -s, -H, H, G.sill - .14, G.sill, low, 5);
    for (let i = 0; i + 1 < prof.length; i++) { const [y0, a] = prof[i], [y1, b] = prof[i + 1]; pan(s * WX, -s, a, H, y0, y1, m, 1.5, b, H); pan(s * WX, -s, -H, -a, y0, y1, m, 1.5, -H, -b); pan(out, -s, -a, a, y0, y1, GLASS, 1, -b, b); for (const u of [1, -1]) { const v = [[s * WX, y0, u * a], [out, y0, u * a], [out, y1, u * b], [s * WX, y1, u * b]]; if (u * s > 0) v.reverse(); B.quad(...v, low, [[0, y0 * 3], [.5, y0 * 3], [.5, y1 * 3], [0, y1 * 3]]); } }
    const topY = prof.at(-1)[0]; pan(s * WX, -s, -H, H, topY, SPRING, m, 1.5); flat(...[s * WX, out].sort((a, b) => a - b), -G.w, G.w, G.sill, zone(Z.BAND, 63), 4); const line = [...prof.map(p => [s * (WX - .01), p[0], p[1]]), ...prof.slice(0, -1).reverse().map(p => [s * (WX - .01), p[0], -p[1]])]; B.tube(line, .045, 6, zone(Z.METAL, 5), { tu: 1 });
    for (const a of [-G.w / 3, G.w / 3]) { const h = G.up + rise(G.w) * .80 - G.sill; put('rodm', [s * (WX + .12), G.sill + h / 2, a], X, UP, ZZ, [.022, h / 2, .022]); }
    flat(...[s * PX, s * WX].sort((a, b) => a - b), -H, H, SPRING, zone(Z.ORN, 64), 1.6, false);
    /* the arcade: two faces, and the underside of the arch */
    const aw = H - .26, A = [...arch(aw, 3.7, 10, 1.05)], sp = zone(Z.ORN, zk()), edge = zone(Z.BAND, zk()); for (const f of [1, -1]) { const x = s * PX + f * .11; for (let i = 0; i + 1 < A.length; i++) { const [y0, a] = A[i], [y1, b] = A[i + 1]; pan(x, f, a, H, y0, y1, sp, 1.8, b, H); pan(x, f, -H, -a, y0, y1, sp, 1.8, -H, -b); if (f > 0) for (const u of [1, -1]) { const v = [[s * PX - .11, y0, u * a], [s * PX + .11, y0, u * a], [s * PX + .11, y1, u * b], [s * PX - .11, y1, u * b]]; if (u > 0) v.reverse(); B.quad(...v, edge, [[0, i], [.5, i], [.5, i + 1], [0, i + 1]].map(w => [w[1], w[0]])); } } pan(x, f, -H, H, A.at(-1)[0], SPRING, sp, 1.8); }
    /* the pillar at the end of the bay */
    const P0 = [s * PX, 0, -H]; put('cube', add(P0, [0, .09, 0]), X, UP, ZZ, [.36, .09, .36], { tile: 1 }); put('column', add(P0, [0, .18, 0]), X, UP, ZZ, [.21, 3.5 / 3.96, .21], { tile: 2 }); for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) put('rodm', add(P0, [a * .20, 1.9, b * .20]), X, UP, ZZ, [.040, 1.75, .040], { seed: seed + 4 }); put('flange', add(P0, [0, 3.60, 0]), X, UP, ZZ, .36, { tile: 1 }); put('cube', add(P0, [0, 3.79, 0]), X, UP, ZZ, [.32, .09, .32], { tile: 1 });
    put(seed % 2 ? 'skull' : 'eyeball', add(P0, [-s * .30, 4.18, 0]), seed % 2 ? [0, 0, s] : ZZ, seed % 2 ? UP : [-s, 0, 0], seed % 2 ? [-s, 0, 0] : [0, s, 0], seed % 2 ? .26 : .22, { tile: 1 }); put('rodm', add(P0, [-s * .10, 5.1, 0]), X, UP, ZZ, [.05, 1.12, .05]);
    /* candles by every pillar, and somebody looking up at the glass */
    put('lantern', [s * 1.62, .62, -H + .34], X, UP, ZZ, .13, { house: 3 }); put('rodm', [s * 1.62, .28, -H + .34], X, UP, ZZ, [.012, .30, .012]); who('point', [s * 2.9, 0, .5 * s], [s, 0, 0], { wave: 1 }); who('stand', [s * 3.1, 0, -.7], [s, 0, 0], { idle: 1 });
    /* the vault: half of it on each side */
    const V = u => [s * PX * (1 - u), SPRING + (CROWN - SPRING) * (.82 * (1 - (1 - u) * (1 - u)) + .18 * u)], n = 10, vault = zone(Z.ORN, zk()); for (let i = 0; i < n; i++) { const a = V(i / n), b = V((i + 1) / n), v = [[a[0], a[1], -H], [a[0], a[1], H], [b[0], b[1], H], [b[0], b[1], -H]]; if (s < 0) v.reverse(); B.quad(...v, vault, v.map(p => { return [p[2] * 1.5 + .5, (p[0] === a[0] ? i : i + 1) / n * 4]; })); }
    const rib = f => Array.from({ length: 13 }, (_, i) => { const u = i / 12, p = V(u); return [p[0] * .985, p[1] - .03, f(u)]; }); B.tube(rib(() => -H), .085, 7, zone(Z.METAL, 8), { tu: 1 }); B.tube(rib(u => -H + H * u), .05, 6, zone(Z.METAL, 9), { tu: 1 }); B.tube(rib(u => H - H * u), .05, 6, zone(Z.METAL, 9), { tu: 1 });
  }
  /* a wheel of lights */
  put('ball', [0, CROWN - .28, 0], X, UP, ZZ, .16, { house: 3 }); put('rodm', [0, 6.6, 0], X, UP, ZZ, [.014, 1.7, .014]); put('sun', [0, 4.9, 0], X, [0, -1, 0], [0, 0, -1], .62, { spin: .12, tile: 1 }); put('flange', [0, 4.9, 0], X, UP, ZZ, .30); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; put('lantern', [Math.cos(a) * .62, 4.66, Math.sin(a) * .62], X, UP, ZZ, .10, { house: 3 }); }
  /* people: processions up and down the middle, rows of listeners, or something to marvel at */
  const path = Array.from({ length: Math.floor((BAY - .3) / RUN) }, (_, i) => [0, 0, -H + .15 + i * RUN]), side = path.map(() => X); for (const [w, n] of [[.45, 2], [1.35, 3]]) for (let i = 0; i < n; i++) { const at = Math.floor((i + .4 + .2 * R()) / n * path.length); who('stand', path[at], [0, 0, i % 2 ? 1 : -1], { path, side, hw: w, at, dir: i % 2 ? 1 : -1 }); }
  if (seed % 3 === 0) for (const s of [1, -1]) for (let i = 0; i < 5; i++) { const z = -1.3 + i * .6; put('cube', [s * .98, .07, z], X, UP, ZZ, [.40, .012, .07], { tile: 1, seed: seed + 6 }); put('cube', [s * .98, .13, z - .075], X, UP, ZZ, [.40, .13, .010], { tile: 1, seed: seed + 7 }); for (let k = 0; k < 4; k++) if (R.ok(.62)) who('sit', [s * .98 + (k - 1.5) * .19, .082, z + .054], [0, 0, 1]); }
  if (seed % 3 === 1) for (const s of [1, -1]) { put('column', [s * 1.12, 0, .4], X, UP, ZZ, [.17, .55 / 3.96, .17], { tile: 1 }); put(R.pick(ODDITIES), [s * 1.12, .55, .4], [0, 0, -s], UP, [-s, 0, 0], .34); for (let k = 0; k < 4; k++) { const a = k / 4 * TAU + .5; who('stand', [s * 1.12 + Math.cos(a) * .36, 0, .4 + Math.sin(a) * .36], [-Math.cos(a), 0, -Math.sin(a)]); } }
  if (seed % 3 === 2) for (const s of [1, -1]) { const N = 9; for (let i = 0; i < N; i++) { const h = .5 + .8 * Math.sin((i + .5) / N * Math.PI); put('rodm', [s * 1.28, .25 + h / 2, -.95 + i * .235], X, UP, ZZ, [.075, h / 2, .075], { seed: seed + 9 }); put('finial', [s * 1.28, .25 + h, -.95 + i * .235], X, UP, ZZ, .10, { tile: 1 }); } put('cube', [s * 1.28, .13, 0], X, UP, ZZ, [.13, .13, 1.2], { tile: 2 }); who('point', [s * .98, 0, 0], [s, 0, 0], { wave: 1 }); }
  return [shell.done(true), q.done(true)];
}
/* the wall across the nave: a pointed door, and the rose above it */
function screen(kit, seed) {
  const q = kit(seed), { put, who, B, zk } = q, D = .16;
  for (const s of [1, -1]) {
    const m = zone(Z.ORN, zk()), z = s * D, f = (v, m, T) => { const w = s > 0 ? v : v.slice().reverse(); B.quad(...w.map(p => [p[0], p[1], z]), m, w.map(p => [p[0] * T + .5, p[1] * T])); }, A = [[0, DOOR.w], ...arch(DOOR.w, DOOR.up - .4, 10, 1.05)], y1 = A.at(-1)[0];
    for (let i = 0; i + 1 < A.length; i++) { const [a, w] = A[i], [b, v] = A[i + 1]; f([[w, a], [PX, a], [PX, b], [v, b]], m, 1.6); f([[-PX, a], [-w, a], [-v, b], [-PX, b]], m, 1.6); if (s > 0) for (const u of [1, -1]) { const q = [[u * w, a, -D], [u * w, a, D], [u * v, b, D], [u * v, b, -D]]; if (u > 0) q.reverse(); B.quad(...q, zone(Z.BAND, 66), [[a * 3, 0], [a * 3, .5], [b * 3, .5], [b * 3, 0]]); } }
    const y0 = ROSE.y - 1.55, y2 = ROSE.y + 1.55, m2 = zone(Z.ORN, zk()), n = 40; f([[-PX, y1], [PX, y1], [PX, y0], [-PX, y0]], m, 1.6); f([[-PX, y2], [PX, y2], [PX, CROWN], [-PX, CROWN]], m, 1.6);
    const ed = a => { const c = Math.cos(a), d = Math.sin(a), k = Math.min(PX / Math.max(1e-6, Math.abs(c)), 1.55 / Math.max(1e-6, Math.abs(d))); return [c * k, ROSE.y + d * k]; }, ci = a => [Math.cos(a) * ROSE.r, ROSE.y + Math.sin(a) * ROSE.r], c0 = Math.atan2(1.55, PX), S = [...Array.from({ length: n }, (_, i) => i / n * TAU), c0, Math.PI - c0, Math.PI + c0, TAU - c0].sort((a, b) => a - b); S.push(TAU);
    for (let i = 0; i + 1 < S.length; i++) { const a = S[i], b = S[i + 1]; if (b - a < 1e-6) continue; f([ci(a), ed(a), ed(b), ci(b)], m2, 1.6); const p = ci(a), r = ci(b), w = [[0, ROSE.y], p, r, r]; { const v = s > 0 ? w : [w[0], w[2], w[1], w[1]]; B.quad(...v.map(e => [e[0], e[1], s * .02]), GLASS, [[0, 0], [0, 0], [0, 0], [0, 0]]); } B.quad(...(s > 0 ? [[p[0], p[1], .02], [r[0], r[1], .02], [r[0], r[1], D], [p[0], p[1], D]].reverse() : [[p[0], p[1], -.02], [r[0], r[1], -.02], [r[0], r[1], -D], [p[0], p[1], -D]]), zone(Z.BAND, 67), [[a * 4, 0], [b * 4, 0], [b * 4, .5], [a * 4, .5]]); }
    B.tube(Array.from({ length: 40 }, (_, i) => [...ci(i / 40 * TAU), s * (D + .01)]), .06, 6, zone(Z.METAL, 6), { tu: 1, closed: true }); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, c = Math.cos(a), d = Math.sin(a); put('rodm', [c * ROSE.r / 2, ROSE.y + d * ROSE.r / 2, s * .05], [d, -c, 0], [c, d, 0], ZZ, [.020, ROSE.r / 2, .020], { seed: seed + 3 }); put('ball', [c * 1.46, ROSE.y + d * 1.46, z], X, UP, ZZ, .06, { house: 3 }); } put('medal', [0, ROSE.y, s * .06], X, [0, 0, s], cross(X, [0, 0, s]), .16, { tile: 1 });
    const L = [...A.map(p => [p[1], p[0], s * (D + .01)]), ...A.slice(0, -1).reverse().map(p => [-p[1], p[0], s * (D + .01)])]; B.tube(L, .06, 6, zone(Z.METAL, 7), { tu: 1 }); for (const x of [-1.72, 1.72]) { put('column', [x, 0, s * (D + .12)], X, UP, ZZ, [.10, 2.1 / 3.96, .10], { tile: 1 }); who('stand', [x, 2.1, s * (D + .13)], [0, 0, s], { idle: 1 }); }
  }
  return q.done(true);
}
export class Nave {
  constructor(hash) { this.hash = hash; }
  parts(kit) { const b = [840, 841, 842].map(i => bay(kit, i)); return { shell: b.map(x => x[0]), bay: b.map(x => x[1]), screen: screen(kit, 851) }; }
  scene(o) {
    const { seed, at, eye, sea, t } = o, g = gather(o, 6), m0 = Math.round(at[2] / BAY), n = o.lean ? 5 : 7, I = [X, UP, ZZ];
    for (let m = m0 - n; m <= m0 + n; m++) { const p = [-at[0], 0, m * BAY - at[2]], h = this.hash(seed + 21, m, 2), dz = Math.max(.03, Math.hypot(Math.max(0, Math.abs(p[2]) - BAY / 2))), tint = 3 + Math.floor(this.hash(seed + 22, 0, 0) * 990); const k = (((m + Math.floor(h * 2)) % 3) + 3) % 3, x = { dist: dz, tint, inv: unseat(I, p) }; g.put(this.W.shell[k], seat(I, p), add(p, [0, 4, 0]), 6.2, { ...x, sun: false }); g.put(this.W.bay[k], seat(I, p), add(p, [0, 4, 0]), 5.4, x);          // the walls let the light in
      if (((m % ROW) + ROW) % ROW === 0) { const q = add(p, [0, 0, -BAY / 2]); g.put(this.W.screen, seat(I, q), add(q, [0, 4.2, 0]), 4.9, { dist: Math.max(.03, Math.abs(q[2]) - .3), tint: tint + 9, inv: unseat(I, q) }); }
      if (sea) for (const u of [-1, 1]) sea.jelly((W, M, v, r, k, c) => { M[12] += p[0]; M[14] += p[2]; g.put(W, M, add(v, p), r, { scale: k, tint: c }); }, [u * (1 + h), 1.6 + 2 * h, u * 1.1], .55, t, Math.floor(h * 90) + u); }
    return { items: g.list(), bend: [0, 0], at: [at[0], at[2]], near: .04, far: 60, fog: [11, 27, .80, 0], shadow: [-.6, 1.6, 0, 6.2], nave: 1, light: [-.64, .66, .30] };
  }
  clear(seed, p) {
    const x = Math.abs(p[0]), y = p[1], z = p[2], m = Math.round(z / BAY - .5) + .5; let d = Math.min(WX - .06 - x, Math.hypot(x - PX, z - m * BAY) - .37); d = Math.min(d, 6.1 - y);
    if (y > 3.6) d = Math.min(d, Math.max(Math.abs(x - PX) - .14, ogive(BAY / 2 - .26, Math.max(0, y - 3.7), 1.05) - Math.abs(z - (m - .5) * BAY), ogive(BAY / 2 - .26, Math.max(0, y - 3.7), 1.05) - Math.abs(z - (m + .5) * BAY)));
    const k = Math.round((z / BAY + .5) / ROW) * ROW - .5, dz = Math.abs(z - k * BAY); if (x < PX + .4) d = Math.min(d, Math.max(dz - .20, x - PX, ogive(DOOR.w, Math.max(0, y - DOOR.up + .4), 1.05) - x)); return d;
  }
  top() { return 6; } get eye() { return .24; } pace() { return .9; }
  spot(s) { const L = ROW * BAY, a = (s + BAY / 2) / L * TAU; return [.95 * Math.sin(a) , 1.95 - .95 * Math.cos(a) - .18 * Math.cos(2 * a), s]; }
  tour(s, seed) { const at = u => ({ p: this.spot(u) }), a = (s + BAY / 2) / (ROW * BAY) * TAU, e = heading(at, s, .3, 1.2); return { p: this.spot(s), yaw: e.yaw + .42 * Math.sin(2 * a), pitch: e.pitch * .6 + .10 + .10 * Math.sin(a) * Math.sin(a), bank: 0, pace: 1.5 }; }
}
