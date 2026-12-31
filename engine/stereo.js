/* stereo.js — the same moment for two eyes: where each eye stands, how the two pictures share the canvas, and red and cyan.
   Both eyes look straight ahead and only the windows they look through are shifted, so nothing is ever higher in one than in the other. */
import { norm, cross, sub } from './vec.js?v=2.51.0';

export const WAYS = { off: 'Flat picture', cross: 'Cross-eyed pair', parallel: 'Parallel pair', hsbs: 'Half side by side (HSBS)', anaglyph: 'Anaglyph: red & cyan glasses' };
export const TAGS = { cross: '-cross-eyed', parallel: '-parallel', hsbs: '_HSBS', anaglyph: '-anaglyph' };      // players know a film by its name
export const paired = way => way === 'cross' || way === 'parallel';

/* what goes where on a canvas of w × h. w, h: the shape one eye sees. boxes: [the left eye's place, the right eye's] from the top left */
export function plan(way, w, h, size = 1, swap = false) {
  if (way === 'anaglyph') { const b = { x: 0, y: 0, w, h }; return { way, w, h, swap, boxes: [b, b] }; }
  const half = Math.floor(w / 2); let pw = half, ph = h; if (paired(way)) { pw = Math.max(2, Math.round(half * size)); ph = Math.max(2, Math.min(Math.round(h * size), Math.round(pw * 1.3))); }
  const y = Math.round((h - ph) / 2), a = { x: half - pw, y, w: pw, h: ph }, b = { x: half, y, w: pw, h: ph };
  return { way, w: way === 'hsbs' ? w : pw, h: ph, swap, boxes: (way === 'cross') !== !!swap ? [b, a] : [a, b] };
}

/* The nearest and the farthest thing may lie only so far apart on the picture, or the eyes cannot join them. The distance between
   the eyes follows from that. deep: how much of it. pop: how much stands in front of the screen, from nothing to all */
const BUDGET = .03;
export function eyesFor({ near, far, fov, aspect, deep = 1, pop = .3, most = 1e9 }) {
  const wide = 2 * Math.tan(fov * Math.PI / 360) * Math.min(aspect, 1.6), span = Math.max(1e-6, 1 / near - 1 / far), gap = Math.min(BUDGET * wide / span, most) * deep, hinge = 1 / (1 / far + span * (1 - Math.min(.95, pop)));
  return [-gap / 2, gap / 2].map(s => ({ o: [s, 0, 0], sh: [-s / hinge, 0] }));
}

/* the camera of eye k. o: where it is, to the right, up and back from the middle. turn: which way it looks, for a headset whose screens are not parallel */
export function eyeOf(c, e, k) {
  const f = norm(sub(c.at, c.eye)), X = norm(cross(f, c.up || [0, 1, 0])), Y = cross(X, f), go = (v, A = X, B = Y, F = f) => [0, 1, 2].map(i => A[i] * v[0] + B[i] * v[1] - F[i] * v[2]), add = (a, b) => a.map((v, i) => v + b[i]), s = go(e.o), eye = add(c.eye, s);
  const q = { ...c, eye, at: add(c.at, s), off: e.o[0] }; if (e.fov) q.fov = e.fov;
  if (e.turn) { const g = go(e.turn[2]).map(v => -v); q.at = eye.map((v, i) => v + g[i] * c.dist); q.up = go(e.turn[1]); }
  if (c.past) q.past = c.past.map(p => { const f = norm(sub(p.at, p.eye)), X = norm(cross(f, p.up || [0, 1, 0])), s = go(e.o, X, cross(X, f), f); return { ...p, eye: add(p.eye, s), at: add(p.at, s) }; });
  if (c.inner && c.inner.both) q.inner = c.inner.both[k];
  return q;
}

/* Dubois' least-squares colors for red and cyan glasses, in linear light: the strong reds and blues here would flicker between the eyes otherwise */
export const RED = [.4561, .500484, .176381, -.0400822, -.0378246, -.0157589, -.0152161, -.0205971, -.00546856], CYAN = [-.0434706, -.0879388, -.00155529, .378476, .73364, -.0184503, -.0721527, -.112961, 1.2264];
const LIN = Float32Array.from({ length: 256 }, (_, i) => Math.pow(i / 255, 2.2)), OUT = Uint8ClampedArray.from({ length: 4097 }, (_, i) => Math.round(255 * Math.pow(i / 4096, 1 / 2.2))), enc = v => OUT[v <= 0 ? 0 : v >= 1 ? 4096 : Math.round(v * 4096)];
/* two finished pictures become one */
export function join(L, R, P, w, h) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const cx = cv.getContext('2d', { willReadFrequently: P.way === 'anaglyph' }); cx.imageSmoothingQuality = 'high';
  if (P.way !== 'anaglyph') { cx.fillStyle = '#000'; cx.fillRect(0, 0, w, h); [L, R].forEach((c, i) => { const b = P.boxes[i]; cx.drawImage(c, b.x, b.y, b.w, b.h); }); return cv; }
  if (P.swap) [L, R] = [R, L]; const a = L.getContext('2d'), b = R.getContext('2d');
  for (let y = 0; y < h; y += 256) {
    const n = Math.min(256, h - y), p = a.getImageData(0, y, w, n), A = p.data, B = b.getImageData(0, y, w, n).data;
    for (let i = 0; i < A.length; i += 4) { const r = LIN[A[i]], g = LIN[A[i + 1]], u = LIN[A[i + 2]], s = LIN[B[i]], t = LIN[B[i + 1]], v = LIN[B[i + 2]]; for (let k = 0; k < 3; k++) A[i + k] = enc(RED[k * 3] * r + RED[k * 3 + 1] * g + RED[k * 3 + 2] * u + CYAN[k * 3] * s + CYAN[k * 3 + 1] * t + CYAN[k * 3 + 2] * v); }
    cx.putImageData(p, 0, y);
  } return cv;
}
