/* rolling.js — balls that roll. Down stairs: a ball touches the edges of the steps just as a real one of that size would, and
   hops a little from one to another; whoever walked on that flight steps aside. And down the chutes of the marble run (marbles.js).
   Where every ball is follows from the time alone, so a film of them is the same each time. The mirror on them is drawn in
   render.js (mode 18): what they show is the picture itself, taken just before they are drawn. */
import { add, mul, cross, norm, mix, clamp } from './vec.js?v=2.67.0';
import { RUN, RISE, TREAD, to } from './accrete.js?v=2.67.0';
const UP = [0, 1, 0], FINE = 6, PACE = 4.4, dice = (a, b) => { let h = Math.imul(a + 71, 374761393) ^ Math.imul(b + 29, 668265263); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
export const ROUND = new Set(['mball', 'gball']);
/* how high the middle of a ball of radius r is when it lies at s, counted in steps: on a step, or on the edge of one */
const rest = (y, s, r) => { let h = -1e9; const i0 = Math.round(s), n = Math.ceil(r / RUN) + 1; for (let i = i0 - n; i <= i0 + n; i++) { const l = y(i); if (l == null) continue; const d = Math.max(0, Math.abs(s - i) - .5) * RUN; if (d < r) h = Math.max(h, l + Math.sqrt(r * r - d * d)); } return h; };
/* the way down over n steps, with its hops: a list of heights, FINE for every step. y(i): the i-th step counted from the top */
function hops(y, n, r, loop) {
  const N = n * FINE, E = Array.from({ length: N + 1 }, (_, i) => rest(y, i / FINE, r)), H = E.slice(), k = loop ? n / Math.round(n / Math.max(2, Math.round(r * 2.6 / RUN))) : Math.max(2, Math.round(r * 2.6 / RUN));
  for (let a = 0; a < n - .01; a += k) { const i0 = Math.round(a * FINE), i1 = Math.min(N, Math.round((a + k) * FINE)), A = E[i0], B = E[i1], drop = A - B; if (drop < RISE * .5 || i1 - i0 < 3) continue; let h = .012 + drop * .20; for (let i = i0 + 1; i < i1; i++) { const u = (i - i0) / (i1 - i0); if (u > .12 && u < .88) h = Math.max(h, (E[i] - mix(A, B, u)) / (4 * u * (1 - u))); } for (let i = i0 + 1; i < i1; i++) { const u = (i - i0) / (i1 - i0); H[i] = Math.max(E[i], mix(A, B, u) + 4 * h * u * (1 - u)); } }
  return H;
}
/* the parts of a flight that lead down without a break, each as a list of steps from the top */
function slides(f, r, field) {
  const L = f.line, out = [], free = p => { if (!field) return true; const c = to(f.M, [p[0], p[1] + r + .05, p[2]]); return field.sd(c) > r * .86 && c[1] > -1.50 + r; };
  for (const d of [1, -1]) { let run = []; const end = () => { if (run.length > 6 && run[0][1] - run.at(-1)[1] > RISE * 3.5) out.push(run); run = []; }; for (let i = d > 0 ? 0 : L.length - 1; i >= 0 && i < L.length; i += d) { const p = L[i]; if (!free(p)) { end(); continue; } if (run.length && p[1] > run.at(-1)[1] + 1e-5) end(); run.push(p); } end(); }
  return out;
}
/* all balls of one piece. amt: how many of the stairs have some; g.runs always have theirs */
export function rollers(g, amt) {
  const list = [], F = amt > 0 && g.flights || [], took = new Set(), wide = F.length ? Math.max(...F.map(f => f.hw)) : 0;
  F.forEach((f, k) => {
    if (f.hw < wide - 1e-6 && dice(k, 5) > .25 + .75 * amt) return; const r = f.r || clamp(f.hw * .56, .036, .10);
    if (f.loop) {
      /* round and round, for ever down */
      const n = f.loop, P = f.path, at = i => { const m = ((i % n) + n) % n; return [P[m + 1], (i - m) / n]; }, lift = P[n + 1][1] - P[1][1], y = i => { const [p, q] = at(n - i); return p[1] + q * lift; }, H = hops(y, n, r, true), c = 1 + Math.round(2 * amt); took.add(f);
      for (let b = 0; b < c; b++) list.push({ r, kind: 0, seed: k * 9 + b * 13 + 2, n, t0: (b + .5) / c * n, loop: true, at: s => { const i = Math.min(n - 1, Math.floor(s)), u = s - i, A = P[n + 1 - i], B = P[n - i]; return [[mix(A[0], B[0], u), 0, mix(A[2], B[2], u)], [B[0] - A[0], 0, B[2] - A[2]]]; }, H }); return;
    }
    for (const S of slides(f, r, g.field)) {
      const n = S.length - 1, H = hops(i => S[clamp(i, 0, n)][1] + TREAD, n, r), gap = 2.5, c = Math.max(1, Math.round(n * RUN / .62 * (.35 + .75 * amt))); took.add(f);
      for (let b = 0; b < c; b++) list.push({ r: r * (.80 + .20 * dice(k * 31 + b, 8)), full: r, kind: 0, seed: k * 17 + b * 29 + 3, n, gap, t0: (b + .6 * dice(k, 3)) / c * (n + gap), M: f.M, at: s => { const i = Math.min(n - 1, Math.floor(s)), u = s - i; return [[mix(S[i][0], S[i + 1][0], u), 0, mix(S[i][2], S[i + 1][2], u)], [S[i + 1][0] - S[i][0], 0, S[i + 1][2] - S[i][2]]]; }, H });
    }
  });
  for (const a of g.cast || []) a.hush = !!a.on && took.has(a.on);
  for (const q of g.runs || []) for (const b of q.balls) list.push({ ...b, run: q });
  if (!list.length) return null;
  const names = ['mball', 'gball'], L = names.map((_, k) => list.filter(b => b.kind === k)), data = L.map(l => new Float32Array(l.length * 20)); L.forEach((l, k) => l.forEach((b, i) => { data[k].set([b.seed, 0, 1, 0], i * 20 + 12); }));
  const write = t => L.forEach((l, k) => l.forEach((b, i) => {
    let p, T, r = b.r, turn;
    if (b.run) { const u = b.u + t * b.run.speed, w = u - Math.floor(u); [p, T] = b.run.at(w, b); turn = w * b.run.long / r; }
    else { const all = b.n + (b.gap || 0), v = b.t0 + t * PACE, s = v - Math.floor(v / all) * all, w = Math.min(b.n, s); [p, T] = b.at(Math.min(w, b.n - 1e-4)); const j = Math.min(b.n * FINE - 1, Math.floor(w * FINE)), h = mix(b.H[j], b.H[j + 1], w * FINE - j); p[1] = h - (b.full ? b.full - r : 0); if (!b.loop) { const k = clamp(Math.min(s / 1.6, (b.n + 1.2 - s) / 1.6), 0, 1); p[1] -= r * (1 - k); r *= Math.max(k, 1e-4); } turn = w * RUN / b.r; }
    /* it turns about the line across its way, just as far as it has come */
    const f = norm(T), side = norm(cross(UP, f)), up = cross(f, side), c = Math.cos(turn), s = Math.sin(turn), Y = add(mul(up, c), mul(f, s)), W = add(mul(f, c), mul(up, -s)), A = [side, Y, W].map(v => to(b.M, v)), D = data[k], o = i * 20; p = to(b.M, p);
    for (let q = 0; q < 3; q++) { D[o + q * 4] = A[0][q] * r; D[o + q * 4 + 1] = A[1][q] * r; D[o + q * 4 + 2] = A[2][q] * r; D[o + q * 4 + 3] = p[q]; }
  })); write(0);
  return { sets: names.map((name, k) => ({ name, data: data[k], most: L[k].reduce((m, b) => Math.max(m, b.r), 0) })).filter(q => q.data.length), write };
}
