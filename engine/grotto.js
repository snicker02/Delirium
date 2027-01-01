/* grotto.js — the picture seen from inside a cave: a grown opening that frames it, with the object floating in the sky beyond.
   It is a form like any other, overgrown by the same machinery, and it hangs in front of the camera */
import { rng, clamp, cross, norm } from './vec.js?v=2.63.0';
import { surfaceNets, dress, zone, Z } from './build.js?v=2.63.0';
import { Field, sampler, hollows, cap, sm } from './host.js?v=2.63.0';
import { grow } from './accrete.js?v=2.63.0';

const MID = .2, SHAPES = [.56, 1, 1.6];
const shapeOf = a => SHAPES.reduce((b, s) => Math.abs(Math.log(s / a)) < Math.abs(Math.log(b / a)) ? s : b);
const halves = a => { const w = Math.min(2.0, 1.55 * a); return [w, w / a]; };
function opening(a, seed) {
  const R = rng(seed * 47 + 3), [W, H] = halves(a), m = Math.min(W, H), wave = Array.from({ length: 5 }, (_, i) => [2 + i * 1.5 | 0, R() * 6.28, R.f(.016, .040)]), drops = [], lumps = [];
  for (let i = 0; i < 9; i++) { const x = R.f(-.92, .92) * W, long = R.f(.10, .30) * H * (.45 + Math.abs(x / W)); drops.push([x, MID + H * .86, R.f(-.3, .3), MID + H * .86 - long, R.f(.05, .10)]); }
  for (let i = 0; i < 26; i++) { const t = R() * 6.28, k = R.f(.90, 1.06); const c = Math.cos(t), s = Math.sin(t), q = Math.pow(c ** 4 + s ** 4, -.25); lumps.push([c * q * W * k, MID + s * q * H * k, R.f(-.42, .42), R.f(.10, .24)]); }
  return p => {
    const x = p[0], y = p[1] - MID, z = p[2], rr = Math.pow((x / W) ** 4 + (y / H) ** 4, .25), t = Math.atan2(y, x); let a0 = 1.02 + .34 * Math.max(0, z) ** 2 + .16 * Math.max(0, -z) ** 2 - .22 * Math.max(0, -y / H - .45); for (const [n, f, k] of wave) a0 += k * Math.sin(t * n + f);
    let d = (a0 - rr) * m * .82; for (const q of lumps) d = sm(d, Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) - q[3], .09); for (const q of drops) d = sm(d, cap(p, q[0], q[1], q[2], q[0], q[3], q[2], q[4], .012), .07); return Math.max(d, Math.abs(z) - .62);
  };
}
export class Grotto {
  constructor(R) { this.R = R; this.made = new Map(); }
  free() { for (const m of this.made.values()) m.W.free(); this.made.clear(); }
  get(aspect, S, small) {
    const a = shapeOf(aspect), key = a + '|' + S.seed; let m = this.made.get(key); if (m) return m;
    const f = opening(a, S.seed), field = new Field().fill(f), n = surfaceNets(f, [-2.6, -1.7, -.75], [2.6, 2.5, .75], .046), host = { id: 'grotto', label: 'Grotto', mesh: hollows(dress(n, () => zone(Z.ORN, 1)), field), field, sampler: sampler(n.pos, n.idx), bare: [], eyes: [], floor: -1.62, top: 1.4, sides: 0, calm: 1 };
    const g = grow(host, { seed: S.seed + 11, plinth: false, bare: 0, density: small ? .5 : .9, depth: .12, size: .62, gears: .55, pipes: .9, greeble: small ? .3 : .9, skulls: 3, ribs: 0, stairs: 0, stairW: 1, coils: small ? 2 : 5, coilSize: .75, curl: 1, chains: 1.4, rings: 0, ringR: 1, spheres: 0, people: 1.2, escher: 0, eyes: 6, gizmos: 1, fractals: 1, spirals: 1.4, critters: 1, shrooms: .8, plants: .6, hangs: 1.2, bands: 0, bandT: '', balloons: 0, base: '0' });
    m = { W: this.R.upload(host, g, S.seed + 11), a, half: halves(a)[1] }; if (this.made.size > 2) { const [k, o] = this.made.entries().next().value; o.W.free(); this.made.delete(k); } this.made.set(key, m); return m;
  }
  /* where it hangs: at arm's length before the camera c, just large enough that its edge goes round the picture */
  item(c, aspect, S, small) {
    const m = this.get(aspect, S, small), D = c.dist * .42, f = norm(c.at.map((v, i) => v - c.eye[i])), X = norm(cross(f, c.up || [0, 1, 0])), Y = cross(X, f), s = D * Math.tan(c.fov * Math.PI / 360) / m.half * 1.02, sx = s * clamp(aspect / m.a, .5, 2), M = new Float32Array(16);
    for (let i = 0; i < 3; i++) { M[i] = X[i] * sx; M[4 + i] = Y[i] * s; M[8 + i] = -f[i] * s; M[12 + i] = c.eye[i] + f[i] * D - Y[i] * s * MID; } M[15] = 1;
    return { it: { W: m.W, M, bright: true, dim: .66 }, near: Math.max(.05, D - s * .9) };
  }
}
