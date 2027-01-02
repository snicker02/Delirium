/* cubemaze.js — one maze on all six sides of a room. Slanted edges join the sides, and over some of them runs a ramp.
   Whoever walks up a ramp takes gravity along: the whole room rolls, slowly, until the next side is the floor.
   turn says how the room lies just now, as three axes. Flying and gliding it lies as built. */
import { add, sub, mul, mad, norm, cross, dot, mix, clamp, rotAbout } from './vec.js?v=2.66.1';
import { Z, zone } from './build.js?v=2.66.1';
import { to } from './accrete.js?v=2.66.1';
import { UP, X, ZZ, I3, seat, gather, way } from './place.js?v=2.66.1';
import { SMALL } from './ways.js?v=2.66.1';
import { HT, PIECES } from './maze.js?v=2.66.1';
const { wall, post, arch, pedestal, statue, lost, stroll, tower, bars, KINDSOF, SHOWS, dice, boxed } = PIECES;

/* EDGE: from the outermost wall of one side to the next side. The walls are lower than that, so those of two sides never meet */
export const EDGE = .78, EYE = .19; const R2 = Math.SQRT1_2, STEP = .1, TALL = .44, POST = .10, SKIN = .09, O = k => zone(Z.ORN, k), B = k => zone(Z.BAND, k), M = k => zone(Z.METAL, k), S = k => zone(Z.PLAIN, k), MED = k => zone(Z.MEDAL, k), GLOW = zone(14, 250), GOLD = zone(14, 251);
const back = (A, v) => A.map(a => dot(a, v)), neg = v => mul(v, -1), smooth = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
/* the six sides: across, up, along */
const FACES = [UP, neg(UP), X, neg(X), ZZ, neg(ZZ)].map(u => { const a = Math.abs(u[0]) > .5 ? ZZ : X; return [a, u, cross(a, u)]; }), WAYS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
const heads = (f, d) => add(mul(FACES[f][0], WAYS[d][0]), mul(FACES[f][2], WAYS[d][1])), faceUp = u => FACES.findIndex(F => dot(F[1], u) > .9), wayOf = (f, v) => [0, 1, 2, 3].find(d => dot(heads(f, d), v) > .9);

/* ── the plan ── as in maze.js, on six sides. Every edge can be crossed in one place at most. A cell is a number: side · n² + row · n + column */
export function cubeLayout(seed, n, twist) {
  const R = dice(Math.imul(seed + 29, 7919) + n * 101), N = 6 * n * n, h = (n - 1) / 2, id = (f, i, j) => (f * n + j) * n + i, face = c => c / (n * n) | 0, col = c => c % n, row = c => (c / n | 0) % n, links = new Map(), ramps = [], open = new Uint8Array(N), been = new Uint8Array(N), from = new Int32Array(N).fill(-1), far = new Int32Array(N);
  for (let f = 0; f < 6; f++) for (let d = 0; d < 4; d++) {
    const D = heads(f, d), g = faceUp(neg(D)); if (g < f) continue; const e = Math.floor(R() * n), side = c => d % 2 ? [c, d === 1 ? n - 1 : 0] : [d === 0 ? n - 1 : 0, c], [i, j] = side(e), a = id(f, i, j);
    /* the same place on the edge, seen from the other side */
    const p = add(add(mul(FACES[f][0], i - h), mul(FACES[f][2], j - h)), mul(D, 9)), b = wayOf(g, neg(FACES[f][1])), q = [dot(p, FACES[g][0]), dot(p, FACES[g][2])], W = WAYS[b], c = id(g, Math.round(W[0] ? h + W[0] * h : q[0] + h), Math.round(W[1] ? h + W[1] * h : q[1] + h)); links.set(a * 4 + d, [c, b]); links.set(c * 4 + b, [a, d]); ramps.push([a, d, c, b]);
  }
  /* the cell next door, and which side of it one comes in by */
  const step = (c, d) => { const i = col(c) + WAYS[d][0], j = row(c) + WAYS[d][1]; return i >= 0 && j >= 0 && i < n && j < n ? [id(face(c), i, j), (d + 2) % 4] : links.get(c * 4 + d) || null; };
  const start = id(0, n >> 1, n >> 1), way0 = [start], dir = [1]; been[start] = 1;
  while (way0.length) {
    const c = way0.at(-1), L = [0, 1, 2, 3].filter(d => { const s = step(c, d); return s && !been[s[0]]; }); if (!L.length) { way0.pop(); dir.pop(); continue; }
    const on = dir.at(-1), rest = L.filter(d => d !== on), d = L.includes(on) && (!rest.length || R() > twist) ? on : rest[Math.floor(R() * rest.length)], [e, b] = step(c, d); open[c] |= 1 << d; open[e] |= 1 << b; been[e] = 1; from[e] = c; far[e] = far[c] + 1; way0.push(e); dir.push((b + 2) % 4);
  }
  /* the tower hangs at the end of a blind alley: on the ceiling if there is one, as far away as can be */
  const blind = []; for (let c = 0; c < N; c++) if ([1, 2, 4, 8].includes(open[c]) && c !== start) blind.push(c); const best = L => L.reduce((b, c) => far[c] > far[b] ? c : b, L[0]), top = blind.filter(c => face(c) === 1), exit = best(top.length ? top : blind.filter(c => face(c)).length ? blind.filter(c => face(c)) : blind);
  const out = [exit]; while (from[out[0]] >= 0) out.unshift(from[out[0]]); const IN = n / 2 + EDGE;
  return { cube: true, seed, n, IN, open, from, far, start, exit, out, ends: blind.filter(c => c !== exit), ramps: ramps.filter(r => open[r[0]] >> r[1] & 1), step, face, col, row, id,
    up: f => FACES[f][1], u: c => col(c) - h, v: c => row(c) - h, dir: (a, b) => [0, 1, 2, 3].find(d => open[a] >> d & 1 && step(a, d)[0] === b),
    at: (c, u = 0, y = 0, v = 0) => { const F = FACES[face(c)]; return add(mul(F[1], y - IN), add(mul(F[0], col(c) - h + u), mul(F[2], row(c) - h + v))); } };
}

