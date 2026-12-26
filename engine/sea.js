/* sea.js — what swims by when a place is under water: jellyfish, small fish in schools,
   and an octopus. The drawing bends them (render.js, limbs); here is where they are. */
import { norm, cross, mul } from './vec.js?v=2.10.0';
const TAU = Math.PI * 2;
export class Sea {
  constructor(R) { this.W = Object.fromEntries([['jelly', 10], ['octo', 11], ['minnow', 12]].map(([name, gait], i) => [name, R.upload(null, { parts: [{ name, n: 1, data: new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 311 + i * 97, 0, 1, 0, 0, 0, 0, gait]) }], rings: [], baked: { i: [] } }, 1)])); }
  free() { Object.values(this.W).forEach(W => W.free()); }
  /* one animal: where, which way it looks, what is up for it, how big. put draws it */
  #at(put, name, p, f, up, s, tint) { const X = norm(cross(up, f)), F = cross(X, up), r = s * (name === 'jelly' ? 1.1 : name === 'octo' ? 1.35 : .8); put(this.W[name], new Float32Array([...mul(X, s), 0, ...mul(up, s), 0, ...mul(F, s), 0, ...p, 1]), p, r, s, tint); }
  jelly(put, p, s, t, k) { const a = t * .21 + k * 1.7, up = norm([.28 * Math.sin(a), 1, .28 * Math.cos(a * .8)]); this.#at(put, 'jelly', [p[0] + .3 * s * Math.sin(a), p[1] + .45 * s * Math.sin(t * .37 + k * 2.1), p[2] + .3 * s * Math.cos(a * .9)], [Math.sin(k), 0, Math.cos(k)], up, s, 1 + k * 37 % 30000); }
  octo(put, p, s, t, k, v = 1, yaw = 0) { const a = yaw + .3 * Math.sin(t * .17 + k); this.#at(put, 'octo', p, [Math.sin(a), 0, Math.cos(a)], [0, v, 0], s, 3 + k); }
  /* a ring of fish. rx, rz: how wide it goes round */
  school(put, c, rx, rz, n, s, t, k) { const d = k & 1 ? 1 : -1; for (let i = 0; i < n; i++) { const h = Math.sin(i * 12.99 + k) * .5, a = d * (t * .32 + i * .13 + h * .10) + k * 1.9, p = [c[0] + Math.sin(a) * (rx + h * s * 2.4), c[1] + Math.sin(i * 7.7) * s * 1.5 + .12 * Math.sin(t * .7 + i * .5), c[2] + Math.cos(a) * (rz + h * s * 2.4)]; this.#at(put, 'minnow', p, norm([Math.cos(a) * rx * d, .1 * Math.cos(t * .7 + i), -Math.sin(a) * rz * d]), [0, 1, 0], s * (.85 + .4 * Math.abs(h)), 40 + k * 7 + i % 3); } }
  /* round an object on its stand */
  around(put, t) {
    [[2.25, .9, .52, .6], [2.45, -.2, .42, 1.95], [2.2, 1.55, .36, 3.0], [2.5, .55, .50, 4.4], [2.05, -.75, .30, 5.5]].forEach(([r, y, s, a], i) => { const b = a + t * .045 * (i & 1 ? 1 : -1); this.jelly(put, [Math.sin(b) * r, y, Math.cos(b) * r], s, t, i + 2); });
    this.octo(put, [1.72, -1.50, 1.42], .82, t, 5, 1, .75); this.school(put, [0, .95, 0], 2.15, 2.0, 16, .19, t, 3); this.school(put, [0, -.55, 0], 2.45, 2.35, 12, .15, t, 6);
  }
}
