/* fractiles.js — ten fractal ornaments for the atlas, in the same terms as the other tiles: for every
   pixel, how much of each of six colors. All of them join up with themselves on every side.
   The first five cover a cloth or a floor; the last five are medals with their middle in the tile's. */
export const FRACTILES = ['carpet', 'gasket', 'bubbles', 'hilbert', 'lace', 'snowflake', 'julia', 'mandelbrot', 'tree', 'circle spiral'];
const DEEP = 0, MID = 1, GOLD = 2, IVORY = 3, A1 = 4, A2 = 5, TAU = Math.PI * 2, fr = x => x - Math.floor(x);

/* the closed form of Hilbert's curve on 16 x 16 squares: for each square, which neighbors it joins and how far along it is */
const N = 16, walk = (() => {
  const h = (n, d) => { let x = 0, y = 0, t = d; for (let s = 1; s < n; s *= 2) { const rx = 1 & t >> 1, ry = 1 & (t ^ rx); if (!ry) { if (rx) { x = s - 1 - x; y = s - 1 - y; } [x, y] = [y, x]; } x += s * rx; y += s * ry; t >>= 2; } return [x, y]; };
  const m = N / 2, q = m * m, P = []; for (let k = 0; k < 4; k++) for (let i = 0; i < q; i++) { const [a, b] = h(m, i); P.push(k < 2 ? [m - 1 - b, a + k * m] : [m + b, m - 1 - a + (3 - k) * m]); }
  const G = Array.from({ length: N * N }, () => ({ to: [], at: 0 })); P.forEach((p, i) => { const c = G[p[1] * N + p[0]]; c.at = i / P.length; for (const o of [P[(i + 1) % P.length], P[(i + P.length - 1) % P.length]]) c.to.push([o[0] - p[0], o[1] - p[1]]); }); return G;
})();

/* every circle that fits between three that touch, drawn on a square of 512 */
let gapped = null; function gaps() {
  if (gapped) return gapped; const g = gapped = new Uint8Array(512 * 512).fill(MID), dot = (cx, cy, r, L) => { const R = r * 512, X = (cx + .5) * 512, Y = (cy + .5) * 512; for (let j = Math.max(0, Math.floor(Y - R)); j <= Math.min(511, Y + R); j++) for (let i = Math.max(0, Math.floor(X - R)); i <= Math.min(511, X + R); i++) { const e = Math.hypot(i + .5 - X, j + .5 - Y) / R; if (e < 1) for (const [t, k] of L) if (e < t) { g[j * 512 + i] = k; break; } } };
  const R0 = .488;
  const ring = [[.90, GOLD], [.96, DEEP], [1, GOLD]], looks = [[[.10, GOLD], [.30, IVORY], [.40, DEEP], [.62, A1], [.70, GOLD], [.90, A2], [1, GOLD]], [[.18, GOLD], [.42, IVORY], [.55, GOLD], [.88, A1], [1, GOLD]], [[.30, IVORY], [.45, DEEP], [.84, A2], [1, GOLD]], [[.45, GOLD], [.82, IVORY], [1, GOLD]], [[.80, A1], [1, GOLD]], [[1, IVORY]]];
  for (const [i, j] of [[-.5, -.5], [.5, -.5], [-.5, .5], [.5, .5]]) dot(i, j, .2, [[.12, GOLD], [.34, A2], [.44, GOLD], [.74, IVORY], [.84, DEEP], [.94, A1], [1, GOLD]]);
  dot(0, 0, R0, ring); dot(0, 0, R0 * .97, [[1, DEEP]]);
  /* curvatures and centers times curvature: from four circles that touch each other, each can be swapped for the other that fits */
  const O = R0 * .97, r = O / (1 + 2 / Math.sqrt(3)), D = O - r, C = [[-1 / O, 0, 0], ...[0, 1, 2].map(k => { const t = -Math.PI / 2 + k * TAU / 3; return [1 / r, Math.cos(t) * D / r, Math.sin(t) * D / r]; })];
  const paint = (c, k) => dot(c[1] / c[0], c[2] / c[0], 1 / c[0] * .985, looks[Math.min(k, looks.length - 1)]), swap = (q, i) => q[i].map((v, n) => 2 * (q.reduce((s, c) => s + c[n], 0) - v) - v);
  for (const c of C.slice(1)) paint(c, 0); const go = (q, i, k) => { const c = swap(q, i); if (1 / c[0] < .0035 || k > 9) return; paint(c, k); const p = q.slice(); p[i] = c; for (let j = 0; j < 4; j++) if (j !== i) go(p, j, k + 1); }; for (let i = 0; i < 4; i++) go(C, i, 1); return g;
}

