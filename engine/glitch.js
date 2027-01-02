/* glitch.js — five cities that have gone wrong, like a picture on a bad day. Streets and houses are those of the city.
   Broken signal: the city is cut into flat bands, and some of them have slid aside. Melting pixels: the further off, the larger the blocks it is made of, and the colors run down.
   Copy and paste: houses leave copies of themselves behind, like a window dragged across a screen that hangs. Missing pieces: what is far away has not arrived yet.
   Corrupted: a slow wave goes through, and whatever it touches is scrambled until it has passed.
   All of it is slow and smooth. Nothing flashes: whatever changes, slides, grows or fades. */
import { add, sub, mul, mad, dot, cross, clamp, mix, smooth } from './vec.js?v=2.67.0';
import { UP, X, ZZ, TAU, seat, unseat, gather, heading, way } from './place.js?v=2.67.0';
import { FIG } from './accrete.js?v=2.67.0';
import { Folds } from './folding.js?v=2.67.0';
import { num } from './sheets.js?v=2.67.0';

const P = 5.4, H = P / 2, BASE = 1.8, FLOOR = [X, UP, ZZ], EDGE = .9;
/* where one goes: along the streets and round the corners, and after fourteen blocks the same again */
const WAY = way([[0, 0], [0, 5], [1, 5], [1, 9], [-1, 9], [-1, 13], [0, 13]].map(([x, z]) => [x * P, 0, z * P]), 1.25, [0, 0, 14 * P]);

class Glitched extends Folds {
  told(o) { super.told(o); const a = o.fold || {}; this.amt = num(a, 'broken', .6, 0, 1); this.size = num(a, 'bits', 1, .5, 2); this.now = (o.t || 0) * num(a, 'rush', 1, 0, 3); this.beat = o.ear ? clamp(+o.ear[0] || 0, 0, 1) : this.beat || 0; }
  extra() { return {}; } parts() { return {}; }
  h(seed, k, i, j) { return this.hash(seed + 900 + k * 101, i, j); }
  /* the middle of a cell, as seen by the traveller */
  mid(at, i, j) { return [(i + .5) * P - at[0], 0, (j + .5) * P - at[2]]; }
  each(at, n, f) { const i0 = Math.floor(at[0] / P), j0 = Math.floor(at[2] / P); for (let j = j0 - n; j <= j0 + n; j++) for (let i = i0 - n; i <= i0 + n; i++) f(i, j, this.mid(at, i, j)); }
  ground(g, o, c, p, x) { const f = mad(p, UP, BASE); g.put(this.city.side[c.side], seat(FLOOR, f), mad(p, UP, .2), 3.9, { tint: 7 + c.tint % 5, even: false, close: undefined, inv: unseat(FLOOR, f), ...x }); }
  get reach() { return 9; }
  get kind() { return 0; }
  more() { return {}; }
  ends(g, o) { const { at, view } = o; return { items: g.list(), bend: [0, 0], at: [at[0], at[2]], near: .035, far: 70, fog: [15, 47, .8, 0], glitch: { kind: this.kind, x: [this.amt, this.size, this.now, this.beat], ...this.more() }, shadow: [view.f[0] * 4, 1, view.f[2] * 4, 8.5] }; }
  scene(o) { this.told(o); const g = gather(o, 5); this.each(o.at, o.lean ? 5 : this.reach, (i, j, p) => { const c = this.cell(o.seed, i, j); this.ground(g, o, c, p); this.put(g, o, c, c.s, FLOOR, p); }); return this.ends(g, o); }
  clear(seed, p) { const i = Math.floor(p[0] / P), j = Math.floor(p[2] / P), a = p[0] - (i + .5) * P, b = p[2] - (j + .5) * P, c = this.cell(seed, i, j); return Math.min(this.block(seed, c, a, p[1], b, i), H + .35 - Math.max(Math.abs(a), Math.abs(b))); }
  block(seed, c, a, y, b) { return this.house(c, c.s, a, y, b); }
  floor(p, seed = 0) { if (!this.city || !this.city.b) return 0; const i = Math.floor(p[0] / P), j = Math.floor(p[2] / P), c = this.cell(seed, i, j), d = Math.max(Math.abs(p[0] - (i + .5) * P), Math.abs(p[2] - (j + .5) * P)); return d < 1.8 * c.s ? .30 * c.s : d < H - .24 ? .022 : 0; }
  top() { return 13; }
  road(u) { return WAY.at(u).p; }
  height(s, seed) { return 1.75 + .95 * Math.sin(s * .07 + seed); }
  tour(s, seed) { const at = u => { const p = this.road(u, seed); return { p: [p[0], this.height(u, seed), p[2]] }; }, e = heading(at, s, .7, 3.4); return { p: at(s).p, yaw: e.yaw, pitch: e.pitch * .6 + .12, bank: 0, pace: 1.15 }; }
}

