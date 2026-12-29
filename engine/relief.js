/* relief.js — a picture as a world. Its light and dark parts become hills and valleys, and it goes on for ever: every copy is
   the mirror image of its neighbors, so what meets at an edge is the same on both sides, in color, in height and in slope.
   It can lie as a landscape, or line a canyon or a hallway. Towers, plants and people live on all of its sides. */
import { add, mul, cross, clamp, mix, norm, smooth, rng } from './vec.js?v=2.34.0';
import { zone } from './build.js?v=2.34.0';
import { RUN } from './accrete.js?v=2.34.0';
import { ODDITIES } from './critters.js?v=2.34.0';
import { towers, SMALL } from './ways.js?v=2.34.0';
import { UP, X, ZZ, TAU, seat, unseat, gather } from './place.js?v=2.34.0';
export const LAYS = { ground: 'A landscape', both: 'Floor and ceiling', canyon: 'A canyon', round: 'A hallway' };
const N = SMALL ? 104 : 176, M = 72, ROOM = .85, wrap = (v, n) => ((v % n) + n) % n, fold = t => { const u = wrap(t, 2); return u > 1 ? 2 - u : u; };
/* the mean over a box, three times, which is nearly a bell. Past the edge it finds the mirror image */
function soften(H, w, h, r) {
  if (r < .5) return H; const k = Math.max(1, Math.round(r)), at = (i, n) => { i = Math.abs(i) % (2 * (n - 1)); return i >= n ? 2 * (n - 1) - i : i; }; let a = H, b = new Float32Array(w * h);
  for (let p = 0; p < 3; p++) for (const across of [true, false]) { const n = across ? w : h, m = across ? h : w, s = across ? 1 : w, t = across ? w : 1; for (let j = 0; j < m; j++) { let sum = 0; for (let i = -k; i <= k; i++) sum += a[j * t + at(i, n) * s]; for (let i = 0; i < n; i++) { b[j * t + i * s] = sum / (2 * k + 1); sum += a[j * t + at(i + k + 1, n) * s] - a[j * t + at(i - k, n) * s]; } } [a, b] = [b, a === H ? new Float32Array(w * h) : a]; } return a;
}
const look = (H, w, h, s, t) => { const x = fold(s) * (w - 1), y = fold(t) * (h - 1), i = Math.min(w - 2, Math.floor(x)), j = Math.min(h - 2, Math.floor(y)), u = x - i, v = y - j, o = j * w + i; return mix(mix(H[o], H[o + 1], u), mix(H[o + w], H[o + w + 1], u), v); };
export class Relief {
  constructor(hash) { this.hash = hash; this.key = this.made = ''; this.set({}); }
  /* what it is made of. src: a canvas, id: which one. quick: a slider is on the move, so nobody is asked to live there just yet */
  set(o) {
    o = { id: -1, src: null, depth: 1, soft: .35, dark: false, size: 8, lies: 'ground', life: 1, ...o }; this.o = o; const key = [o.id, o.depth, o.soft, o.dark, o.size].join(), made = [key, o.lies, o.life > 0 && !o.quick ? o.life : 0].join();
    if (key !== this.key) { this.key = key; this.shape(o); }
    if (made !== this.made) { this.made = made; if (this.W) for (const w of Object.values(this.W).flat()) w.free(); this.W = null; this.crown = null; }
  }
  shape({ src, id, depth, soft, dark, size }) {
    const asp = src ? clamp(src.width / src.height, .25, 4) : 1; this.w = size * Math.sqrt(asp); this.l = size / Math.sqrt(asp); this.nx = clamp(Math.round(N * Math.sqrt(asp)), 48, 320); this.nz = clamp(Math.round(N / Math.sqrt(asp)), 48, 320); this.A = .15 * size * depth; const w = this.nx + 1, h = this.nz + 1;
    /* how light it is, from its darkest to its lightest */
    if (this.lit !== id || !this.tone || this.tone.length !== w * h) {
      this.lit = id; const T = this.tone = new Float32Array(w * h); if (src) { const c = Object.assign(document.createElement('canvas'), { width: w, height: h }), g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; let s = src; while (s.width > w * 2.2 && s.height > h * 2.2) { const q = Object.assign(document.createElement('canvas'), { width: s.width >> 1, height: s.height >> 1 }); q.getContext('2d').drawImage(s, 0, 0, q.width, q.height); s = q; } g.drawImage(s, 0, 0, w, h); const D = g.getImageData(0, 0, w, h).data; for (let i = 0; i < T.length; i++) T[T.length - 1 - i] = (.299 * D[i * 4] + .587 * D[i * 4 + 1] + .114 * D[i * 4 + 2]) / 255; }
      const L = Float32Array.from(T).sort(), a = L[Math.floor(L.length * .02)], b = L[Math.floor(L.length * .98)], k = 1 / Math.max(.12, b - a); for (let i = 0; i < T.length; i++) T[i] = clamp((T[i] - a) * k, 0, 1);
    }
    /* broad shapes carry it, and a little of what is fine stays on top */
    const u = w / 176, big = soften(this.tone, w, h, (1.5 + soft * 11) * u), fine = soften(this.tone, w, h, (.6 + soft * 4.5) * u), H = this.H = new Float32Array(w * h); for (let i = 0; i < H.length; i++) { const v = big[i] * .72 + fine[i] * .28; H[i] = this.A * (dark ? 1 - v : v); }
  }
  /* places in the first copy run from 0 to w and from 0 to l. Its left is on the left of whoever travels on, and its top is far away */
  h(x, z) { return look(this.H, this.nx + 1, this.nz + 1, x / this.w, z / this.l); }
  get mid() { return this.w / 2; }
  /* half as wide as the way between the walls, and as high as the ceiling */
  get side() { return this.A + ROOM + .85; } get roof() { return 2 * (this.A + ROOM) + 1.5; }
  get walled() { return this.o.lies === 'canyon' || this.o.lies === 'round'; } get roofed() { return this.o.lies === 'both' || this.o.lies === 'round'; }
  extra() { return towers(); }
  parts(kit) { const land = this.land(), n = this.o.life > 0 && !this.o.quick ? 2 : 0; return { land: [{ parts: [], pose: () => [], actors: 0, cast: [], baked: land, rings: [], keep: true, tone: 700 }], life: Array.from({ length: n }, (_, k) => this.people(kit, k, land)) }; }
  land() {
    const { nx, nz, w, l, H } = this, W = nx + 1, V = new Float32Array(W * (nz + 1) * 9), I = new Uint32Array(nx * nz * 6), at = (i, j) => H[(j < 0 ? -j : j > nz ? 2 * nz - j : j) * W + (i < 0 ? -i : i > nx ? 2 * nx - i : i)], dx = w / nx, dz = l / nz, z = zone(16, 1); let o = 0, q = 0;
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const a = (at(i - 1, j) - at(i + 1, j)) / (2 * dx), b = (at(i, j - 1) - at(i, j + 1)) / (2 * dz), k = 1 / Math.hypot(a, 1, b); V.set([i * dx, H[j * W + i], j * dz, a * k, k, b * k, 1 - i / nx, 1 - j / nz, z], o); o += 9; }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * W + i, b = a + 1, c = a + W, d = c + 1; if ((i + j) & 1) I.set([a, c, b, b, c, d], q); else I.set([a, c, d, a, d, b], q); q += 6; }
    return { v: V, i: I };
  }
  /* those who live there. They stay clear of the edges, since beyond them everything is the other way round */
  people(kit, k, land) {
    const q = kit(930 + k), { R, put, who } = q, { w, l } = this, T = [], much = this.o.life * clamp(w * l / 64, .3, 2.2) * (SMALL ? .5 : 1), h = (x, z) => this.h(x, z), turned = a => { const f = [Math.sin(a), 0, Math.cos(a)]; return [cross(UP, f), UP, f]; };
    const spot = (r, tilt) => { for (let i = 0; i < 160; i++) { const x = R.f(r + .1, w - r - .1), z = R.f(r + .1, l - r - .1), L = [h(x, z), h(x - r, z), h(x + r, z), h(x, z - r), h(x, z + r)], lo = Math.min(...L), hi = Math.max(...L); if (hi - lo > tilt * r || T.some(t => Math.hypot(t[0] - x, t[1] - z) < t[2] + r + .05)) continue; T.push([x, z, r]); return [x, lo, z]; } return null; }, times = n => Math.round(n * much);
    this.crown ||= []; const TALL = [6.1, 6.6, 4.4, 4.5, 5.6];
    for (let i = 0; i < times(16); i++) { const r = R.f(.08, .17), p = spot(r, 1.6); if (!p) continue; const kind = R.i(0, 4), A = turned(R() * TAU), tall = R.f(.40, ROOM - .1); put('cany' + kind, [p[0], p[1] - .03, p[2]], A[0], A[1], A[2], [r, tall / TALL[kind], r], { tile: 1 }); this.crown.push([p[0], p[2], r, p[1] + tall]); }
    for (let i = 0; i < times(30); i++) { const r = R.f(.05, .12), p = spot(r, 1.2), A = turned(R() * TAU); if (p) put(R.pick(['shroom', 'parasol', 'agave', 'thistle', 'dome', 'finial', 'tree', 'helix', ...ODDITIES]), [p[0], p[1] - .01, p[2]], A[0], A[1], A[2], r, { tile: 1 }); }
    for (let i = 0; i < times(6); i++) { const p = spot(.05, 1.5); if (p) { put('rodm', [p[0], p[1] + .15, p[2]], X, UP, ZZ, [.010, .19, .010]); put('ball', [p[0], p[1] + .37, p[2]], X, UP, ZZ, .052, { house: 3 }); } }
    for (let i = 0; i < times(44); i++) { const p = spot(.09, .5), a = R() * TAU; if (p) who(R.pick(['stand', 'point', 'stand', 'rest']), p, [Math.sin(a), 0, Math.cos(a)], { idle: 1 }); }
    /* walks, as level as the ground lets them be */
    for (let i = 0; i < times(26); i++) { const p = spot(.10, .6); if (!p) continue; let x = p[0], z = p[2], a = R() * TAU; const P = []; for (let n = 0; n < 70; n++) { P.push([x, h(x, z), z]); let best = null; for (const t of [0, .12, -.12, .3, -.3, .6, -.6]) { const u = x + Math.sin(a + t) * RUN, v = z + Math.cos(a + t) * RUN, c = Math.abs(h(u, v) - h(x, z)) + Math.abs(t) * .004; if (u > .15 && v > .15 && u < w - .15 && v < l - .15 && (!best || c < best.c)) best = { u, v, c, a: a + t }; } if (!best || best.c > .03) break; x = best.u; z = best.v; a = best.a; } if (P.length > 6) who('stand', P[2], norm([P[3][0] - P[2][0], 0, P[3][2] - P[2][2]]), { path: P, at: 2, dir: 1 }); }
    const n = land.v.length / 9, o = q.B.v.length / 9; for (let i = 0; i < n * 9; i++) q.B.v.push(land.v[i]); for (let i = 0; i < land.i.length; i++) q.B.i.push(land.i[i] + o); const g = q.done(true, true); g.baked = { v: new Float32Array(0), i: new Uint32Array(0) }; return Object.assign(g, { tone: 701 + k });      // the ground was only there to stand on
  }
  scene(o) {
    const { seed, at, eye, sea, t } = o, g = gather(o, 5), { w, l, A, side, roof } = this, far = (o.lean ? 19 : 27) * (this.o.lies === 'both' ? .74 : 1), r = Math.hypot(w, l) / 2 + A, cx = this.mid, V = this.W.life;
    /* copy a, b of a side. S: where its left to right, its depth and its foot to top point, O: where it begins */
    const copy = (S, O, a, b, face, sun) => { const [sx, up, sz] = S, fx = a & 1 ? -1 : 1, fz = b & 1 ? -1 : 1, Q = [mul(sx, fx), up, mul(sz, fz)], p = add(O, add(mul(sx, (a + (fx < 0 ? 1 : 0)) * w), mul(sz, (b + (fz < 0 ? 1 : 0)) * l))), c = add(O, add(add(mul(sx, (a + .5) * w), mul(sz, (b + .5) * l)), mul(up, A / 2))), e = [0, 1, 2].map(i => eye[i] - c[i]), out = (d, n) => Math.max(0, Math.abs(e[0] * d[0] + e[1] * d[1] + e[2] * d[2]) - n), D = Math.hypot(out(sx, w / 2), out(sz, l / 2), out(up, A / 2)); if (D > far) return;
      g.put(this.W.land[0], seat(Q, p), c, r, { dist: Math.max(.03, D), tint: 0, sun: sun && undefined }); if (V.length && D < far * .8) g.put(V[Math.floor(this.hash(seed + face * 7, a, b) * V.length)], seat(Q, p), c, r, { dist: Math.max(.03, D), tint: 1 + Math.floor(this.hash(seed + face, a, b) * 900), sun: sun && undefined, inv: unseat(Q, p) }); };
    const a0 = Math.floor(at[0] / w), b0 = Math.floor(at[2] / l), nx = this.walled ? Math.ceil(side / w) : Math.ceil(far / w), nz = Math.ceil(far / l), O = [-at[0], 0, -at[2]], from = this.walled ? 0 : a0;
    for (let a = from - nx; a <= from + nx; a++) { if (this.walled && ((a + 1) * w < cx - side || a * w > cx + side)) continue; for (let b = b0 - nz; b <= b0 + nz; b++) { copy([X, UP, ZZ], O, a, b, 1, true); if (this.roofed) copy([X, [0, -1, 0], ZZ], [O[0], roof, O[2]], a, b, 2, false); } }
    if (this.walled) { const n = Math.ceil(far / w), c0 = Math.floor(at[2] / w), high = this.roofed ? roof : 2 * l; for (let a = c0 - n; a <= c0 + n; a++) for (let b = 0; b * l < high; b++) { copy([ZZ, X, UP], [cx - side - at[0], 0, -at[2]], a, b, 3, false); copy([ZZ, [-1, 0, 0], UP], [cx + side - at[0], 0, -at[2]], a, b, 4, false); } }
    if (sea) for (let j = -1; j < 3; j++) { const b = Math.floor(at[2] / 7) + j; sea.jelly((W, Q, q, r, s, tint) => { const x = cx + (b & 1 ? .7 : -.7), z = (b + .5) * 7, c = [x - at[0], this.h(x, z) + (this.walled || this.roofed ? .9 : 1.9), z - at[2]]; Q[12] += c[0]; Q[13] += c[1]; Q[14] += c[2]; g.put(W, Q, add(q, c), r, { scale: s, tint }); }, [0, 0, 0], .30, t, (b & 31) + 2); }
    const f = o.view.f; return { items: g.list(), bend: [0, 0], at: [at[0], at[2]], near: .03, far: far + 2 * r, fog: [far * .26, far * .5, .9, far], shadow: [f[0] * 4, this.A * .6, f[2] * 4, 8], ...(this.roofed ? { light: norm([.55, .62, -.55]) } : {}) };
  }
  /* ── for whoever travels ── */
  mode(T, how) { this.how = how; if (this.walled) T.p[0] = clamp(T.p[0], this.mid - .5, this.mid + .5); }
  floor(p) { let m = 0; for (const [x, z] of [[0, 0], [.1, 0], [-.1, 0], [0, .1], [0, -.1]]) m = Math.max(m, this.h(p[0] + x, p[2] + z)); return m; }
  clear(seed, p) {
    let d = this.how === 'walk' ? 9 : (p[1] - this.h(p[0], p[2])) * .8; if (this.roofed) d = Math.min(d, (this.roof - this.h(p[0], p[2]) - p[1]) * .8);
    if (this.walled) { const x = p[0] - this.mid, k = look(this.H, this.nx + 1, this.nz + 1, p[2] / this.w, p[1] / this.l); d = Math.min(d, (this.side - Math.abs(x) - k) * .8); } return d;
  }
  top(p) { return this.roofed ? this.roof - this.h(p[0], p[2]) - .12 : this.o.size * 1.3 + this.A; } pace(p) { return clamp(.7 + (p[1] - this.A) * .16, .7, 1.7); }
  /* the ground with everything on it, smoothed so that one can fly along above it and never touch it */
  roll(x, z) {
    if (!this.over || this.overOf !== this.made) {
      this.overOf = this.made; const n = M, H = new Float32Array(n * n), { w, l } = this, r = [Math.max(1, Math.round(.45 / w * n)), Math.max(1, Math.round(.45 / l * n))]; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) H[j * n + i] = this.h(i / (n - 1) * w, j / (n - 1) * l);
      const D = new Float32Array(n * n), at = i => i < 0 ? -i : i >= n ? 2 * (n - 1) - i : i; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { let m = 0; for (let b = -2 * r[1]; b <= 2 * r[1]; b++) for (let a = -2 * r[0]; a <= 2 * r[0]; a++) m = Math.max(m, H[at(j + b) * n + at(i + a)]); D[j * n + i] = m; } this.over = soften(D, n, n, Math.min(...r) * .66);
    } return look(this.over, M, M, x / this.w, z / this.l);
  }
  tour(s, seed) {
    const z0 = this.l * .5, wide = this.walled ? .22 : this.w * .30, cx = this.mid, life = this.o.life > 0 ? ROOM * .72 : 0, up = v => smooth(.30, .95, .5 - .5 * Math.cos(v * .17 + 1.1)), at = v => {
      const x = cx + wide * Math.sin(v * (this.walled ? .33 : .115) + seed % 7), z = z0 + v, base = this.roll(x, z); return [x, this.roofed ? this.roof / 2 + .22 * Math.sin(v * .27) : base + life + .30 + up(v) * (this.walled ? 1.5 : this.o.size * .52), z]; };
    const p = at(s), q = at(s + 1.6), b = at(s - .8), yaw = Math.atan2(q[0] - b[0], q[2] - b[2]), n = at(s + 3.2), next = Math.atan2(n[0] - p[0], n[2] - p[2]), k = this.roofed ? 0 : up(s); return { p, yaw, pitch: Math.atan2(q[1] - b[1], 2.4) * .8 - (this.roofed ? 0 : this.walled ? .10 + .20 * k : .20 + .62 * k), bank: .5 * (next - yaw), pace: 1 + .5 * k };
  }
}
