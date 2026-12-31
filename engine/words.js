/* words.js — your own words as the form to grow on.
   The letters are strokes of my own, not a typeface: whoever opens a link sees exactly the same ones, whatever is installed there.
   Thick stems, thinner cross strokes and small feet. Writing they do not cover comes from the device's own type instead. */
import { Field, sampler, hollows } from './host.js?v=2.47.0';
import { surfaceNets, dress, zone, Z } from './build.js?v=2.47.0';
import { clamp } from './vec.js?v=2.47.0';

export const MOST = 24;
/* what may be written: one short line, without anything that cannot be seen */
export const cleaned = t => Array.from(String(t == null ? '' : t).normalize('NFC').replace(/[\p{C}\p{Z}\s]+/gu, ' ').trim()).slice(0, MOST).join('').trim();

const arc = (cx, cy, rx, ry, a0, a1) => { const n = Math.max(3, Math.ceil(Math.abs(a1 - a0) / 18)); return Array.from({ length: n + 1 }, (_, i) => { const a = (a0 + (a1 - a0) * i / n) * Math.PI / 180; return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)]; }); };
const S1 = [...arc(.5, .755, .48, .245, 25, 250), ...arc(.5, .265, .5, .265, 70, -155)], bowl = (y0, y1, x, r) => [[0, y1], ...arc(x, (y0 + y1) / 2, r, (y1 - y0) / 2, 90, -90), [0, y0]], stem = [[0, 0], [0, 1]], ring = arc(.5, .5, .5, .5, 90, 450);
/* each: how wide, then its strokes, in a box one high and one wide with y up */
const FONT = {
  A: [.92, [[0, 0], [.5, 1], [1, 0]], [[.2, .34], [.8, .34]]], B: [.78, stem, bowl(.53, 1, .5, .40), bowl(0, .53, .52, .48)], C: [.82, arc(.52, .5, .52, .5, 48, 312)], D: [.86, stem, bowl(0, 1, .42, .58)],
  E: [.68, stem, [[0, 1], [1, 1]], [[0, .52], [.8, .52]], [[0, 0], [1, 0]]], F: [.66, stem, [[0, 1], [1, 1]], [[0, .52], [.8, .52]]], G: [.86, [...arc(.52, .5, .52, .5, 48, 335), [1, .44], [.6, .44]]], H: [.84, stem, [[1, 0], [1, 1]], [[0, .5], [1, .5]]],
  I: [.20, [[.5, 0], [.5, 1]]], J: [.56, [[1, 1], [1, .3], ...arc(.5, .3, .5, .3, 0, -170)]], K: [.80, stem, [[1, 1], [0, .40]], [[.34, .60], [1, 0]]], L: [.64, stem, [[0, 0], [1, 0]]], M: [1.08, [[0, 0], [0, 1], [.5, .28], [1, 1], [1, 0]]], N: [.86, [[0, 0], [0, 1], [1, 0], [1, 1]]],
  O: [.92, ring], P: [.74, stem, bowl(.46, 1, .5, .5)], Q: [.92, ring, [[.58, .30], [1, -.04]]], R: [.80, stem, bowl(.48, 1, .5, .44), [[.46, .48], [1, 0]]], S: [.72, S1], T: [.80, [[.5, 0], [.5, 1]], [[0, 1], [1, 1]]], U: [.82, [[0, 1], [0, .36], ...arc(.5, .36, .5, .36, 180, 360), [1, 1]]],
  V: [.88, [[0, 1], [.5, 0], [1, 1]]], W: [1.24, [[0, 1], [.26, 0], [.5, .72], [.74, 0], [1, 1]]], X: [.82, [[0, 0], [1, 1]], [[0, 1], [1, 0]]], Y: [.82, [[0, 1], [.5, .46], [1, 1]], [[.5, .46], [.5, 0]]], Z: [.76, [[0, 1], [1, 1], [0, 0], [1, 0]]],
  0: [.74, ring, [[.32, .28], [.68, .72]]], 1: [.40, [[.1, .78], [.6, 1], [.6, 0]]], 2: [.70, [...arc(.5, .70, .5, .30, 165, -35), [0, 0], [1, 0]]], 3: [.70, [...arc(.45, .765, .47, .235, 150, -90), ...arc(.45, .265, .55, .265, 90, -155)]], 4: [.80, [[.74, 0], [.74, 1], [0, .30], [1, .30]]],
  5: [.70, [[.92, 1], [.12, 1], [.06, .55], ...arc(.46, .32, .54, .32, 120, -150)]], 6: [.72, [[.86, .96], ...arc(.62, .5, .62, .5, 105, 180), ...arc(.5, .30, .5, .30, 180, -180)]], 7: [.70, [[0, 1], [1, 1], [.34, 0]]], 8: [.72, arc(.5, .76, .42, .24, 90, 450), arc(.5, .26, .5, .26, 90, 450)], 9: [.72, arc(.5, .70, .5, .30, 0, 360), [[1, .70], ...arc(.38, .5, .62, .5, 0, -80)]],
  '&': [.95, [[1, 0], [.18, .70], ...arc(.42, .80, .25, .20, 200, -40), [.1, .40], ...arc(.40, .24, .40, .24, 160, 290), [1, .46]]], '!': [.18, [[.5, .30], [.5, 1]], [[.5, 0], [.5, .001]]], '?': [.64, [...arc(.48, .74, .48, .26, 165, -60), [.5, .44], [.5, .30]], [[.5, 0], [.5, .001]]],
  '.': [.16, [[.5, 0], [.5, .001]]], ',': [.18, [[.6, .02], [.3, -.12]]], ':': [.16, [[.5, .14], [.5, .141]], [[.5, .62], [.5, .621]]], "'": [.14, [[.5, .80], [.5, 1]]], '’': [.14, [[.5, .80], [.5, 1]]], '-': [.42, [[0, .46], [1, .46]]], '–': [.6, [[0, .46], [1, .46]]], '+': [.66, [[0, .46], [1, .46]], [[.5, .16], [.5, .76]]], '/': [.6, [[0, 0], [1, 1]]], '#': [.84, [[.22, 0], [.38, 1]], [[.62, 0], [.78, 1]], [[0, .32], [1, .32]], [[0, .68], [1, .68]]], '*': [.5, [[.5, .55], [.5, 1]], [[.1, .66], [.9, .89]], [[.1, .89], [.9, .66]]],
  '\u2665': [.95, [[.5, 0], [.07, .52], ...arc(.26, .73, .25, .25, 205, 25), ...arc(.74, .73, .25, .25, 155, -25), [.93, .52], [.5, 0]]], ' ': [.34]
};
/* the marks some letters wear, over the letter in the same box */
const MARKS = { '\u0301': [[[.42, .90], [.66, 1.06]]], '\u0300': [[[.58, .90], [.34, 1.06]]], '\u0302': [[[.26, .90], [.5, 1.06], [.74, .90]]], '\u030c': [[[.26, 1.06], [.5, .90], [.74, 1.06]]], '\u0308': [[[.28, .99], [.28, .991]], [[.72, .99], [.72, .991]]], '\u0303': [[[.18, .92], [.36, 1.02], [.62, .92], [.82, 1.02]]], '\u030a': [arc(.5, .99, .16, .085, 90, 450)], '\u0304': [[[.24, .98], [.76, .98]]], '\u0307': [[[.5, .99], [.5, .991]]], '\u0327': [[[.5, 0], [.58, -.10], [.40, -.17]]], '\u0328': [[[.8, 0], [.70, -.12], [.9, -.16]]] };
const SAME = { 'Æ': 'AE', 'Œ': 'OE', 'Þ': 'TH', '\u2764': '\u2665', '\ufe0f': '', '“': "'", '”': "'", '‘': "'", '"': "'", '—': '–', '_': '-' };
/* a line as glyphs, or null where the strokes do not cover it */
function glyphs(line) {
  const out = []; for (const c0 of Array.from(line)) for (const c1 of Array.from((SAME[c0] ?? c0).toUpperCase())) for (const c of Array.from(SAME[c1] ?? c1)) {
    const [b, ...m] = Array.from(c.normalize('NFD')), slash = c === 'Ø' || c === 'Ł' || c === 'Đ', base = c === 'Ø' ? 'O' : c === 'Ł' ? 'L' : c === 'Đ' ? 'D' : b, G = FONT[base]; if (!G || m.some(q => !MARKS[q])) return null;
    const top = m.some(q => q !== '\u0327' && q !== '\u0328'), k = top ? .80 : 1; out.push({ w: G[0], lines: [...G.slice(1).map(L => k === 1 ? L : L.map(([x, y]) => [x, y * k])), ...m.flatMap(q => MARKS[q]), ...(slash ? [c === 'Ø' ? [[.12, -.02], [.88, 1.02]] : c === 'Ł' ? [[-.16, .38], [.44, .62]] : [[-.2, .5], [.34, .5]]] : [])], foot: /[A-Z147]/.test(base) && base !== 'O' });
  } return out;
}
/* one line as pen strokes for writing on something: [[points, x from 0, y 0..1]], and how long it is. Whatever the strokes do not cover is left out */
export function strokes(text) { const out = []; let x = 0; for (const c of Array.from(cleaned(text))) for (const g of glyphs(c) || []) { for (const L of g.lines) out.push(L.map(([u, v]) => [x + u * g.w, v])); x += g.w + .34; } return { lines: out, long: Math.max(0, x - .34) }; }
const AIR = .34, SLIM = 2.5, WIDE = 3.86, FLOOR = -1.5, TALL = 3.06;
const natural = L => { const g = glyphs(L); return g ? g.reduce((s, q) => s + q.w + AIR, -AIR) : Array.from(L).length * .8; };
/* which words go on which line: whatever leaves the letters biggest */
export function lined(text) {
  const w = text.split(' '); let best = null; for (let m = 0; m < 1 << w.length - 1; m++) {
    const L = [w[0]]; for (let i = 1; i < w.length; i++) if (m >> i - 1 & 1) L.push(w[i]); else L[L.length - 1] += ' ' + w[i]; if (L.length > 4) continue;
    const big = Math.min(2.3, (TALL - .16 * (L.length - 1)) / L.length), sx = Math.min(big * .8, WIDE / Math.max(...L.map(natural))), h = Math.min(big, sx * SLIM), s = sx * (1 - .02 * L.length); if (!best || s > best.s + 1e-6) best = { L, h, s };
  } return best;
}
const N = [251, 221], LO = [-2.5, -1.9], C = .02;
/* how far every spot of the wall is from the writing: less than nothing inside it */
function wall(text) {
  const D = new Float32Array(N[0] * N[1]).fill(9), { L, h } = lined(text), gap = .16; let top = FLOOR + L.length * h + (L.length - 1) * gap, half = .06, right = 0;
  const near = (x0, y0, x1, y1, r, f) => { for (let j = Math.max(0, Math.floor((y0 - r - LO[1]) / C)); j <= Math.min(N[1] - 1, Math.ceil((y1 + r - LO[1]) / C)); j++) for (let i = Math.max(0, Math.floor((x0 - r - LO[0]) / C)); i <= Math.min(N[0] - 1, Math.ceil((x1 + r - LO[0]) / C)); i++) { const k = i + j * N[0], d = f(LO[0] + i * C, LO[1] + j * C); if (d < D[k]) D[k] = d; } };
  L.forEach((line, n) => {
    const y0 = top - n * (h + gap) - h, G = glyphs(line), H = h;
    if (!G) { drawn(line, y0, H, D); half = Math.max(half, .07); right = WIDE / 2; return; }
    const nat = natural(line) * H * .74, sx = H * .74 * Math.min(1.12, WIDE / nat), long = natural(line) * sx, hw = clamp(Math.min(sx * .150, H * .085), .034, .17); let x = -long / 2; half = Math.max(half, hw); right = Math.max(right, long / 2);
    for (const g of G) {
      const w = g.w * sx, at = ([u, v]) => [x + hw + u * Math.max(w - 2 * hw, .001), y0 + hw + v * (H - 2 * hw)];
      for (const s of g.lines) {
        const P = s.map(at); for (let i = 1; i < P.length; i++) { const [ax, ay] = P[i - 1], [bx, by] = P[i], dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1e-9, r = hw * (.70 + .30 * Math.abs(dy) / Math.sqrt(l2)); near(Math.min(ax, bx), Math.min(ay, by), Math.max(ax, bx), Math.max(ay, by), .45, (X, Y) => { const t = clamp(((X - ax) * dx + (Y - ay) * dy) / l2, 0, 1); return Math.hypot(X - ax - dx * t, Y - ay - dy * t) - r; }); }
        /* feet: a slab where a stem ends at the top or the bottom of the line */
        if (g.foot) for (const [a, b] of [[0, 1], [s.length - 1, s.length - 2]]) { const [u, v] = s[a], [u2, v2] = s[b]; if (v !== 0 && v !== 1 || Math.abs(v2 - v) < .25 || Math.abs(u2 - u) * w > Math.abs(v2 - v) * H * .8) continue; const [cx, cy] = P[a], fw = hw * 1.75, fh = hw * .42, oy = cy + (v ? 1 : -1) * (hw - fh); near(cx - fw, oy - fh, cx + fw, oy + fh, .45, (X, Y) => { const p = Math.abs(X - cx) - fw + .008, q = Math.abs(Y - oy) - fh + .008; return Math.hypot(Math.max(p, 0), Math.max(q, 0)) + Math.min(Math.max(p, q), 0) - .008; }); }
      }
      x += w + AIR * sx;
    }
  });
  return { D, half, top, right, deep: clamp(half * 2.1, .17, .34) };
}
/* any other writing, a whole line at a time, since in some of them the letters join: drawn, then measured */
function drawn(line, y0, H, D) {
  const S = 2, W = N[0] * S, V = N[1] * S, c = document.createElement('canvas'); c.width = W; c.height = V; const g = c.getContext('2d', { willReadFrequently: true }), font = '900 200px "Arial Black", "Segoe UI Black", Roboto, "Noto Sans", sans-serif'; g.font = font; g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  const m = g.measureText(line), l = -m.actualBoundingBoxLeft, w = Math.max(1, m.actualBoundingBoxRight - l), a = m.actualBoundingBoxAscent, h = Math.max(1, a + m.actualBoundingBoxDescent), px = S / C, ky = H * px / h, kx = Math.min(ky * 1.1, WIDE * px / w); g.setTransform(kx, 0, 0, ky, W / 2 - w * kx / 2 - l * kx, V - (y0 - LO[1]) * px - (h - a) * ky); g.fillText(line, 0, 0);
  const A = g.getImageData(0, 0, W, V).data, full = 1e6, one = (f, n) => { const v = new Int32Array(n), z = new Float64Array(n + 1), o = new Float64Array(n); let k = 0; z[0] = -1e12; z[1] = 1e12; for (let q = 1; q < n; q++) { let s; for (;;) { const p = v[k]; s = (f[q] + q * q - f[p] - p * p) / (2 * q - 2 * p); if (s > z[k] || !k) break; k--; } if (s <= z[k]) { v[k] = q; z[k + 1] = 1e12; continue; } k++; v[k] = q; z[k] = s; z[k + 1] = 1e12; } k = 0; for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; o[q] = (q - v[k]) ** 2 + f[v[k]]; } return o; };
  const dist = inside => { const F = new Float64Array(W * V); for (let i = 0; i < W * V; i++) F[i] = (A[i * 4 + 3] > 127) === inside ? 0 : full; for (let x = 0; x < W; x++) { const col = new Float64Array(V); for (let y = 0; y < V; y++) col[y] = F[x + y * W]; const o = one(col, V); for (let y = 0; y < V; y++) F[x + y * W] = o[y]; } for (let y = 0; y < V; y++) F.set(one(F.subarray(y * W, y * W + W), W), y * W); return F; }, to = dist(true), out = dist(false);
  for (let j = 0; j < N[1]; j++) for (let i = 0; i < N[0]; i++) { const k = i * S + (V - 1 - j * S) * W, d = (to[k] > 0 ? Math.sqrt(to[k]) - .5 : .5 - Math.sqrt(out[k])) * C / S; if (d < D[i + j * N[0]]) D[i + j * N[0]] = Math.min(d, 9); }
}
const kept = new Map();
export function wordHost(text) {
  const t = cleaned(text) || 'DELIRIUM', had = kept.get(t); if (had) { kept.delete(t); kept.set(t, had); return had; }
  const { D, half, top, right, deep } = wall(t), hi = N.map((n, i) => LO[i] + (n - 1) * C);
  const flat = (x, y) => { const X = clamp(x, LO[0], hi[0] - .001), Y = clamp(y, LO[1], hi[1] - .001), u = (X - LO[0]) / C, v = (Y - LO[1]) / C, i = Math.min(N[0] - 2, Math.floor(u)), j = Math.min(N[1] - 2, Math.floor(v)), a = u - i, b = v - j, k = i + j * N[0]; const d = (D[k] * (1 - a) + D[k + 1] * a) * (1 - b) + (D[k + N[0]] * (1 - a) + D[k + N[0] + 1] * a) * b; return Math.min(d, .9) + Math.hypot(x - X, y - Y); };
  /* a slab as deep as the strokes are wide, its edges eased, with a shallow groove all along inside the front edge */
  const f = p => { const a = flat(p[0], p[1]), b = Math.abs(p[2]) - deep, e = .022, q = Math.max(a, b) < -e ? Math.max(a, b) : Math.hypot(Math.max(a + e, 0), Math.max(b + e, 0)) + Math.min(Math.max(a + e, b + e), 0) - e; return q; };
  const cell = half < .05 ? .021 : .025, m = surfaceNets(f, [-right - .12, FLOOR - .1, -deep - .1], [right + .12, top + .1, deep + .1], cell), field = new Field().fill(f);
  /* the outline of the front, to be set with pearls: points on it, evenly apart */
  const rim = [], took = new Set(), step = .034; for (let i = 0; i < m.pos.length; i += 3) { const x = m.pos[i], y = m.pos[i + 1]; if (m.pos[i + 2] < deep - .06) continue; const d = flat(x, y); if (d > -.002 || d < -.05) continue; const g = [flat(x + .01, y) - flat(x - .01, y), flat(x, y + .01) - flat(x, y - .01)], l = Math.hypot(...g) || 1, p = [x - g[0] / l * (d + .020), y - g[1] / l * (d + .020)], c = p.map(v => Math.round(v / step)); let near = false; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { const q = rim[at(c[0] + a, c[1] + b)]; if (q && Math.hypot(q[0] - p[0], q[1] - p[1]) < step * .92) near = true; } if (!near) { took.add(c.join()); rim[at(c[0], c[1])] = p; } }
  function at(a, b) { return (a + 100) * 1000 + b + 100; }
  const host = { id: 'word', label: t, mesh: hollows(dress(m, () => zone(Z.ORN, 1)), field), field, sampler: sampler(m.pos, m.idx), bare: [], eyes: [], floor: FLOOR, top: Math.min(top + .05, 1.7), sides: 0, calm: 1, rim: Object.values(rim), deep,
    /* the front stays free, and a little air round every letter: 0 in there, growing outwards */
    clear: (p, r) => Math.max(flat(p[0], p[1]) - r * .8 - .015, deep - .10 - p[2] - r) };
  kept.set(t, host); if (kept.size > 4) kept.delete(kept.keys().next().value); return host;
}
