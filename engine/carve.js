/* carve.js — a carved wall all round the object, in place of the sky: a web of stone with round openings, suns, coils, domes and
   pearls in every size. It is the inside of a great shell in the same space, so it moves as a real thing does when one turns the
   object. Only the part behind the object and inside the picture is drawn */
import { rng, add, mul, mad, dot, cross, norm, perp, clamp, rotAbout } from './vec.js?v=2.36.0';
import { Builder, zone, Z } from './build.js?v=2.36.0';

const TAU = Math.PI * 2, RAD = 6.6, SIDE = 3, UP = [0, 1, 0];
const FACES = [[[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[-1, 0, 0], [0, 1, 0], [0, 0, -1]], [[0, 0, 1], [0, 1, 0], [-1, 0, 0]], [[0, 0, -1], [0, 1, 0], [1, 0, 0]], [[0, 1, 0], [0, 0, 1], [1, 0, 0]], [[0, -1, 0], [0, 0, -1], [1, 0, 0]]];
/* a point of face f; u, v from -1 to 1, spread so that all cells come out about equal */
const onFace = (f, u, v) => { const [w, a, b] = FACES[f], t = x => Math.tan(x * Math.PI / 4); return norm(add(w, add(mul(b, t(u)), mul(a, t(v))))); };
const faceOf = d => { let f = 0, m = -9; FACES.forEach(([w], i) => { const k = dot(w, d); if (k > m) { m = k; f = i; } }); const [w, a, b] = FACES[f], k = dot(w, d), g = x => Math.atan(x / k) * 4 / Math.PI, cell = x => clamp(Math.floor((g(x) + 1) / 2 * SIDE), 0, SIDE - 1); return f * SIDE * SIDE + cell(dot(b, d)) * SIDE + cell(dot(a, d)); };

/* rounds of every size, large ones first, none over another */
function rounds(R, small) {
  const L = [], grid = new Map(), C = .34, key = d => d.map(v => Math.floor(v / C)).join(), all = [];
  const near = (d, r) => { const n = Math.ceil((r + .30) / C), k = d.map(v => Math.floor(v / C)); for (let a = -n; a <= n; a++) for (let b = -n; b <= n; b++) for (let c = -n; c <= n; c++) for (const q of grid.get((k[0] + a) + ',' + (k[1] + b) + ',' + (k[2] + c)) || []) if (Math.hypot(q.d[0] - d[0], q.d[1] - d[1], q.d[2] - d[2]) < q.r + r) return true; return false; };
  for (const [n, lo, hi, gap] of small ? [[46, .17, .24, .035], [130, .10, .15, .025], [600, .046, .085, .014], [1500, .018, .04, .010]] : [[46, .17, .24, .035], [130, .10, .15, .025], [900, .046, .085, .014], [3600, .013, .04, .008]])
    for (let i = 0, k = 0; k < n && i < n * 14; i++) { const y = R.f(-1, 1), a = R() * TAU, q = Math.sqrt(1 - y * y), d = [q * Math.sin(a), y, q * Math.cos(a)], r = R.f(lo, hi); if (near(d, r + gap)) continue; const e = { d, r, kind: 0 }; const h = key(d); if (!grid.has(h)) grid.set(h, []); grid.get(h).push(e); L.push(e); k++; }
  return L;
}
function make(seed, small) {
  const R = rng(seed * 53 + 17), L = rounds(R, small), big = L.filter(q => q.r > .045), cells = Array.from({ length: 6 * SIDE * SIDE }, () => ({ B: new Builder(), inst: new Map() }));
  big.forEach((q, i) => { q.kind = q.r > .16 ? [0, 1, 2, 0, 3, 1][i % 6] : R.pick([0, 0, 1, 2, 3, 3, 4]); q.sink = q.r * RAD * [.62, .34, .10, .16, .85][q.kind]; q.tint = Math.floor(R() * 60000); });
  /* how far a place lies out from the shell: a swelling web, hollowed by the rounds */
  const C = .30, at = new Map(); for (const q of big) { const n = Math.ceil((q.r + .12) / C), k = q.d.map(v => Math.floor(v / C)); for (let a = -n; a <= n; a++) for (let b = -n; b <= n; b++) for (let c = -n; c <= n; c++) { const h = (k[0] + a) + ',' + (k[1] + b) + ',' + (k[2] + c); let l = at.get(h); if (!l) at.set(h, l = []); l.push(q); } }
  const relief = d => { let e = 9, w = null; for (const q of at.get(d.map(v => Math.floor(v / C)).join()) || []) { const k = Math.hypot(q.d[0] - d[0], q.d[1] - d[1], q.d[2] - d[2]) - q.r; if (k < e) { e = k; w = q; } } if (e < 0) { const t = clamp(1 + e / w.r, 0, 1); return [-w.sink * (1 - t ** 4), w]; } const s = Math.min(1, e / .075); return [.34 * s * (2 - s) + .05 * Math.sin(d[0] * 21 + seed) * Math.sin(d[1] * 19) * s, null]; };
  const place = (d, h) => mul(d, RAD - h), web = [zone(Z.METAL, 700), zone(Z.BONE, 701), zone(Z.PLAIN, 702 + seed % 9), zone(Z.BAND, 703 + seed % 9)][seed % 4], N = small ? 40 : 74;
  for (let f = 0; f < 6; f++) for (let i = 0; i < SIDE; i++) for (let j = 0; j < SIDE; j++) {
    const { B } = cells[f * SIDE * SIDE + i * SIDE + j], V = [], u0 = -1 + 2 * i / SIDE, v0 = -1 + 2 * j / SIDE, st = 2 / SIDE / N, dir = (a, b) => onFace(f, u0 + a * st, v0 + b * st), H = [];
    for (let a = -1; a <= N + 1; a++) for (let b = -1; b <= N + 1; b++) { const d = dir(a, b), [h, w] = relief(d); H.push({ d, p: place(d, h), w }); }
    const W = N + 3, g = (a, b) => H[(a + 1) * W + b + 1], base = B.n; for (let a = 0; a <= N; a++) for (let b = 0; b <= N; b++) { const q = g(a, b), n0 = norm(cross(add(g(a + 1, b).p, mul(g(a - 1, b).p, -1)), add(g(a, b + 1).p, mul(g(a, b - 1).p, -1)))), n = dot(n0, q.d) > 0 ? mul(n0, -1) : n0, w = q.w, z = w ? w.kind === 4 ? zone(Z.DARK, 704) : zone([Z.BAND, Z.ORN, Z.BAND, Z.PLAIN][w.kind], w.tint) : web; B.vert(q.p, n, (u0 + a * st) * 9, (v0 + b * st) * 9, z); }
    for (let a = 0; a < N; a++) for (let b = 0; b < N; b++) { const o = base + a * (N + 1) + b; B.tri(o, o + 1, o + N + 1); B.tri(o + 1, o + N + 2, o + N + 1); }
  }
  const put = (part, p, n, s, o = {}) => { const c = cells[faceOf(norm(p))], f = rotAbout(perp(n), n, R() * TAU), X = cross(n, f); let a = c.inst.get(part); if (!a) c.inst.set(part, a = []); a.push(X[0] * s, n[0] * s, f[0] * s, p[0], X[1] * s, n[1] * s, f[1] * s, p[1], X[2] * s, n[2] * s, f[2] * s, p[2], o.seed == null ? Math.floor(R() * 60000) : o.seed, o.house || 0, o.tile || (s > .3 ? 2 : 1), 0, 0, 0, 0, 0); };
  for (const q of L) {
    const n = mul(q.d, -1), r = q.r * RAD, c = place(q.d, 0), u = perp(n), v = cross(n, u), { B } = cells[faceOf(q.d)], rim = (a, k, h) => mad(mad(mad(c, u, Math.cos(a) * r * k), v, Math.sin(a) * r * k), n, h + r * r * k * k / (2 * RAD));
    if (q.r <= .045) { put(R.ok(.25) ? 'ball' : 'pearl', mad(c, n, .20 + r * .35), n, r * .92, { seed: 40 + Math.floor(R() * 5), tile: 1 }); continue; }
    /* a gold lip round every opening, and pearls or teeth along it */
    B.tube(Array.from({ length: r > .6 ? 44 : 26 }, (_, i) => rim(i / (r > .6 ? 44 : 26) * TAU, 1.02, .10)), Math.min(.075, .03 + r * .055), 6, zone(Z.METAL, q.tint % 7), { closed: true, tu: 1 });
    const large = r > .95, m = Math.round(clamp(r * (large ? 24 : 22), 10, 40)), teeth = R.ok(.4); if (!small || r > .5) for (let i = 0; i < m; i++) { const a = i / m * TAU; if (teeth) { const s = r * .105, A = rim(a - .10, .985, .09), E = rim(a + .10, .985, .09), T = rim(a, .985 - .20, .06 - q.sink * .25), h = mad(rim(a, .93, .10), n, .03); B.tri(B.vert(A, n, .5, .5, zone(Z.BONE, 9)), B.vert(E, n, .5, .5, zone(Z.BONE, 9)), B.vert(h, n, .5, .5, zone(Z.BONE, 9))); B.quad(A, h, T, T, zone(Z.BONE, 9)); B.quad(h, E, T, T, zone(Z.BONE, 9)); } else put('pearl', rim(a, 1.13, .22), n, Math.min(.075, r * .085), { seed: 50 + i % 2 }); }
    const low = mad(c, n, -q.sink), k = q.kind;
    if (k === 0) { put(R.pick(['sun', 'sun', 'port', 'sunflower', 'gear32']), mad(low, n, .01), n, r * .62); if (large) put('ball', mad(low, n, r * .34), n, r * .20); }
    else if (k === 1) {      // a coil that winds in from the lip
      const P = [], hand = R.ok(.5) ? 1 : -1, a0 = R() * TAU; for (let a = 0; a < TAU * 2.2; a += .17) { const e = Math.exp(-.16 * a); P.push(add(mad(mad(low, u, Math.cos(a0 + a * hand) * r * .80 * e), v, Math.sin(a0 + a * hand) * r * .80 * e), mul(n, r * (.12 + .42 * (1 - e))))); }
      B.tube(P, t => r * .175 * Math.exp(-.16 * t * TAU * 2.2) * Math.sqrt(Math.min(1, t * 9 + .02)), 10, zone([Z.SCROLL, Z.BAND, Z.PLAIN][q.tint % 3], q.tint), { caps: true, tu: q.tint % 3 ? 2 : 1, stretch: q.tint % 3 ? 1 : TAU }); }
    else if (k === 2) put(R.ok(.5) ? 'dome' : 'ball', mad(low, n, .02), n, r * .74, { house: 2 });
    else if (k === 3) put(R.pick(['medal', 'medal', 'port', 'vortex']), mad(low, n, .01), n, r * .74);
    else { put('ball', mad(low, n, r * .55), n, r * .30, { house: 3 }); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; put('pearl', mad(mad(mad(low, u, Math.cos(a) * r * .5), v, Math.sin(a) * r * .5), n, r * .4), n, r * .06); } }
    /* round the large ones a horn: it leaves the wall, bends round the opening and ends in a point */
    if (r > .62) { const P = [], hand = R.ok(.5) ? 1 : -1, a0 = R() * TAU, span = R.f(2.6, 4.6), th = R.f(.15, .22) * Math.sqrt(r), M = 40; for (let i = 0; i <= M; i++) { const t = i / M; P.push(rim(a0 + hand * span * t, 1.20 + .20 * t * t, .16 + .42 * Math.sin(Math.min(1, t * 1.15) * Math.PI) - .5 * Math.max(0, 1 - t * 9))); }
      B.tube(P, t => th * (1.08 - t), 12, zone([Z.BAND, Z.PLAIN, Z.SCROLL][q.tint % 3], q.tint + 9), { tu: q.tint % 3 === 2 ? 1 : 2, stretch: q.tint % 3 === 2 ? TAU : 1 }); }
  }
  return cells.map(({ B, inst }) => ({ baked: B.done(), parts: [...inst].map(([name, a]) => ({ name, data: new Float32Array(a), n: a.length / 20 })), rings: [], keep: true }));
}
export class Carved {
  constructor(R) { this.R = R; this.key = ''; this.W = []; }
  free() { this.W.forEach(w => w.free()); this.W = []; this.key = ''; }
  /* the pieces of the wall that the camera c sees behind the object */
  items(c, aspect, seed, small) {
    const key = seed + '|' + small; if (key !== this.key) { this.free(); this.key = key; this.W = make(seed, small).map((g, i) => this.R.upload(null, g, seed + 5)); }
    const tn = Math.tan(c.fov * Math.PI / 360), f = norm(add(c.at, mul(c.eye, -1))), X = norm(cross(f, c.up || UP)), Y = cross(X, f), corner = c.dist * tn * Math.hypot(1, aspect), s = Math.max(1, (corner + Math.hypot(...c.at)) / 5.2), size = RAD * s * .56, cx = 1 / Math.hypot(1, tn * aspect), cy = 1 / Math.hypot(1, tn), out = [];
    const M = new Float32Array([s, 0, 0, 0, 0, s, 0, 0, 0, 0, s, 0, 0, 0, 0, 1]), eye = norm(c.eye);
    this.W.forEach((W, i) => { const face = Math.floor(i / (SIDE * SIDE)), k = i % (SIDE * SIDE), d = onFace(face, -1 + 2 * (Math.floor(k / SIDE) + .5) / SIDE, -1 + 2 * (k % SIDE + .5) / SIDE); if (dot(d, eye) > .42) return; const q = add(mul(d, RAD * s), mul(c.eye, -1)), z = dot(q, f); if (z < -size) return; if ((Math.abs(dot(q, X)) - z * tn * aspect) * cx > size || (Math.abs(dot(q, Y)) - z * tn) * cy > size) return; out.push({ W, M, scale: s, bright: true, dim: .76, lod: Math.max(.5, z), wall: true }); });
    return { items: out, far: Math.hypot(...c.eye) + RAD * s + 1.2 };
  }
}