/* ── what only this maze needs ── */
const quadOf = (b, p, z, uv) => { const c = cross(sub(p[1], p[0]), sub(p[2], p[0])); return c[1] >= 0 ? b.quad(...p, z, uv) : b.quad(p[3], p[2], p[1], p[0], z, [uv[3], uv[2], uv[1], uv[0]]); };
const flat = (b, x0, x1, z0, z1, y, z, T = 1.5) => quadOf(b, [[x0, y, z0], [x0, y, z1], [x1, y, z1], [x1, y, z0]], z, [[x0, z0], [x0, z1], [x1, z1], [x1, z0]].map(v => v.map(w => w * T + .5)));
function tile(kit, k) { const q = kit(1700 + k), { B: b } = q, e = .09; flat(b, -.5 + e, .5 - e, -.5 + e, .5 - e, 0, [O(41), B(42), O(43), O(44), B(45), O(46)][k]); flat(b, -.5, .5, -.5, -.5 + e, 0, S(40)); flat(b, -.5, .5, .5 - e, .5, 0, S(40)); flat(b, -.5, -.5 + e, -.5 + e, .5 - e, 0, S(40)); flat(b, .5 - e, .5, -.5 + e, .5 - e, 0, S(40)); return q.done(true); }
/* a stretch of the slanted edge, one cell long. The last kind is a ramp: a runner between two rails with lamps on them */
const HALF = EDGE * R2;
function slant(kit, k) {
  const q = kit(1710 + k), { B: b, put } = q, w = HALF; if (k < 2) { flat(b, -.5, .5, -w + .07, w - .07, 0, k ? O(48) : B(47), 1.4); for (const s of [1, -1]) b.box([0, .008, s * (w - .035)], [.5, 0, 0], [0, .010, 0], [0, 0, .035], M(5), .003); if (k) b.lathe([[.26, 0], [.26, .014], [.22, .022], [.22, .022, MED(37)], [0, .018]], SMALL ? 18 : 28, M(6), { c: [0, 0, 0] }); return q.done(true); }
  flat(b, -.40, .40, -w, w, 0, O(49), 2.2); for (const s of [1, -1]) { b.box([s * .45, .035, 0], [.05, 0, 0], [0, .035, 0], [0, 0, w], S(3), .010); b.box([s * .385, .004, 0], [.012, 0, 0], [0, .006, 0], [0, 0, w], GLOW, .002); for (const z of [-.30, 0, .30]) put('ball', [s * .45, .095, z], X, UP, ZZ, .032, { house: 3 }); } for (let i = -2; i <= 2; i++) b.box([0, .003, i * .2], [.30, 0, 0], [0, .005, 0], [0, 0, .010], M(6), .002); return q.done(true);
}
/* where three sides meet: a triangle with something in the middle that looks on */
function corner(kit, k) { const q = kit(1720 + k), { B: b, put } = q, r = EDGE * Math.SQRT2 / Math.sqrt(3), P = [0, 1, 2].map(i => { const a = i / 3 * Math.PI * 2; return [Math.sin(a) * r, 0, Math.cos(a) * r]; }), m = [0, 0, 0]; for (let i = 0; i < 3; i++) { const a = P[i], c = P[(i + 1) % 3], e = mul(add(a, c), .5); quadOf(b, [m, a, e, m], O(50 + k), [[.5, .5], [.5 + a[0], .5 + a[2]], [.5 + e[0], .5 + e[2]], [.5, .5]]); quadOf(b, [m, e, c, m], O(50 + k), [[.5, .5], [.5 + e[0], .5 + e[2]], [.5 + c[0], .5 + c[2]], [.5, .5]]); } b.lathe([[.23, 0], [.23, .03], [.17, .045], [0, .045]], SMALL ? 18 : 28, M(6), { c: m }); put(k ? 'eyeball' : 'sun', [0, k ? .05 : .06, 0], X, neg(ZZ), UP, k ? .15 : .16, { tile: 1 }); return q.done(true); }

