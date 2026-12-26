/* build.js — solid geometry builder.
   A vertex is position 3, normal 3, uv 2, zone 1. The ZONE says how a face is
   finished and which piece of the part it belongs to: every piece picks its own
   colours, which is what makes the object polychrome at the scale of a rivet. */
import { add, sub, mul, mad, dot, cross, norm, len, perp } from './vec.js?v=2.10.0';

const TAU = Math.PI * 2;
/* finishes */
export const Z = {
  ORN: 0,      // any motif, tiled along the uv
  PLAIN: 1,    // one flat colour
  METAL: 2,    // gold or brass
  MEDAL: 3,    // one motif, centred: uv 0..1 across the disc
  BAND: 4,     // an all-over motif (chevron, scales, rope...)
  DARK: 5,     // an opening
  IRIS: 6,     // an eyeball looking along +Y
  BONE: 7,     // pale carved stone
  SCROLL: 8    // netted skin of an arm: uv = round, along in radii
};
export const zone = (mode, k) => mode * 65536 + (k || 0);
export const BOXUV = -99;      // "project the pattern from the box face instead"

export class Builder {
  constructor() { this.v = []; this.i = []; }
  get n() { return this.v.length / 9; }
  vert(p, n, u, v, z) { this.v.push(p[0], p[1], p[2], n[0], n[1], n[2], u, v, z); return this.n - 1; }
  tri(a, b, c) { this.i.push(a, b, c); }
  /* four corners, counter-clockwise seen from outside */
  quad(a, b, c, d, z, uv) {
    const n = norm(cross(sub(b, a), sub(c, a)));
    uv = uv || [[BOXUV, 0], [BOXUV, 0], [BOXUV, 0], [BOXUV, 0]];
    const q = [a, b, c, d].map((p, i) => this.vert(p, n, uv[i][0], uv[i][1], z));
    this.tri(q[0], q[1], q[2]); this.tri(q[0], q[2], q[3]);
  }
  /* rows x cols grid from fn(u,v) -> {p,n,uv} */
  grid(rows, cols, fn, z) {
    const o = this.n;
    for (let r = 0; r <= rows; r++) for (let c = 0; c <= cols; c++) {
      const q = fn(r / rows, c / cols); this.vert(q.p, q.n, q.uv[0], q.uv[1], z);
    }
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const a = o + r * (cols + 1) + c, b = a + 1, d = a + cols + 1, e = d + 1;
      this.tri(a, d, b); this.tri(b, d, e);
    }
  }
  /* box from a centre, three half axes and a small bevel */
  box(c, X, Y, Zv, z, bevel, skipBottom) {
    const b = bevel || 0, lx = len(X), ly = len(Y), lz = len(Zv);
    const ax = [X, Y, Zv], ln = [lx, ly, lz], hand = dot(cross(X, Y), Zv) < 0 ? -1 : 1;
    for (let i = 0; i < 3; i++) for (let s = -1; s <= 1; s += 2) {
      if (skipBottom && i === 1 && s < 0) continue;
      const j = (i + 1) % 3, k = (i + 2) % 3;
      const N = mul(ax[i], s), J = mul(ax[j], 1 - b / ln[j]), K = mul(ax[k], 1 - b / ln[k]);
      const o = add(c, N), w = s * hand;
      const P = [mad(mad(o, J, -1), K, -w), mad(mad(o, J, 1), K, -w), mad(mad(o, J, 1), K, w), mad(mad(o, J, -1), K, w)];
      this.quad(P[0], P[1], P[2], P[3], z);
    }
    if (!b) return;
    /* chamfers: one strip along each of the twelve edges, metal so that edges catch the light */
    const ez = zone(Z.METAL, z % 65536);
    for (let i = 0; i < 3; i++) {
      const j = (i + 1) % 3, k = (i + 2) % 3, I = mul(ax[i], 1 - b / ln[i]);
      for (let s = -1; s <= 1; s += 2) for (let t = -1; t <= 1; t += 2) {
        if (skipBottom && ((j === 1 && s < 0) || (k === 1 && t < 0))) continue;
        const A = mad(mad(c, ax[j], s), ax[k], t * (1 - b / ln[k]));
        const B = mad(mad(c, ax[j], s * (1 - b / ln[j])), ax[k], t);
        const p = [mad(A, I, -1), mad(A, I, 1), mad(B, I, 1), mad(B, I, -1)];
        if (s * t * hand > 0) this.quad(p[0], p[1], p[2], p[3], ez, FLATUV); else this.quad(p[3], p[2], p[1], p[0], ez, FLATUV);
      }
    }
  }
  /* turned profile about +Y: [[radius, y, zone?], ...] bottom to top; sharp edges */
  /* reshape everything added since mark() */
  mark() { return this.v.length; }
  warp(from, f) { const v = this.v; for (let i = from; i < v.length; i += 9) { const [p, n] = f([v[i], v[i + 1], v[i + 2]], [v[i + 3], v[i + 4], v[i + 5]]); for (let j = 0; j < 3; j++) { v[i + j] = p[j]; v[i + 3 + j] = n[j]; } } }
  lathe(prof, cols, z, o) {
    o = o || {}; const c0 = o.c || [0, 0, 0], X = o.X || [1, 0, 0], Y = o.Y || [0, 1, 0], ZZ = o.Z || cross(X, Y);
    const tu = o.tu || 6, tv = o.tv || 1;
    let run = 0;
    for (let i = 0; i + 1 < prof.length; i++) {
      const [r0, y0] = prof[i], [r1, y1] = prof[i + 1], zz = prof[i][2] == null ? z : prof[i][2];
      const dr = r1 - r0, dy = y1 - y0, L = Math.hypot(dr, dy), flat = Math.abs(dy) < 1e-4;
      if (L < 1e-6) continue;      // a repeated point only switches the finish
      const nr = dy / L, ny = -dr / L, medal = Math.floor(zz / 65536) === Z.MEDAL;
      const R = Math.max(r0, r1);
      this.grid(1, cols, (u, v) => {
        const a = v * TAU, ca = Math.cos(a), sa = Math.sin(a), r = r0 + dr * u, y = y0 + dy * u;
        const d = add(mul(X, ca), mul(ZZ, sa));
        const uv = medal ? [0.5 + ca * r / R * 0.47, 0.5 + sa * r / R * 0.47]
          : flat ? [v * tu, u * Math.max(1, Math.round(Math.abs(dr) * tv))] : [v * tu, (run + L * u) * tv];
        return { p: mad(mad(c0, d, r), Y, y), n: add(mul(d, nr), mul(Y, ny)), uv };
      }, zz);
      run += L;
    }
  }
  /* smooth profile lathe, for domes, balls and vases */
  turn(fn, rows, cols, z, o) {
    o = o || {}; const c0 = o.c || [0, 0, 0], X = o.X || [1, 0, 0], Y = o.Y || [0, 1, 0], ZZ = o.Z || cross(X, Y);
    const tu = o.tu || 6, tv = o.tv || 3;
    this.grid(rows, cols, (u, v) => {
      const a = v * TAU, d = add(mul(X, Math.cos(a)), mul(ZZ, Math.sin(a))), q = fn(u), q0 = fn(Math.max(0, u - .01)), q1 = fn(Math.min(1, u + .01));
      let dr = q1[0] - q0[0], dy = q1[1] - q0[1]; const L = Math.hypot(dr, dy) || 1; dr /= L; dy /= L;
      return { p: mad(mad(c0, d, q[0]), Y, q[1]), n: norm(add(mul(d, dy), mul(Y, -dr))), uv: [v * tu, u * tv] };
    }, z);
  }
  sphere(c, r, rows, cols, z, o) {
    this.turn(u => { const a = u * Math.PI; return [Math.sin(a) * r, -Math.cos(a) * r]; }, rows, cols, z, { ...o, c });
  }
  /* round tube along points; radius may be a function of t */
  tube(P, r, cols, z, o) {
    o = o || {}; const n = P.length, rf = typeof r === 'function' ? r : () => r;
    const T = P.map((p, i) => norm(o.closed ? sub(P[(i + 1) % n], P[(i + n - 1) % n]) : sub(P[Math.min(n - 1, i + 1)], P[Math.max(0, i - 1)])));
    let N = o.up ? norm(sub(o.up, mul(T[0], dot(o.up, T[0])))) : perp(T[0]);
    const F = []; for (let i = 0; i < n; i++) { N = norm(sub(N, mul(T[i], dot(N, T[i])))); F.push([N, cross(T[i], N)]); }
    if (o.closed) { // spread the leftover twist
      let a = Math.atan2(dot(F[0][1], F[n - 1][0]), dot(F[0][0], F[n - 1][0]));
      F.forEach((f, i) => { const b = -a * i / n, c = Math.cos(b), s = Math.sin(b), [p, q] = f; F[i] = [add(mul(p, c), mul(q, s)), sub(mul(q, c), mul(p, s))]; });
    }
    const L = [0]; for (let i = 1; i < n; i++) L.push(L[i - 1] + len(sub(P[i], P[i - 1])));
    const total = L[n - 1] + (o.closed ? len(sub(P[0], P[n - 1])) : 0), tu = o.tu || 2, rm = rf(0.5);
    const reps = Math.max(1, Math.round(total / (TAU * rm) * tu * (o.stretch || 1)));
    const rows = o.closed ? n : n - 1;
    this.grid(rows, cols, (u, v) => {
      const k = Math.round(u * rows), i = k % n, a = v * TAU, d = add(mul(F[i][0], Math.cos(a)), mul(F[i][1], Math.sin(a)));
      return { p: mad(P[i], d, rf(u)), n: d, uv: [v * tu, (k === n && o.closed ? total : L[i]) / total * reps] };
    }, z);
    if (o.caps) [[0, -1], [n - 1, 1]].forEach(([i, s]) => {
      const c = this.vert(P[i], mul(T[i], s), 0.5, 0.5, z), o0 = this.n, R = rf(i ? 1 : 0);
      for (let j = 0; j <= cols; j++) { const a = j / cols * TAU, d = add(mul(F[i][0], Math.cos(a)), mul(F[i][1], Math.sin(a))); this.vert(mad(P[i], d, R), mul(T[i], s), .5 + Math.cos(a) * .47, .5 + Math.sin(a) * .47, z); }
      for (let j = 0; j < cols; j++) s > 0 ? this.tri(c, o0 + j, o0 + j + 1) : this.tri(c, o0 + j + 1, o0 + j);
    });
  }
  /* rectangular section swept along points. out[i] = outward normal, side = across.
     zones: [outer, sides, inner, chamfer] */
  strap(P, out, side, w, h, zones, o) {
    o = o || {}; const n = P.length, b = Math.min(w, h) * 0.22;
    const S = i => Array.isArray(side[0]) ? side[i] : side;
    const L = [0]; for (let i = 1; i < n; i++) L.push(L[i - 1] + len(sub(P[i], P[i - 1])));
    const sec = [ // corner offsets in (side, out), and the finish of the face that follows
      [-w + b, h, 0], [w - b, h, 3], [w, h - b, 1], [w, -h + b, 3], [w - b, -h, 2], [-w + b, -h, 3], [-w, -h + b, 1], [-w, h - b, 3]];
    for (let j = 0; j < 8; j++) {
      const A = sec[j], B = sec[(j + 1) % 8], fw = Math.hypot(B[0] - A[0], B[1] - A[1]), nn = [-(B[1] - A[1]) / fw, (B[0] - A[0]) / fw];
      const reps = Math.max(1, Math.round(L[n - 1] / fw));
      this.grid(1, n - 1, (u, v) => {
        const i = Math.round(v * (n - 1)), q = u ? A : B;
        return { p: mad(mad(P[i], S(i), q[0]), out[i], q[1]), n: norm(add(mul(S(i), nn[0]), mul(out[i], nn[1]))), uv: [L[i] / L[n - 1] * reps, u] };
      }, zones[A[2]]);
    }
    if (!o.open) [0, n - 1].forEach(i => {
      const c = sec.map(q => mad(mad(P[i], S(i), q[0]), out[i], q[1])), z = zones[1], T = norm(sub(P[i ? i : 1], P[i ? i - 1 : 0])), N = mul(T, i ? 1 : -1);
      const m = this.vert(P[i], N, .5, .5, z), o0 = this.n; c.forEach((p, j) => this.vert(p, N, .5 + sec[j][0] / w * .47, .5 + sec[j][1] / h * .47, z));
      const flip = dot(cross(sub(c[1], c[0]), sub(P[i], c[0])), N) > 0;
      for (let j = 0; j < 8; j++) flip ? this.tri(m, o0 + j, o0 + (j + 1) % 8) : this.tri(m, o0 + (j + 1) % 8, o0 + j);
    });
  }
  done() { return { v: new Float32Array(this.v), i: new Uint32Array(this.i) }; }
}
const FLATUV = [[.5, .5], [.5, .5], [.5, .5], [.5, .5]];

