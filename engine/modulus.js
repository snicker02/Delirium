/* modulus.js — the ground cut up by a double modulus, after the variation dc_dmodulus by Jesus Sosa for JWildfire, with
   modifications by Brad Stefanov and Rick Sidwell. Written anew for this place.
   A square is laid out with two smaller copies of itself, one as large as the cosine of an angle and one as large as its sine.
   Their areas add up to the whole, so together they cover it exactly, and what sticks out on one side comes in again on the
   other. The same again in each copy, and so on. Here every piece becomes a block of the city, and render.js paints the rest of
   the way down. All in units of the square, which goes from -1 to 1 */
import { clamp, smooth } from './vec.js?v=2.49.0';

const RAD = Math.PI / 180;
export const ROAD = 1.0, HOUSE = 1.98, LARGEST = 1.6, SPLIT = 1.085;
/* what was asked for, ready to use. t, sped up already: the pieces inside the large squares slide about, slowly */
export function moduli(f = {}, t = 0) {
  const n = (k, v) => Number.isFinite(+f[k]) && f[k] != null ? +f[k] : v, a = clamp(n('angle', 30), 10, 80) * RAD, top = Math.max(Math.cos(a), Math.sin(a)), k = t * .013 * 6.283, amp = 1.1 * n('much', .6) / (1 + top + top * top + top ** 3 + top ** 4), s1 = clamp(n('speed1', .3), -1, 1), s2 = clamp(n('speed2', 0), -1, 1);
  return { X: clamp(n('mx', 14), 8, 22), Y: clamp(n('my', 14), 8, 22), c: Math.cos(a), s: Math.sin(a), sh: [n('shiftx', 0), n('shifty', 0)], go: [amp * Math.sin(k), amp * Math.sin(k * .618 + 1)], least: [12.5, 8.4, 5.8][+n('pieces', 1)], c1: [(1 + s1) / 2, n('color1', 0) * (1 - s1) / 2], c2: [(1 + s2) / 2, n('color2', 1) * (1 - s2) / 2], paint: n('paint', .6) };
}
/* keep what lies on the inner side of a line: n . p <= d */
export function clip(P, n, d) {
  const out = [], L = P.length; for (let i = 0; i < L; i++) { const a = P[i], b = P[(i + 1) % L], u = n[0] * a[0] + n[1] * a[1] - d, v = n[0] * b[0] + n[1] * b[1] - d; if (u <= 0) out.push(a); if (u < 0 && v > 0 || u > 0 && v < 0) { const k = u / (u - v); out.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]); } } return out;
}
const area = P => { let s = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; s += a[0] * b[1] - b[0] * a[1]; } return Math.abs(s / 2); };
const middle = P => { let s = 0, x = 0, y = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], w = a[0] * b[1] - b[0] * a[1]; s += w; x += (a[0] + b[0]) * w; y += (a[1] + b[1]) * w; } return [x / 3 / s, y / 3 / s]; };
const blend = (h, v) => { h = Math.imul(h ^ v, 0x9E3779B1); h ^= h >>> 15; h = Math.imul(h, 0x85EBCA6B); return h ^ h >>> 13; };
/* the two copies: how large, and where the middle is */
const copies = m => [[m.c, 1, -1], [m.s, 0, 0]];
/* all the pieces of the squares i0..i1, j0..j1, or only what lies within some lines `within`: [n, d, room to leave].
   Each: its corners P, its size, the way it is turned, a number of its own, and every line that bounds it or a square around it,
   with how deep that one lies */
