/* mosaic.js — a park on a hill in the sun, where everything is covered with broken tile: a bench that winds along both sides of the way,
   a walk on leaning stone columns, a hall with suns in its ceiling, houses with roofs like mushrooms, and a great lizard on a fountain.
   The finishes in here (tiles.. in render.js) also serve the grove (grove.js) and the houses (casas.js).
   One length of it fits onto itself, in two versions. */
import { add, sub, mul, mad, dot, cross, clamp, mix, norm, smooth } from './vec.js?v=2.63.2';
import { Builder, Z, zone } from './build.js?v=2.63.2';
import { WALKERS } from './critters.js?v=2.63.2';
import { UP, X, ZZ, TAU, seat } from './place.js?v=2.63.2';
import { Way, SMALL, turned, lane, steps } from './ways.js?v=2.63.2';

export const T = k => zone(Z.PLAIN, 61520 + k), MIX = T(0), WHITE = T(1), HUE = T(2), SEA = T(3), FIRE = T(4), GOLD = T(5), STRIPE = T(6), BOLD = T(7), SAND = T(12), LIME = T(13), IRON = T(14), SCALES = T(15), BARK = T(16), GLASS = T(17), CONFETTI = T(18), HEX = T(19), STAR = T(20), RUBBLE = T(21), GLOW = T(22), GREEN = T(23), WATER = T(24), CHECK = T(25), SUNNY = T(26), POOLS = T(27), DUSK = T(28);
export const N = n => Math.max(6, Math.round(n * (SMALL ? .6 : 1))), DIM = k => T(32 + k % 8);
/* a sheet from f(u, v) -> point; its normals are measured, and point the way `out(p)` does */
export function skin(b, rows, cols, f, z, uv, out) { const d = 1e-3; b.grid(rows, cols, (u, v) => { const p = f(u, v), a = sub(f(Math.min(1, u + d), v), f(Math.max(0, u - d), v)), c = sub(f(u, Math.min(1, v + d)), f(u, Math.max(0, v - d))); let n = norm(cross(a, c)); if (dot(n, out(p, u, v)) < 0) n = mul(n, -1); return { p, n, uv: uv ? uv(u, v) : [u, v] }; }, z); }
/* an opening with a soft outline and a frame round it: in the plane of x and y, w and h half as wide and as high. e: 2 an oval, more is squarer */
export function pane(b, c, x, y, w, h, z, frame, fat = .02, e = 2.6, n = N(26)) {
  const f = cross(x, y), at = a => { const s = Math.sin(a), k = Math.cos(a); return [Math.sign(k) * Math.abs(k) ** (2 / e) * w, Math.sign(s) * Math.abs(s) ** (2 / e) * h]; }, o = b.vert(c, f, .5, .5, z); for (let i = 0; i <= n; i++) { const [p, q] = at(i / n * TAU); b.vert(add(c, add(mul(x, p), mul(y, q))), f, .5 + p / w * .5, .5 + q / h * .5, z); } for (let i = 0; i < n; i++) b.tri(o, o + 1 + i, o + 2 + i);
  if (frame) b.tube(Array.from({ length: n }, (_, i) => { const [p, q] = at(i / n * TAU); return add(c, add(mul(x, p), mul(y, q))); }), fat, N(8), frame, { tu: 1, closed: true });
}
/* the winding bench. P: points along its front edge, side: which way its back is */
const SEATED = [[0, 0], [.015, .095], [.05, .108], [.13, .102], [.165, .20], [.185, .262], [.215, .280], [.250, .262], [.255, 0]];
function bench(b, P, back, kinds, every) {
  const n = P.length - 1, dir = P.map((p, i) => norm(sub(P[Math.min(n, i + 1)], P[Math.max(0, i - 1)]))), S = dir.map((d, i) => { const s = norm(cross(UP, d)); return dot(s, back(P[i])) < 0 ? mul(s, -1) : s; }), at = (i, k) => add(P[i], add(mul(S[i], SEATED[k][0]), [0, SEATED[k][1], 0])), m = SEATED.length - 1;
  for (let i0 = 0, g = 0; i0 < n; i0 += every, g++) { const r = Math.min(every, n - i0); for (let k = 0; k < m; k++) { const z = kinds[(g + (k > 2 ? 1 : 0) + (k === 5 || k === 6 ? 2 : 0)) % kinds.length]; b.grid(r, 1, (u, v) => { const i = i0 + Math.round(u * r), a = SEATED[k], c = SEATED[k + 1], q = norm([a[1] - c[1], c[0] - a[0], 0]), o = k < m - 1 ? 1 : 1; return { p: at(i, k + Math.round(v)), n: norm(add(mul(S[i], q[0] * o), [0, q[1] * o, 0])), uv: [i * .6, k + v] }; }, z); } }
  for (const i of [0, n]) { b.sphere(add(P[i], add(mul(S[i], .12), [0, .12, 0])), .155, N(10), N(14), FIRE); }
}
const sun = (b, c, r, down) => { const n = N(48), y = down ? -1 : 1; b.grid(3, n, (u, v) => { const a = v * TAU, q = u * r; return { p: add(c, [Math.cos(a) * q, -y * (1 - u) * r * .22 * -1, Math.sin(a) * q]), n: norm([Math.cos(a) * .3, y, Math.sin(a) * .3]), uv: [v * 12, u] }; }, SUNNY); };

