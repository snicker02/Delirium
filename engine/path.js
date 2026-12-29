/* path.js — one smooth camera move through a list of views.
   A view is a list of numbers. The first `space` of them are a place, the rest are angles and such.
   course() gives back at(t), t from 0 to 1: even speed all the way, a soft start and a soft stop.
   times, if given, are the seconds from each view to the next, and the speed flows from one to the other. */
import { clamp, mix } from './vec.js?v=2.35.0';

const N = 1200, RAMP = .12;
/* the shortest way from a to b through free space, on a grid of step g. free(p) says whether one can be there */
function detour(a, b, g, free) {
  const at = c => [a[0] + c[0] * g, a[1] + c[1] * g, a[2] + c[2] * g], far = p => Math.hypot(p[0] - b[0], p[1] - b[1], p[2] - b[2]), id = c => c.join(), seen = new Map(), heap = [], open = new Map();
  const push = q => { let i = heap.push(q) - 1; while (i) { const p = i - 1 >> 1; if (heap[p].f <= q.f) break; heap[i] = heap[p]; i = p; } heap[i] = q; };
  const pop = () => { const top = heap[0], q = heap.pop(); if (heap.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1].f < heap[c].f) c++; if (heap[c].f >= q.f) break; heap[i] = heap[c]; i = c; } heap[i] = q; } return top; };
  const can = p => { const k = p.map(v => v.toFixed(3)).join(); let v = open.get(k); if (v === undefined) open.set(k, v = free(p)); return v; };
  push({ c: [0, 0, 0], d: 0, f: far(a), from: null });
  for (let n = 0; heap.length && n < 12000; n++) {
    const q = pop(), k = id(q.c); if (seen.has(k)) continue; seen.set(k, q); const p = at(q.c); if (far(p) < g * 1.01) { const out = [b.slice()]; for (let r = q; r; r = r.from) out.push(at(r.c)); return out.reverse(); }
    for (let x = -1; x < 2; x++) for (let y = -1; y < 2; y++) for (let z = -1; z < 2; z++) { if (!x && !y && !z) continue; const c = [q.c[0] + x, q.c[1] + y, q.c[2] + z]; if (seen.has(id(c))) continue; const e = at(c); if (!can(e) || !can([mix(p[0], e[0], .5), mix(p[1], e[1], .5), mix(p[2], e[2], .5)])) continue; const d = q.d + Math.hypot(x, y * 1.3, z) * g; push({ c, d, f: d + far(e), from: q }); }
  }
  return null;
}
/* how the clock runs along a path. L: the length gone at every sample, mark: how far along each view is, 0 to 1 */
export function pace(L, mark, times) {
  const n = mark.length, N = L.length - 1, len = L[N] || 1;
  const ease = t => { t = clamp(t, 0, 1); const v = 1 / (1 - RAMP); return t < RAMP ? v * t * t / (2 * RAMP) : t > 1 - RAMP ? 1 - v * (1 - t) * (1 - t) / (2 * RAMP) : v * (t - RAMP / 2); };
  const when = f => { let a = 0, b = 1; for (let k = 0; k < 40; k++) { const m = (a + b) / 2; ease(m) < f ? a = m : b = m; } return (a + b) / 2; };
  let go = ease, stops = mark.map((f, k) => k === 0 ? 0 : k === n - 1 ? 1 : when(f));
  if (times) {
    const sum = times.reduce((a, b) => a + b, 0), T = [0]; for (const x of times) T.push(T.at(-1) + x / sum); T[n - 1] = 1; stops = T;
    const h = times.map(x => x / sum), d = h.map((x, k) => (mark[k + 1] - mark[k]) / x), m = mark.map((_, k) => k === 0 || k === n - 1 || d[k - 1] <= 0 || d[k] <= 0 ? 0 : 3 * (h[k - 1] + h[k]) / ((2 * h[k] + h[k - 1]) / d[k - 1] + (h[k] + 2 * h[k - 1]) / d[k]));
    go = t => { t = clamp(t, 0, 1); let k = 0; while (k < n - 2 && t > T[k + 1]) k++; const x = clamp((t - T[k]) / h[k], 0, 1), x2 = x * x, x3 = x2 * x; return clamp((2 * x3 - 3 * x2 + 1) * mark[k] + (x3 - 2 * x2 + x) * h[k] * m[k] + (3 * x2 - 2 * x3) * mark[k + 1] + (x3 - x2) * h[k] * m[k + 1], 0, 1); };
  }
  /* the sample just before this moment, and how far on to the next */
  const find = t => { const s = go(t) * len; let a = 0, b = N; while (b - a > 1) { const m = a + b >> 1; L[m] <= s ? a = m : b = m; } return [a, clamp((s - L[a]) / (L[b] - L[a] || 1), 0, 1)]; };
  return { len, stops, find };
}
/* unit: the distance that counts as much as turning by one radian. clear(p): room round a point, for keeping out of walls. low(p): the lowest it may go */
export function course(views, { space = 3, unit = 1, turn = [3], clear, low, times } = {}) {
  const K = views.map(v => v.slice()), n = K.length, D = K[0].length;
  /* the short way round for every heading */
  for (const j of turn) for (let i = 1; i < n; i++) { const d = K[i][j] - K[i - 1][j]; K[i][j] = K[i - 1][j] + Math.atan2(Math.sin(d), Math.cos(d)); }
  const apart = (a, b) => { let p = 0, q = 0; for (let j = 0; j < D; j++) { const d = b[j] - a[j]; j < space ? p += d * d : q += d * d; } return Math.sqrt(p) / unit + Math.sqrt(q); };
  const w = []; for (let i = 0; i + 1 < n; i++) w.push(Math.max(.02, apart(K[i], K[i + 1])));
  const slope = w.map((h, i) => K[i].map((v, j) => (K[i + 1][j] - v) / h));
  const M = K.map((_, i) => K[0].map((_, j) => { if (n < 3 || i === 0) return slope[0][j]; if (i === n - 1) return slope[n - 2][j]; const a = slope[i - 1][j], b = slope[i][j], m = (a * w[i] + b * w[i - 1]) / (w[i - 1] + w[i]); return j < space ? m : a * b <= 0 ? 0 : Math.sign(m) * Math.min(Math.abs(m), 3 * Math.min(Math.abs(a), Math.abs(b))); }));
  const total = w.reduce((a, b) => a + b, 0), E = []; let i = 0, u0 = 0;
  for (let k = 0; k <= N; k++) { const u = k / N * total; while (i < n - 2 && u > u0 + w[i]) u0 += w[i++]; const h = w[i], s = clamp((u - u0) / h, 0, 1), s2 = s * s, s3 = s2 * s; E.push(K[i].map((a, j) => (2 * s3 - 3 * s2 + 1) * a + (s3 - 2 * s2 + s) * h * M[i][j] + (3 * s2 - 2 * s3) * K[i + 1][j] + (s3 - s2) * h * M[i + 1][j])); }
  /* round whatever stands in the way: push out, smooth, and again. The two ends stay */
  let tight = false; if (clear) {
    const skin = .09 * Math.min(1, unit), e = .03, hit = p => clear(p) < skin; if (E.some(hit)) {
      const roomy = p => clear(p) >= skin * 1.4 && (!low || p[1] >= low(p));
      for (let k = 1; k < N; k++) if (hit(E[k])) {
        let a = k, b = k; while (a > 0 && !roomy(E[a])) a--; while (b < N && (!roomy(E[b]) || E.slice(b, b + 12).some(hit))) b++;
        const way = detour(E[a].slice(0, 3), E[b].slice(0, 3), .16 * unit, roomy); if (way) { const l = [0]; for (let q = 1; q < way.length; q++) l.push(l[q - 1] + Math.hypot(...way[q].map((v, j) => v - way[q - 1][j]))); let q = 0; for (let m = a; m <= b; m++) { const s = (m - a) / (b - a || 1) * l.at(-1); while (q < way.length - 2 && l[q + 1] < s) q++; const f = clamp((s - l[q]) / (l[q + 1] - l[q] || 1), 0, 1); for (let j = 0; j < 3; j++) E[m][j] = mix(way[q][j], way[q + 1][j], f); } } k = b;
      }
      for (let pass = 0; pass < 40; pass++) {
        let any = false; for (let k = 1; k < N; k++) { const p = E[k], d = clear(p); if (d >= skin) continue; any = true; const g = [0, 1, 2].map(j => { const a = p.slice(0, 3), b = a.slice(); a[j] += e; b[j] -= e; return clear(a) - clear(b); }), l = Math.hypot(...g) || 1; for (let j = 0; j < 3; j++) p[j] += g[j] / l * Math.min(.12, skin * 1.3 - d); }
        if (!any && pass > 3) break; const R = 14, S = E.map(p => p.slice(0, 3)); for (let j = 0; j < 3; j++) for (let k = 1; k < N; k++) { const r = Math.min(R, k, N - k); let s = 0; for (let q = -r; q <= r; q++) s += S[k + q][j]; E[k][j] = s / (2 * r + 1); }
      }
      for (let k = 1; k < N; k++) { const p = E[k], d = clear(p); if (d < skin * .5) { const g = [0, 1, 2].map(j => { const a = p.slice(0, 3), b = a.slice(); a[j] += e; b[j] -= e; return clear(a) - clear(b); }), l = Math.hypot(...g) || 1; for (let j = 0; j < 3; j++) p[j] += g[j] / l * (skin * .5 - d); } }
      tight = E.slice(1, -1).some(p => clear(p) < 0);
    }
  }
  if (low) for (const p of E) p[1] = Math.max(p[1], low(p));
  const L = [0]; for (let k = 1; k <= N; k++) L.push(L[k - 1] + apart(E[k - 1], E[k])); const len = L[N] || 1;
  /* how far along each view is, 0 to 1 */
  let run = 0; const mark = [0, ...w.map(h => L[Math.round(Math.min(1, (run += h) / total) * N)] / len)]; mark[n - 1] = 1;
  const { stops, find } = pace(L, mark, times);
  return { tight, len, stops, at(t) { const [a, f] = find(t); return E[a].map((v, j) => mix(v, E[a + 1][j], f)); } };
}
