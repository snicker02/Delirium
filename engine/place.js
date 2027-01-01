/* place.js — what the worlds built out of rooms have in common: which pieces are in sight,
   where a piece stands, and a way that runs on through rounded corners. */
import { add, sub, mul, mad, dot, cross, norm, clamp, len } from './vec.js?v=2.59.0';
export const UP = [0, 1, 0], X = [1, 0, 0], ZZ = [0, 0, 1], I3 = [X, UP, ZZ], TAU = Math.PI * 2;
/* a piece with these axes, at p, s times its size */
export const seat = (A, p, s = 1) => new Float32Array([A[0][0] * s, A[0][1] * s, A[0][2] * s, 0, A[1][0] * s, A[1][1] * s, A[1][2] * s, 0, A[2][0] * s, A[2][1] * s, A[2][2] * s, 0, p[0], p[1], p[2], 1]);
/* from the world into a piece that sits like that */
export const unseat = (A, p, s = 1) => v => { const d = sub(v, p); return A.map(a => dot(d, a) / s); };
/* the planes from an eye through the edges of a window, and the window itself: what is seen through it lies on the good side of all */
export function through(V, eye) {
  const n = V.length, m = mul(V.reduce(add), 1 / n), e = norm(cross(sub(V[1], V[0]), sub(V[2], V[0]))), far = dot(e, sub(m, eye)) >= 0 ? 1 : -1, L = [[...mul(e, far), far * dot(e, m)]];
  for (let i = 0; i < n; i++) { const a = sub(V[i], eye), b = sub(V[(i + 1) % n], eye); let q = cross(a, b); const l = len(q); if (l < 1e-9) continue; q = mul(q, 1 / l); if (dot(q, sub(m, eye)) < 0) q = mul(q, -1); L.push([...q, dot(q, eye)]); } return L.slice(0, 12);
}
/* put(piece, matrix, middle, how far it reaches, more): kept if it is in view, or near enough to throw a shadow into it */
export function gather(o, shade = 6, close = 1.1) {
  const { view, eye } = o, { f, X, Y, fov, aspect } = view, tn = Math.tan(fov * Math.PI / 360), ty = Math.hypot(1, tn), tx = Math.hypot(1, tn * aspect), eyes = [{ eye, f, X, Y }, ...(o.past || [])], items = [];
  const seen = (p, r) => eyes.some(e => { const d = sub(p, e.eye), w = dot(d, e.f); return !(w < -r || Math.abs(dot(d, e.X)) - w * tn * aspect > r * tx || Math.abs(dot(d, e.Y)) - w * tn > r * ty); });
  const put = (W, M, p, r, x) => { const D = len(sub(p, eye)), see = D < r * 1.1 || seen(p, r), sun = (!x || x.sun !== false) && D < shade + r; if (!see && !sun) return; const it = { W, M, dist: Math.max(.03, D - r), scale: 1, out: !see, even: true, close, ...x, sun }; if (o.lean) it.rough = (it.rough || 1) * (it.dist > 1.2 ? 3.2 : it.dist > .3 ? 1.8 : 1); items.push(it); };          // a phone draws the next room more simply
  /* whatever is alike stands together, so that the card changes less often */
  const list = () => { items.sort((a, b) => a.W === b.W ? a.dist - b.dist : 0); const by = new Map(); for (const it of items) by.has(it.W) ? by.get(it.W).push(it) : by.set(it.W, [it]); return [...by.values()].flat(); };
  return { put, seen, list };
}
/* a way through these points that comes back to the first one, `shift` further on. The corners are quarter rounds or less, r wide.
   at(s) gives the place and the direction, for any s */
export function way(P, r, shift = [0, 0, 0]) {
  const n = P.length, at0 = i => { const k = Math.floor(i / n); return add(P[i - k * n], mul(shift, k)); }, legs = [];
  const bend = i => { const a = at0(i - 1), b = at0(i), c = at0(i + 1), u = norm(sub(b, a)), v = norm(sub(c, b)), w = Math.acos(clamp(dot(u, v), -1, 1)); if (w < 1e-3) return { cut: 0, w: 0, b, u, v }; const cut = Math.min(r * Math.tan(w / 2), len(sub(b, a)) * .499, len(sub(c, b)) * .499); return { cut, w, b, u, v, R: cut / Math.tan(w / 2) }; };
  let L = 0; for (let i = 0; i < n; i++) { const A = bend(i), B = bend(i + 1); if (A.w) { legs.push({ s: L, l: A.R * A.w, ...A }); L += A.R * A.w; } const a = mad(A.b, A.v, A.cut), l = len(sub(B.b, A.b)) - A.cut - B.cut; if (l > 1e-6) { legs.push({ s: L, l, a, u: A.v }); L += l; } }
  return { len: L, at(s) { const k = Math.floor(s / L), w = s - k * L; let a = 0, b = legs.length; while (b - a > 1) { const m = a + b >> 1; legs[m].s <= w ? a = m : b = m; } const g = legs[a], t = w - g.s, o = mul(shift, k); if (g.a) return { p: add(mad(g.a, g.u, t), o), T: g.u };
    const c = Math.min(1, t / g.l) * g.w, side = norm(sub(g.v, mul(g.u, dot(g.u, g.v)))), p0 = mad(g.b, g.u, -g.cut); return { p: add(mad(mad(p0, g.u, Math.sin(c) * g.R), side, (1 - Math.cos(c)) * g.R), o), T: add(mul(g.u, Math.cos(c)), mul(side, Math.sin(c))) }; } };
}
/* which way to look along a way: the average of a little behind and a little ahead */
export const heading = (at, s, back = .25, on = .7) => { const a = at(s - back).p, b = at(s + on).p, d = sub(b, a); return { yaw: Math.atan2(d[0], d[2]), pitch: Math.atan2(d[1], Math.hypot(d[0], d[2])) }; };
export { cross };
