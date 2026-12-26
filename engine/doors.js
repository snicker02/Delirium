/* doors.js — wrong doors: every one opens onto some other place.
   A door has its own axes: the opening is the plane x = 0, z runs along it, and you
   come at it from -x. Going through the one is coming out of the other. */
import { cross, dot, norm } from './vec.js?v=2.10.0';
import { zone, Z } from './build.js?v=2.10.0';
export const DOOR = { w: .24, h: .74 }, PORTAL = 9, OPENS = 2.9;
const I3 = [[1, 0, 0], [0, 1, 0], [0, 0, 1]], ZZ = I3[2], IN = [-1, 0, 0], DN = [0, -1, 0], UP = I3[1];
export const TO = { hall: ['city', 'hall', 'fair', 'mirrors', 'tunnel'], city: ['hall', 'fair', 'mirrors'], fair: ['hall', 'city', 'mirrors'], mirrors: ['hall', 'fair', 'city'], tunnel: ['hall', 'city'] };
/* what goes round the opening */
export function surround(q, tall) {
  const { put } = q, { w, h } = DOOR; for (const s of [1, -1]) { put('cube', [0, h / 2, s * (w + .022)], ...I3, [.034, h / 2, .022], { tile: 1 }); put('column', [-.03, 0, s * (w + .075)], ...I3, [.026, (h + .02) / 3.96, .026], { tile: 1 }); put('ball', [-.03, h + .055, s * (w + .075)], ...I3, .036, { house: 3 }); }
  put('cube', [0, h + .022, 0], ...I3, [.040, .022, w + .12], { tile: 1 }); put('cube', [-.01, .004, 0], ...I3, [.06, .008, w + .10], { tile: 1 });
  put('sun', [-.03, h + .16, 0], ZZ, IN, DN, tall ? .125 : .11); put('eyeball', [-.045, h + .16, 0], ZZ, IN, DN, .055, { tile: 1 }); for (const s of [1, -1]) put('gear20', [-.02, h + .10, s * .19], ZZ, IN, DN, .062);
}
export function doorParts(kit) {
  const leaf = seed => {
    const q = kit(seed), { put } = q, { w, h } = DOOR; put('cube', [0, h / 2 + .004, w], ...I3, [.011, h / 2 - .008, w - .004], { tile: 1 });
    for (const f of [1, -1]) { for (const s of [1, -1]) for (const [y, b] of [[.17, .125], [.56, .135]]) put('cube', [f * .013, y, w + s * .108], ...I3, [.006, b, .085], { tile: 1 }); put('medal', [f * .011, .36, w], ZZ, [f, 0, 0], [0, -f, 0], .062); put('eyeball', [f * .013, .36, w], ZZ, [f, 0, 0], [0, -f, 0], .036, { tile: 1 }); put('ball', [f * .038, .35, 2 * w - .045], ...I3, .019, { house: 3 }); }
    for (const y of [.12, .62]) put('rodm', [0, y, .006], ...I3, [.014, .05, .014]); return q.done(true); };
  /* standing by itself, with nothing behind it. From the back it is an empty frame */
  const frame = seed => { const q = kit(seed), { w, h } = DOOR; surround(q, true); q.B.quad([.012, 0, -w], [.012, 0, w], [.012, h, w], [.012, h, -w], zone(PORTAL, 1)); q.put('cube', [0, .004, 0], ...I3, [.16, .006, w + .15], { tile: 1 }); return q.done(true); };
  return { leaf: [leaf(301), leaf(302)], frame: [frame(311)] };
}
export const axes = yaw => { const c = Math.cos(yaw), s = Math.sin(yaw); return [[c, 0, -s], UP, [s, 0, c]]; };
export const matrix = (R, p) => new Float32Array([...R[0], 0, ...R[1], 0, ...R[2], 0, ...p, 1]);
/* a point or a direction in a door's own axes, and what comes out at the other door */
export const inside = (R, v) => R.map(a => dot(a, v)), out = (R, l) => [0, 1, 2].map(i => -R[0][i] * l[0] + R[1][i] * l[1] - R[2][i] * l[2]);
/* the leaf turns about the post at -z and comes to rest against the wall */
export function leafAt(R, p, open) { const a = open * 2.92, d = [-Math.sin(a), 0, Math.cos(a)], n = [Math.cos(a), 0, Math.sin(a)], w = v => [0, 1, 2].map(i => R[0][i] * v[0] + R[1][i] * v[1] + R[2][i] * v[2]), o = w([-.026, .006, -DOOR.w]); return matrix([w(n), R[1], w(d)], p.map((v, i) => v + o[i])); }
/* where the drawing's bend has carried a door: its place and its axes there */
export function carried(bent, R, p) { const e = .01, at = v => bent(...v), o = at(p), c = R.map(a => norm([0, 1, 2].map(i => at(p.map((v, k) => v + a[k] * e))[i] - at(p.map((v, k) => v - a[k] * e))[i]))), X = c[0], Y = norm([0, 1, 2].map(i => c[1][i] - X[i] * dot(X, c[1]))); return { o, R: [X, Y, cross(X, Y)] }; }