function snow(x, y, s) {      // how far inside a Koch snowflake of size s, negative outside
  x /= s; y /= s; const k = 1.7320508; x = Math.abs(x); y += Math.tan(5 / 6 * Math.PI) * .5; let nx = .5, ny = -k / 2, d = Math.max(0, (x - .5) * nx + y * ny) * 2; x -= nx * d; y -= ny * d; nx = k / 2; ny = -.5; x += .5; let c = 1;
  for (let i = 0; i < 4; i++) { x *= 3; y *= 3; c *= 3; x = Math.abs(x - 1.5) - .5; d = Math.min(0, x * nx + y * ny) * 2; x -= nx * d; y -= ny * d; }
  return -Math.hypot(x - Math.max(-1, Math.min(1, x)), y) / c * Math.sign(y) * s;
}
function escape(zx, zy, cx, cy, most) { let i = 0, trap = 9; for (; i < most; i++) { const t = zx * zx - zy * zy + cx; zy = 2 * zx * zy + cy; zx = t; const m = zx * zx + zy * zy; if (m < trap) trap = m; if (m > 30) return [i + 1 - Math.log2(Math.log2(m) / 2) + 1, trap]; } return [-1, trap]; }
const STEPS = [MID, DEEP, MID, A2, GOLD, DEEP, A1, IVORY, DEEP, GOLD, A2, IVORY];
const bands = (n, k) => STEPS[Math.min(STEPS.length - 1, Math.max(0, Math.floor(n * k)))];

/* x and y run from -.5 to .5 */
const DRAW = [
  /* Sierpinski's carpet: a square without its middle, and so on in the eight that are left */
  (x, y) => { let u = x + .5, v = y + .5; for (let k = 0; k < 4; k++) { u = fr(u) * 3; v = fr(v) * 3; if (Math.floor(u) === 1 && Math.floor(v) === 1) { const e = Math.max(Math.abs(fr(u) - .5), Math.abs(fr(v) - .5)); if (k > 2) return DEEP; if (e > .43) return GOLD; if (k === 0) { const q = Math.abs(fr(u) - .5) + Math.abs(fr(v) - .5); return q < .14 ? GOLD : q < .24 ? A1 : q < .42 ? IVORY : q < .47 ? GOLD : A2; } return k === 1 ? (e < .2 ? IVORY : A1) : IVORY; } } return MID; },
  /* and the same with triangles, pointing up and down by turns */
  (x, y) => { const b0 = (y + .5) * 2, a0 = (x + .5) * 2 - b0 / 2; let a = fr(a0), b = fr(b0), flip = a + b > 1; if (flip) { a = 1 - a; b = 1 - b; } if (Math.min(a, b, 1 - a - b) < .022) return GOLD;
    for (let k = 0; k < 5; k++) { a *= 2; b *= 2; if (a >= 1) a -= 1; else if (b >= 1) b -= 1; else if (a + b > 1) { const e = Math.min(1 - a, 1 - b, a + b - 1); return k > 3 ? DEEP : k === 0 ? (e < .05 ? GOLD : e < .13 ? DEEP : e < .22 ? IVORY : A1) : k === 1 ? (e < .1 ? GOLD : flip ? A1 : A2) : k === 2 ? IVORY : DEEP; } } return flip ? DEEP : MID; },
  /* circles that fill every gap between circles (Apollonius) */
  (x, y) => { const c = gaps(); return c[Math.min(511, Math.floor((y + .5) * 512)) * 512 + Math.min(511, Math.floor((x + .5) * 512))]; },
  /* one line that never crosses itself and visits everything */
  (x, y) => { const u = (x + .5) * N, v = (y + .5) * N, i = Math.min(N - 1, Math.floor(u)), j = Math.min(N - 1, Math.floor(v)), c = walk[j * N + i], a = u - i - .5, b = v - j - .5; let d = Math.hypot(a, b); for (const [p, q] of c.to) { const t = Math.max(0, Math.min(.5, a * p + b * q)); d = Math.min(d, Math.hypot(a - p * t, b - q * t)); } if (d < .11) return GOLD; if (d < .29) return [A1, IVORY, A2, IVORY][Math.floor(c.at * 16) % 4]; return d < .36 ? DEEP : MID; },
  /* folded and turned inside out over and over: lace */
  (x, y) => { let px = Math.abs(x) * 1.5 + .03, py = Math.abs(y) * 1.5 + .03, t = 9, l = 9, k = 0; if (px < py) [px, py] = [py, px]; for (let i = 0; i < 7; i++) { const r = px * px + py * py; px = Math.abs(px) / r - .78; py = Math.abs(py) / r - .62; const q = Math.hypot(px, py); if (q < t) { t = q; k = i; } l = Math.min(l, Math.abs(px * .8 - py * .6) / (1 + i * .3)); } return l < .012 ? GOLD : t < .13 ? IVORY : t < .22 ? DEEP : t < .34 ? (k % 2 ? A1 : A2) : t < .39 ? GOLD : t < .62 ? DEEP : MID; },
  /* snowflakes in a snowflake */
  (x, y) => { const L = [[.86, GOLD], [.82, A2], [.66, DEEP], [.63, IVORY], [.50, GOLD], [.47, A1], [.33, DEEP], [.30, IVORY], [.18, GOLD], [.15, A2]]; let c = -1; L.forEach(([s, k], i) => { if (snow(x, i & 2 ? -y : y, s) > 0) c = k; }); if (c >= 0) return c; const a = fr(x + 1) - .5, b = fr(y + 1) - .5, q = snow(a, b, .30); return q > .012 ? (snow(a, -b, .13) > 0 ? GOLD : IVORY) : q > 0 ? GOLD : MID; },
  /* a Julia set, its spirals gathered six times round the middle */
  (x, y) => { const X = x * 2.46, Y = y * 2.46, [n] = escape(X * X * X - 3 * X * Y * Y, 3 * X * X * Y - Y * Y * Y, -.7269, .1889, 110); if (n < 0) return IVORY; if (n < 3) { const q = Math.hypot(Math.abs(x) - .5, Math.abs(y) - .5); return q < .05 ? GOLD : q < .11 ? A1 : q < .13 ? GOLD : MID; } return n < 5 ? GOLD : [DEEP, A2, IVORY, A1, DEEP, GOLD][Math.floor(Math.log2(n - 3) * 2.6) % 6]; },
  /* and the map of them all, standing up */
  (x, y) => { const [n, t] = escape(0, 0, -y * 2.75 - .60, x * 2.75, 60); if (n < 0) return t < .012 ? A1 : t < .05 ? GOLD : t < .16 ? A2 : DEEP; return n < 3.43 ? MID : bands(n - 1.6, 1.1); },
  /* a tree whose every twig carries the whole tree */
  (x, y) => { let px = x, py = y, w = .5, c = MID; for (let k = 0; k < 7; k++) { const h = k % 2 === 0, l = w * .5; const a = h ? px : py, b = h ? py : px, d = Math.hypot(Math.max(0, Math.abs(a) - l), b), r = .021 * Math.pow(.78, k); if (d < r * .55) return k < 2 ? IVORY : GOLD; if (d < r) c = c === MID ? (k < 3 ? GOLD : DEEP) : c; if (h) px = Math.abs(px) - l; else { py = Math.abs(py) - l; } if (k % 2) w *= .5; } const e = Math.hypot(px, py); return c !== MID ? c : e < .016 ? A1 : e < .024 ? IVORY : MID; },
  /* discs on a spiral that shrink towards the middle for ever */
  (x, y) => { const r = Math.hypot(x, y); if (r > .485) { const a = Math.abs(x) - .5, b = Math.abs(y) - .5, q = Math.hypot(a, b); return q < .05 ? GOLD : q < .10 ? A1 : q < .125 ? IVORY : q < .145 ? GOLD : MID; } if (r > .465) return GOLD; if (r < .006) return GOLD;
    const n = 12, g = TAU / n, a = Math.atan2(y, x) / g, l = Math.log(r / .465) / g; let u = a + l * .5, v = l; const row = Math.floor(v), i = Math.floor(u), e = Math.hypot(u - i - .5, v - row - .5), arm = ((i % 3) + 3) % 3; return e < .13 ? DEEP : e < .20 ? GOLD : e < .37 ? [A1, IVORY, A2][arm] : e < .44 ? GOLD : arm === 1 ? MID : DEEP; }
];

