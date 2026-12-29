/* blossom.js — Mirror blossom: a flower of buildings without an end. The way runs down its middle. One wreath of petals stands
   behind the other; far ahead they are shut, tip to tip, and they lean back as they come, so that the next wreath shows
   through the middle. All petals of a wreath carry the same houses, every second one mirrored. The wreaths also come by
   themselves, slowly: whoever stands still sees the flower open all the same. */
import { add, mul, mad, dot, clamp, mix, smooth } from './vec.js?v=2.37.1';
import { Z, zone } from './build.js?v=2.37.1';
import { UP, X, ZZ, TAU, seat, unseat, gather, heading } from './place.js?v=2.37.1';
import { Floats } from './folding.js?v=2.37.1';

const RIM = 6.6, STEP = 8, LOBE = 2.5, FOLD = 3.75, TIP = 6.5, THIN = .24, COUNT = [6, 8, 12], AHEAD = 47;
/* half as wide as a petal is, z from where it is hinged */
const half = (n, z) => { const w = Math.tan(Math.PI / n) * .975; return z >= 0 ? (RIM - z) * w : RIM * w * Math.pow(Math.max(0, 1 - (z / LOBE) ** 2), .62); };
/* one half of a petal: the face up, z towards the tip */
function petal(kit, n, tip) {
  const q = kit(1400 + n * 2 + tip), { B: b } = q, z0 = tip ? FOLD + .02 : -LOBE, z1 = tip ? TIP : FOLD - .02, rows = tip ? 6 : 16, line = v => tip ? mix(z0, z1, v) : v < .45 ? -LOBE * Math.cos(v / .45 * Math.PI / 2) : mix(0, z1, (v - .45) / .55), O = k => zone(Z.ORN, k), M = k => zone(Z.METAL, k);
  const at = (u, v, y, k = 1) => { const z = line(v); return [u * half(n, z) * k, y, z]; };
  /* a middle, a border and a rim on the face, one pattern below */
  for (const [a, c, z, T] of [[-.66, .66, O(1), 1.5], [-.90, -.66, zone(Z.BAND, 2), 0], [.66, .90, zone(Z.BAND, 2), 0], [-1, -.90, M(4), 0], [.90, 1, M(4), 0]]) b.grid(rows, T ? 8 : 1, (v, u) => { const s = mix(c, a, u), p = at(s, v, 0); return { p, n: UP, uv: T ? [p[0] * T + .5, p[2] * T + .5] : [p[2] * 3, u] }; }, z);
  b.grid(rows, 8, (v, u) => { const p = at(mix(-1, 1, u), v, -THIN); return { p, n: [0, -1, 0], uv: [p[0] * .9 + .5, p[2] * .9 + .5] }; }, O(3));
  for (const s of [1, -1]) { b.grid(rows, 1, (v, u) => ({ p: at(s, v, mix(-THIN, 0, u)), n: [s, 0, 0], uv: [line(v) * 3, u] }), zone(Z.BAND, 5)); const R = Array.from({ length: rows * 2 + 1 }, (_, i) => at(s, i / rows / 2, .01)); b.tube(R, .055, 6, M(6), { tu: 1 }); }
  /* veins */
  if (tip) b.tube([[0, .015, z0], [0, .015, z1]], .028, 5, M(7), { tu: 1 }); else for (const s of [0, .42, -.42]) b.tube(Array.from({ length: 9 }, (_, i) => { const v = mix(.14, s ? .40 : .46, i / 8); return at(s, v, .015); }), .026, 5, M(7), { tu: 1 });
  return q.done(true, true);
}
/* which way a petal goes on from its hinge when it stands at the angle a, and which way its face looks: outwards, along */
const goes = a => [-Math.cos(a), Math.sin(a)], looks = a => [-Math.sin(a), -Math.cos(a)];
export class Blossom extends Floats {
  parts(kit) { return { petal: COUNT.map(n => petal(kit, n, 0)), tip: COUNT.map(n => petal(kit, n, 1)), ring: this.rim(kit), star: this.star(kit) }; }
  get slip() { return this.t * .42; }
  /* wreath j, seen from z: where it stands, how it is turned, and the angles of the petals and of their tips */
  wreath(j, seed, z) {
    const at = j * STEP - this.slip, d = at - z, k = this.fold, open = 1 - smooth(6, 35, d), breathe = Math.sin(this.t * .23 + j * 1.3 + seed), a = mix(.05, 1.18 + .56 * k + .11 * k * breathe, open), n = COUNT[this.pieces];
    return { at, n, a, b: a + mix(-.10, .10 + .42 * k, open) + .05 * k * breathe * open, w: (j & 1) * Math.PI / n + this.twist * .16 * j + k * .16 * Math.sin(this.t * .07 + j * .8) };
  }
  /* the houses of a petal: on the lobe, in the middle and near the tip. [z, how large, on the tip] */
  lots(n) { const w = half(n, 2) / 2.12; return [[-1.12, Math.min(.62, w * .62), 0], [1.95, Math.min(.88, w), 0], [FOLD + 1.0, Math.min(.5, half(n, FOLD + 1.2) / 2.1), 1]]; }
  scene(o) {
    this.told(o); const { seed, at } = o, g = gather(o, 0), axis = [-at[0], 0, 0], j0 = Math.floor((at[2] + this.slip) / STEP), P = this.pieces, back = o.view.f[2] < -.1 ? 4 : 2;
    for (let j = j0 - back; j <= j0 + 6; j++) {
      const { at: zj, n, a, b, w } = this.wreath(j, seed, at[2]), z = zj - at[2], da = goes(a), ua = looks(a), db = goes(b), ub = looks(b), lots = this.lots(n), tone = ((j % 5) + 5) % 5;
      for (let i = 0; i < n; i++) {
        const f = i * TAU / n + w, m = i & 1 ? -1 : 1, e = [Math.sin(f), -Math.cos(f), 0], side = [Math.cos(f) * m, Math.sin(f) * m, 0], turn = ([r, l]) => add(mul(e, r), [0, 0, l]), A = [side, turn(ua), turn(da)], B = [side, turn(ub), turn(db)], O = add(mad(axis, e, RIM), [0, 0, z]), Q = mad(O, A[2], FOLD);
        const base = mad(O, A[2], .6), xa = { up: A[1], sun: false }, xb = { up: B[1], sun: false }, T = mad(Q, B[2], -FOLD);
        g.put(this.W.petal[P], seat(A, O), base, 4.4, { tint: 11 + tone + (i & 1) * 7, inv: unseat(A, O), ...xa }); g.put(this.W.tip[P], seat(B, T), mad(Q, B[2], 1.4), 2.2, { tint: 11 + tone + (i & 1) * 7, inv: unseat(B, T), ...xb });
        lots.forEach(([l, s, tip], h) => { const c = this.cell(seed, h * 3 + 1, j); this.put(g, o, c, s, tip ? B : A, tip ? mad(Q, B[2], l - FOLD) : mad(O, A[2], l), tip ? xb : xa); });
      }
      const c = Math.cos(-w), s = Math.sin(-w), R = [[c, s, 0], [-s, c, 0], ZZ], q = [axis[0], 0, z], r = RIM * 1.01; g.put(this.W.ring, seat(R, q, r), q, r * 1.05, { tint: 60 + (j & 3), sun: false, dist: Math.max(.5, Math.hypot(RIM - 1, z) - 1), inv: unseat(R, q, r) });
    }
    const q = [axis[0], 0, AHEAD]; g.put(this.W.star, seat([X, UP, ZZ], q, 7), q, 8, { tint: 66, sun: false, scale: 7, inv: unseat([X, UP, ZZ], q, 7) });
    return { items: g.list(), bend: [0, 0], at: [at[0], at[2]], near: .035, far: 90, fog: [13, 40, .80, 0], glow: [axis[0], 0, AHEAD - 4, 13, .5], shadow: [0, 0, 0, 8] };
  }
  clear(seed, p) {
    const r = Math.hypot(p[0], p[1]), th = Math.atan2(p[0], -p[1]), j0 = Math.round((p[2] + this.slip) / STEP); let d = 6.1 - r;
    for (let j = j0 - 1; j <= j0 + 1; j++) {
      const { at, n, a, b, w } = this.wreath(j, seed, p[2]), W = TAU / n, i = Math.round((th - w) / W), f = th - w - i * W, u = r * Math.sin(f) * (i & 1 ? -1 : 1), v = [r * Math.cos(f) - RIM, p[2] - at], A = [goes(a), looks(a)], B = [goes(b), looks(b)], l2 = (x, y) => x[0] * y[0] + x[1] * y[1], plate = (z, h, z0, z1) => { const x = Math.max(Math.abs(u) - half(n, clamp(z, z0, z1)), z0 - z, z - z1), y = Math.abs(h + THIN / 2) - THIN / 2; return Math.hypot(Math.max(x, 0), Math.max(y, 0)) + Math.min(0, Math.max(x, y)); };
      const za = l2(v, A[0]), ha = l2(v, A[1]), q = [v[0] - A[0][0] * FOLD, v[1] - A[0][1] * FOLD], zb = l2(q, B[0]) + FOLD, hb = l2(q, B[1]); d = Math.min(d, plate(za, ha, -LOBE, FOLD), plate(zb, hb, FOLD, TIP));
      this.lots(n).forEach(([l, s, tip], h) => { const y = tip ? hb : ha, b = (tip ? zb : za) - l, k = 2.6 * s, out = Math.hypot(Math.max(0, Math.abs(u) - k), Math.max(0, Math.abs(b) - k), Math.max(0, y - 5.2 * s, -y)); if (out > .01) d = Math.min(d, out + .02); else if (y > .02) d = Math.min(d, this.house(this.cell(seed, h * 3 + 1, j), s, u, y, b)); });
    }
    return d;
  }
  tour(s, seed) { const at = u => ({ p: [.55 * Math.sin(u * .085 + seed), .5 * Math.cos(u * .067 + seed * 2), u] }), e = heading(at, s, .3, 2.6); return { p: at(s).p, yaw: e.yaw, pitch: e.pitch, bank: .45 * Math.sin(s * .04 + seed), pace: 1.25 }; }
}