/* ── broken signal ── */
export class Signal extends Glitched {
  get kind() { return 1; }
  told(o) { super.told(o); this.key = null; }
  /* the bands, from the ground up: where each begins and ends, and how far it has slid. The lowest stays where it is, so that one can walk.
     Low down both sides of the first street only slide apart, so that the way stays free */
  bands(seed) {
    if (this.key === seed) return this.list; this.key = seed; const L = [{ y0: -9, y1: .95, x: 0, z: 0, o: 0, dim: 1 }], t = this.now, A = this.amt, bar = 2 + 7 * (.5 + .5 * Math.sin(t * .16 + seed)); let y = .95;
    for (let k = 0; k < 15 && y < 9.5; k++) {
      const h = (.34 + .84 * this.h(seed, 1, k, 0) ** 1.6) * this.size, y1 = y + h, m = y + h / 2, u = .5 + .5 * Math.sin(t * (.17 + .22 * this.h(seed, 2, k, 0)) + TAU * this.h(seed, 3, k, 0)), on = smooth(.66 - .72 * A, .98 - .62 * A, u), s = this.h(seed, 4, k, 0) < .5 ? -1 : 1;
      const d = s * (on * (this.h(seed, 5, k, 0) < .35 ? .25 : .75 + .5 * this.h(seed, 7, k, 0)) * (1 + .7 * this.beat) + .55 * Math.exp(-(((m - bar) / .8) ** 2))) * Math.min(1, A * 1.6) * 1.55, high = smooth(3.3, 4.2, m), a = (this.h(seed, 6, k, 0) - .5) * 1.1;
      L.push({ y0: y, y1, x: d * high * Math.cos(a) * 1.1, z: d * mix(.55, .45, high), o: Math.abs(d) * (1 - high), dim: 1 + Math.min(1, Math.abs(d)) * (k & 1 ? .22 : -.36) }); y = y1;
    }
    L.push({ y0: y, y1: 99, x: 0, z: 0, o: 0, dim: 1 }); return this.list = L;
  }
  /* straight on: across the street the bands have more room to slide */
  road(u, seed) { return [.10 * Math.sin(u * .13 + seed), 0, u]; }
  more() { const L = this.list || [], b = new Float32Array(72); for (let k = 0; k < 18; k++) { const q = L[Math.min(k, L.length - 1)]; b.set([q.y1, Math.abs(q.x) + q.o, q.z, 0], k * 4); } return { bands: b }; }
  scene(o) {
    this.told(o); const g = gather(o, 5), L = this.bands(o.seed), runs = tol => { const R = []; for (const b of L) { const r = R.at(-1); if (r && Math.abs(r.x - b.x) + Math.abs(r.z - b.z) + Math.abs(r.o - b.o) < tol && Math.abs(r.dim - b.dim) < .03 /* as light as each other, too: or one would go dark for the moment in which they pass */) r.y1 = b.y1; else R.push({ ...b }); } for (const r of R) { r.cut = [[0, 1, 0, r.y0], [0, -1, 0, -r.y1]]; if (r.y0 < 0) r.cut.shift(); if (r.y1 > 90) r.cut.pop(); } return R; }, near = runs(.012), mid = runs(.03), far = runs(.06);
    this.each(o.at, this.reach - 2, (i, j, p) => {
      const c = this.cell(o.seed, i, j), d = Math.hypot(p[0], p[2]), R = d > 15 ? far : d > 7 ? mid : near; this.ground(g, o, c, p, { cut: near[0].cut });
      const top = c.b.field ? (o.tall ? 8 : 5.35) * c.s : 3; R.forEach((r, k) => { if (r.y0 > top) return; this.put(g, o, c, c.s, FLOOR, [p[0] + r.x + (i < 0 ? -r.o : r.o), 0, p[2] + r.z], { cut: r.cut, band: [r.y0 / c.s - BASE - .1, r.y1 / c.s - BASE + .1], dim: r.dim, rough: d > 15 ? 7 : d > 7 ? 5 : d > 4.5 ? 3.5 : 2.4, ...(k ? { sun: false } : {}) }); });
    });
    return this.ends(g, o);
  }
  block(seed, c, a, y, b, i) { const q = this.bands(seed).find(q => y < q.y1); return this.house(c, c.s, a - q.x - (i < 0 ? -q.o : q.o), y, b - q.z); }
}

