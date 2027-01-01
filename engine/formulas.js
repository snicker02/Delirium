/* formulas.js — four more worlds after formulas of JWildfire, written anew for this place: Kleinian3D, KIFS3D, PenroseFold and Chladni.
   Bubble cathedral: balls packed so tightly that every gap holds a smaller ball, and every gap beside that one again.
   Folded crystals: every tower is one crystal that carries copies of itself, and those carry copies again.
   Never-repeating city: two kinds of tiles that fit together for ever, and nowhere in the same order twice.
   Singing ground: a plain that swings the way a metal plate does. Pearls roll to the lines that stay still. */
import { add, sub, mul, mad, dot, cross, norm, clamp, mix, smooth } from './vec.js?v=2.59.0';
import { Z, zone, Builder } from './build.js?v=2.59.0';
import { whole } from './ways.js?v=2.59.0';
import { pattern } from './temple.js?v=2.59.0';
import { UP, X, ZZ, TAU, seat, unseat, gather, heading, way } from './place.js?v=2.59.0';
import { Floats } from './folding.js?v=2.59.0';
import { Sheet, num, lit, peopled } from './sheets.js?v=2.59.0';

const I = [X, UP, ZZ], wrap = (v, n) => ((v % n) + n) % n, O = k => zone(Z.ORN, k), M = k => zone(Z.METAL, k), B4 = k => zone(Z.BAND, k), part = f => { const b = new Builder(); f(b); return b.done(); };
/* a batch of one part whose places are written anew for every picture: 20 numbers each */
const row = (D, i, A, s, p) => { const o = i * 20; for (let k = 0; k < 3; k++) { D[o + k * 4] = A[0][k] * s[0]; D[o + k * 4 + 1] = A[1][k] * s[1]; D[o + k * 4 + 2] = A[2][k] * s[2]; D[o + k * 4 + 3] = p[k]; } };
const batch = (name, n, seed, tile = () => 1) => { const data = new Float32Array(n * 20); for (let i = 0; i < n; i++) { data[i * 20 + 12] = seed(i); data[i * 20 + 14] = tile(i); } return { name, data, n }; };
const lively = (q, parts, write) => { const g = q.done(true, true), old = g.pose, had = g.actors; g.parts.push(...parts); g.actors = had + 1; /* always as they are now, however far off, and they leave no trails */ g.always = true; g.mute = new Set(parts.map(p => p.name)); g.pose = (t, share) => { write(t); return [...(had ? old(t, share) : []), ...parts.map(p => p.name)]; }; return g; };
const dice = (a, b = 0) => { let h = Math.imul(a + 71, 374761393) ^ Math.imul(b + 29, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

/* ── bubble cathedral ── */
const S = 15, H3 = Math.sqrt(3) / 2, LEAST = .024, NECK = 1.55 / S;
const flat = (i, j) => [i + j / 2, j * H3], A1 = [1.5, H3], A2 = [0, 2 * H3];
/* five balls that all touch: leave one out and there is just one other that takes its place. Every such swap fills a gap (Soddy and Gosset).
   The floor and the ceiling count as balls without an end. A ball is [1/r, its middle / r, (its middle squared - r squared) / r] */
function packed() {
  const big = ([x, y]) => [2, 2 * x, 2 * y, 1, 2 * (x * x + y * y + .25 - .25)], found = new Map(), out = []; const home = v => { const u = v[0] / 1.5, w = (v[1] - u * H3) / (2 * H3), a = Math.floor(u + 1e-4), b = Math.floor(w + 1e-4); return [v[0] - a * 1.5, v[1] - a * H3 - b * 2 * H3, v[2]]; };
  const keep = c => { const r = 1 / c[0], p = home([c[1] * r, c[2] * r, c[3] * r]), k = p.map(v => Math.round(v * 2e3)).join(); if (found.has(k)) return; found.set(k, 1); out.push({ c: p, r }); };
  /* many ways of swapping lead to the same five balls: each five is looked at once */
  const seen = new Set(), go = (Q, last) => { const id = Q[0].map((_, k) => Math.round(Q.reduce((s, q) => s + q[k] * (1 + .37 * k), 0) * 500)).join(); if (seen.has(id)) return; seen.add(id); for (let i = 0; i < 5; i++) { if (i === last) continue; const n = Q[0].map((_, k) => Q.reduce((s, q, j) => s + (j === i ? -q[k] : q[k]), 0)); if (n[0] < 2.5 || 1 / n[0] < LEAST) continue; keep(n); const N = Q.slice(); N[i] = n; go(N, i); } };
  for (let i = 0; i < 3; i++) for (let j = 0; j < 1; j++) for (const t of [[[0, 0], [1, 0], [0, 1]], [[1, 0], [0, 1], [1, 1]]]) { const V = t.map(([a, b]) => big(flat(i + a, j + b))); go([[0, 0, 0, -1, 0], [0, 0, 0, 1, 2], ...V], -1); } return out;
}
export class Foam extends Floats {
  told(o) { super.told(o); this.ask = o.fold || {}; this.now = o.t; this.k = num(this.ask, 'bubble', .97, .7, 1); this.move = num(this.ask, 'pace', 1, 0, 3); }
  /* what is left when the caves are taken out: two of three great balls are hollow, and the ways between them are cleared */
  balls() {
    if (Foam.all) return Foam.all; const room = [], near = []; for (let i = -4; i <= 6; i++) for (let j = -4; j <= 6; j++) if (wrap(i - j, 3)) for (const [a, b] of [[1, 0], [0, 1], [-1, 1]]) if (wrap(i + a - j - b, 3)) near.push([flat(i, j), flat(i + a, j + b)]);
    const off = c => Math.min(...near.map(([a, b]) => { const u = [b[0] - a[0], b[1] - a[1]], t = clamp((c[0] - a[0]) * u[0] + (c[1] - a[1]) * u[1], 0, 1); return Math.hypot(c[0] - a[0] - t * u[0], c[1] - a[1] - t * u[1], c[2] - .5); })); void room;
    const L = [{ c: [0, 0, .5], r: .5 }, ...packed().filter(b => off(b.c) > b.r + NECK)].map(b => ({ c: [b.c[0] * S, (b.c[2] - .5) * S, b.c[1] * S], r: b.r * S })).sort((a, b) => b.r - a.r);
    /* those near a point are looked up in boxes. A1 and A2: from one lot of balls to the next */
    const box = new Map(), W = 2.5; for (const b of L) for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { const c = [b.c[0] + i * A1[0] * S, b.c[1], b.c[2] + (i * A1[1] + j * A2[1]) * S], r = b.r + 1.3; if (c[0] < -r || c[0] > A1[0] * S + r || c[2] < -r - 2 || c[2] > 3 * H3 * S + r + 2) continue; for (let x = Math.floor((c[0] - r) / W); x <= (c[0] + r) / W; x++) for (let y = Math.floor((c[1] - r) / W); y <= (c[1] + r) / W; y++) for (let z = Math.floor((c[2] - r) / W); z <= (c[2] + r) / W; z++) { const k = x * 10000 + y * 100 + z; box.has(k) ? box.get(k).push([...c, b.r]) : box.set(k, [[...c, b.r]]); } }
    return Foam.all = { L, box, W };
  }
  extra() { const ball = (n, m) => part(b => b.sphere([0, 0, 0], 1, n, m, O(1), { tu: 6, tv: 3 })); return { foam0: ball(24, 40), foam1: ball(12, 20), foam2: ball(7, 11) }; }
  parts(kit) {
    const { L } = this.balls(), groups = [[], [], []]; L.forEach((b, i) => groups[b.r > 2 ? 0 : b.r > .8 ? 1 : 2].push({ ...b, i })); const self = this;
    return { foam: [0, 1].map(v => { const q = kit(2001 + v), tops = [], P = groups.map((l, k) => batch('foam' + k, l.length, i => Math.floor(dice(l[i].i, v + 3) * 60000), i => k ? .5 : l[i].r > 5 ? 2.5 : 1));
      /* what grows on the balls */
      const kinds = ['turret', 'dome', 'finial', 'drum'], T = kinds.map(() => []); for (const b of L) { if (b.r > 5 || b.r < .5) continue; const n = b.r > 2 ? 7 : b.r > 1 ? 3 : 1; for (let j = 0; j < n; j++) { const y = dice(b.r * 1e4 | 0, j + 9) * 1.6 - .6, a = dice(b.r * 1e4 | 0, j + 40) * TAU, h = Math.sqrt(Math.max(0, 1 - y * y)), up = [h * Math.cos(a), y, h * Math.sin(a)], x = norm(cross(up, Math.abs(y) > .9 ? X : UP)); T[Math.floor(dice(b.r * 1e4 | 0, j + 70) * 4)].push({ b, A: [x, up, cross(x, up)], s: b.r * (.16 + .08 * dice(j, b.r * 100 | 0)) }); } }
      T.forEach((l, k) => { if (l.length) tops.push({ l, p: batch(kinds[k], l.length, i => Math.floor(dice(i, k + v * 7) * 60000)) }); });
      const size = (b, t) => b.r * (b.r > 5 ? 1 : self.k + .03 * Math.sin(t * .22 * self.move + b.r * 91));
      return lively(q, [...P.filter(p => p.n), ...tops.map(t => t.p)], t => { groups.forEach((l, k) => l.forEach((b, i) => { const r = size(b, t); row(P[k].data, i, I, [r, r, r], b.c); })); for (const { l, p } of tops) l.forEach(({ b, A, s }, i) => { const r = size(b, t); row(p.data, i, A, [s, s, s], mad(b.c, A[1], r - s * .05)); }); }); }) };
  }
  /* houses on the great balls that are left: they stand out to all sides */
  homes(seed, a, b) { const L = []; for (let i = 0; i < 9; i++) { const f = (i % 6 + (i > 5 ? .5 : 0)) / (i > 5 ? 3 : 6) * TAU + TAU / 12, y = i > 5 ? .62 : -.12, h = Math.sqrt(1 - y * y), up = [h * Math.cos(f), y, h * Math.sin(f)], x = norm(cross(UP, up)); L.push({ up, A: [x, up, cross(x, up)], c: this.cell(seed, a * 3 + i, b * 5 + i), s: .46 }); } return L; }
  scene(o) {
    this.told(o); const { seed, at } = o, g = gather(o, 5), R = o.lean ? 36 : 54, a0 = Math.round(at[0] / S / 1.5), key = this.k + '|' + this.move; if (this.was !== key) { this.was = key; for (const w of this.W.foam) w.posed = ''; }
    for (let a = a0 - 4; a <= a0 + 4; a++) { const b0 = Math.round((at[2] / S - a * H3) / 2 / H3); for (let b = b0 - 4; b <= b0 + 4; b++) {
      const c = [a * 1.5 * S - at[0], 0, (a + 2 * b) * H3 * S - at[2]], m = add(c, [.75 * S, 0, 1.5 * H3 * S]), d = Math.hypot(...sub(m, o.eye)); if (d - 17 > R) continue; g.put(this.W.foam[wrap(a + b, 2)], seat(I, c), m, 1.45 * S, { tint: 11 + wrap(a * 5 + b * 3, 40), sun: d < 24, inv: unseat(I, c) });
      for (const h of this.homes(seed, a, b)) { const p = mad(c, h.up, .5 * S - .1), e = Math.hypot(...sub(p, o.eye)); if (e < R) this.put(g, o, h.c, h.s * h.c.s * (1 - smooth(R - 8, R, e)), h.A, p, { up: h.up, sun: false }); } } }
    return { items: g.list(), bend: [0, 0], at: [at[0], at[2]], near: .035, far: 120, fog: [15, R, .82, 0], shadow: [o.view.f[0] * 4, at[1], o.view.f[2] * 4, 9] };
  }
  clear(seed, p) {
    const { box, W } = this.balls(), a = Math.floor(p[0] / S / 1.5), z = p[2] / S - a * H3, b = Math.floor(z / 2 / H3), q = [p[0] - a * 1.5 * S, p[1], p[2] - (a + 2 * b) * H3 * S]; let d = Math.min(1.2, S / 2 - Math.abs(p[1])); for (const c of box.get(Math.floor(q[0] / W) * 10000 + Math.floor(q[1] / W) * 100 + Math.floor(q[2] / W)) || []) d = Math.min(d, Math.hypot(q[0] - c[0], q[1] - c[1], q[2] - c[2]) - c[3]);
    for (let i = a; i <= a + 1; i++) for (let j = b - 1; j <= b + 1; j++) { const c = [i * 1.5 * S, 0, (i + 2 * j) * H3 * S], v = sub(p, c); if (Math.hypot(...v) > S / 2 + 3.6) continue; for (const h of this.homes(seed, i, j)) d = Math.min(d, this.outside(h.c, h.s * h.c.s, dot(v, h.A[0]), dot(v, h.up) - .5 * S + .1, dot(v, h.A[2]))); } return d;
  }
  outside(c, s, a, y, b) { return Sheet.prototype.outside.call(this, c, s, a, y, b); }
  get tight() { return 5; } low = -7.2; top() { return 7.2; }
  /* from cave to cave, first one way round a great ball and then the other way round the next */
  tour(s, seed) { this.path ||= way([[...flat(1, 0)], [...flat(2, 0)]].map(v => [v[0] * S, 0, v[1] * S]), 9, [1.5 * S, 0, H3 * S]); const at = u => { const e = this.path.at(u); return { p: [e.p[0], .45 * Math.sin(u * .21 + seed), e.p[2]] }; }, e = heading(at, s, 2.2, 4.6); return { p: at(s).p, yaw: e.yaw + .16 * Math.sin(s * .07 + seed), pitch: .16 * Math.sin(s * .09 + seed), bank: .07 * Math.sin(s * .08), pace: 1.25 }; }
}

/* ── folded crystals ── */
const PITCH = 10.8, FIT = 3.85, FOLDS = [[3, 4], [4, 4], [6, 3]];
export class Prisms extends Sheet {
  told(o) { super.told(o); const n = k => num(this.ask, k[0], k[1], k[2], k[3]); this.g = { fold: n(['angle1', 62, 0, 130]) * TAU / 360, turn: n(['turn1', 30, -90, 90]) * TAU / 360, copy: n(['copy1', .5, .34, .62]), move: n(['pace', 1, 0, 3]) }; this.towers = null; }
  extra() {
    const gem = z => part(b => { const n = 6, r = [[0, 1], [.42, .62], [.55, -.35], [0, -1]], at = (i, k) => { const a = (i + .5) / n * TAU; return [r[k][0] * Math.cos(a), r[k][1], r[k][0] * Math.sin(a)]; }; for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { const p = [at(i, k), at(i + 1, k), at(i + 1, k + 1), at(i, k + 1)], N = norm(cross(sub(p[1], p[3]), sub(p[0], p[2]))), uv = [[.5, 0], [.5, 0], [1, 1], [0, 1]], e = k === 0 ? [[0, 0], [1, 1], [0, 1]] : null; if (e) { const v = [p[0], p[2], p[3]].map((w, j) => b.vert(w, N, [.5, 1, 0][j], [1, 0, 0][j], z)); b.tri(...v); } else if (k === 2) { const v = [p[0], p[1], p[2]].map((w, j) => b.vert(w, N, [0, 1, .5][j], [1, 1, 0][j], z)); b.tri(...v); } else { const v = p.map((w, j) => b.vert(w, N, uv[[3, 2, 0, 0][j]][0], [1, 1, 0, 0][j], z)); void v; const u = [[0, 1], [1, 1], [1, 0], [0, 0]], V = p.map((w, j) => b.vert(w, N, u[j][0], u[j][1] * 1.4, z)); b.tri(V[0], V[1], V[2]); b.tri(V[0], V[2], V[3]); } } });
    return { gem0: gem(zone(Z.MEDAL, 1)), gem1: gem(O(2)), gem2: gem(O(5)), fstar: whole(pattern(12, 5, 4, true)) };
  }
  /* all the copies of one tower, the largest first: [middle, axes, size] */
  grow(v, t) {
    const [n, deep] = FOLDS[this.pieces], { fold, turn, copy, move } = this.g, w = t * .11 * move + v * 2.1, th = fold + .13 * Math.sin(w), tw = turn + .22 * Math.sin(w * .7 + 1), L = [[[[0, 0, 0], I, 1]]];
    for (let k = 1; k < deep + (this.lean ? -1 : 0); k++) { const N = []; for (const [c, A, s] of L[k - 1]) { const co = Math.cos(tw), si = Math.sin(tw), x = add(mul(A[0], co), mul(A[2], si)), z = sub(mul(A[2], co), mul(A[0], si)), q = s * copy, u = Math.min(.86, copy * 1.5) * s; N.push([mad(c, A[1], s * .60 + u * .55), [x, A[1], z], u]); for (let i = 0; i < n; i++) { const a = i / n * TAU, d = add(mul(x, Math.cos(a)), mul(z, Math.sin(a))), e = cross(A[1], d), Y = add(mul(A[1], Math.cos(th)), mul(d, Math.sin(th))); N.push([add(mad(c, d, s * .46), mad(mul(A[1], s * -.10), Y, q * .62)), [e, Y, cross(e, Y)], q]); } } L.push(N); }
    let wide = 0, low = 0, high = 0; for (const l of L) for (const [c, A, s] of l) { const y = Math.abs(A[1][1]) * s, r = s * .75; wide = Math.max(wide, Math.hypot(c[0], c[2]) + r); low = Math.min(low, c[1] - y); high = Math.max(high, c[1] + y); }
    const f = Math.min(FIT / wide, 10.5 / (high - low)); return { L, f, low, high: (high - low) * f };
  }
  parts(kit) {
    const self = this, max = [781, 781]; return { tower: [0, 1, 2].map(v => { const P = [0, 1, 2].map(k => batch('gem' + k, [6, 160, 640][k], i => Math.floor(dice(i % (k ? 40 : 6), v * 9 + k) * 60000), () => k ? .5 : 1)); void max;
      return lively(kit(2010 + v), P, t => { const { L, f, low } = self.grow(v, t); const put = (p, l) => { for (let i = 0; i < p.n; i++) { const c = l[i]; if (c) row(p.data, i, c[1], [c[2] * f, c[2] * f, c[2] * f], [c[0][0] * f, (c[0][1] - low) * f, c[0][2] * f]); else row(p.data, i, I, [0, 0, 0], [0, 0, 0]); } }; put(P[0], [...L[0], ...(L[1] || []).slice(0, 5)]); put(P[1], [...(L[1] || []).slice(5), ...(L[2] || [])]); put(P[2], L[3] || []); }); }),
      foot: (() => { const q = kit(2015); q.B.lathe([[3.3, 0], [3.3, .10], [2.9, .12], [2.9, .22], [2.4, .24], [2.4, .24, O(4)], [0, .24]], 48, M(3), { tu: 12 }); q.put('fstar', [0, .25, 0], X, UP, ZZ, 2.3, { seed: 14, spin: .05 }); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; q.put('ball', [3.1 * Math.cos(a), .24, 3.1 * Math.sin(a)], X, UP, ZZ, .13, { house: 3 }); } return q.done(true, true); })() };
  }
  of(seed, i, j) { const h = k => this.hash(seed + k * 31, wrap(i, 64), wrap(j, 64)); return { v: Math.floor(h(1) * 3), s: .72 + .30 * h(2), a: Math.floor(h(3) * 8) * TAU / 8, tint: 1 + Math.floor(h(4) * 60000) }; }
  scene(o) {
    this.told(o); this.lean = !!o.lean; const { seed, at } = o, g = gather(o, 5), R = o.lean ? 36 : 58, key = [this.pieces, ...Object.values(this.g)].join(); if (this.was !== key) { this.was = key; for (const w of this.W.tower) w.posed = ''; }
    const n = Math.ceil(R / 5.4), i0 = Math.round(at[0] / 5.4), j0 = Math.round(at[2] / 5.4); for (let i = i0 - n; i <= i0 + n; i++) for (let j = j0 - n; j <= j0 + n; j++) {
      const p = [i * 5.4 - at[0], 0, j * 5.4 - at[2]], d = Math.hypot(p[0], p[2]); if (d > R) continue; const f = mad(p, UP, 1.8), c = this.cell(seed, i, j); g.put(this.city.side[c.side], seat(I, f), mad(p, UP, .2), 3.9, { tint: 7 + c.tint % 5, even: false, close: undefined, inv: unseat(I, f), sun: d < 14 });
      if (i & 1 || j & 1) { if (wrap(i, 4) === 3 && j & 1) this.put(g, o, c, c.s * .62 * (1 - smooth(R - 8, R, d)), I, p, { sun: d < 14 }); continue; }
      const T = this.of(seed, i / 2, j / 2), s = T.s * (1 - smooth(R - 8, R, d)), q = [p[0], .24 * s, p[2]], co = Math.cos(T.a), si = Math.sin(T.a), A = [[co, 0, si], UP, [-si, 0, co]]; g.put(this.W.foot, seat(I, p, s), p, 3.4 * s, { scale: s, tint: T.tint, even: true }); g.put(this.W.tower[T.v], seat(A, q, s), mad(q, UP, 4 * s), 5.8 * s, { scale: s, tint: T.tint, even: true, sun: d < 16 }); }
    return { items: g.list(), bend: [0, 0], at: [at[0], at[2]], near: .035, far: 110, fog: [16, R, .82, 0], shadow: [o.view.f[0] * 4.5, 1, o.view.f[2] * 4.5, 9] };
  }
  clear(seed, p) {
    this.towers ||= [0, 1, 2].map(v => { const g = this.grow(v, this.now || 0); return { ...g, all: g.L.slice(0, 3).flat() }; }); let d = Math.min(1.2, p[1]); const i0 = Math.round(p[0] / PITCH), j0 = Math.round(p[2] / PITCH);
    { const T = this.of(seed, i0, j0), G = this.towers[T.v], x = p[0] - i0 * PITCH, z = p[2] - j0 * PITCH, co = Math.cos(T.a), si = Math.sin(T.a), v = [(x * co + z * si) / T.s, p[1] / T.s - .24, (z * co - x * si) / T.s], r = Math.hypot(v[0], v[2]); const out = Math.max(r - FIT - .1, v[1] - G.high); if (out > .3) d = Math.min(d, out * T.s); else { const w = [v[0] / G.f, v[1] / G.f + G.low, v[2] / G.f]; for (const [c, A, s] of G.all) { const e = sub(w, c), h = clamp(dot(e, A[1]), -s * .55, s * .55); d = Math.min(d, (Math.hypot(...mad(e, A[1], -h)) - s * .58) * G.f * T.s); } } if (r < 3.3) d = Math.min(d, Math.max(0, p[1] - .24 * T.s)); }
    const i = 2 * Math.floor(p[0] / PITCH) + 1, j = 2 * Math.floor(p[2] / PITCH) + 1, c = this.cell(seed, i, j); return wrap(i, 4) !== 3 ? d : Math.min(d, this.outside(c, c.s * .62, p[0] - i * 5.4, p[1], p[2] - j * 5.4));
  }
  floor(p, seed = 0) { const i0 = Math.round(p[0] / PITCH), j0 = Math.round(p[2] / PITCH), T = this.of(seed, i0, j0), r = Math.hypot(p[0] - i0 * PITCH, p[2] - j0 * PITCH) / T.s, i = 2 * Math.floor(p[0] / PITCH) + 1, j = 2 * Math.floor(p[2] / PITCH) + 1, c = this.cell(seed, i, j); return Math.max(.24 * T.s * (1 - smooth(2.9, 3.4, r)), wrap(i, 4) !== 3 ? 0 : this.plinth(c, c.s * .62, p[0] - i * 5.4, p[2] - j * 5.4)); }
  top() { return 16; }
  /* the streets lie between the towers and the houses, 2.7 beside both */
  tour(s, seed) { return { p: [5.4 + .25 * Math.sin(s * .12 + seed), 3.1 + 1.9 * Math.sin(s * .05 + seed), s], yaw: .62 * Math.sin(s * .039 + seed), pitch: .04 - .10 * Math.sin(s * .05 + seed), bank: .06 * Math.sin(s * .039 + seed), pace: 1.3 }; }
}

/* ── the city that never repeats ── the plan is cut by five bundles of parallel lines, and wherever two lines cross lies one tile (de Bruijn) */
const E5 = Array.from({ length: 5 }, (_, k) => [Math.cos(k * TAU / 5), Math.sin(k * TAU / 5)]), SIZE = [8.6, 7, 5.6], CHUNK = 12;
export class Quasi extends Sheet {
  told(o) { super.told(o); this.E = SIZE[this.pieces]; this.step = num(this.ask, 'step', .3, 0, 1); }
  /* the tiles whose middle lies in one square of the plan */
  chunk(seed, a, b) {
    const E = this.E, id = seed + '|' + this.pieces + '|' + a + '|' + b, C = this.kept ||= new Map(); if (C.has(id)) return C.get(id); if (C.size > 900) C.clear(); const L = [], G = Array.from({ length: 5 }, (_, k) => this.hash(977, seed, k) * .8 + .1), s = G.reduce((x, y) => x + y) / 5, off = G.map(g => g - s), mx = (a + .5) * CHUNK / E / 2.5, mz = (b + .5) * CHUNK / E / 2.5, reach = CHUNK * .71 / E / 2.5 + 1.3;
    for (let r = 0; r < 5; r++) for (let q = r + 1; q < 5; q++) { const er = E5[r], eq = E5[q], det = er[0] * eq[1] - er[1] * eq[0], cr = mx * er[0] + mz * er[1] + off[r], cq = mx * eq[0] + mz * eq[1] + off[q]; for (let kr = Math.ceil(cr - reach); kr <= cr + reach; kr++) for (let kq = Math.ceil(cq - reach); kq <= cq + reach; kq++) {
      const u = kr - off[r], v = kq - off[q], x = (u * eq[1] - v * er[1]) / det, z = (v * er[0] - u * eq[0]) / det, N = E5.map((e, k) => k === r ? kr : k === q ? kq : Math.ceil(x * e[0] + z * e[1] + off[k])); let px = 0, pz = 0, sum = 0; N.forEach((n, k) => { px += n * E5[k][0]; pz += n * E5[k][1]; sum += n; }); const c = [(px + (er[0] + eq[0]) / 2) * E, (pz + (er[1] + eq[1]) / 2) * E]; if (Math.floor(c[0] / CHUNK) !== a || Math.floor(c[1] / CHUNK) !== b) continue;
      const w = q - r, fat = w === 1 || w === 4, l = fat ? [er[0] + eq[0], er[1] + eq[1]] : [er[0] - eq[0], er[1] - eq[1]], n = Math.hypot(...l); const h = k => this.hash(seed + 700 + k, wrap(N[0] * 7 + N[1] * 13 + r * 31, 4096), wrap(N[2] * 11 + N[3] * 17 + N[4] * 23 + q * 5, 4096)); L.push({ c, fat, d: [l[0] / n, l[1] / n], sum, i: Math.floor(h(1) * 8), j: Math.floor(h(2) * 20), h: h(3), v0: [px * E, pz * E] }); } }
    C.set(id, L); return L;
  }
  each(seed, x, z, R, f) { for (let a = Math.floor((x - R) / CHUNK); a <= (x + R) / CHUNK; a++) for (let b = Math.floor((z - R) / CHUNK); b <= (z + R) / CHUNK; b++) for (const t of this.chunk(seed, a, b)) f(t); }
  half(fat) { return fat ? [this.E * .80902, this.E * .58779] : [this.E * .95106, this.E * .30902]; }
  high(t) { return this.step * .8 * (t.sum - 1); }
  home(t) { return t.fat ? .80 : t.h < .45 ? .44 : 0; }
  extra() { return { pstar: whole(pattern(10, 3, 4, true)) }; }
  parts() { return { none: this.kit(2030).done(true, true) }; }
  tile(fat, v) { return this.made('p' + this.pieces + fat + v, () => {
    const q = this.kit(2020 + v + (fat ? 0 : 4)), b = q.B, [hx, hz] = this.half(fat), inn = hx * hz / Math.hypot(hx, hz), at = (d, y) => { const k = (inn - d) / inn; return [[hx * k, y, 0], [0, y, hz * k], [-hx * k, y, 0], [0, y, -hz * k]]; }, T = .55, flat = (d0, d1, y, z, m = 8) => { const P = at(d0, y), Q = at(d1, y); for (let i = 0; i < 4; i++) { const j = (i + 1) & 3; for (let k = 0; k < m; k++) { const f = [mix2(P[i], P[j], k / m), mix2(P[i], P[j], (k + 1) / m), mix2(Q[i], Q[j], (k + 1) / m), mix2(Q[i], Q[j], k / m)]; b.quad(f[0], f[3], f[2], f[1], z, [f[0], f[3], f[2], f[1]].map(p => [p[0] * T * 2 + .5, p[2] * T * 2 + .5])); } } }, mix2 = (p, r, k) => add(mul(p, 1 - k), mul(r, k));
    flat(0, .045, .012, M(4)); flat(.045, .55, .012, O(2 + v)); flat(.55, .60, .03, M(5)); flat(.60, inn * .62, .022, O(6 + v)); { const P = at(inn * .62, .022); b.quad(P[0], P[3], P[2], P[1], O(9 + v), [P[0], P[3], P[2], P[1]].map(p => [p[0] * T * 1.6 + .5, p[2] * T * 1.6 + .5])); }
    const S0 = at(0, 0), n = [[1, 1], [-1, 1], [-1, -1], [1, -1]]; for (let i = 0; i < 4; i++) { const j = (i + 1) & 3, a = S0[i], c = S0[j], y = [0, -4, 0], N = norm([n[i][0] * hz, 0, n[i][1] * hx]), V = [[a, 0, 1], [c, 9, 1], [add(c, y), 9, -2], [add(a, y), 0, -2]].map(([p, u, w]) => b.vert(p, N, u, w, B4(3))); b.tri(V[0], V[1], V[2]); b.tri(V[0], V[2], V[3]); }
    /* people along the sides, a lamp at both sharp ends, and on some narrow tiles a star with a fountain of crystal */
    const e = (i, d) => at(d, .034)[i], F = (x, z) => [x, .034, z]; for (let i = 0; i < 4; i += fat ? 1 : 2) { const p = mix2(e(i, .3), e((i + 1) & 3, .3), .16), r = mix2(e(i, .3), e((i + 1) & 3, .3), .84); peopled(q, F, [[p[0], p[2], r[0], r[2], 2]]); } lit(q, F, [[hx - (fat ? 1.5 : 2.6), 0], [-hx + (fat ? 1.5 : 2.6), 0]]);
    if (!fat) { q.put('pstar', [0, .05, 0], X, UP, ZZ, inn * .55, { seed: 3, spin: .06 }); } return q.done(true); }); }
  scene(o) {
    this.told(o); const { seed, at } = o, g = gather(o, 5), R = o.lean ? 38 : 64; this.each(seed, at[0], at[2], R, t => {
      const y = this.high(t), p = [t.c[0] - at[0], y, t.c[1] - at[2]], d = Math.hypot(p[0], p[2]); if (d > R) return; const A = [[t.d[0], 0, t.d[1]], UP, [-t.d[1], 0, t.d[0]]], [hx] = this.half(t.fat), v = t.h < .5 ? 0 : 1, c = this.cell(seed, t.i, t.j); g.put(this.tile(t.fat, v), seat(A, p), p, hx + .4, { tint: 9 + Math.floor(t.h * 24), inv: unseat(A, p), sun: d < 15 });
      const s = this.home(t) * c.s * this.E / 7 * (1 - smooth(R - 9, R, d)); if (s > .01) this.put(g, o, c, s, A, p, { sun: d < 15 }); });
    return { items: g.list(), bend: [0, 0], at: [at[0], at[2]], near: .035, far: 120, fog: [20, R, .82, 0], shadow: [o.view.f[0] * 4.5, 1, o.view.f[2] * 4.5, 9.5] };
  }
  under(seed, p) { let b = null, m = 9; this.each(seed, p[0], p[2], this.E, t => { const x = p[0] - t.c[0], z = p[2] - t.c[1], u = x * t.d[0] + z * t.d[1], w = z * t.d[0] - x * t.d[1], [hx, hz] = this.half(t.fat), k = Math.abs(u) / hx + Math.abs(w) / hz; if (k < m) { m = k; b = { t, u, w }; } }); return b; }
  /* how high one stands there. Beside a higher tile it already goes up, so nobody ends up inside a step */
  footing(seed, p) { let y = -99; this.each(seed, p[0], p[2], this.E * 1.1, t => { const x = p[0] - t.c[0], z = p[2] - t.c[1], [hx, hz] = this.half(t.fat), k = Math.abs(x * t.d[0] + z * t.d[1]) / hx + Math.abs(z * t.d[0] - x * t.d[1]) / hz; y = Math.max(y, this.high(t) - 1.3 * Math.max(0, k - 1) * hx * hz / Math.hypot(hx, hz)); }); return y; }
  clear(seed, p) {
    let d = Math.min(1.2, (p[1] - this.footing(seed, p)) / 1.64); this.each(seed, p[0], p[2], this.E * 1.1, t => { const x = p[0] - t.c[0], z = p[2] - t.c[1]; if (Math.hypot(x, z) > this.E) return; const c = this.cell(seed, t.i, t.j), s = this.home(t) * c.s * this.E / 7, y = p[1] - this.high(t); if (s && y > -.05) d = Math.min(d, this.outside(c, s, x * t.d[0] + z * t.d[1], Math.max(0, y), z * t.d[0] - x * t.d[1])); }); return d;
  }
  floor(p, seed = 0) { const b = this.under(seed, p); if (!b) return 0; const c = this.cell(seed, b.t.i, b.t.j), s = this.home(b.t) * c.s * this.E / 7; return this.footing(seed, p) + .02 + (s ? this.plinth(c, s, b.u, b.w) : 0); }
  top() { return 24; }
  /* over the roofs, where the stars in the plan show */
  tour(s, seed) { return { p: [1.2 * Math.sin(s * .05 + seed), 7.6 + this.step * 1.8 + this.E * .22 + 1.6 * Math.sin(s * .061 + seed), s], yaw: .45 * Math.sin(s * .037 + seed), pitch: -.44 + .12 * Math.sin(s * .053), bank: .07 * Math.sin(s * .037 + seed), pace: 1.3 }; }
}

/* ── the singing ground ── */
const PLATE = 21.6, HP = PLATE / 2, NB = 24, NG = 34, BAR = PLATE / NB, SITES = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(v => v.map(x => x * HP / 2));
export class Singing extends Sheet {
  told(o) { super.told(o); const n = (k, v, a, b) => num(this.ask, k, v, a, b), t = o.t * n('pace', 1, 0, 3) || 0; this.g = { m: n('waves1', 3, 1, 6) + .35 * Math.sin(t * .045), n: n('waves2', 1.4, 1, 6) + .35 * Math.sin(t * .057 + 2), a: n('high1', .8, 0, 1.5), swing: .72 + .28 * Math.cos(t * .21) }; const ear = o.ear || [0, 0, 0]; this.bass = ear[0] || 0; this.ring = ear[2] || 0; this.amp = this.g.a * this.g.swing * (1 + .5 * Math.min(1, this.bass)) * Math.min(1, 3.4 / Math.max(this.g.m, this.g.n)); }
  /* how far the plate swings at a place: -1 to 1, and which way that grows. Every plate is the same, and they meet without a step */
  swings(x, z) { const { m, n } = this.g, k = Math.PI / HP, f = v => v - PLATE * Math.round(v / PLATE), u = f(x) * k, w = f(z) * k, cm = Math.cos(m * u), cn = Math.cos(n * u), dm = Math.cos(m * w), dn = Math.cos(n * w), c = .82; return [(cm * dn - c * cn * dm) / 1.82, (-m * Math.sin(m * u) * dn + c * n * Math.sin(n * u) * dm) * k / 1.82, (-n * cm * Math.sin(n * w) + c * m * cn * Math.sin(m * w)) * k / 1.82]; }
  level(x, z) { return this.swings(x, z)[0] * 2 * this.amp; }
  extra() { return { grain: part(b => b.sphere([0, 0, 0], 1, 7, 11, M(1), { tu: 2, tv: 1 })), singbar: part(b => b.box([0, 0, 0], X, UP, ZZ, O(1), .045)) }; }
  parts(kit) {
    const self = this, bars = [], grains = []; for (let i = 0; i < NB; i++) for (let j = 0; j < NB; j++) bars.push([(i + .5) * BAR - HP, (j + .5) * BAR - HP]); for (let i = 0; i < NG; i++) for (let j = 0; j < NG; j++) grains.push([(i + .5 + .5 * (dice(i, j) - .5)) / NG * PLATE - HP, (j + .5 + .5 * (dice(j, i + 50) - .5)) / NG * PLATE - HP]);
    return { plate: [0, 1].map(v => { const P = batch('singbar', bars.length, i => { const [x, z] = bars[i], a = Math.round(Math.max(Math.abs(x), Math.abs(z)) / BAR), b = Math.round(Math.min(Math.abs(x), Math.abs(z)) / BAR); return Math.floor(dice(a >> 2, 5 + v + (a === b ? 9 : 0)) * 60000); }), G = batch('grain', grains.length, () => 77);
      return lively(kit(2040 + v), [P, G], () => {
        bars.forEach(([x, z], i) => row(P.data, i, I, [BAR * .485, 2.4, BAR * .485], [x, self.level(x, z) - 2.4, z]));
        /* a pearl rolls from its place to the nearest line that stays still */
        grains.forEach(([x0, z0], i) => { let x = x0, z = z0; for (let k = 0; k < 3; k++) { const [c, a, b] = self.swings(x, z), g = a * a + b * b + .004, f = c / g, l = Math.hypot(a, b) * Math.abs(f), m = l > .8 ? .8 / l : 1; x -= a * f * m; z -= b * f * m; } const r = .11 + .07 * dice(i, 9), y = self.level(x, z) + r + self.ring * .30 * Math.abs(Math.sin((self.now || 0) * 5 + i * 2.4)); row(G.data, i, I, [r, r, r], [x, y, z]); });
      }); }),
      horn: (() => { const q = kit(2045); q.put('drum', [0, -.2, 0], X, UP, ZZ, [1.0, .6, 1.0]); for (let i = 0; i < 4; i++) { const a = (i + .5) / 4 * TAU, f = [Math.sin(a), 0, Math.cos(a)]; q.put('horn', mad([0, .72, 0], f, .55), cross(UP, f), UP, f, .5); } q.put('column', [0, .8, 0], X, UP, ZZ, [.13, .55, .13]); q.put('ball', [0, 3.2, 0], X, UP, ZZ, .30, { house: 3 }); return q.done(true, true); })() };
  }
  /* a thing that rides on the ground there: its place and its axes */
  rides(x, z) { const [c, a, b] = this.swings(x, z), k = 2 * this.amp * .55, Y = norm([-a * k, 1, -b * k]), A0 = norm([Y[1], -Y[0], 0]); return { y: c * 2 * this.amp, A: [A0, Y, cross(A0, Y)] }; }
  who(seed, a, b, i) { return this.cell(seed, a * 2 + (i & 1), b * 2 + (i >> 1)); }
  scene(o) {
    this.told(o); const { seed, at } = o, g = gather(o, 5), R = o.lean ? 38 : 60, key = Object.values(this.g).join() + this.bass + '|' + this.ring; if (this.was !== key) { this.was = key; for (const w of this.W.plate) w.posed = ''; } const a0 = Math.round(at[0] / PLATE), b0 = Math.round(at[2] / PLATE), n = Math.ceil((R + HP) / PLATE), S0 = SITES.map(([x, z]) => this.rides(x, z)), hub = this.rides(HP, HP);
    for (let a = a0 - n; a <= a0 + n; a++) for (let b = b0 - n; b <= b0 + n; b++) { const c = [a * PLATE - at[0], 0, b * PLATE - at[2]], far = Math.hypot(Math.max(0, Math.abs(c[0]) - HP), Math.max(0, Math.abs(c[2]) - HP)); if (far > R) continue; g.put(this.W.plate[wrap(a + b, 2)], seat(I, c), c, HP * 1.42, { dist: Math.max(.05, Math.hypot(far, at[1])), tint: 7 + wrap(a * 5 + b * 3, 30), even: true, sun: far < 9 });
      SITES.forEach(([x, z], i) => { const s = S0[i], p = [c[0] + x, s.y, c[2] + z], d = Math.hypot(p[0], p[2]); if (d > R) return; const h = this.who(seed, a, b, i); this.put(g, o, h, .92 * h.s * (1 - smooth(R - 9, R, d)), s.A, p, { sun: d < 14 }); });
      { const p = [c[0] + HP, hub.y, c[2] + HP], d = Math.hypot(p[0], p[2]); if (d < R) g.put(this.W.horn, seat(hub.A, p), mad(p, UP, 1.6), 2.2, { tint: 5 + wrap(a * 3 + b, 20), sun: d < 14 }); } }
    return { items: g.list(), bend: [0, 0], at: [at[0], at[2]], near: .035, far: 120, fog: [18, R, .82, 0], shadow: [o.view.f[0] * 4.5, 0, o.view.f[2] * 4.5, 9] };
  }
  clear(seed, p) {
    const f = this.swings(p[0], p[2]), k = 2 * this.amp; let d = Math.min(1.2, (p[1] - f[0] * k - this.rim(f)) / Math.hypot(1, f[1] * k, f[2] * k)); const a = Math.round(p[0] / PLATE), b = Math.round(p[2] / PLATE); SITES.forEach(([x, z], i) => { const u = p[0] - a * PLATE - x, w = p[2] - b * PLATE - z; if (Math.hypot(u, w) > 5) return; const s = this.rides(x, z), c = this.who(seed, a, b, i); d = Math.min(d, this.beside(c, .92 * c.s, { p: [0, s.y, 0], A: s.A, k: 1 }, [u, p[1], w])); });
    { const u = p[0] - HP - PLATE * Math.round((p[0] - HP) / PLATE), w = p[2] - HP - PLATE * Math.round((p[2] - HP) / PLATE), y = this.rides(HP, HP).y; d = Math.min(d, Math.max(Math.hypot(u, w) - 1.15, p[1] - y - 3.6)); } return d;
  }
  /* where it is steep, the next bar may stand that much higher */
  rim(f) { return Math.max(0, (Math.abs(f[1]) + Math.abs(f[2])) * this.amp * BAR - .05); }
  floor(p, seed = 0) { const f = this.swings(p[0], p[2]); let y = f[0] * 2 * this.amp + this.rim(f); const a = Math.round(p[0] / PLATE), b = Math.round(p[2] / PLATE); SITES.forEach(([x, z], i) => { const c = this.who(seed, a, b, i); y += this.plinth(c, .92 * c.s, p[0] - a * PLATE - x, p[2] - b * PLATE - z); }); return y; }
  top() { return 18; }
  /* along the middle of the plates, high enough for the highest wave */
  tour(s, seed) { return { p: [.5 * Math.sin(s * .09 + seed), 2.4 + 3 * this.g.a + 2.2 * (.5 + .5 * Math.sin(s * .067 + seed)), s], yaw: .5 * Math.sin(s * .041 + seed), pitch: -.38 + .10 * Math.sin(s * .06), bank: .06 * Math.sin(s * .041 + seed), pace: 1.2 }; }
}