export function fractalLayers(C) {
  const main = [], more = [], S = 2; for (const f of DRAW) {
    const A = new Uint8ClampedArray(C * C * 4), B = new Uint8ClampedArray(C * C * 4), w = [0, 0, 0, 0, 0, 0];
    for (let j = 0; j < C; j++) for (let i = 0; i < C; i++) { w.fill(0); for (let k = 0; k < S * S; k++) w[f((i + (k % S + .5) / S) / C - .5, (j + ((k / S | 0) + .5) / S) / C - .5)] += 255 / S / S; const o = (j * C + i) * 4; A[o] = w[1]; A[o + 1] = w[2]; A[o + 2] = w[3]; A[o + 3] = 255; B[o] = w[4]; B[o + 1] = w[5]; B[o + 3] = 255; }
    main.push({ data: A }); more.push({ data: B });
  } return [...main, ...more];
}

/* drawn once, out of the way of everything else, and kept in case the graphics card has to be filled again */
let made = null, wait = null; export const tilesNow = () => made;
export function drawTiles(C) {
  const here = () => fractalLayers(C); return wait || (wait = new Promise(ok => {
    try { const w = new Worker(import.meta.url, { type: 'module' }), t = setTimeout(() => { w.terminate(); ok(here()); }, 15000), end = L => { clearTimeout(t); w.terminate(); ok(L); }; w.onmessage = e => end(e.data); w.onerror = () => end(here()); w.postMessage(C); } catch { ok(here()); }
  }).then(L => made = L));
}
if (typeof document === 'undefined' && typeof self !== 'undefined') self.onmessage = e => self.postMessage(fractalLayers(e.data));