export function pieces() {
  const M = {}, make = f => { const b = new Builder(); f(b); return b.done(); };
  const wavy = (b, o, k, n, y0) => b.warp(o, (p, m) => { const a = Math.atan2(p[2], p[0]), r = Math.hypot(p[0], p[2]); return [[p[0], p[1] + k * Math.min(1, r) * Math.sin(a * n) * (p[1] > y0 ? 1 : 0), p[2]], m]; });
  const windows = (b, y, r, n, w, h, a0 = 0, frame = WHITE) => { for (let i = 0; i < n; i++) { const a = a0 + i / n * TAU, d = [Math.cos(a), 0, Math.sin(a)]; pane(b, add(mul(d, r + .012), [0, y, 0]), cross(UP, d), UP, w, h, DIM(i), frame, .024, 2.4); } };
  /* two lodges with roofs like icing: 1 wide to each side */
  M.lodge0 = make(b => {
    b.turn(u => [.90 + .07 * Math.sin(u * 5) + .10 * (1 - u) ** 4, 1.55 * u], N(12), N(40), RUBBLE); b.lathe([[1.0, .0], [1.03, .10], [.96, .16]], N(40), WHITE); windows(b, .55, .93, 5, .15, .27, .3); windows(b, 1.18, .97, 7, .10, .15, .1, FIRE);
    let o = b.mark(); b.turn(u => { const a = u * 1.5708; return [1.20 * Math.cos(a) ** .75 + .04, 1.50 + .95 * Math.sin(a) * (1 + .10 * Math.sin(u * 9))]; }, N(22), N(48), BOLD); b.turn(u => { const a = u * TAU; return [1.21 + .055 * Math.cos(a), 1.50 + .055 * Math.sin(a)]; }, 8, N(48), WHITE); wavy(b, o, .07, 4, 1.3);
    b.lathe([[.17, 2.35], [.15, 2.78], [.13, 2.80]], N(18), CHECK, { tu: 10, tv: 11 }); b.turn(u => [.34 * Math.sin(Math.min(1, u * 1.35) * 1.5708) * (u < .74 ? 1 : 1 - (u - .74) * 3.2), 3.14 - .36 * u], N(14), N(24), FIRE); for (let i = 0; i < 9; i++) { const a = i * 2.4, r = .06 + .024 * i; b.sphere([Math.cos(a) * r, 3.14 - r * r * 1.6, Math.sin(a) * r], .036, 5, 7, WHITE); }
  });
  M.lodge1 = make(b => {
    b.turn(u => [.84 + .06 * Math.sin(u * 4 + 1) + .12 * (1 - u) ** 4, 1.85 * u], N(14), N(40), RUBBLE); windows(b, .60, .88, 5, .14, .30, .8); windows(b, 1.40, .87, 6, .12, .19, .1, SEA);
    let o = b.mark(); b.turn(u => { const a = u * 1.5708; return [1.10 * (1 - u) ** .62 + .02, 1.80 + .92 * u + .16 * Math.sin(u * Math.PI)]; }, N(20), N(48), MIX); b.turn(u => { const a = u * TAU; return [1.11 + .055 * Math.cos(a), 1.80 + .055 * Math.sin(a)]; }, 8, N(48), WHITE); wavy(b, o, .06, 3, 1.6);
    /* a tower in checks, narrow in the middle, with a star of four arms on top */
    o = b.mark(); b.turn(u => [.21 - .09 * u + .06 * (2 * u - 1) ** 2, 2.35 + 2.0 * u], N(20), N(28), CHECK, { tu: 12, tv: 26 }); b.lathe([[.15, 4.33], [.20, 4.40], [.20, 4.46], [.09, 4.52]], N(20), WHITE); b.sphere([0, 4.62, 0], .115, N(8), N(12), GOLD); b.lathe([[.030, 4.7], [.022, 4.95]], 7, GOLD); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU, d = [Math.cos(a), 0, Math.sin(a)]; b.lathe([[.026, 0], [.060, .15], [0, .20]], 7, i % 2 ? WHITE : GOLD, { c: [0, 4.96, 0], Y: d, X: UP }); } b.lathe([[.026, 0], [.060, .15], [0, .20]], 7, WHITE, { c: [0, 4.98, 0] });
  });
  /* a palm: 1 high */
  M.palm = make(b => { const top = [.05, .80, .02]; b.tube(Array.from({ length: 12 }, (_, i) => { const u = i / 11; return [.05 * u * u, .80 * u, .02 * u]; }), u => .040 * (1 - .35 * u) * (1 + .13 * Math.sin(u * 90)), N(9), SAND, { tu: 1 }); b.sphere(top, .045, 6, 8, FIRE); const F = SMALL ? 9 : 14; for (let i = 0; i < F; i++) { const a = i / F * TAU + (i % 2) * .2, d = [Math.cos(a), 0, Math.sin(a)], x = cross(UP, d), up = i % 2 ? .20 : .06, P = u => add(top, add(mul(d, .42 * u), [0, up * Math.sin(u * 2.4) * 1.3 - .30 * u * u, 0])); for (const s of [1, -1]) skin(b, 7, 2, (u, v) => add(P(u), add(mul(x, s * v * .070 * Math.sin(Math.min(1, u * 1.08 + .06) * Math.PI) ** .6), [0, -.035 * v, 0])), GREEN, null, () => UP); } });
  /* the lizard, 1 long from nose to hips and more with its tail, lying on y = 0 with its nose along z */
  M.lizard = make(b => {
    const P = [], n = N(54); for (let i = 0; i <= n; i++) { const u = i / n, z = .34 - 1.75 * u; P.push([.17 * Math.sin(u * 7.5) * smooth(.15, .9, u) * (1 + u), .135 + .05 * Math.sin(u * Math.PI) - .06 * smooth(.45, 1, u) + .16 * smooth(.86, 1, u), z]); }
    const R = u => .150 * smooth(-.10, .22, u) * (1 - .96 * smooth(.32, 1.02, u)) + .010; b.tube(P, R, N(22), SEA, { up: UP, tu: 1 });
    /* a row of round tiles down its back, and spines */
    for (let i = 3; i < n - 2; i += SMALL ? 3 : 2) { const u = i / n, r = R(u), t = norm(sub(P[i + 1], P[i - 1])), x = norm(cross(UP, t)); b.sphere(add(P[i], [0, r * .92, 0]), r * .30 + .006, 5, 8, i % 4 ? FIRE : WHITE); for (const s of [1, -1]) if (i % 4 === 3 && u < .8) b.sphere(add(P[i], add(mul(x, s * r * .72), [0, r * .62, 0])), r * .24, 5, 8, i % 8 === 3 ? GOLD : WHITE); }
    /* the head */
    const o = b.mark(); b.sphere([0, 0, 0], 1, N(18), N(26), SEA); b.warp(o, (p, m) => { const f = p[2] > 0 ? 1 : 1, w = 1 - .42 * smooth(0, 1, p[2]); return [[p[0] * .150 * w, .185 + p[1] * (p[1] > 0 ? .100 : .085) * w, .46 + p[2] * .235], norm([m[0] / .15, m[1] / .095, m[2] / .23])]; });
    b.tube(Array.from({ length: 21 }, (_, i) => { const a = mix(-2.45, 2.45, i / 20); return [Math.sin(a) * .118 * (1 - .30 * Math.max(0, Math.cos(a))), .170, .47 + Math.cos(a) * .225]; }), .016, 7, FIRE, { tu: 1 });
    for (const s of [1, -1]) { b.sphere([s * .088, .262, .50], .046, N(8), N(12), GOLD); b.sphere([s * .110, .272, .523], .026, N(6), N(8), IRON); b.sphere([s * .030, .232, .672], .012, 4, 6, IRON);
      for (const [z, a, l] of [[.12, .55, .30], [-.52, -.35, .32]]) { const h = [s * .11, .13, z], k = [s * (.11 + l * .75), .16, z + a * .16], f = [s * (.11 + l * .95), .022, z + a * .16 + .15]; b.tube([h, mul(add(h, k), .5), k, mul(add(k, f), .5), f], u => .062 * (1 - .55 * u), N(10), u0(s, z) ? FIRE : HUE, { tu: 1 }); for (let j = 0; j < 4; j++) { const q = (j - 1.5) * .42 + s * .25; b.tube([f, add(f, [Math.sin(q) * .05, .012, Math.cos(q) * .05]), add(f, [Math.sin(q) * .105, -.010, Math.cos(q) * .105])], v => .018 * (1 - .45 * v), 6, WHITE, { tu: 1, caps: true }); } } }
  });
  return M;
}
const u0 = (s, z) => (z > 0) === (s > 0);