/* ── melting pixels ── all of it happens on the card (glitchy.js) */
export class Pixels extends Glitched { get kind() { return 2; } }

/* ── copy and paste ── */
const MOST = 13, CREW = 12, THIN = .006;
export class Copies extends Glitched {
  parts(kit) { const one = (n, part) => { const q = kit(2610 + n); q.put(part, [0, 0, 0], X, UP, ZZ, FIG, { seed: 20 + n * 7, self: true }); return q.done(true); }; return { folk: [one(0, 'stand'), one(1, 'point'), one(2, 'stand')] }; }
  get reach() { return 8; }
  /* many a neighborhood is one house, stamped over and over */
  cell(seed, i, j) { const a = Math.floor(i / 3), b = Math.floor(j / 3); return this.h(seed, 11, a, b) < .5 ? super.cell(seed, a * 3 + 1, b * 3 + 1) : super.cell(seed, i, j); }
  /* does this house drag copies of itself, which way, and how many just now */
  trail(seed, i, j) {
    const r = this.h(seed, 12, i, j), A = this.amt, on = smooth(r - .06, r + .06, .10 + .42 * A) * Math.min(1, A * 5); if (on <= .01) return null;
    /* never quite along a wall: two copies of it would lie in one plane, and both show in shreds */
    const w0 = this.h(seed, 14, i, j) - .5 || .1, a = Math.floor(this.h(seed, 13, i, j) * 4) * TAU / 4 + w0 * .42 + Math.sign(w0) * .14, u = .5 - .5 * Math.cos(this.now * (.10 + .07 * this.h(seed, 15, i, j)) + TAU * this.h(seed, 16, i, j));
    return { d: [Math.sin(a), 0, Math.cos(a)], n: clamp(on * ((.25 + .75 * smooth(0, 1, u)) * (4 + 9 * A) + 3 * this.beat), 0, MOST), turn: (this.h(seed, 17, i, j) - .5) * .05 };
  }
  step(q, k) { const s = this.size; return add(mul(q.d, .040 * k * k * s), [0, .44 * k * s, 0]); }
  scene(o) {
    this.told(o); const g = gather(o, 5), { seed, at } = o;
    this.each(at, this.reach, (i, j, p) => {
      const c = this.cell(seed, i, j), d = Math.hypot(p[0], p[2]); this.ground(g, o, c, p); this.put(g, o, c, c.s, FLOOR, p); if (!c.b.field) return;
      const q = this.trail(seed, i, j); if (q) { const jump = d > 24 ? 2 : 1; for (let k = jump; k < q.n + jump; k += jump) { const e = Math.min(k, q.n), a = q.turn * e, ca = Math.cos(a), sa = Math.sin(a); const at1 = add(p, this.step(q, e)); /* each a little smaller than the last, so that no wall of theirs lies in the same plane */ this.put(g, o, c, c.s * (1 - THIN * k), [[ca, 0, -sa], UP, [sa, 0, ca]], at1, { sun: false, back: k, rough: d > 9 ? 4 : 2.5, cut: [[0, 1, 0, at1[1] + .315 * c.s]] }); } }
      /* a small one that sticks out of the wall, high above the street */
      else if (this.h(seed, 18, i, j) < .15 + .45 * this.amt && !o.tall) { const k = Math.floor(this.h(seed, 19, i, j) * 4), n = [[1, 0, 0], [0, 0, 1], [-1, 0, 0], [0, 0, -1]][k], e = Math.min(1, this.amt * 2) * smooth(-.5, .8, Math.sin(this.now * .13 + TAU * this.h(seed, 20, i, j))), s = .42 * c.s; if (e > .01) this.put(g, o, c, s, [cross(n, UP), n, mul(UP, 1)].map((v, m) => m === 2 ? cross(cross(n, UP), n) : v), add(mad(p, n, mix(-.9, .75, e) * c.s), [0, 4.15 * c.s, 0]), { sun: false, back: 1, cut: [[...n, dot(n, p) + (mix(-.9, .75, e) + .3 * .42) * c.s + .01]] }); }
    });
    /* people leave themselves behind on the pavement */
    this.each(at, 2, (i, j, p) => { for (let w = 0; w < 2; w++) { const r = this.h(seed, 30 + w, i, j); if (r > .25 + .6 * this.amt) continue;
      const along = this.h(seed, 32 + w, i, j) < .5, s = this.h(seed, 34 + w, i, j) < .5 ? -1 : 1, side = (this.h(seed, 36 + w, i, j) < .5 ? -1 : 1) * (H - .36), len = 3.9, v = (this.now * .11 * (.7 + .6 * r) + this.h(seed, 38 + w, i, j) * len * 2) % (len * 2), lead = v < len ? v : len * 2 - v, dir = v < len ? 1 : -1, span = .062 * this.size, f = along ? [0, 0, s * dir] : [s * dir, 0, 0], W = this.W.folk[(i + j + w & 7) % 3], A = [cross(UP, f), UP, f];
      for (let k = 0; k < CREW; k++) { const u = lead - dir * Math.min(k * span, k * span * Math.min(1, (v < len ? v : v - len) / 1.1)); if (u < 0 || u > len) continue; const x = (u - len / 2) * s, q = [p[0] + (along ? side : x), .022, p[2] + (along ? x : side)]; g.put(W, seat(A, q), [q[0], .12, q[2]], .2, { tint: 3 + (i * 5 + j * 3 + w & 63), sun: k === 0, inv: unseat(A, q) }); } } });
    return this.ends(g, o);
  }
  /* copies of this house, and of those next to it that lean over */
  clear(seed, p) {
    let d = super.clear(seed, p); const i0 = Math.floor(p[0] / P), j0 = Math.floor(p[2] / P);
    for (let i = i0 - 1; i <= i0 + 1; i++) for (let j = j0 - 1; j <= j0 + 1; j++) { const c = this.cell(seed, i, j), q = c.b.field && this.trail(seed, i, j); if (!q) continue; for (let k = 1; k < q.n + 1; k++) { const v = this.step(q, Math.min(k, q.n)), a = p[0] - (i + .5) * P - v[0], b = p[2] - (j + .5) * P - v[2], y = p[1] - v[1]; if (Math.max(Math.abs(a), Math.abs(b)) < 3 && y > -.3) d = Math.min(d, y < .05 ? Math.max(.05 - y, Math.max(Math.abs(a), Math.abs(b)) - 1.9 * c.s) : this.house(c, c.s, a, y, b)); } }
    return d;
  }
  top() { return 16; }
}

/* ── missing pieces ── */
export class Missing extends Glitched { get kind() { return 4; } }

/* ── corrupted ── */
export class Corrupt extends Glitched { get kind() { return 5; } }