export class CubeMaze {
  constructor(hash) { this.hash = hash; this.bars = [0, 0]; this.bare = null; this.turn = I3; this.roll = null; this.told({}); }
  parts(kit) { return { wall: Array.from({ length: KINDSOF }, (_, k) => wall(kit, k, .5, 3)), post: [post(kit, .5, 3, 0), post(kit, .5, 3, 1)], arch: arch(kit, .74, 1), tile: [0, 1, 2, 3, 4, 5].map(k => tile(kit, k)), slant: [0, 1, 2].map(k => slant(kit, k)), corner: [0, 1].map(k => corner(kit, k)), statue: Array.from({ length: SHOWS }, (_, k) => statue(kit, k)), stand: (() => { const q = kit(1605); pedestal(q.B); return q.done(true); })(), lost: [0, 1, 2, 3].map(k => lost(kit, k)), stroll: [2, 3, 4, 5].flatMap(m => [0, 1, 2].map(k => stroll(kit, m, k))), tower: tower(kit), bars: bars(kit) }; }
  /* the settings. Between two keyframes there are sizes in between: the walls sink then, and the room grows */
  told(o) { const f = o.fold || {}, u = (k, v, a, b) => clamp(Number.isFinite(f[k]) ? f[k] : v, a, b), c = u('side', 5, 3, 8), w = u('winding', .6, 0, 1) * 10; this.n = Math.round(c); this.H = u('low', .5, .25, .66); this.twist = Math.round(w) / 10; this.up = smooth((.5 - Math.max(Math.abs(c - this.n), Math.abs(w - Math.round(w)))) / .3); this.big = (c / 2 + EDGE) / (this.n / 2 + EDGE); }
  lay(seed) {
    const key = [seed, this.n, this.twist].join(); if (this.key === key) return this.G; const G = cubeLayout(seed, this.n, .15 + .85 * this.twist), { n, open, id } = G, R = dice(Math.imul(seed + 5, 104729) + n), m = n + 1; G.walls = []; G.posts = []; G.E = new Uint8Array(6 * m * m); G.N = new Uint8Array(6 * m * m); const kind = () => { const v = R(); return 1 + (v < .24 ? 0 : v < .46 ? 1 : v < .64 ? 2 : v < .80 ? 3 : v < .92 ? 4 : 5); };
    for (let f = 0; f < 6; f++) {
      const has = (i, j, d) => open[id(f, i, j)] >> d & 1, E = (i, j) => i >= 0 && i < n && j >= 0 && j <= n ? G.E[(f * m + j) * m + i] : 0, N = (i, j) => j >= 0 && j < n && i >= 0 && i <= n ? G.N[(f * m + j) * m + i] : 0;
      for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const a = (f * m + j) * m + i; if (i < n && !(j < n ? has(i, j, 3) : has(i, n - 1, 1))) G.walls.push([f, i - n / 2 + .5, j - n / 2, 0, G.E[a] = kind()]); if (j < n && !(i < n ? has(i, j, 2) : has(n - 1, j, 0))) G.walls.push([f, i - n / 2, j - n / 2 + .5, 1, G.N[a] = kind()]); }
      for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const a = E(i - 1, j), b = E(i, j), c = N(i, j - 1), d = N(i, j), on = a && b && !c && !d || c && d && !a && !b, v = R(); if (!on || v < .2) G.posts.push([f, i - n / 2, j - n / 2, v < .07 || !on && v < .28 ? 1 : 0]); }
    }
    G.show = new Map(); let k = Math.floor(R() * 12); for (const c of G.ends) { const v = WAYS[[1, 2, 4, 8].indexOf(open[c])]; G.show.set(c, { k: k++ % SHOWS, u: -v[0] * .22, v: -v[1] * .22, a: v }); }
    const used = new Set([G.start, G.exit]); G.walks = []; for (const d of [0, 1]) for (let c = 0; c < open.length; c++) { const on = e => open[e] >> d & 1 && G.step(e, d)[0], one = e => { const s = open[e] >> d & 1 ? G.step(e, d)[0] : -1; return s >= 0 && G.face(s) === G.face(c) ? s : -1; }; if (open[c] >> (d + 2) & 1 && G.face(G.step(c, d + 2)[0]) === G.face(c)) continue; const L = [c]; while (L.length < 5 && one(L.at(-1)) >= 0) L.push(one(L.at(-1))); if (L.length < 2 || L.some(q => used.has(q)) || R() > .5) continue; L.forEach(q => used.add(q)); G.walks.push({ c, m: L.length, k: Math.floor(R() * 3), d }); }
    G.lost = []; for (let c = 0; c < open.length; c++) if (!used.has(c) && !G.show.has(c) && R() < .34) { const F = [0, 1, 2, 3].map(d => !(open[c] >> d & 1)); for (let d = 0; d < 4; d++) if (F[d] && F[(d + 1) % 4]) { const a = WAYS[d], b = WAYS[(d + 1) % 4]; G.lost.push({ c, k: Math.floor(R() * 4), u: (a[0] + b[0]) * .27, v: (a[1] + b[1]) * .27, a: [-(a[0] + b[0]) * R2, -(a[1] + b[1]) * R2] }); break; } }
    this.key = key; this.rt = null; return this.G = G;
  }
  /* from the room as built to how it lies now */
  out(v) { return to(this.turn, v); }
  frame(c) { return FACES[this.G.face(c)].map(v => this.out(v)); }
  /* the cell somebody stands in, or -1 on a slanted edge */
  cellOf(p) { const G = this.G, q = back(this.turn, p), f = FACES.reduce((b, F, i) => dot(F[1], q) < dot(FACES[b][1], q) ? i : b, 0), i = Math.floor(dot(q, FACES[f][0]) + G.n / 2), j = Math.floor(dot(q, FACES[f][2]) + G.n / 2); return i < 0 || j < 0 || i >= G.n || j >= G.n ? -1 : G.id(f, i, j); }
  scene(o) {
    this.told(o); const { seed, at, eye, sea, t } = o, G = this.lay(seed), { n, IN } = G, A = this.turn, W = this.W, k = this.big, up = Math.max(.02, this.up), H = this.H, g = gather(o, 4), axes = FACES.map(F => F.map(v => to(A, v))), base = Math.floor(this.hash(seed + 60, 1, 1) * 900), hue = f => 3 + base + f * 11, floorOf = u => u[1] > .69;
    const put = (w, L, p, r, q, mid = 0) => { const c = mul(to(A, p), k), s = [c[0] - at[0], c[1], c[2] - at[2]]; g.put(w, seat(L.map(v => mul(v, k)), s), mid ? mad(s, L[1], mid / Math.max(.05, Math.hypot(...L[1]))) : s, r * k, { sun: floorOf(norm(L[1])), ...q }); };
    const on = (f, u, y, v) => { const F = FACES[f]; return add(mul(F[1], y - IN), add(mul(F[0], u), mul(F[2], v))); }, face = (f, a, s = 1, h = s) => { const [Fx, Fy, Fz] = axes[f], z = add(mul(Fx, a[0]), mul(Fz, a[1])); return [mul(cross(Fy, z), s), mul(Fy, h), mul(z, s)]; };
    for (let c = 0; c < G.open.length; c++) { const f = G.face(c); /* two floors to a side, so that one knows it again */ put(W.tile[(f + (G.col(c) + G.row(c) & 1) * 3) % 6], axes[f], G.at(c), .72, { tint: hue(f), sun: false }); }
    const tall = H / .5 * up; for (const [f, u, v, a, e] of G.walls) put(W.wall[e - 1], face(f, a ? [1, 0] : [0, 1], 1, tall), on(f, u, 0, v), Math.hypot(.6, H / 2), { tint: hue(f) + (Math.abs(u + v * 3) | 0) % 2 }, H * up / 2);
    for (const [f, u, v, l] of G.posts) put(W.post[l], face(f, [0, 1], 1, tall), on(f, u, 0, v), H / 2 + .3, { tint: hue(f) }, H * up / 2);
    for (const [c, s] of G.show) put(this.bare && this.bare.has(c) ? W.stand : W.statue[s.k], face(G.face(c), s.a, 1, up), G.at(c, s.u, 0, s.v), .30, { tint: hue(G.face(c)) }, .2);
    for (const s of G.walks) { const w = WAYS[s.d], b = (s.m - 1) / 2; put(W.stroll[(s.m - 2) * 3 + s.k], face(G.face(s.c), w, 1, up), G.at(s.c, w[0] * b, .002, w[1] * b), s.m / 2, { tint: 5 }, .1); } for (const s of G.lost) put(W.lost[s.k], face(G.face(s.c), s.a, 1, up), G.at(s.c, s.u, .002, s.v), .25, { tint: 5 }, .1);
    /* the edges, with the ramps, and an arch at both ends of each */
    const isRamp = new Set(G.ramps.map(([a, d]) => a * 4 + d)); for (let f = 0; f < 6; f++) for (let d = 0; d < 4; d++) { const D = heads(f, d), e = faceUp(neg(D)); if (e < f) continue; const N = norm(sub(FACES[f][1], D)), Q = norm(add(FACES[f][1], D)), L = [cross(N, Q), N, Q].map(v => to(A, v)), r = mul(sub(D, FACES[f][1]), (IN + n / 2) / 2), S0 = FACES[f][d % 2 ? 0 : 2]; for (let i = 0; i < n; i++) { const c = d % 2 ? G.id(f, i, d === 1 ? n - 1 : 0) : G.id(f, d === 0 ? n - 1 : 0, i), z = isRamp.has(c * 4 + d); put(W.slant[z ? 2 : (i + f) % 2], L, add(r, mul(S0, i - (n - 1) / 2)), .78, { tint: hue(z ? f : 6), sun: false }); } }
    for (const [a, d, c, b] of G.ramps) for (const [q, w] of [[a, d], [c, b]]) put(W.arch, face(G.face(q), WAYS[w], 1, .85 * up), G.at(q, WAYS[w][0] * .5, 0, WAYS[w][1] * .5), .62, { tint: hue(G.face(q)) + 5 }, .35);
    for (let i = 0; i < 8; i++) { const s = [i & 1 ? 1 : -1, i & 2 ? 1 : -1, i & 4 ? 1 : -1], N = norm(neg(s)), c = mul(s, (IN + n) / 3), z = norm(sub([s[0] * IN, s[1] * n / 2, s[2] * n / 2], c)); put(W.corner[i % 2 ^ (i >> 1) % 2 ^ i >> 2], [cross(N, z), N, z].map(v => to(A, v)), c, .7, { tint: hue(7), sun: false }); }
    { const c = G.exit, d = [1, 2, 4, 8].indexOf(G.open[c]), w = WAYS[d]; put(W.tower, face(G.face(c), w, TALL, TALL * up), G.at(c), 1.3, { tint: 3 }, 1.1); if (this.bars[1] > .002) put(W.bars, face(G.face(c), w, 1, .62 * up * this.bars[1]), G.at(c, w[0] * .5, 0, w[1] * .5), .6, { tint: 3 }, .25); }
    if (sea) for (let i = 0; i < 4; i++) sea.jelly((w, m, v, r, sc, c) => { const p = [Math.cos(i * 1.57 + .5) * IN * .5 - at[0], (i - 1.5) * IN * .3, Math.sin(i * 1.57 + .5) * IN * .5 - at[2]]; m[12] += p[0]; m[13] += p[1]; m[14] += p[2]; g.put(w, m, add(v, p), r, { scale: sc, tint: c, sun: false }); }, [0, 0, 0], .4, t, 7 + i);
    return { items: g.list(), bend: [0, 0], at: [at[0], at[2]], near: .03, far: 40, fog: [IN * 2, IN * 5, .9, 0], shadow: [o.view.f[0] * 1.6, at[1], o.view.f[2] * 1.6, 3.8] };
  }
  /* room round a spot on one side, for whoever stands on the ground there */
  near(f, u, v) {
    const G = this.G, m = G.n + 1, h = G.n / 2, i0 = Math.floor(u + h), j0 = Math.floor(v + h), box = (x, z, a, b) => { const q = Math.abs(u - x) - a, w = Math.abs(v - z) - b; return Math.hypot(Math.max(q, 0), Math.max(w, 0)) + Math.min(Math.max(q, w), 0); }; let d = 9;
    for (let j = Math.max(0, j0 - 1); j <= Math.min(G.n, j0 + 2); j++) for (let i = Math.max(0, i0 - 1); i <= Math.min(G.n, i0 + 2); i++) { const a = (f * m + j) * m + i; if (G.E[a]) d = Math.min(d, box(i - h + .5, j - h, .5, HT)); if (G.N[a]) d = Math.min(d, box(i - h, j - h + .5, HT, .5)); d = Math.min(d, box(i - h, j - h, POST, POST)); if (i < G.n && j < G.n) { const c = G.id(f, i, j), s = G.show.get(c); if (s) d = Math.min(d, Math.hypot(u - G.u(c) - s.u, v - G.v(c) - s.v) - .13); if (c === G.exit) { const w = WAYS[[1, 2, 4, 8].indexOf(G.open[c])]; d = Math.min(d, Math.hypot(u - G.u(c), v - G.v(c)) - .27); if (this.bars[1] > .1) d = Math.min(d, box(G.u(c) + w[0] * .5, G.v(c) + w[1] * .5, w[0] ? .03 : .5, w[0] ? .5 : .03)); } } } return d;
  }
  /* room round a spot in the air. Given as the room lies now */
  clear(seed, p) {
    const G = this.lay(seed), { n, IN } = G, q = back(this.turn, p).map(v => v / this.big), a = q.map(Math.abs), H = this.H * this.up; let d = Math.min(IN - Math.max(...a), (IN + n / 2 - Math.max(a[0] + a[1], a[1] + a[2], a[0] + a[2])) * R2, (IN + n - a[0] - a[1] - a[2]) / Math.sqrt(3));
    for (let f = 0; f < 6; f++) { const y = IN + dot(FACES[f][1], q); if (y > 2.8) continue; const u = dot(q, FACES[f][0]), v = dot(q, FACES[f][2]); if (y < H + .7) { const e = this.near(f, u, v), over = y - H - (e < .2 ? .16 : 0); d = Math.min(d, over > 0 ? Math.hypot(over, Math.max(0, e)) : e); }
      if (f === G.face(G.exit)) { const r = Math.hypot(u - G.u(G.exit), v - G.v(G.exit)); d = Math.min(d, Math.hypot(Math.max(0, r - .31), Math.max(0, y - 2.3)) || r - .31); }
      for (const [b, k, c, l] of G.ramps) for (const [x, w] of [[b, k], [c, l]]) if (G.face(x) === f) { const s = Math.abs((w % 2 ? u - G.u(x) : v - G.v(x))), t = Math.abs((w % 2 ? v - G.v(x) : u - G.u(x)) * WAYS[w][w % 2] - .5); d = Math.min(d, boxed([s, y, t], .43, .3, 0, .05, .3, .09), boxed([s, y, t], 0, .63, 0, .48, .08, .09)); } } return d * this.big;
  }
  top() { return 1e6; } get low() { return -1e6; } pace() { return .9; }
  /* somebody starts to walk, or stops */
  mode(T, how) {
    if (how !== 'walk') { if (this.turn === I3 && !this.roll) return; const f = T.dir(), p = back(this.turn, T.p), g = back(this.turn, f); this.turn = I3; this.roll = null; T.p = p; T.yaw = Math.atan2(g[0], g[2]); T.pitch = Math.asin(clamp(g[1], -1, 1)); return; }
    this.roll = null; if (this.G) this.stand(T);
  }
  /* onto the ground, in the middle of the nearest cell */
  stand(T) { const { n, IN } = this.G, h = (n - 1) / 2, q = back(this.turn, T.p), f = faceUp(back(this.turn, UP)), F = FACES[f], i = clamp(Math.round(dot(q, F[0]) + h), 0, n - 1), j = clamp(Math.round(dot(q, F[2]) + h), 0, n - 1), c = this.G.id(f, i, j), w = c === this.G.exit ? WAYS[[1, 2, 4, 8].indexOf(this.G.open[c])] : [0, 0]; T.p = this.out(this.G.at(c, w[0] * .38, EYE, w[1] * .38)); }
  base(v) { if (this.turn === I3) return v; const c = Math.cos(v[4]), f = back(this.turn, [Math.sin(v[3]) * c, Math.sin(v[4]), Math.cos(v[3]) * c]); return [...back(this.turn, v.slice(0, 3)), Math.atan2(f[0], f[2]), clamp(Math.asin(clamp(f[1], -1, 1)), -1.45, 1.45)]; }
  walk(T, dt, speed, seed) {
    const G = this.lay(seed), { IN, n } = G;
    if (this.roll) { const r = this.roll; r.t = Math.min(1, r.t + dt / r.time); const k = smooth(r.t), a = -Math.PI / 2 * smooth(r.t * 1.12 - .06), l = mix(r.t, k, .75); this.turn = r.from.map(v => rotAbout(v, r.axis, a)); T.p = rotAbout(add(r.p0, mul(sub(r.p1, r.p0), l)), r.axis, a); T.bob += dt * 7 * (1 - Math.abs(2 * r.t - 1) * .5); T.bank *= Math.exp(-dt * 4); T.ly = T.lp = T.lift = 0; if (r.t >= 1) { this.turn = this.turn.map(v => v.map(Math.round)); this.roll = null; T.v = mul(r.d, .35); } return true; }
    const w = T.wish(true), fw = [Math.sin(T.yaw), 0, Math.cos(T.yaw)], sd = [-fw[2], 0, fw[0]], top = .95 * speed * w.run, k = 1 - Math.exp(-dt * 6); for (const i of [0, 2]) T.v[i] += ((fw[i] * w.on + sd[i] * w.side) * top - T.v[i]) * k; T.v[1] = 0;
    const f = faceUp(back(this.turn, UP)), F = FACES[f].map(v => this.out(v)), h = n / 2; let u = dot(T.p, F[0]), v = dot(T.p, F[2]); if (Math.abs(u) > h || Math.abs(v) > h || this.near(f, u, v) < 0) { this.stand(T); u = dot(T.p, F[0]); v = dot(T.p, F[2]); }
    const du = dot(T.v, F[0]) * dt, dv = dot(T.v, F[2]) * dt, m = Math.max(1, Math.ceil(Math.hypot(du, dv) / .04));
    for (let s = 0; s < m; s++) {
      u += du / m; v += dv / m; for (let t = 0; t < 3; t++) { const d = this.near(f, u, v); if (d >= SKIN) break; const e = .02, a = this.near(f, u + e, v) - this.near(f, u - e, v), b = this.near(f, u, v + e) - this.near(f, u, v - e), l = Math.hypot(a, b) || 1; u += a / l * (SKIN - d); v += b / l * (SKIN - d); }
      /* at the foot of a ramp: the room begins to roll */
      const c = G.id(f, clamp(Math.floor(u + h), 0, n - 1), clamp(Math.floor(v + h), 0, n - 1)); for (let d = 0; d < 4; d++) { const W = WAYS[d], on = u * W[0] + v * W[1]; if (on < h - .06 || du * W[0] + dv * W[1] <= 0 || !(G.open[c] >> d & 1) || G.face(G.step(c, d)[0]) === f) continue;
        const D = add(mul(F[0], W[0]), mul(F[2], W[1])), p0 = add(add(mul(F[0], u), mul(F[2], v)), mul(UP, EYE - IN)), side = sub(p0, add(mul(D, dot(p0, D)), mul(UP, EYE - IN))); T.p = p0; this.roll = { t: 0, time: 2.1 / clamp(speed, .5, 2), from: this.turn, axis: norm(cross(D, UP)), d: D, p0, p1: add(side, add(mul(D, IN - EYE), mul(UP, .12 - h))) }; return true; }
    }
    u = clamp(u, -h, h); v = clamp(v, -h, h); T.p = add(add(mul(F[0], u), mul(F[2], v)), mul(UP, EYE - IN)); const sp = Math.hypot(T.v[0], T.v[2]); T.bob += sp * dt * 14; T.p[1] += Math.sin(T.bob) * .006 * Math.min(1, sp * 3); T.bank *= Math.exp(-dt * 4); T.ly = T.lp = T.lift = 0; return w.on || w.side || sp > .002 || T.keys.size > 0;
  }
  /* along the way to the tower, and back through the middle of the room */
  road(seed) {
    const G = this.lay(seed), { IN, n } = G, h = .25, V = [], L = G.out.slice(0, -1); L.forEach((c, i) => { V.push(G.at(c, 0, h, 0)); const e = L[i + 1]; if (e != null && G.face(e) !== G.face(c)) { const d = G.dir(c, e), b = G.dir(e, c), a = WAYS[d], z = WAYS[b]; V.push(G.at(c, a[0] * .5, h, a[1] * .5), G.at(e, z[0] * .5, h, z[1] * .5)); } });
    const last = L.at(-1), up0 = FACES[0][1], up1 = FACES[G.face(last)][1]; let best = null; for (let f = 2; f < 6; f++) for (const r of [.25, .45, .62]) for (const lift of [1, 1.7]) { const w = neg(FACES[f][1]); if (Math.abs(dot(w, up1)) > .9) continue; const P = [G.at(last, 0, lift, 0), mul(w, IN * r), G.at(G.start, 0, lift, 0)], T = [...V, ...(lift > 1 ? P : [P[1]])].filter((v, i, A) => { const a = A[(i + A.length - 1) % A.length], b = A[(i + 1) % A.length]; return Math.hypot(...cross(sub(v, a), sub(b, v))) > 1e-6; }), W = way(T, .45); let low = 9; for (let s = 0; s < W.len; s += .06) low = Math.min(low, this.clear(seed, this.out(mul(W.at(s).p, this.big)))); const score = Math.min(low, .17) - (lift > 1 ? .01 : 0); if (!best || score > best.score) best = { score, low, W }; }
    return best.W;
  }
  /* which way to look, and what is up, all along the road: worked out once, every STEP. Then evened out wherever it would turn too fast */
  looks(W) {
    const IN = this.G.IN, N = Math.ceil(W.len / STEP), ds = W.len / N, at = s => W.at(s).p, upAt = p => { let U = [0, 0, 0]; for (const F of FACES) U = add(U, mul(F[1], 1 / Math.max(.05, IN + dot(F[1], p)) ** 3)); return norm(U); }, P = Array.from({ length: N }, (_, i) => at(i * ds)), V = P.map(upAt), T = [], U = [], on = i => (i % N + N) % N;
    const tidy = (T, U) => { const c = dot(T, U), m = .62; if (Math.abs(c) > m) { const g = sub(T, mul(U, c)), l = Math.hypot(...g); if (l > .02) T = norm(add(mul(U, m * Math.sign(c)), mul(g, Math.sqrt(1 - m * m) / l))); } return [T, norm(sub(U, mul(T, dot(U, T))))]; };
    for (let i = 0; i < N; i++) { let t = [0, 0, 0], u = [0, 0, 0]; for (let k = -9; k <= 13; k++) { const w = 1 - Math.abs(k - 2) / 12.5; t = add(t, mul(sub(P[on(i + k + 2)], P[on(i + k - 2)]), w)); u = add(u, mul(V[on(i + k)], w)); } [T[i], U[i]] = tidy(norm(t), norm(u)); }
    const most = .13 * ds / STEP, turn = i => Math.max(Math.hypot(...sub(T[on(i + 1)], T[i])), Math.hypot(...sub(U[on(i + 1)], U[i]))); for (let r = 0; r < 500; r++) { const L = new Set(); for (let i = 0; i < N; i++) if (turn(i) > most) for (let k = -2; k <= 3; k++) L.add(on(i + k)); if (!L.size) break; const a = T.slice(), b = U.slice(); for (const i of L) { const p = on(i - 1), q = on(i + 1), t = norm(add(add(a[p], a[q]), a[i])), u = add(add(b[p], b[q]), b[i]); T[i] = t; U[i] = norm(sub(u, mul(t, dot(u, t)))); } }
    return { N, ds, T, U };
  }
  tour(s, seed) {
    this.lay(seed); if (!this.rt) { this.rt = this.road(seed); this.rt.L = this.looks(this.rt); } const { N, ds, T, U } = this.rt.L, x = s / ds, i = Math.floor(x), k = x - i, a = (i % N + N) % N, b = (a + 1) % N, t = norm(add(mul(T[a], 1 - k), mul(T[b], k))), u0 = add(mul(U[a], 1 - k), mul(U[b], k)), u = norm(sub(u0, mul(t, dot(u0, t))));
    return { p: mul(this.rt.at(s).p, this.big), T: t, U: u, yaw: Math.atan2(t[0], t[2]), pitch: Math.asin(clamp(t[1], -1, 1)), pace: .8 };
  }
}
