/* works.js — inside the machine: a clockwork without end, seen by somebody the size of a thumb.
   A catwalk runs down the middle, along z. On both sides stand trains of wheels whose teeth really
   mesh, from one length into the next; between them come gates of ring gears, stamps, pendulums and
   a balance wheel. Everything that turns does so in the drawing; what goes to and fro is placed anew. */
import { add, mul, mad, cross, clamp, mix, norm, smooth } from './vec.js?v=2.42.1';
import { Builder, Z, zone } from './build.js?v=2.42.1';
import { RUN } from './accrete.js?v=2.42.1';
import { ODDITIES } from './critters.js?v=2.42.1';
import { UP, X, ZZ, TAU, seat, unseat, gather, heading } from './place.js?v=2.42.1';
/* one module of .16, so a wheel of n teeth has the radius .08 n. A 24 and a 16 at this angle mesh on both sides at once */
const MOD = .08, REACH = 40 * MOD, LEAN = Math.PI / 8; export const LONG = 2 * REACH * Math.cos(LEAN); const RISE = REACH * Math.sin(LEAN), W = .32, HALF = .42, SIDE = 1.30, GATE = .72, HOLE = .80, STAMP = 1.22, SWING = 1.02, BAL = 1.80;
const KINDS = ['train', 'gate', 'stamps', 'pendulums', 'balance'], HIGH = { train: 1.15, gate: GATE, stamps: .56, pendulums: .50, balance: .72 }, MARKS = { stamps: [.2, .5, .8], pendulums: [.14, .38, .62, .86] };
/* a wheel in the plane y = 0, pitch radius 1, a tooth at +x, half as thick as it is told */
export function cog(teeth, spokes, bore = 0) {
  const b = new Builder(), m = 2 / teeth, tip = 1 + m * .82, root = 1 - m * .95, rim = bore || root * .80, N = teeth * 6, w = [-.27, -.14, .14, .27, .36, .64], s = [root, tip, tip, root, root, root], P = [], O = zone(Z.BAND, 1), F = zone(Z.METAL, 2), at = (p, y) => [p[0], y, p[1]];
  s[0] = s[3] = mix(root, tip, .45); s[4] = s[5] = root; for (let i = 0; i < N; i++) { const k = i % 6, a = (Math.floor(i / 6) + w[k]) / teeth * TAU; P.push([Math.cos(a) * s[k], Math.sin(a) * s[k], a]); }
  const to = (p, r) => { const a = p[2]; return [Math.cos(a) * r, Math.sin(a) * r]; }, c5 = [[.5, .5], [.5, .5], [.5, .5], [.5, .5]], turns = Math.max(8, Math.round(teeth / 2));
  for (let i = 0; i < N; i++) { const p = P[i], q = P[(i + 1) % N], a = to(p, rim), c = to(q, rim), d = to(p, root * .985), e = to(q, root * .985), u = i / N * turns, v = (i + 1) / N * turns;
    for (const y of [1, -1]) { const o = L => y > 0 ? L : L.slice().reverse(); b.quad(...o([at(a, y), at(c, y), at(e, y), at(d, y)]), O, o([[u, 0], [v, 0], [v, 1], [u, 1]])); b.quad(...o([at(d, y), at(e, y), at(q, y), at(p, y)]), F, c5); }
    b.quad(at(q, -1), at(p, -1), at(p, 1), at(q, 1), F, c5); b.quad(at(a, -1), at(c, -1), at(c, 1), at(a, 1), zone(Z.BAND, 3), [[u, 0], [v, 0], [v, .5], [u, .5]]); }
  if (!bore) { for (let i = 0; i < spokes; i++) { const L = [], a0 = i / spokes * TAU; for (let k = 0; k <= 6; k++) { const r = mix(.10, rim + .01, k / 6), a = a0 + .5 * (k / 6) * (k / 6); L.push([Math.cos(a) * r, Math.sin(a) * r, a]); } for (let k = 0; k < 6; k++) { const p = L[k], q = L[k + 1], d = norm([q[0] - p[0], 0, q[1] - p[1]]), n = [-d[2], 0, d[0]], h = i => mix(.085, .055, i / 6), A = [p[0], 0, p[1]], B = [q[0], 0, q[1]], a = mad(A, n, h(k)), a2 = mad(A, n, -h(k)), c = mad(B, n, h(k + 1)), c2 = mad(B, n, -h(k + 1)), y = (v, t) => [v[0], t * .7, v[2]], t0 = k * .5, t1 = t0 + .5, z = zone(Z.BAND, 4);
      b.quad(y(a2, 1), y(a, 1), y(c, 1), y(c2, 1), z, [[t0, 0], [t0, 1], [t1, 1], [t1, 0]]); b.quad(y(a, -1), y(a2, -1), y(c2, -1), y(c, -1), z, [[t0, 1], [t0, 0], [t1, 0], [t1, 1]]); b.quad(y(a, -1), y(c, -1), y(c, 1), y(a, 1), F, c5); b.quad(y(c2, -1), y(a2, -1), y(a2, 1), y(c2, 1), F, c5); } }
    for (const y of [1, -1]) b.lathe([[.24, .4], [.24, 1.15], [.20, 1.3, F], [.19, 1.3, zone(Z.MEDAL, 5)], [0, 1.3]], 24, F, { Y: [0, y, 0], X: [1, 0, 0] }); }
  return b.done();
}
function base(kit, seed) {
  const q = kit(seed), { R, put, who, pet, B, zk } = q, L = LONG, th = .11, on = (part, x, y, z, r, h, spin, up) => put(part, [x, y, z], up || UP, X, cross(up || UP, X), [r, h, r], { spin, tile: 2, seed: undefined });
  const strip = (x0, x1, y, z, T, up = true) => { const v = [[x0, y, 0], [x0, y, L], [x1, y, L], [x1, y, 0]], n = Math.round(L * T), uv = [[0, 0], [n, 0], [n, 1], [0, 1]]; if (!up) { v.reverse(); uv.reverse(); } B.quad(...v, z, uv); };
  /* the catwalk */
  strip(-.30, .30, 0, zone(Z.ORN, zk()), 1.7); for (const s of [1, -1]) { strip(s > 0 ? .30 : -HALF, s > 0 ? HALF : -.30, 0, zone(Z.BAND, 60), 5); B.quad(...(s > 0 ? [[HALF, 0, 0], [HALF, 0, L], [HALF, -.09, L], [HALF, -.09, 0]].reverse() : [[-HALF, 0, 0], [-HALF, 0, L], [-HALF, -.09, L], [-HALF, -.09, 0]]), zone(Z.BAND, 61), [[0, 0], [24, 0], [24, .5], [0, .5]]); B.tube([[s * (HALF - .02), .13, 0], [s * (HALF - .02), .13, L]], .010, 6, zone(Z.METAL, 41), { tu: 1 }); }
  strip(-HALF, HALF, -.09, zone(Z.ORN, zk()), 1.2, false); const n = 20; for (let i = 0; i < n; i++) for (const s of [1, -1]) { const z = (i + .5) * L / n; put('rodm', [s * (HALF - .02), .065, z], X, UP, ZZ, [.007, .065, .007], { seed: seed + 3 }); if (i % 5 === 2) { put('ball', [s * (HALF - .02), .15, z], X, UP, ZZ, .024, { house: 3 }); put('column', [s * .3, -2, z], X, UP, ZZ, [.05, 1.91 / 3.96, .05], { tile: 1, seed: seed + 4 }); } }
  for (const z of [.25, .75]) for (const s of [1, -1]) { put('rodm', [s * .52, .35, z * L], X, UP, ZZ, [.010, .35, .010], { seed: seed + 5 }); put('lantern', [s * .52, .70, z * L], X, UP, ZZ, .085, { house: 3 }); put('rodm', [s * .47, .005, z * L], UP, X, ZZ, [.014, .06, .014], { seed: seed + 5 }); }
  /* the trains, two plates and what sits on them */
  for (const s of [1, -1]) {
    const a = L / 4, b = 3 * L / 4, z24 = s > 0 ? a : b, z16 = s > 0 ? b : a, y24 = .30, y16 = y24 + RISE;
    on('cog24', s * SIDE, y24, z24, 24 * MOD, th, s * W); on('cog16', s * SIDE, y16, z16, 16 * MOD, th, -s * W * 1.5); on('cog40', s * 2.25, 1.05, z16, 2.72, .13, -s * W * .45); on('cog16', s * 1.85, -1.1, z16 + .3, .95, .12, s * W * .8);
    for (const [y, z, r] of [[y24, z24, .10], [y16, z16, .08]]) { put('rodm', [s * 2.4, y, z], UP, X, ZZ, [r, 1.1, r], { seed: seed + 8 }); put('finial', [s * (SIDE - th * 1.35), y, z], UP, [-s, 0, 0], cross(UP, [-s, 0, 0]), .13, { tile: 1 }); }
    for (const [y, z] of [[y16 + .05, z24], [-.55, z16]]) { put('cube', [s * 1.62, y, z], X, UP, ZZ, [.07, .085, L / 2.2], { tile: 2 }); for (const d of [-1, 0, 1]) { put('medal', [s * 1.54, y, z + d * L * .3], cross([-s, 0, 0], UP), [-s, 0, 0], UP, .11, { tile: 1 }); if (d) put('cube', [s * 2.5, y, z + d * L * .3], X, UP, ZZ, [.85, .06, .06], { tile: 1 }); } }
    const x = s * 3.45, y0 = -2.6, y1 = 4.6, uv = [[0, 0], [0, 3], [2.6, 3], [2.6, 0]], v = [[x, y0, 0], [x, y1, 0], [x, y1, L], [x, y0, L]]; B.quad(...(s > 0 ? v : v.slice().reverse()), zone(Z.ORN, zk()), s > 0 ? uv : uv.slice().reverse());
    for (const [y, z, r] of [[2.9, z24, .75], [-1.3, z24, .6], [1.0, z16, .5]]) put('medal', [x - s * .01, y, z], cross([-s, 0, 0], UP), [-s, 0, 0], UP, r, { tile: 1 });
    /* small life along the way: a machinist on the beam, a curiosity on a bracket */
    who('sit', [s * 1.566, y16 + .135, z24 + .5], [-s, 0, 0]); who('stand', [s * 1.60, y16 + .135, z24 - .4], [0, 0, 1], { path: Array.from({ length: 12 }, (_, i) => [s * 1.60, y16 + .135, z24 - .4 + (i - 6) * RUN]), at: 5, dir: 1 });
    put('cube', [s * .72, .30, z16], X, UP, ZZ, [.16, .012, .16], { tile: 1 }); put('rodm', [s * .72, -.8, z16], X, UP, ZZ, [.016, 1.1, .016]); put(R.pick(ODDITIES), [s * .72, .312, z16], [0, 0, -s], UP, [-s, 0, 0].map(v => v), .15);
  }
  /* the great wheels below and above, lying flat */
  put('cog40', [0, -2.1, L / 2], X, UP, ZZ, [2.9, .12, 2.9], { spin: -.11, tile: 2 }); put('cog24', [.9, -2.5, 0], X, UP, ZZ, [1.9, .1, 1.9], { spin: .16, tile: 2 }); put('cog40', [0, 4.1, 0], X, UP, ZZ, [2.9, .12, 2.9], { spin: .1, tile: 2 }); put('cog24', [-.7, 3.7, L / 2], X, UP, ZZ, [1.6, .1, 1.6], { spin: -.17, tile: 2 });
  const path = Array.from({ length: Math.floor((L - .3) / RUN) }, (_, i) => [0, 0, .15 + i * RUN]), side = path.map(() => X); for (let i = 0; i < 3; i++) { const at = Math.floor((i + .5) / 3 * path.length); who('stand', path[at], [0, 0, i % 2 ? 1 : -1], { path, side, hw: .30, at, dir: i % 2 ? 1 : -1 }); } who('point', [-.36, .002, L * .6], [1, 0, 0], { wave: 1 }); pet(R.pick(['cat', 'beetle', 'snail', 'frog']), [.33, 0, L * .4], [0, 0, 1], { path: path.slice(20, 50).map(p => [.36, 0, p[2]]), at: 6, dir: 1 }, null, .7);
  return q.done(true);
}
/* what is different from one length to the next, and holds still */
function frame(kit, seed, kind) {
  const q = kit(seed), { R, put, who, B } = q, L = LONG, beam = (y, z) => { put('cube', [0, y, z], X, UP, ZZ, [1.62, .09, .12], { tile: 2 }); for (const s of [1, -1]) put('medal', [s * .7, y, z - .125], X, [0, 0, -1], UP, .085, { tile: 1 }); };
  if (kind === 'gate') { for (const [z, s] of [[.5 * L - .2, 1], [.5 * L + .2, -1]]) { put('ring36', [0, GATE, z], UP, ZZ, cross(UP, ZZ), [1.02, .09, 1.02], { spin: s * .30, tile: 2 }); const a = Math.PI / 16, x = [Math.sin(a), Math.cos(a), 0]; put('cog16', [0, GATE + 1.02 * (1 + 16 / 36), z], x, ZZ, cross(x, ZZ), [1.02 * 16 / 36, .08, 1.02 * 16 / 36], { spin: -s * .30 * 36 / 16, tile: 1 }); } beam(3.0, L / 2); for (const s of [1, -1]) put('cube', [s * .16, 2.55, L / 2], X, UP, ZZ, [.05, .5, .05], { tile: 1 }); put('rodm', [0, GATE + 1.02 * (1 + 16 / 36), L / 2], X, ZZ, UP, [.05, .42, .05]); }
  if (kind === 'stamps') for (const k of MARKS.stamps) { const z = k * L; beam(3.0, z); put('flange', [0, 2.90, z], X, [0, -1, 0], ZZ, .30, { tile: 1 }); for (const s of [1, -1]) { put('rodm', [s * .46, 2.25, z], X, UP, ZZ, [.022, .75, .022]); put('ball', [s * .46, 1.50, z], X, UP, ZZ, .05, { house: 3 }); } }
  if (kind === 'pendulums') for (const k of MARKS.pendulums) { beam(3.22, k * L + .16); put('drum', [0, 3.1, k * L - .06], X, ZZ, UP, [.12, .12, .12], { tile: 1 }); }
  if (kind === 'balance') { beam(3.0, L / 2); put('drum', [0, BAL + .16, L / 2], X, UP, ZZ, [.16, .10, .16], { tile: 1 }); put('rodm', [0, 2.5, L / 2], X, UP, ZZ, [.045, .6, .045]); for (const d of [-1, 1]) { put('cube', [d * 1.0, 2.62, L / 2], [0, 1, 0], X, ZZ, [.36, .05, .09], { tile: 1 }); who('sit', [d * .8, 3.09, L / 2 - .104], [0, 0, -1]); } }
  if (kind === 'train') { for (const s of [1, -1]) for (const z of [.12, .5, .88]) { put('cube', [s * .74, -.5, z * L], X, UP, ZZ, [.11, .5, .11], { tile: 1 }); put(z === .5 ? 'corkscrew' : 'spring', [s * .74, .0, z * L], X, UP, ZZ, z === .5 ? .30 : .12, { spin: z === .5 ? s * .8 : 0, tile: 1 }); } }
  return q.done(true);
}
/* and what goes to and fro. All of these are made round the point about which they move */
function movers(kit) {
  const S = kit(781), P = kit(782), B = kit(783), O = {};
  { const { put, who } = S; put('rodm', [0, 1.5, 0], X, UP, ZZ, [.07, 1.2, .07], { tile: 1 }); put('drum', [0, .02, 0], X, UP, ZZ, [.36, .22, .36], { tile: 2 }); put('flange', [0, .26, 0], X, UP, ZZ, .30, { tile: 1 }); put('medal', [0, .015, 0], X, [0, -1, 0], [0, 0, -1], .30, { tile: 1 }); for (const s of [1, -1]) { put('cube', [s * .42, .16, 0], X, UP, ZZ, [.09, .05, .09], { tile: 1 }); who('stand', [s * .465, .211, 0], [0, 0, -1], { wave: 0, idle: 1 }); } O.stamp = S.done(true); }
  { const { put, who, B: b } = P; const len = 3.1 - SWING - .30; put('rodm', [0, -len / 2, 0], X, UP, ZZ, [.030, len / 2, .030], { tile: 1 }); for (const s of [1, -1]) put('medal', [0, -len, s * .005], X, [0, 0, s], cross(X, [0, 0, s]), .30, { tile: 1 }); b.lathe([[.31, -.05], [.33, 0], [.31, .05]], 32, zone(Z.METAL, 3), { c: [0, -len, 0], Y: ZZ, X }); put('eyeball', [0, -len * .45, -.05], X, [0, 0, -1], UP, .075); who('sit', [0, -len + .332, -.012], [0, 0, -1]); O.pendulum = P.done(true); }
  { const { put, B: b } = B; put('ring36', [0, 0, 0], X, UP, ZZ, [.96, .07, .96], { tile: 2 }); for (let i = 0; i < 3; i++) { const a = i / 3 * TAU, d = [Math.cos(a), 0, Math.sin(a)]; put('cube', mul(d, .42), d, UP, cross(d, UP), [.42, .035, .05], { tile: 1 }); } put('drum', [0, -.08, 0], X, UP, ZZ, [.16, .08, .16], { tile: 1 }); put('medal', [0, -.085, 0], X, [0, -1, 0], [0, 0, -1], .15); const c = []; for (let i = 0; i <= 150; i++) { const a = i / 150 * TAU * 4.5, r = .17 + .52 * i / 150; c.push([Math.cos(a) * r, .10, Math.sin(a) * r]); } b.tube(c, .012, 5, zone(Z.METAL, 7), { tu: 1 }); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; put('ball', [Math.cos(a) * .90, -.075, Math.sin(a) * .90], X, UP, ZZ, .035, { house: 3 }); } O.balance = B.done(true); }
  return O;
}
export class Works {
  constructor(hash) { this.hash = hash; }
  extra() { return { cog16: cog(16, 4), cog24: cog(24, 5), cog40: cog(40, 7), ring36: cog(36, 0, HOLE / 1.02) }; }
  parts(kit) { return { base: [base(kit, 751), base(kit, 752)], frame: KINDS.map((k, i) => frame(kit, 760 + i, k)), ...movers(kit) }; }
  kind(seed, m) { const k = 1 + Math.floor(this.hash(seed + 1, 3, 7) * 4), o = Math.floor(this.hash(seed + 2, 5, 1) * 5); return KINDS[(((m * k + (m ? o : 0)) % 5) + 5) % 5]; }
  scene(o) {
    const { seed, at, eye, sea, t } = o, g = gather(o, 5), m0 = Math.floor(at[2] / LONG), n = o.lean ? 2 : 3;
    for (let m = m0 - n; m <= m0 + n; m++) {
      const z = m * LONG - at[2], p = [-at[0], 0, z], h = this.hash(seed + 11, m, 4), kind = this.kind(seed, m), tint = 3 + Math.floor(h * 990), mid = add(p, [0, 1, LONG / 2]), M = seat([X, UP, ZZ], p), dz = Math.max(0, Math.abs(mid[2]) - LONG / 2), inv = unseat([X, UP, ZZ], p);
      g.put(this.W.base[h < .5 ? 0 : 1], M, mid, 5.6, { dist: Math.max(.03, dz), tint, inv }); g.put(this.W.frame[KINDS.indexOf(kind)], M, mid, 3.8, { dist: Math.max(.03, dz), tint: tint + 7, inv });
      const mover = (W, A, q, r, k) => { const c = add(p, q); g.put(W, seat(A, c), c, r, { tint: tint + 11 + k, inv: unseat(A, c) }); };
      if (kind === 'stamps') MARKS.stamps.forEach((k, i) => mover(this.W.stamp, [X, UP, ZZ], [0, STAMP + .32 + .30 * Math.sin(t * .9 + i * 2.1 + m), k * LONG], 1.6, i));
      if (kind === 'pendulums') MARKS.pendulums.forEach((k, i) => { const a = .52 * Math.sin(t * 1.15 + i * .9 + m), c = Math.cos(a), s = Math.sin(a); mover(this.W.pendulum, [[c, s, 0], [-s, c, 0], ZZ], [0, 3.1, k * LONG], 2.3, i); });
      if (kind === 'balance') { const a = 1.5 * Math.sin(t * 1.0 + m), c = Math.cos(a), s = Math.sin(a); mover(this.W.balance, [[c, 0, -s], UP, [s, 0, c]], [0, BAL, LONG / 2], 1.1, 0); }
      if (sea) for (const u of [.3, .8]) sea.jelly((W, M, q, r, s, tint) => { M[12] += p[0]; M[14] += z + u * LONG; g.put(W, M, add(q, [p[0], 0, z + u * LONG]), r, { scale: s, tint }); }, [.5 * Math.sin(h * 40 + u * 9), .9 + h * .5, 0], .26, t, Math.floor(h * 90));
    }
    return { items: g.list(), bend: [0, 0], at: [at[0], at[2]], near: .03, far: 40, fog: [5, 12.5, .92, 0], shadow: [0, .8, 0, 4.4] };
  }
  clear(seed, p) {
    const m = Math.floor(p[2] / LONG), z = p[2] - m * LONG, x = Math.abs(p[0]), y = p[1], k = this.kind(seed, m); let d = Math.min(1.14 - x, Math.max(HALF - .03 - x, y - .19));
    if (k === 'gate') d = Math.min(d, Math.max(Math.abs(z - LONG / 2) - .32, HOLE - .02 - Math.hypot(x, y - GATE))); if (k === 'stamps') for (const a of MARKS.stamps) d = Math.min(d, Math.max(x - .52, Math.abs(z - a * LONG) - .40, STAMP - y)); if (k === 'pendulums') for (const a of MARKS.pendulums) d = Math.min(d, Math.max(Math.abs(z - a * LONG) - .13, SWING - .05 - y)); if (k === 'balance') d = Math.min(d, Math.max(Math.abs(z - LONG / 2) - 1.06, BAL - .13 - y, y - BAL - .2));
    if (k === 'train') for (const a of [.12, .5, .88]) d = Math.min(d, Math.max(Math.hypot(x - .74, z - a * LONG) - .16, y - .75)); for (const a of [.25, .75]) d = Math.min(d, Math.max(Math.hypot(x - .52, z - a * LONG) - .09, y - .92), Math.max(Math.abs(x - .72) - .17, Math.abs(z - a * LONG) - .17, y - .72)); return d;
  }
  top() { return 2.7; } get eye() { return .24; } pace() { return .55; }
  spot(seed, s) { const u = s / LONG, m = Math.floor(u - .5), k = u - .5 - m, a = HIGH[this.kind(seed, m)], b = HIGH[this.kind(seed, m + 1)]; return [.20 * Math.sin(s * .47) + .06 * Math.sin(s * 1.1), mix(a, b, smooth(.33, .67, k)) + .03 * Math.sin(s * .8), s]; }
  tour(s, seed) { s += LONG * .15; const at = u => ({ p: this.spot(seed, u) }), e = heading(at, s, .3, 1.5), f = heading(at, s + .5, .3, 1.5); return { p: this.spot(seed, s), yaw: e.yaw, pitch: e.pitch * .55 + .06, bank: (f.yaw - e.yaw) * .5, pace: 1.35 }; }
}
