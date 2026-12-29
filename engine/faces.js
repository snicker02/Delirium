/* faces.js — faces that follow you. Each is a hollow mask: the face is pressed into the surface,
   nose deepest. We cannot help seeing a face as standing out, so as you walk past, the far side
   that comes into view reads as the head turning after you. Nothing in here moves but the eyes. */
import { Builder, Z, zone } from './build.js?v=2.35.0';
import { norm, mul, add, cross } from './vec.js?v=2.35.0';
import { HOSTS } from './host.js?v=2.35.0';
const UP = [0, 1, 0], I3 = [[1, 0, 0], UP, [0, 0, 1]];
const HALFX = .80, MID = .40, K = 1 / 1.04, BACK = .10, NX = 56, NY = 76, DEEP = .8;
/* how far the head stands out in front of the plane z = BACK, at a spot on its front */
let sheet = null; function depths() {
  if (sheet) return sheet; const f = HOSTS.head.f, D = new Float32Array((NX + 1) * (NY + 1));
  for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) {
    const x = (i / NX * 2 - 1) * HALFX, y = MID + (j / NY * 2 - 1) / K; let z = 1.25; for (let s = 0; s < 400; s++) { const d = f([x, y, z]); if (d < .002) break; z -= Math.max(.003, d * .8); if (z < BACK) break; }
    D[j * (NX + 1) + i] = Math.hypot(x / .735, (y - MID) / 1.0) >= .985 ? 0 : Math.max(0, z - BACK) * K * DEEP; }
  /* nowhere steeper than this, so that the sides run out to the rim smoothly */
  const W = NX + 1, sx = 2 * HALFX * K / NX * 1.9, sy = 2 / NY * 1.9, sd = Math.hypot(sx, sy), pull = (a, b, s) => { if (D[a] > D[b] + s) D[a] = D[b] + s; };
  for (let n = 0; n < 2; n++) { for (let j = 1; j < NY; j++) for (let i = 1; i < NX; i++) { const a = j * W + i; pull(a, a - 1, sx); pull(a, a - W, sy); pull(a, a - W - 1, sd); pull(a, a - W + 1, sd); } for (let j = NY - 1; j > 0; j--) for (let i = NX - 1; i > 0; i--) { const a = j * W + i; pull(a, a + 1, sx); pull(a, a + W, sy); pull(a, a + W + 1, sd); pull(a, a + W - 1, sd); } }
  for (let n = 0; n < 2; n++) { const o = D.slice(); for (let j = 1; j < NY; j++) for (let i = 1; i < NX; i++) { const a = j * W + i; if (o[a] > 0) D[a] = (o[a] * 4 + o[a - 1] + o[a + 1] + o[a - W] + o[a + W]) / 8; } }
  /* and the face lies in a shallow bowl that runs out to the rim, so that nowhere there is a cut edge */
  for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) { const r = Math.hypot((i / NX * 2 - 1) * HALFX / .735, (j / NY * 2 - 1) / K), b = .34 * Math.sqrt(Math.max(0, 1 - r ** 4)), a = j * W + i, k = .10, h = Math.max(0, 1 - Math.abs(D[a] - b) / k); D[a] = r >= 1 ? 0 : (Math.max(D[a], b) + h * h * k / 4) * Math.min(1, (1 - r) / .03); }
  return sheet = D;
}
export const EYES = [1, -1].map(s => [s * .27 * K, .10 * K, (.665 - BACK) * K * DEEP]);   // across, up and in; a mask is 2 high
/* the part: it stands on y = 0 facing +y, with the top of the head towards -z */
export function maskPart() {
  const D = depths(), B = new Builder(), at = (i, j) => D[Math.max(0, Math.min(NY, j)) * (NX + 1) + Math.max(0, Math.min(NX, i))], hx = 2 * HALFX * K / NX, hy = 2 / NY;
  /* every second, or every fourth line of the net will do for a small one. Front and back stay apart */
  const own = [[2, 14], [4, 6]].map(([k, c]) => ({ k, c, i: [] })), inside = (i, j) => Math.hypot((i / NX * 2 - 1) * HALFX / .735, (j / NY * 2 - 1) / K) <= 1.02;
  for (const back of [0, 1]) {
    const o = B.n; for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) {
      const x = (i / NX * 2 - 1) * HALFX * K, y = j / NY * 2 - 1, h = at(i, j), dx = (at(i + 1, j) - at(i - 1, j)) / (2 * hx), dy = (at(i, j + 1) - at(i, j - 1)) / (2 * hy), Y = y / K + MID, X = x / K;
      /* from the front it is lit as a face that stands out, which is what fools the eye. Seen from behind it is one */
      const n = norm([-dx, back ? -1 : 1, dy]), brow = Y > .80;
      B.vert([x, -h - back * .07, -y], n, X * 2.6 + .5, Y * 2.6, brow ? zone(Z.ORN, 3) : zone(Z.PLAIN, 5)); }
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { if (![[i, j], [i + 1, j], [i, j + 1], [i + 1, j + 1]].some(e => inside(...e))) continue; const a = o + j * (NX + 1) + i, b = a + 1, c = a + NX + 1; B.tri(a, b, c); B.tri(b, c + 1, c); }
    for (const { k, i: I } of own) for (let j = 0; j < NY; j += k) for (let i = 0; i < NX; i += k) { if (![[i, j], [i + k, j], [i, j + k], [i + k, j + k]].some(e => inside(...e))) continue; const a = o + j * (NX + 1) + i, b = a + k, c = a + (NX + 1) * k; I.push(a, b, c, b, c + k, c); }
  }
  return { ...B.done(), own: own.map(q => ({ c: q.c, i: new Uint32Array(q.i) })) };
}
/* a mask with its eyes and a rim. out: where it looks, up: where the top of its head is. ey takes how far the eyes may turn */
export function face(q, p, out, up, s, ey, plate) {
  const X = cross(up, out), at = (x, y, z) => add(p, add(add(mul(X, x * s), mul(up, y * s)), mul(out, z * s))), W = mul(up, -1), X1 = cross(out, W);
  q.put('mask', p, X1, out, W, s, { tile: 1 }); for (const e of EYES) { q.put('eyeball', at(e[0], e[1], -e[2] - .105), X1, out, W, .155 * s, { tile: 1 }); ey.push(.55); q.put('ball', at(e[0], e[1], -e[2] - .137), X1, out, W, .162 * s, { house: 5 }); }
  /* lips, laid on the skin */
  { const D = depths(), deep = (x, y) => D[Math.round((y + 1) / 2 * NY) * (NX + 1) + Math.round((x / (HALFX * K) + 1) / 2 * NX)], z = zone(Z.PLAIN, 2), my = (-.10 - MID) * K; for (const v of [1, -1]) q.B.tube(Array.from({ length: 13 }, (_, i) => { const u = i / 6 - 1, x = u * .165, y = my + v * .024 * (1 - u * u) - .018 * (1 - u * u) * (v > 0 && Math.abs(u) < .2 ? 1 : 0) + .012 * u * u; return at(x, y, -deep(x, y) + .008); }), .028 * s, 6, z, { tu: 1 }); }
  /* the wall round it: from the oval to the edges of a rectangle this wide and high */
  if (plate) { const n = 64, [w, h] = plate, z = zone(Z.ORN, q.zk()), P = i => { const a = i / n * Math.PI * 2, c = Math.cos(a), d = Math.sin(a), k = Math.min(w / Math.max(1e-6, Math.abs(c)), h / Math.max(1e-6, Math.abs(d))); return [[c * .735, d * .985], [c * k, d * k]]; }; for (let i = 0; i < n; i++) { const [a, b] = P(i), [c, d] = P(i + 1), V = [a, b, d, c]; q.B.quad(...V.map(v => at(v[0], v[1], 0)), z, V.map(v => [v[0] * s * 9, v[1] * s * 9])); } }
  { const n = 40; q.B.tube(Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2; return at(Math.cos(a) * .765, Math.sin(a) * .985, .01); }), .045 * s, 7, zone(Z.BAND, q.zk()), { closed: true, tu: 2 }); q.put('ball', at(0, 1.06, .02), X1, out, W, .075 * s, { house: 3 }); for (const v of [1, -1]) q.put('medal', at(v * .72, .80, .015), X1, out, W, .11 * s); }
}
/* standing by the road, and hanging in the air. The plane of the face is x = 0, and it looks towards +x */
export function faceParts(kit) {
  const post = seed => { const q = kit(seed), ey = [], s = .44, y = .70; face(q, [0, y, 0], [1, 0, 0], UP, s, ey); q.put('cube', [0, .02, 0], ...I3, [.13, .02, .24], { tile: 1 }); for (const v of [1, -1]) { q.put('column', [0, .02, v * .30], ...I3, [.028, .62 / 3.96, .028], { tile: 1 }); q.put('ball', [0, .67, v * .355], ...I3, .034, { house: 3 }); } q.put('cube', [0, .23, 0], ...I3, [.022, .022, .30], { tile: 1 }); q.put('gear20', [.012, .15, 0], [0, 0, 1], [1, 0, 0], UP, .085); const g = q.done(true); g.eyeWide = ey; return g; };
  const hung = seed => { const q = kit(seed), ey = [], s = .46; face(q, [0, 0, 0], [1, 0, 0], UP, s, ey); q.put('sun', [-.01, s * 1.18, 0], [0, 0, 1], [1, 0, 0], UP, .10); q.put('spring', [0, -s * 1.05, 0], [1, 0, 0], [0, -1, 0], [0, 0, -1], .055); q.put('ball', [0, -s * 1.05 - .19, 0], ...I3, .05, { house: 3 }); const g = q.done(true); g.eyeWide = ey; return g; };
  return { post: post(401), hung: hung(402) };
}
/* round an object on its stand: a ring of them, looking outwards, and slowly going round */
export function faceRing(W, amount, t, put) {
  const n = Math.round(3 + amount * 3); for (let i = 0; i < n; i++) { const a = (i + .5) / n * Math.PI * 2 + t * .035, c = Math.cos(a), s = Math.sin(a), y = .25 + .8 * Math.sin(i * 2.4) + .05 * Math.sin(t * .6 + i), r = 2.7, k = 1.15; put(W, new Float32Array([s * k, 0, c * k, 0, 0, k, 0, 0, -c * k, 0, s * k, 0, s * r, y, c * r, 1]), [s * r, y, c * r], .5, k, 5 + i * 3, v => { const d = [v[0] - s * r, v[1] - y, v[2] - c * r]; return [(d[0] * s + d[2] * c) / k, d[1] / k, (d[2] * s - d[0] * c) / k]; }); }
}