/* ── surface nets: a smooth mesh from any distance function ─────────────── */
export function surfaceNets(f, lo, hi, cell, fine) {
  const nx = Math.ceil((hi[0] - lo[0]) / cell) + 1, ny = Math.ceil((hi[1] - lo[1]) / cell) + 1, nz = Math.ceil((hi[2] - lo[2]) / cell) + 1;
  const D = new Float32Array(nx * ny * nz), at = (x, y, z) => x + nx * (y + ny * z);
  for (let z = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx;) {
    /* the field is a distance, so a large value lets us skip along the row */
    const d = f([lo[0] + x * cell, lo[1] + y * cell, lo[2] + z * cell]); D[at(x, y, z)] = d; x++;
    let skip = Math.floor(Math.abs(d) / cell * 0.6) - 2; while (skip-- > 0 && x < nx) { D[at(x, y, z)] = d; x++; }
  }
  const id = new Int32Array(nx * ny * nz).fill(-1), pos = [], idx = [];
  for (let z = 0; z < nz - 1; z++) for (let y = 0; y < ny - 1; y++) for (let x = 0; x < nx - 1; x++) {
    if (Math.abs(D[at(x, y, z)]) > cell * 3.5) continue; let sx = 0, sy = 0, sz = 0, n = 0;
    const c = []; for (let k = 0; k < 8; k++) c.push(D[at(x + (k & 1), y + (k >> 1 & 1), z + (k >> 2))]);
    for (let k = 0; k < 8; k++) for (let a = 1; a < 8; a <<= 1) {
      if (k & a) continue; const p = c[k], q = c[k | a]; if ((p < 0) === (q < 0)) continue;
      const t = p / (p - q); sx += (k & 1) + (a === 1 ? t : 0); sy += (k >> 1 & 1) + (a === 2 ? t : 0); sz += (k >> 2) + (a === 4 ? t : 0); n++;
    }
    if (!n) continue;
    id[at(x, y, z)] = pos.length / 3; pos.push(lo[0] + (x + sx / n) * cell, lo[1] + (y + sy / n) * cell, lo[2] + (z + sz / n) * cell);
  }
  for (let z = 1; z < nz - 1; z++) for (let y = 1; y < ny - 1; y++) for (let x = 1; x < nx - 1; x++) {
    const s = D[at(x, y, z)] < 0;
    const face = (e, a, b, c, d) => { if (s === e || a < 0 || b < 0 || c < 0 || d < 0) return; s ? idx.push(a, b, c, a, c, d) : idx.push(a, c, b, a, d, c); };
    face(D[at(x + 1, y, z)] < 0, id[at(x, y - 1, z - 1)], id[at(x, y, z - 1)], id[at(x, y, z)], id[at(x, y - 1, z)]);
    face(D[at(x, y + 1, z)] < 0, id[at(x - 1, y, z - 1)], id[at(x - 1, y, z)], id[at(x, y, z)], id[at(x, y, z - 1)]);
    face(D[at(x, y, z + 1)] < 0, id[at(x - 1, y - 1, z)], id[at(x, y - 1, z)], id[at(x, y, z)], id[at(x - 1, y, z)]);
  }
  const e = fine || cell * 0.25, nrm = new Float32Array(pos.length);
  for (let i = 0; i < pos.length; i += 3) {
    const p = [pos[i], pos[i + 1], pos[i + 2]];
    let g;
    for (let k = 0; k < 2; k++) {
      g = norm([f([p[0] + e, p[1], p[2]]) - f([p[0] - e, p[1], p[2]]), f([p[0], p[1] + e, p[2]]) - f([p[0], p[1] - e, p[2]]), f([p[0], p[1], p[2] + e]) - f([p[0], p[1], p[2] - e])]);
      if (k) break; const d = Math.max(-cell * .5, Math.min(cell * .5, f(p))); for (let j = 0; j < 3; j++) p[j] -= g[j] * d * 0.8;
    }
    for (let j = 0; j < 3; j++) { pos[i + j] = p[j]; nrm[i + j] = g[j]; }
  }
  return { pos: new Float32Array(pos), nrm, idx: new Uint32Array(idx) };
}
/* turn a bare mesh into builder vertices */
export function dress(m, zoneFn) {
  const n = m.pos.length / 3, v = new Float32Array(n * 9);
  for (let i = 0; i < n; i++) {
    const p = [m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2]], q = [m.nrm[i * 3], m.nrm[i * 3 + 1], m.nrm[i * 3 + 2]];
    v.set([...p, ...q, BOXUV, 0, zoneFn(p, q)], i * 9);
  }
  return { v, i: m.idx };
}