export function pieces(m, { i0 = 0, i1 = 0, j0 = 0, j1 = 0, within = null } = {}) {
  const out = [], size = Math.sqrt(m.X * m.Y), least = .05 / m.X / m.Y;
  /* o: the middle, k: half as wide as it is, R: cosine and sine of how far it is turned */
  const put = (P, o, k, R, deep, id, cuts, w0 = 1) => {
    const mine = [[R[0], -R[1]], [-R[0], R[1]], [R[1], R[0]], [-R[1], -R[0]]].map(n => [n, n[0] * o[0] + n[1] * o[1] + k, deep]); if (P) for (const [n, d] of mine) { P = clip(P, n, d); if (P.length < 3) return; } else { P = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => [o[0] + k * (R[0] * x + R[1] * y), o[1] + k * (R[0] * y - R[1] * x)]); if (within) for (const [n, d] of within) { P = clip(P, n, d); if (P.length < 3) return; } } if (area(P) < least) return;
    cuts = [...cuts, ...mine]; const r = 2 * k * size / m.least; if (r < 1 || deep >= 8) { out.push({ P, o, k, R, deep, id: id >>> 0, cuts, w: w0 }); return; }
    /* only just large enough to be cut: its house shrinks away first, and then those on its parts grow. So nothing jumps while the angle or the size changes */
    if (r < SPLIT) { const a = 1 - smooth(1, 1.045, r); if (a > 0) out.push({ P, o, k, R, deep, id: id >>> 0, cuts, w: w0 * a }); w0 *= smooth(1.04, SPLIT, r); if (w0 <= 0) return; }
    copies(m).forEach(([q, cx, cy], w) => {
      const x0 = cx + m.sh[0] + m.go[0], y0 = cy + m.sh[1] + m.go[1], half = q * (m.c + m.s), R2 = [R[0] * m.c - R[1] * m.s, R[0] * m.s + R[1] * m.c];
      for (let i = Math.ceil((-1 - half - x0) / 2); i <= (1 + half - x0) / 2; i++) for (let j = Math.ceil((-1 - half - y0) / 2); j <= (1 + half - y0) / 2; j++) { const x = x0 + 2 * i, y = y0 + 2 * j; put(P, [o[0] + k * (R[0] * x + R[1] * y), o[1] + k * (R[0] * y - R[1] * x)], k * q, R2, deep + 1, blend(id, w * 4096 + (i + 32) * 64 + j + 32), cuts, w0); }
    });
  };
  for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) copies(m).forEach(([q, cx, cy], w) => put(null, [cx + m.sh[0] + 2 * i, cy + m.sh[1] + 2 * j], q, [m.c, m.s], 1, blend(77 + w, within ? (i + 32) * 64 + j + 32 : 0), []));
  return out;
}
/* the house that goes on a piece: where, which way it is turned, and how large it can be. gaps: how much room to leave at a line
   that lies so deep. It looks for the roomiest spot, going away from whatever is near, the nearer the more. So there is always
   exactly one such spot, and it moves smoothly when the pieces do */
export function plot(m, piece, gaps, within = []) {
  const { X, Y } = m, [x0, y0] = middle(piece.P), d = Math.hypot(piece.R[0] * X, piece.R[1] * Y), e = [piece.R[0] * X / d, -piece.R[1] * Y / d], N = [];
  const keep = (n, k, gap) => { const u = n[0] / X, v = n[1] / Y, a = Math.abs(u * e[0] + v * e[1]) + Math.abs(v * e[0] - u * e[1]); N.push([u / a, v / a, (k - gap * Math.hypot(u, v)) / a]); };
  for (const [n, k, deep] of piece.cuts) keep(n, k, gaps[deep] ?? .05); for (const [n, k, gap] of within) keep(n, k, gap);
  let x = x0 * X, y = y0 * Y; const room = () => { let r = 1e9; for (const [u, v, k] of N) r = Math.min(r, k - u * x - v * y); return r; }, size = Math.sqrt(area(piece.P) * X * Y), soft = .055 * size + .02;
  for (let i = 0; i < 26; i++) { const r = room(); let W = 0, gx = 0, gy = 0, xx = 0, xy = 0, yy = 0; for (const [u, v, k] of N) { const w = Math.exp((r - k + u * x + v * y) / soft); if (w < 1e-7) continue; W += w; gx += w * u; gy += w * v; xx += w * u * u; xy += w * u * v; yy += w * v * v; } gx /= W; gy /= W; xx = xx / W - gx * gx + .02; xy = xy / W - gx * gy; yy = yy / W - gy * gy + .02; const D = xx * yy - xy * xy; let dx = -soft * (yy * gx - xy * gy) / D, dy = -soft * (xx * gy - xy * gx) / D; const l = Math.hypot(dx, dy); if (l < 1e-5) break; const f = Math.min(1, soft * 1.5 / l); x += dx * f; y += dy * f; }
  const s = Math.min(LARGEST, room() / HOUSE), r = s * HOUSE + .06; piece.beside = s <= .30 ? [] : [0, 1, 2, 3].map(k => { const t = [e, [-e[1], e[0]], [-e[0], -e[1]], [e[1], -e[0]]], a = t[k], b = t[(k + 3) % 4], over = (n, q) => [[n[0] * X, n[1] * Y], n[0] * x + n[1] * y + q, 0]; return { k, lines: [over([-a[0], -a[1]], -r), over(b, r)] }; });
  piece.aside = smooth(.30, .335, s);
  return { at: [x, y], e, s: s <= .14 ? 0 : s * smooth(.14, .34, s), id: piece.id, deep: piece.deep };
}
/* the same, and in the room that is left on each of its four sides a smaller one */
export function plots(m, piece, gaps, within = []) {
  const first = plot(m, piece, gaps, within), out = first.s > 0 ? [first] : []; for (const { k, lines } of piece.beside) {
    let P = piece.P; for (const [n, d] of lines) { P = clip(P, n, d); if (P.length < 3) break; } if (P.length < 3 || area(P) * m.X * m.Y < .8) continue;
    const q = plot(m, { ...piece, P, id: blend(piece.id, 101 + k) >>> 0 }, gaps, [...within, ...lines]), s = q.s * smooth(.13, .27, q.s) * piece.aside; if (s > .03) out.push({ ...q, s, small: true });
  } return piece.w < 1 ? out.map(q => ({ ...q, s: q.s * piece.w })) : out;
}