const LONG = 13, H0 = 7.3, H1 = 10.5, EAVE = 1.52, TOP = 1.98, FAR = 11, HALF = 2.75, WAVES = 7;
const inHall = (z, m = 0) => z > H0 - m && z < H1 + m;
export class Mosaic extends Way {
  get L() { return LONG; } get tall() { return 5; } get wide() { return 14; } get near() { return [2, 2]; } get fog() { return [13, 29, 1, 0]; } get sway() { return .20; } get ahead() { return 2.1; } get shade() { return 6; }
  road(z) { return .95 * Math.sin(z / LONG * TAU) + .22 * Math.sin(z / LONG * TAU * 2 + 1); }
  /* flat where one walks; hills further out */
  ground(d, z) { const e = Math.max(0, Math.abs(d) - 3.4); return e * e * .16 / (1 + e * .16) * (1 + .35 * Math.sin(z / LONG * TAU * 2 + d * .5)); }
  extra() { return pieces(); }
  parts(kit) { const one = n => { const q = kit(1510); q.put(n, [0, 0, 0], X, UP, ZZ, 1, { seed: 3, tile: 1 }); return q.done(true, true); }; return { base: [0, 1].map(k => this.piece(kit, k)), lizard: one('lizard') }; }
  /* where the front of the bench runs */
  rim(z, s) { return .98 + .14 * Math.sin(z / LONG * TAU * WAVES + (s > 0 ? 0 : 2.4)); }
  /* the runs of the bench on one side: it leaves out the hall, and the fountain */
  runs(k, s) { return s === this.fount(k) ? [[.25, 1.35], [3.95, 6.75], [11.0, 11.35]] : [[.25, 6.75], [11.0, 11.35]]; }
  fount(k) { return k % 2 ? 1 : -1; }
  /* the houses: [along, off, how large, which] */
  homes(k) { const s = this.fount(k); return [[12.15, 2.15, .86, 1], [12.15, -2.15, .86, 0], [5.25, s * 2.75, .92, k % 2 ? 0 : 1]]; }
  which(seed, j) { const n = 2; return (j % n + n + Math.floor(this.hash(seed + 2, 1, 1) * n)) % n; }
  piece(kit, k) {
    const q = kit(1500 + k), { R, B: b, put, who, pet } = q, W = this, F = this.fount(k), C = -F;
    /* the ground: sand where one walks, green on the hills */
    const lay = (o0, o1, m, z, y = 0) => skin(b, N(66), m, (u, v) => { const zz = u * LONG, o = mix(o0, o1, v); const x = W.road(zz) + o; return [x, W.ground(o, zz) + y, zz]; }, z, (u, v) => [u * LONG * 4, v], () => UP);
    lay(-3.6, 3.6, 8, SAND, -.004); lay(3.6, FAR, 9, GREEN, -.004); lay(-FAR, -3.6, 9, GREEN, -.004);
    { const strip = (o0, o1, z, y, sc) => b.grid(N(66), 2, (u, v) => { const p = lane(W, u * LONG, mix(o0, o1, v), y), l = W.along ? u * LONG : 0; return { p, n: UP, uv: [mix(o0, o1, v) * sc, Math.round(LONG * sc / 1.7320508) * 1.7320508 * u] }; }, z); strip(-.46, .46, HEX, .003, 7); for (const s of [1, -1]) b.tube(Array.from({ length: N(90) + 1 }, (_, i) => lane(W, i / N(90) * LONG, s * .485, .002)), .026, 6, MIX, { tu: 1 }); }
    /* the bench, and people on it */
    const KINDS = [MIX, SEA, WHITE, FIRE, MIX, HUE, WHITE]; for (const s of [1, -1]) for (const [z0, z1] of W.runs(k, s)) { const n = Math.max(4, Math.round((z1 - z0) * (SMALL ? 9 : 16))), P = Array.from({ length: n + 1 }, (_, i) => { const z = mix(z0, z1, i / n); return lane(W, z, s * W.rim(z, s), -.002); }); bench(b, P, p => [s, 0, 0], KINDS.slice((s > 0 ? 0 : 3)).concat(KINDS), SMALL ? 5 : 9); for (let z = z0 + .5; z < z1 - .4; z += R.f(.55, 1.5)) { const p = lane(W, z, s * (W.rim(z, s) + .035), .108), f = norm(sub(lane(W, z, 0, .108), p)); who('sit', p, f); } }
    /* the hall: columns, a ceiling like upturned bowls, suns in it, and a terrace with a bench of its own on the roof */
    { const zs = [7.70, 8.50, 9.30, 10.10], xs = [.90, 1.72, 2.52], pt = (z, o, y) => [W.road(z) + o, y, z]; for (const z of zs) for (const o0 of xs) for (const s of [1, -1]) { const c = pt(z, s * o0, 0); b.lathe([[.17, 0], [.17, .03], [.145, .05], [.140, .46]], N(20), WHITE, { c }); b.lathe([[.150, .46], [.150, .49]], N(20), FIRE, { c }); const o = b.mark(); b.lathe([[.138, .49], [.120, 1.36]], N(36), LIME, { c, tu: 12, tv: 4 }); b.warp(o, (p, m) => { const x = p[0] - c[0], y = p[2] - c[2], a = Math.atan2(y, x), e = 1 - .07 * Math.abs(Math.sin(a * 8)); return [[c[0] + x * e, p[1], c[2] + y * e], m]; }); b.lathe([[.120, 1.36], [.215, 1.46], [.215, 1.56]], N(20), LIME, { c }); }
      const roof = (z, o) => EAVE + .02 + .23 * Math.abs(Math.sin((o + .40) / .81 * Math.PI) * Math.sin((z - 7.70) / .80 * Math.PI)) ** .6; skin(b, N(56), N(70), (u, v) => { const z = mix(H0, H1, u), o = mix(-HALF, HALF, v); return pt(z, o, roof(z, o)); }, WHITE, null, () => [0, -1, 0]);
      for (const z of [8.10, 8.90, 9.70]) for (const o of [0, 1.31, -1.31, 2.12, -2.12]) if (!(Math.abs(o) > 2 && z === 8.9)) sun(b, pt(z, o, EAVE + (o ? .17 : .16)), o ? .23 : .30, true);
      for (const z of [H0, H1]) { const d = z === H0 ? -1 : 1, y1 = o => TOP - .02 + .03 * Math.sin(o * 4); skin(b, 4, N(60), (u, v) => { const o = mix(-HALF, HALF, v); return add(pt(z, o, mix(EAVE - .03, y1(o), u)), [0, 0, d * .06 * Math.sin(u * Math.PI)]); }, STRIPE, (u, v) => [v * 44, u], () => [0, 0, d]); b.tube(Array.from({ length: N(50) }, (_, i) => add(pt(z, mix(-HALF, HALF, i / (N(50) - 1)), EAVE - .03), [0, 0, d * .02])), .045, 7, GOLD, { tu: 1 }); }
      for (const s of [1, -1]) skin(b, N(30), 4, (u, v) => { const z = mix(H0, H1, u); return add(pt(z, s * HALF, mix(EAVE - .03, TOP, v)), [s * .06 * Math.sin(v * Math.PI), 0, 0]); }, MIX, null, () => [s, 0, 0]);
      skin(b, N(24), 8, (u, v) => { const z = mix(H0, H1, u); return pt(z, mix(-HALF, HALF, v), TOP); }, SAND, null, () => UP);
      /* its bench: all round the edge, with waves */
      for (const [z, d] of [[H0 + .30, -1], [H1 - .30, 1]]) { const n = N(72), P = Array.from({ length: n + 1 }, (_, i) => { const o = mix(-HALF + .22, HALF - .22, i / n), zz = z - d * .10 * Math.sin(o * 4.6); return pt(zz, o, TOP); }); bench(b, P, () => [0, 0, d], KINDS, SMALL ? 5 : 8); for (let i = 5; i < n - 4; i += R.i(6, 13)) who('sit', add(P[i], [0, .108, d * .035]), [0, 0, -d]); }
      const P = steps({ road: v => W.road(v) + 1.2, slope: v => W.slope(v), level: () => TOP }, H0 + .8, H1 - .8, 0, .002); if (P.length > 6) for (const e of [.2, .7]) { const at = Math.floor(e * P.length); who('stand', P[at], ZZ, { path: P, at, dir: e < .5 ? 1 : -1 }); } for (const s of [1, -1]) put('palm', pt(8.9, s * 2.1, TOP), ...turned(s + k), .85, { tile: 1 });
      for (let i = 0; i < 4; i++) { const f = turned(R() * TAU); who(R.pick(['stand', 'point', 'rest']), pt(R.f(H0 + .3, H1 - .3), (i % 2 ? 1 : -1) * R.f(1.2, 1.45), 0), f[2], { idle: 1 }); } }
    /* the walk: columns of rough stone that lean into the hill, and a terrace on them */
    { const z0 = .55, z1 = 6.7, n = SMALL ? 9 : 13, D = 1.46, at = (z, o, y) => [W.road(z) + C * o, y, z]; for (let i = 0; i < n; i++) { const z = mix(z0 + .2, z1 - .2, i / (n - 1)); for (const [o, lean] of [[1.62, .34], [2.75, .24]]) { const P = Array.from({ length: 11 }, (_, j) => { const u = j / 10; return add(at(z, o + lean * u, 0), [0, D * u, .05 * Math.sin(u * 3 + i)]); }); b.tube(P, u => .085 * (1 + .9 * smooth(.55, 1, u) ** 1.5 + .5 * (1 - u) ** 5) * (1 + .05 * Math.sin(u * 40 + i)), N(12), RUBBLE, { tu: 1, up: X }); } }
      skin(b, N(60), 10, (u, v) => { const z = mix(z0, z1, u), o = mix(1.55, 3.25, v); return at(z, o, D + .10 - .20 * Math.abs(Math.cos((z - z0 - .2) / (z1 - z0 - .4) * (n - 1) * Math.PI)) * (1 - .3 * Math.sin(v * Math.PI))); }, RUBBLE, null, () => [0, -1, 0]);
      skin(b, N(50), 4, (u, v) => at(mix(z0, z1, u), mix(1.55, 3.6, v), D + .16), SAND, null, () => UP); skin(b, N(60), 3, (u, v) => { const z = mix(z0, z1, u); return at(z, 1.55 - .05 * Math.sin(v * Math.PI), mix(D - .02, D + .28 + .05 * Math.sin(z * 9), v)); }, RUBBLE, null, () => [-C, 0, 0]); skin(b, N(60), 1, (u, v) => { const z = mix(z0, z1, u); return at(z, 1.55 + v * .09, D + .28 + .05 * Math.sin(z * 9)); }, RUBBLE, null, () => UP); skin(b, N(60), 1, (u, v) => { const z = mix(z0, z1, u); return at(z, 1.64, mix(D + .16, D + .28 + .05 * Math.sin(z * 9), v)); }, RUBBLE, null, () => [C, 0, 0]);
      for (const z of [z0, z1]) skin(b, 6, 4, (u, v) => at(z, mix(1.55, 3.6, v), mix(-.02, D + .16, u) * 1 + 0).map((x, i) => i === 1 ? Math.max(x, D - .10) : x), RUBBLE, null, () => [0, 0, z === z0 ? -1 : 1]);
      for (let i = 0; i < 6; i++) { const z = mix(z0 + .5, z1 - .5, i / 5); b.turn(u => [.10 + .12 * u * u + .02 * Math.sin(u * 20), .34 * u], N(8), N(14), RUBBLE, { c: at(z, 1.80, D + .16) }); put(i % 2 ? 'agave' : 'palm', at(z, 1.80, D + .48), ...turned(i), i % 2 ? .24 : .62, { tile: 1 }); }
      const w = { road: v => W.road(v) + C * 2.35, slope: v => W.slope(v), level: () => D + .162 }, A = steps(w, z0 + .2, z1 - .2, .12, 0), E = steps(w, z0 + .2, z1 - .2, -.12, 0); for (let i = 0; i < (SMALL ? 3 : 6); i++) { const Q = i % 2 ? A : E, a = Math.floor((i + .4) / 6 * Q.length), d = i % 3 ? 1 : -1; who('stand', Q[a], [0, 0, d], { path: Q, at: a, dir: d }); }
      for (let i = 0; i < 3; i++) who(R.pick(['point', 'stand', 'rest']), at(R.f(1.4, 6), R.f(2.0, 2.35), 0), [-C, 0, 0], { idle: 1 }); }
    /* the fountain: a ramp of white tile between two flights of steps, a basin, and the lizard comes down it (more()) */
    { const zc = 2.65, x = W.road(zc), at = (z, o, y) => [x + F * o, y, zc + z]; skin(b, N(14), N(14), (u, v) => at(mix(-.42, .42, u), 1.30 + 2.1 * v, .10 + 1.0 * smooth(0, 1, v) - .06 * Math.cos(u * TAU) * 0 + .05 * Math.abs(u * 2 - 1) ** 6), WHITE, null, () => UP); for (const s of [1, -1]) skin(b, N(16), 3, (u, v) => at(s * (.42 + .05 * Math.sin(v * Math.PI)), 1.28 + 2.1 * u, mix(-.02, .17 + 1.0 * smooth(0, 1, u) + .03 * Math.sin(u * 22), v)), MIX, null, () => [0, 0, s]);
      for (const s of [1, -1]) for (let i = 0; i < 9; i++) { const o = 1.35 + i * .23, y = .062 * (i + 1) * 1.8; b.box(at(s * .82, o + 1.0, y / 2 - .02), [1.0, 0, 0], [0, y / 2 + .02, 0], [0, 0, .33], LIME); b.box(at(s * .82, o + .012, y - .055), [.016, 0, 0], [0, .045, 0], [0, 0, .33], i % 2 ? FIRE : SEA); } for (const s of [1, -1]) { const w = i => at(s * .82, 1.35 + i * .23 + .10, .1116 * (i + 1)); who('sit', at(s * .95, 1.352, .1116), [-F, 0, 0]); who('stand', w(4), [-F, 0, 0], { idle: 1 }); who('point', w(6), [-F, 0, 0], { wave: 1 }); }
      b.lathe([[.40, -.02], [.42, .12], [.34, .12], [.33, .05]], N(34), MIX, { c: at(0, 1.42, 0) }); b.lathe([[.34, .085], [0, .085]], N(24), WATER, { c: at(0, 1.42, 0) }); const bk = at(0, 3.42, 0); b.turn(u => [.95 * (1 - .15 * u), 1.75 * u], 6, N(30), RUBBLE, { c: bk }); b.turn(u => [.90 * Math.cos(u * 1.5) + .02, 1.72 + .45 * Math.sin(u * 1.5708)], N(9), N(30), BOLD, { c: bk }); for (const [o, r] of [[0, .24], [.5, .13], [-.5, .13]]) pane(b, at(o, 2.50 + Math.abs(o) * .30, 1.32), [0, 0, F], UP, r, r * 1.25, DIM(4), WHITE, .03); put('ball', add(bk, [0, 2.25, 0]), X, UP, ZZ, .10, { house: 3 }); }
    /* the houses, more of them on the hills, palms and big leaves */
    for (const [z, d, r, i] of W.homes(k)) { const x = W.road(z) + d, f = [-Math.sign(d), 0, .15]; put('lodge' + i, [x, -.02, z], cross(UP, norm(f)), UP, norm(f), [r, r, r], { tile: 1 }); who('point', [x - Math.sign(d) * r * 1.16, 0, z - .1], [-Math.sign(d), 0, 0], { wave: 1 }); }
    for (let i = 0; i < 6; i++) { const s = i % 2 ? 1 : -1, z = (i + .5) / 6 * LONG, d = s * R.f(5.6, 8.5), r = R.f(.8, 1.25); if (z > LONG - 1.4 || z < 1.4) continue; put('lodge' + (i + k) % 2, [W.road(z) + d, W.ground(d, z) - .25, z], ...turned(R() * TAU), r, { tile: 1 }); }
    for (let i = 0; i < (SMALL ? 14 : 30); i++) { const s = i % 2 ? 1 : -1, z = R.f(.6, LONG - .6), d = s * (inHall(z, .6) ? R.f(3.3, 7) : R.f(3.8, 8)); if (Math.abs(d) < 5 && Math.abs(z - 2.65) < 1.3 || Math.abs(z - 5.25) < 1.2 && Math.abs(d) < 4.4 || z > 11 && Math.abs(d) < 3.6) continue; put('palm', [W.road(z) + d, W.ground(d, z) - .03, z], ...turned(R() * TAU), R.f(1.0, 2.0), { tile: 1 }); }
    for (let i = 0; i < (SMALL ? 14 : 34); i++) { const s = i % 2 ? 1 : -1, z = R.f(.3, LONG - .3); if (inHall(z, .3) || s === F && (z > 1.2 && z < 4.1) || z > 10.9) continue; const d = s * (s === F && z > 4 ? R.f(1.36, 1.6) : R.f(1.30, 1.42)); put(R.pick(['agave', 'thistle', 'agave']), [W.road(z) + d, 0, z], ...turned(R() * TAU), R.f(.07, .14), { tile: 1 }); }
    for (let i = 0; i < 6; i++) { const z = [.9, 2.7, 4.6, 6.4, 7.0, 10.8][i], s = i % 2 ? 1 : -1, p = lane(W, z, s * .60, 0); b.lathe([[.045, 0], [.03, .06], [.014, .10], [.012, .56], [.03, .60]], 8, IRON, { c: p }); put('ball', add(p, [0, .655, 0]), X, UP, ZZ, .062, { house: 3 }); }
    /* people and animals on the way */
    const A = steps(W, .25, LONG - .25, .26, .004), E = steps(W, .25, LONG - .25, -.26, .004), m = SMALL ? 7 : 13; for (let i = 0; i < m; i++) { const Q = i % 2 ? A : E, a = Math.min(Q.length - 2, Math.floor((i + R()) / m * Q.length)), d = R.ok(.5) ? 1 : -1; who('stand', Q[a], [0, 0, d], { path: Q, at: a, dir: d }); } for (let i = 0; i < 2; i++) { const Q = steps(W, .1, LONG - .1, i ? -.74 : .74, .002), a = Math.floor((i + .4) / 2 * Q.length); pet(R.pick(WALKERS), Q[a], ZZ, { path: Q, at: a, dir: 1 }, null, 1); }
    return q.done(true, true);
  }
  more(g, o, j, p) { /* the lizard breathes, and looks about */
    const F = this.fount(this.which(o.seed, j)), t = o.t, w = Math.sin(t * .7 + j), n = [-F, 0, 0], tip = norm([-F, -.475, 0]), y = norm(cross(tip, cross(UP, n))), a = .06 * Math.sin(t * .23 + j * 2), up = dot(y, UP) < 0 ? mul(y, -1) : y, x0 = cross(up, tip), f = norm(add(mul(tip, Math.cos(a)), mul(x0, Math.sin(a)))), c = add(p, [this.road(2.65) + F * 2.05, .575, 2.65]), s = 1.02; g.put(this.W.lizard, seat([mul(cross(up, f), 1 + .018 * w), mul(up, 1 + .035 * w), f], c, s), c, 1.7, { scale: s, tint: 7 });
  }
  lit(at, y) { return [this.road(at[2] + 20) * .4 - at[0], y + 5.0, 20, 11, .22]; }
  clear(seed, p) {
    const j = Math.floor(p[2] / LONG), z = p[2] - j * LONG, k = this.which(seed, j), F = this.fount(k), d = p[0] - this.road(z), a = Math.abs(d), s = d > 0 ? 1 : -1, y = p[1]; let c = y - this.ground(d, z);
    const box = (u, v, w) => { const m = Math.max(u, v, w); return m > 0 ? Math.hypot(Math.max(0, u), Math.max(0, v), Math.max(0, w)) : m; };
    /* the bench */ c = Math.min(c, box(.90 - a > 0 ? .84 - a : a - 1.42, y - .36, inHall(z, .55) ? .5 : z > 11.45 ? z - 11.45 : -1));
    /* the hall */ c = Math.min(c, box(a - HALF - .1, Math.max(EAVE - .10 - y, y - TOP - .36), Math.max(H0 - .1 - z, z - H1 - .1))); for (const v of [7.70, 8.50, 9.30, 10.10]) for (const o of [.90, 1.72, 2.52]) c = Math.min(c, Math.max(Math.hypot(p[0] - this.road(v) - s * o, z - v) - .22, y - EAVE));
    /* the walk */ if (s === -F) c = Math.min(c, box(Math.max(1.42 - a, a - 3.7), y - 2.2, Math.max(.4 - z, z - 6.85)));
    /* the fountain */ else c = Math.min(c, box(Math.max(.92 - a, a - 4.5), y - Math.min(2.6, .75 + Math.max(0, a - 1) * .8), Math.abs(z - 2.65) - 1.25));
    for (const [v, o, r, i] of this.homes(k)) c = Math.min(c, Math.max(Math.hypot(p[0] - this.road(v) - o, z - v) - r * 1.22, y - (i ? 5.4 : 3.4) * r)); return c;
  }
  floor(p) { return this.ground(p[0] - this.road(p[2]), p[2]); } top() { return 7; } pace() { return 1.1; }
  high(s, seed) { return .82 + .24 * Math.sin(s * .15 + seed); } tip(s, h) { return .07 - .05 * (h - .8); }
}
