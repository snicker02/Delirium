/* temple.js — the Temple of light: left and right are each other's mirror image. The way climbs broad flights of steps between
   stepped terraces, under tall arches set one inside the other, and parts round columns of golden star patterns with two ribbons
   turning about them. At the end, always equally far ahead, a great wall rises with the sun on it. */
import { add, mul, mad, cross, clamp, mix, norm, smooth, rng } from './vec.js?v=2.63.2';
import { Builder, Z, zone } from './build.js?v=2.63.2';
import { RUN, RISE } from './accrete.js?v=2.63.2';
import { UP, X, ZZ, TAU, seat, unseat } from './place.js?v=2.63.2';
import { Way, dark, ring, whole, SMALL } from './ways.js?v=2.63.2';

const LONG = 14, X0 = 3.4, TW = RUN * 17, TH = RISE * 17, TIERS = 6, WIDE = 14.6, CLIMB = RISE * 26, FLY = 11.5, ARCH = 2, COL = 8, SIDE = 5, CY = 8.6, AR = 4.6, SUN = 9, END = 27.4;
const O = k => zone(Z.ORN, k), B = k => zone(Z.BAND, k), M = k => zone(Z.METAL, k), P = k => zone(Z.PLAIN, k), D = k => zone(Z.DARK, k), F = [0, 0, 1], BACK = [0, 0, -1], GLOW = zone(14, 250);
/* a star pattern out of gold wire, lying flat, one wide: a star of n points that joins every k-th, a smaller one, and a flower of circles */
export function pattern(n, k, k2, rays) {
  const b = new Builder(), at = (i, r) => mul(ring(i / n * TAU), r), loop = (r, t, z, c = [0, 0, 0], m = SMALL ? 24 : 48) => b.tube(Array.from({ length: m }, (_, i) => add(c, mul(ring(i / m * TAU), r))), t, SMALL ? 4 : 6, z, { closed: true, tu: 1 }), line = (p, q, t, z) => b.tube([p, q], t, 4, z, { tu: 1 });
  loop(1, .040, M(4)); loop(.92, .024, GLOW); loop(.58, .026, GLOW); loop(.30, .034, GLOW, [0, 0, 0], 24);
  for (let i = 0; i < n; i++) { line(at(i, .92), at(i + k, .92), .027, GLOW); line(at(i + .5, .58), at(i + .5 + k2, .58), .021, GLOW); loop(.20, .015, M(6), at(i, .38), 14); b.sphere(at(i, .96), .050, 5, 8, P(7)); b.sphere(at(i + .5, .58), .030, 4, 6, P(8)); }
  if (rays) for (let i = 0; i < n * 2; i++) { const d = ring(i / n / 2 * TAU), l = i % 2 ? .20 : .40; b.lathe([[.050, 0], [.022, l * .55], [0, l]], 5, GLOW, { c: mul(d, 1.02), Y: d, X: cross(UP, d) }); }
  b.sphere([0, 0, 0], .13, 8, 12, M(4)); return b.done();
}
/* the great sun: a face of rings, and rays by turns straight and waving */
function sun() {
  const b = new Builder(), n = 24, tri = (p, z) => { for (const s of [1, -1]) { const v = p.map(q => b.vert([q[0], q[1] * s, q[2]], [0, s, 0], q[0] + .5, q[2] + .5, z)); s > 0 ? b.tri(v[0], v[2], v[1]) : b.tri(v[0], v[1], v[2]); } };
  for (const s of [1, -1]) { b.lathe([[.60, 0], [.57, .035, M(4)], [.52, .045, B(5)], [.40, .06, M(6)], [.37, .085, zone(Z.MEDAL, 7)], [0, .09]], 48, M(4), { Y: [0, s, 0], tu: 24, tv: 5 }); }
  for (let i = 0; i < n; i++) { const a = i / n * TAU, w = .5 / n * TAU, l = i % 2 ? .80 : 1, A = mul(ring(a - w), .59), C = mul(ring(a + w), .59), T = mul(ring(a + (i % 2 ? .05 : 0)), l), m = mul(ring(a), .70); for (const s of [1, -1]) { const top = add(m, [0, .045 * s, 0]), f = (p, q, r) => { let g = norm(cross(add(q, mul(p, -1)), add(r, mul(p, -1)))); if (g[1] * s < 0) g = mul(g, -1); b.tri(b.vert(p, g, 0, 0, (i % 2 ? M(5) : GLOW)), b.vert(q, g, 1, 0, (i % 2 ? M(5) : GLOW)), b.vert(r, g, .5, 1, (i % 2 ? M(5) : GLOW))); }; f(A, top, T); f(C, top, T); f(A, C, top); } b.sphere(mul(ring(a + w), .63), .018, 4, 6, GLOW); }
  return b.done();
}
/* a tall narrow gate: four arches, each set back a little, round a dark opening. It stands on y = 0, one high, and looks along +Z */
const bow = (w, h, n = 9) => [[w, 0], ...Array.from({ length: n + 1 }, (_, i) => { const a = i / n * Math.PI; return [Math.cos(a) * w, h + Math.sin(a) * w]; }), [-w, 0]];
function gate() {
  const b = new Builder(); for (let i = 0; i < 4; i++) { const w = .40 - i * .065, L = bow(w, .56), out = L.map(([x, y]) => y > .56 ? norm([x, y - .56, 0]) : [Math.sign(x), 0, 0]); b.strap(L.map(([x, y]) => [x, y, .16 - i * .05]), out, F, .05, .034, [O(3 + i), i % 2 ? M(4) : B(9), P(5), M(4)]); }
  const w = .19, L = bow(w, .56), c = b.vert([0, .5, .0], F, .5, .5, D(60)); const v = L.map(([x, y]) => b.vert([x, y, 0], F, x + .5, y, D(60))); for (let i = 0; i + 1 < v.length; i++) b.tri(c, v[i], v[i + 1]); b.tri(c, v[v.length - 1], v[0]); b.sphere([0, .30, .05], .05, 6, 8, M(4)); b.sphere([0, 1.02, .14], .045, 6, 8, M(4)); return b.done();
}
/* a tower of blocks that get narrower, one wide and five high, with a round picture on every side */
function pylon(k) {
  const b = new Builder(); let y = 0; const H = [1.3, 1.1, .9, .7, .5]; H.forEach((h, i) => { const w = .5 - i * .075; b.box([0, y + h / 2, 0], [w, 0, 0], [0, h / 2, 0], [0, 0, w], i % 2 ? B(3 + k + i) : O(3 + k + i), .03); b.box([0, y + h, 0], [w * 1.10, 0, 0], [0, .035, 0], [0, 0, w * 1.10], M(4), 0);
    for (let e = 0; e < 4; e++) { const d = ring(e / 4 * TAU); if (i % 2 === k % 2) b.lathe([[w * .72, 0], [w * .72, .05], [w * .58, .06], [w * .58, .06, zone(Z.MEDAL, 20 + i)], [0, .06]], 18, M(6), { c: add(mul(d, w), [0, y + h * .52, 0]), Y: d, X: cross(UP, d) }); else dark(b, add(mul(d, w - .03), [0, y + h * .14, 0]), d, w * .34, h * .52, D(62 + i)); } y += h + .03; });
  b.lathe([[.20, y], [.12, y + .12], [.05, y + .20], [.03, y + .55], [0, y + .6]], 8, M(4)); b.sphere([0, y + .32, 0], .11, 8, 12, P(9)); return b.done();
}
const pair = (f, s) => [f[0] * s, f[1], f[2]];
export class Temple extends Way {
  get L() { return LONG; } get climb() { return CLIMB; } get tall() { return 14; } get wide() { return 19; } get near() { return [2, 2]; } get fog() { return [15, 46, .55, 0]; } get ahead() { return 3.4; } get shade() { return 9; }
  /* round the columns, on one side */
  road(z) { const u = z - Math.floor(z / LONG) * LONG, a = clamp((u - COL) / 4.2, -1, 1), c = Math.cos(a * Math.PI / 2); return 1.95 * c * c; }
  slope(z) { return (this.road(z + .05) - this.road(z - .05)) / .1; }
  level(z) { const j = Math.floor(z / LONG), u = z - j * LONG; return CLIMB * (j + clamp((u - FLY) / (RUN * 26), 0, 1)); }
  /* the same without the edges, for whoever glides */
  gentle(z) { const j = Math.floor(z / LONG), u = z - j * LONG, f = v => smooth(0, 1, (v - FLY + 1.3) / 4.6); return CLIMB * (j - 1 + f(u + LONG) + f(u)); }
  extra() { return { star0: whole(pattern(8, 3, 2, false)), star1: whole(pattern(12, 5, 4, false)), star2: whole(pattern(10, 3, 4, true)), star3: whole(pattern(16, 7, 5, true)), sunny: whole(sun()), tgate: gate(), pylon0: pylon(0), pylon1: pylon(1) }; }
  parts(kit) { return { base: [0, 1, 2].map(k => Object.assign(this.piece(kit, k), { tone: 700 })), col: this.column(kit), wind: this.ribbons(kit, .90, .35, 6.1, 1.6, .10), end: this.end(kit), wind2: this.ribbons(kit, .98, .3, 5.0, 1.5, .17) }; }
  piece(kit, k) {
    const q = kit(1040 + k), { R, B: b, put, who } = q, both = f => { for (const s of [1, -1]) f(s); }, L = LONG;
    /* two of the same, one on each side, in the same colors. f: which way it looks on the right hand */
    const twin = (part, p, s, o = {}, f = [-1, 0, 0]) => { const seed = o.seed == null ? R.i(0, 60000) : o.seed; both(e => { const g = pair(f, e); put(part, pair(p, e), cross(UP, g), UP, g, s, { tile: 1, ...o, seed }); }); };
    const flat = (x0, x1, z0, z1, y, z, t) => both(s => b.grid(Math.max(1, Math.round((z1 - z0) / .5)), Math.max(1, Math.round((x1 - x0) / .5)), (u, v) => { const a = s > 0 ? v : 1 - v, x = mix(x0, x1, a), zz = mix(z0, z1, u); return { p: [x * s, y, zz], n: UP, uv: [x * t, zz * t] }; }, z));
    const wall = (x, z0, z1, y0, y1, z, t) => both(s => b.grid(Math.max(1, Math.round((z1 - z0) / .5)), 2, (u, v) => { const a = s > 0 ? v : 1 - v, zz = mix(z0, z1, u), y = mix(y0, y1, a); return { p: [x * s, y, zz], n: [-s, 0, 0], uv: [zz * t, y * t] }; }, z));
    /* the floor: stones of light down the middle, borders, and a great round picture before the column. Then the flight of steps */
    for (const [z0, z1, y] of [[0, FLY, 0], [FLY + RUN * 26, L, CLIMB]]) { flat(0, .30, z0, z1, y, zone(15, 1), 4); flat(.30, .40, z0, z1, y, M(60), 4); flat(.40, 1.5, z0, z1, y, O(61), 1.1); flat(1.5, 1.72, z0, z1, y, B(62), 4); flat(1.72, X0, z0, z1, y, O(63 + k), 1.2); }
    for (let i = 0; i < 26; i++) { const y = RISE * (i + 1), z = FLY + (i + .5) * RUN; put('cube', [0, y - .05, z], X, UP, ZZ, [X0, .05, RUN / 2 + .003], { seed: 40 + i % 2, tile: 2 }); put('cube', [0, y + .001, z], X, UP, ZZ, [.30, .004, RUN / 2], { seed: 7, tile: 1 }); }
    put('medal', [0, .004, COL], X, UP, ZZ, [2.5, .012, 2.5], { seed: 811, tile: 1 }); put('medal', [0, .004, ARCH + 1.5], X, UP, ZZ, [1.2, .012, 1.2], { seed: 97 + k, tile: 1 });
    /* the terraces, in two blocks; the farther one stands as much higher as the steps go up */
    const cut = FLY + .9, walls = [O(70), B(71), O(72), O(73), B(74), O(75)], floors = [O(80), O(81), O(80), O(82), O(81), O(80)];
    for (const [z0, z1, y0] of [[0, cut, 0], [cut, L, CLIMB]]) for (let i = 0; i < TIERS; i++) {
      const x = X0 + i * TW, x1 = i === TIERS - 1 ? WIDE : x + TW, y1 = y0 + (i + 1) * TH; wall(x, z0, z1, y0 + i * TH - (i ? 0 : CLIMB), y1, walls[i], 1.3); flat(x, x1, z0, z1, y1, floors[i], 1.2);
      if (y0) both(s => b.grid(2, 3, (u, v) => { const a = s > 0 ? 1 - v : v, xx = mix(x, x1, a), y = mix(y1 - CLIMB - .02, y1, u); return { p: [xx * s, y, cut], n: BACK, uv: [xx * 1.3, y * 1.3] }; }, walls[(i + 1) % TIERS]));
      both(s => { for (const [dy, r, z] of [[0, .028, M(64)], [-.13, .013, M(65)]]) b.tube([[(x - .01) * s, y1 + dy, z0], [(x - .01) * s, y1 + dy, z1]], r, 6, z, { tu: 1 }); });
      const step = SMALL ? 1.4 : .7; for (let z = z0 + .35; z < z1 - .2; z += step) if (Math.abs(z - SIDE) > .8 && (i % 2 === 0 || !SMALL)) both(s => dark(b, [(x + .03) * s, y0 + i * TH + .16, z], [-s, 0, 0], .13, .42, D(60 + i)));
      for (let z = z0 + .175; z < z1; z += SMALL ? .7 : .35) if (Math.abs(z - SIDE) > .5) twin('ball', [x + .05, y1 + .05, z], .034, { seed: 300 + i % 3 });
    }
    /* flights of steps up the terraces, one on each side */
    const n = 17 * 5, up = [[], []]; for (let i = 0; i < n; i++) { const x = X0 - TW + (i + .5) * RUN, y = RISE * (i + 1), low = Math.max(0, Math.floor((x - X0) / TW + 1)) * TH; twin('cube', [x, (y + low) / 2 - .002, SIDE], [.40, Math.max(.02, (y - low) / 2), RUN / 2 + .002], { seed: 50 + i % 4 }); [1, -1].forEach((s, e) => up[e].push([x * s, y, SIDE])); if (i % 6 === 3) for (const o of [-.40, .40]) twin('rodm', [x, y + .10, SIDE + o], [.008, .10, .008], { seed: 9 }); }
    both(s => { for (const o of [-.40, .40]) b.tube([[(X0 - TW) * s, .20, SIDE + o], [(X0 + TW * 4) * s, n * RISE + .20, SIDE + o]], .014, 6, M(66), { tu: 1 }); }); up.forEach((Q, e) => { for (let i = 0; i < (SMALL ? 4 : 8); i++) { const at = Math.floor((i + .2 + .6 * R()) / (SMALL ? 4 : 8) * (n - 4)) + 2, d = i % 2 ? 1 : -1; who('stand', Q[at], [(e ? -1 : 1) * d, 0, 0], { path: Q, at, dir: d }); } });
    /* gates in rows on the terraces, towers between them, and the high ones along the back */
    const base = z => z < cut ? 0 : CLIMB, spot = z => Math.abs(z - SIDE) > 1.0 && Math.abs(z - cut) > .5 && Math.abs(z - ARCH) > 1.35;
    for (const [i, h, gap] of [[1, 1.7, 1.55], [3, 1.9, 1.75], [5, 3.0, 2.3]]) for (let z = gap / 2 + .1; z < L - .3; z += gap) if (spot(z)) { twin('tgate', [X0 + (i + 1) * TW - (i === 5 ? -.3 : .16), base(z) + (i + 1) * TH, z], [h, h, h], { seed: 500 + i }); if (i < 5) twin('ball', [X0 + (i + 1) * TW - .42, base(z) + (i + 1) * TH + h * .30, z], .055, { house: 3 }); }
    for (const [i, h, z] of [[0, 1.0, .5], [0, 1.0, 6.8], [0, 1.0, 9.3], [0, 1.0, 13.4], [2, 1.7, 3.9], [2, 1.7, 6.6], [2, 1.9, 10.2], [2, 1.7, 13.4], [4, 2.7, .6], [4, 2.7, 8.1], [4, 2.7, 11.1]]) twin('pylon' + (i / 2 + k & 1), [X0 + (i + .52) * TW, base(z) + (i + 1) * TH, z], [h * .42, h / 4.5, h * .42], { seed: 600 + i });
    for (let i = 0; i < (SMALL ? 6 : 11); i++) { const z = (i + .5) / (SMALL ? 6 : 11) * L, h = 2.6 + 2.3 * R(); twin('pylon' + i % 2, [12.4 + 1.5 * (i % 2), base(z) + TIERS * TH, z], [h * .30, h / 4.5, h * .30], { seed: 610 + i % 4, tile: 2 }); }
    /* the great arch: five bands, each one deeper than the one inside it, with lamps along it and a star pattern on its crown */
    { const N = SMALL ? 28 : 48; for (let i = 0; i < 5; i++) { const r = AR + .20 + i * .40, Q = [[r, TH * .8 + .3 * i, ARCH], [r, CY * .5, ARCH], ...Array.from({ length: N + 1 }, (_, j) => { const a = j / N * Math.PI; return [Math.cos(a) * r, CY + Math.sin(a) * r, ARCH]; }), [-r, CY * .5, ARCH], [-r, TH * .8 + .3 * i, ARCH]], out = Q.map(p => p[1] > CY ? norm([p[0], p[1] - CY, 0]) : [Math.sign(p[0]), 0, 0]); b.strap(Q, out, F, .24 + .13 * i, .205, [O(90 + i), [B(91), M(92), O(93), M(94), B(95)][i], i ? O(96) : B(97), M(98)]); }
      for (const f of [1, -1]) { for (let j = 0; j <= 18; j++) { const a = j / 18 * Math.PI, r = AR + .2 + .8; put('ball', [Math.cos(a) * r, CY + Math.sin(a) * r, ARCH + f * .56], X, UP, ZZ, .085, j % 2 ? { seed: 303 } : { house: 3 }); } put('star2', [0, CY + AR + 2.6, ARCH + f * .30], X, [0, 0, f], cross(X, [0, 0, f]), .85, { seed: 21, spin: .06 }); for (const s of [1, -1]) for (const y of [2.6, 4.4, 6.2]) put('star0', [s * (AR + 1.0), y + .3, ARCH + f * .56], X, [0, 0, f], cross(X, [0, 0, f]), .46, { seed: 23, spin: .08 * s }); } }
    /* lamps along the way, plants, people */
    for (let i = 0; i < 8; i++) { const z = (i + .5) / 8 * L; if (Math.abs(z - SIDE) < .7 || z > FLY - .2 && z < FLY + 2) continue; const y = base(z); twin('column', [X0 - .28, y, z], [.05, .72 / 3.96, .05], { seed: 70 }); twin('ball', [X0 - .28, y + .82, z], .085, { house: 3 }); twin('finial', [X0 - .28, y + .92, z], .03, { seed: 71 }); }
    for (const [z, s] of [[6.1, .26], [9.9, .26], [1.0, .2], [13.75, .2]]) twin('agave', [X0 - .5, base(z), z], s, { seed: 720 + k });
    for (const x of [1.0, 2.3]) for (const s of [1, -1]) { const Q = Array.from({ length: Math.floor((FLY - .4) / RUN) }, (_, i) => [x * s, .002, .2 + i * RUN]), m = SMALL ? 2 : 4; for (let i = 0; i < m; i++) { const at = Math.floor((i + .3 + .4 * R()) / m * Q.length), d = i % 2 ? 1 : -1; who('stand', Q[at], [0, 0, d], { path: x > 2 ? Q : Q.slice(0, 80), at: x > 2 ? at : at % 78, dir: d }); } }
    for (const s of [1, -1]) for (let i = 0; i < 5; i++) { const a = (i + .7) / 6 * Math.PI, d = [Math.sin(a) * s, 0, -Math.cos(a)]; who(i % 2 ? 'point' : 'stand', add([0, .004, COL], mul(d, 1.32)), mul(d, -1), { idle: 1 }); }
    for (const i of [1, 2, 3, 4]) for (const s of [1, -1]) for (let e = 0; e < (SMALL ? 1 : 3); e++) { const z = R.f(.4, cut - .5); if (Math.abs(z - SIDE) > .7) who(R.pick(['stand', 'point', 'sit', 'stand']), [s * (X0 + i * TW + .20), (i + 1) * TH, z], [-s, 0, 0], { idle: 1 }); }
    return q.done(true, true);
  }
  /* star patterns one above the other, on round steps, with a small sun on top */
  column(kit) {
    const q = kit(1050), { B: b, put } = q; b.lathe([[1.12, 0], [1.12, .09], [.86, .09], [.86, .18], [.66, .18], [.66, .27], [.40, .28], [.30, .55], [.14, .62], [0, .62]], 40, O(1), { tu: 12, tv: 3 }); for (const [r, y] of [[1.06, .09], [.86, .18], [.66, .27]]) b.tube(Array.from({ length: 40 }, (_, i) => add(mul(ring(i / 40 * TAU), r), [0, y, 0])), .016, 5, M(2), { closed: true, tu: 1 });
    b.tube([[0, .6, 0], [0, 7.4, 0]], .022, 6, M(3), { tu: 1 }); for (const [n, y, r, w] of [[0, 1.36, .60, .22], [1, 2.62, .70, -.16], [0, 3.92, .68, .18], [1, 5.28, .76, -.12]]) put('star' + n, [0, y, 0], X, F, BACK.map((v, i) => i === 1 ? -1 : 0), r, { seed: 11 + n, spin: w });
    for (const y of [.70, 1.94, 3.28, 4.56]) put('ball', [0, y, 0], X, UP, ZZ, .085, { house: 3 }); put('star3', [0, 7.35, 0], X, F, [0, -1, 0], 1.18, { seed: 14, spin: .07 }); for (const f of [1, -1]) put('sunny', [0, 7.35, f * .06], X, [0, 0, f], cross(X, [0, 0, f]), .72, { seed: 15, spin: -.05 }); put('ball', [0, 7.35, 0], X, UP, ZZ, .20, { house: 3 }); return q.done(true, true);
  }
  /* two ribbons that wind round each other. They turn, and so they seem to rise */
  ribbons(kit, r, y0, y1, turns, w) { const q = kit(1052), n = SMALL ? 60 : 110; for (const e of [0, Math.PI]) { const Q = [], out = [], side = []; for (let i = 0; i <= n; i++) { const u = i / n, a = u * turns * TAU + e, rr = r * (1 - .25 * smooth(.75, 1, u)), d = ring(a); Q.push(add(mul(d, rr), [0, mix(y0, y1, u), 0])); out.push(d); } Q.forEach((p, i) => { const t = norm(add(Q[Math.min(n, i + 1)], mul(Q[Math.max(0, i - 1)], -1))); side.push(norm(cross(t, out[i]))); }); q.B.strap(Q, out, side, w, .014, [e ? M(1) : O(2), M(3), e ? M(1) : B(5), GLOW]); } return q.done(true, true); }
  /* the wall at the end */
  end(kit) {
    const q = kit(1054), { B: b, put } = q; let x0 = 0; [[5.4, 16.4, 0], [8, 14.2, .5], [11, 12.2, 1.0], [15.5, 10.6, 1.5]].forEach(([x1, h, d], i) => { for (const s of [1, -1]) {
      b.grid(14, 5, (u, v) => { const a = s > 0 ? 1 - v : v, x = mix(x0, x1, a), y = mix(-CLIMB, h, u); return { p: [x * s, y, -d], n: BACK, uv: [x * .8, y * .8] }; }, [O(1), B(2), O(3), O(4)][i]); b.grid(14, 1, (u, v) => { const a = s > 0 ? 1 - v : v, y = mix(-CLIMB, h, u); return { p: [x0 * s, y, mix(-d, -d + .5, a)], n: [-s, 0, 0], uv: [a, y * 2] }; }, M(5));
      b.box([(x0 + x1) / 2 * s, h, -d + .1], [(x1 - x0) / 2, 0, 0], [0, .09, 0], [0, 0, .3], M(6), 0); if (i) for (let e = 0; e < 4; e++) put(['star0', 'star1'][e % 2], [(x0 + x1) / 2 * s, h - 1.4 - e * 2.1, -d - .1], X, BACK, UP, .82, { seed: 31 + i, spin: .05 * s }); if (i) put('pylon' + i % 2, [(x0 + x1) / 2 * s, h, 0], X, UP, ZZ, [.6, .42, .6], { seed: 33 + i }); } x0 = x1; });
    /* rays on the wall round the sun */
    for (let i = 0; i < 36; i++) { const a = (i + .5) / 36 * TAU, c = Math.cos(a), s = Math.sin(a), far = Math.min(5.2 / Math.max(.01, Math.abs(c)), (s > 0 ? 7.1 : 8.6) / Math.max(.01, Math.abs(s)), i % 2 ? 6.2 : 8); b.tube([[c * 3.9, SUN + s * 3.9, -.06], [c * far, SUN + s * far, -.06]], u => .075 * (1 - .7 * u), 5, i % 2 ? M(7) : GLOW, { tu: 1 }); }
    put('sunny', [0, SUN, -.75], X, BACK, UP, 4.0, { seed: 41, spin: .03, tile: 2 }); put('star3', [0, SUN, -.45], X, BACK, UP, 3.3, { seed: 42, spin: -.02, tile: 2 }); for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; put('ball', [Math.cos(a) * 3.75, SUN + Math.sin(a) * 3.75, -.35], X, UP, ZZ, .12, { house: 3 }); }
    b.lathe([[3.0, 0], [3.0, .25], [2.4, .25], [2.4, .5], [1.8, .5], [1.8, .75], [1.2, .75], [0, .75]], 48, O(8), { c: [0, 0, -1.6], tu: 30, tv: 3 }); [[0, 1.5, .62], [1, 2.95, .74], [2, 4.45, .70]].forEach(([n, y, r], i) => put('star' + n, [0, y, -1.6], X, BACK, UP, r, { seed: 43 + i, spin: i % 2 ? .1 : -.1 })); for (const y of [2.18, 3.75]) put('ball', [0, y, -1.6], X, UP, ZZ, .11, { house: 3 }); return q.done(true, true);
  }
  more(g, o, j, p) {
    const y = p[1], c = [p[0], y, p[2] + COL], I = [X, UP, ZZ], turn = (a, q, W, m, r, x) => { const f = [Math.sin(a), 0, Math.cos(a)], A = [cross(UP, f), UP, f]; g.put(W, seat(A, q), m, r, { ...x, inv: unseat(A, q) }); }; g.put(this.W.col, seat(I, c), add(c, [0, 4.2, 0]), 4.8, { tint: 21, inv: unseat(I, c) }); turn(o.t * .35, c, this.W.wind, add(c, [0, 3.1, 0]), 3.2, { tint: 22 });
    if (j === Math.floor(o.at[2] / LONG)) for (const s of [1, -1]) { const z = o.at[2] + s * END, q = [-o.at[0], this.level(z), s * END], A = s > 0 ? I : [mul(X, -1), UP, BACK]; g.put(this.W.end, seat(A, q), add(q, [0, 8, 0]), 18, { tint: 25, sun: false, inv: unseat(A, q) }); turn(o.t * .3, add(q, [0, .6, -1.6 * s]), this.W.wind2, add(q, [0, 3.2, -1.6 * s]), 3, { tint: 26, sun: false }); }
  }
  lit() { return null; }
  scene(o) { const S = super.scene(o), s = o.view.f[2] < 0 ? -1 : 1; S.glow = [-o.at[0], this.level(o.at[2] + s * END) + SUN, s * (END - 1), 13, .62]; return S; }
  clear(seed, p) {
    const j = Math.floor(p[2] / LONG), u = p[2] - j * LONG, x = Math.abs(p[0]), h = p[1] - this.level(p[2]), T = TH * ((x - X0) / TW + 1); let d = Math.max(X0 - .12 - x, (h - T - 1.5) * .70, Math.min(.38 - Math.abs(u - SIDE), X0 + TW * 4 - x)); d = Math.min(d, WIDE + 3 - x);
    const rr = h < CY ? x : Math.hypot(x, h - CY), top = h > 5.6 ? 1.75 : 1.16; if (h < 9.4) d = Math.min(d, Math.hypot(x, u - COL) - top); return Math.min(d, Math.max(AR - .05 - rr, rr - AR - 2.05, Math.abs(u - ARCH) - .95));
  }
  floor(p) { const u = p[2] - Math.floor(p[2] / LONG) * LONG, x = Math.abs(p[0]), up = Math.abs(u - SIDE) < .42 && x > X0 - TW ? Math.min(17 * 5, Math.floor((x - X0 + TW) / RUN) + 1) * RISE : 0; return this.level(p[2]) + up; }
  top(p) { return this.level(p[2]) + 11; } pace() { return 1.15; }
  mode(T, how) { if (how === 'walk') { const z = T.p[2]; if (Math.abs(T.p[0]) > X0 - .3 || this.clear(0, [T.p[0], this.level(z) + .3, z]) < .1) T.p[0] = this.road(z); } }
  tour(s, seed) { const z = this.along(s), h = 1.02 + .55 * Math.sin(s * .13 + seed), at = v => [this.road(v), this.gentle(v) + h, v], p = at(z), q = at(z + this.ahead), yaw = Math.atan2(q[0] - p[0], q[2] - p[2]); return { p, yaw, pitch: Math.atan2(q[1] - p[1], this.ahead) * .6 + .17, bank: 0, pace: 1.1 }; }
}
