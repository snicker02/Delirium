/* whirl.js — two worlds that wind.
   The whirlpool city: one street of terraces goes round and round and down into a light. Every turn is the same as the
   one before, only smaller, and whoever travels on it shrinks along with it, so the middle is never reached. For the traveller
   the street is straight: x across it (the middle is on the +x side), z along it. scene() winds it up again round where they stand.
   The crystal vortex: a stair that climbs through a tunnel of folded facets, every row turned a little further than the last. */
import { add, mul, mad, cross, clamp, mix, norm, smooth, rng } from './vec.js?v=2.44.1';
import { Z, zone } from './build.js?v=2.44.1';
import { RUN } from './accrete.js?v=2.44.1';
import { ODDITIES, WALKERS } from './critters.js?v=2.44.1';
import { UP, X, ZZ, TAU, seat, unseat, gather } from './place.js?v=2.44.1';
import { Way, dark, SMALL } from './ways.js?v=2.44.1';

const R0 = 5, Y0 = 4.4, TURN = .70, PARTS = 8, PHI = TAU / PARTS, B0 = -Math.log(TURN) / TAU, STEP = Math.exp(-B0 * PHI), ARC = R0 * PHI;
const inw = a => [Math.cos(a), 0, -Math.sin(a)], tan = a => [Math.sin(a), 0, Math.cos(a)], shrink = a => Math.exp(-B0 * a);
/* from the street to where it is really: x toward the middle, y up, a the angle along */
const curl = (x, y, a) => { const k = shrink(a), d = inw(a); return [-d[0] * (R0 - x) * k, (Y0 + y) * k, -d[2] * (R0 - x) * k]; };
function house(q, a, x, w, k) {
  const { R, put, who, B, zk } = q, s = shrink(a), T = tan(a), N = inw(a), at = (u, v, n) => add(add(curl(x, 0, a), mul(T, u * s)), add(mul(UP, v * s), mul(N, n * s))), d = .27, h = R.f(.55, 1.15), sd = 40 + k * 3 + R.i(0, 2), kind = R.i(0, 5);
  put('cube', at(0, h / 2, 0), T, UP, N, [w * s, h / 2 * s, d * s], { tile: 1, seed: sd }); put('cube', at(0, h + .012, 0), T, UP, N, [w * 1.10 * s, .022 * s, d * 1.14 * s], { tile: 1, seed: 7 });
  dark(B, at(0, .0, d - .01), N, .062 * s, .13 * s, zone(Z.DARK, 60 + k % 6)); const rows = Math.max(1, Math.floor((h - .28) / .22)); for (let j = 0; j < rows; j++) for (const u of w > .27 ? [-.55, 0, .55] : [-.45, .45]) { const c = at(u * w, .33 + j * .22, d - .008); (j + k) % 3 === 2 ? put(R.ok(.5) ? 'medal' : 'port', c, T, N, mul(UP, -1), .062 * s, { tile: 1 }) : dark(B, add(c, [0, -.05 * s, 0]), N, .036 * s, .075 * s, zone(Z.DARK, 64 + (j + k) % 6)); }
  const top = at(0, h + .03, 0), r = Math.min(w, d) * s; if (kind < 2) { put('dome', top, T, UP, N, r * .98, { seed: sd + 1 }); put('finial', at(0, h + .03 + Math.min(w, d) * .85, 0), T, UP, N, r * .22); } else if (kind === 2) { B.lathe([[r * 1.35, 0], [r * .08, r * 2.3], [0, r * 2.3]], 4, zone(Z.BAND, 30 + k % 5), { c: top, X: norm(add(T, N)), Y: UP, tu: 8, tv: 7 }); put('ball', add(top, [0, r * 2.35, 0]), T, UP, N, .035 * s); } else if (kind === 3) put('turret', top, T, UP, N, r * .55, { seed: sd + 1 }); else if (kind === 4) B.turn(u => [r * Math.cos(u * 1.55) * (1 + .34 * Math.sin(u * 3.1)), r * 2.0 * u], 8, 16, zone(Z.BAND, 36 + k % 5), { c: top, tu: 8, tv: 4 }); else { who(R.pick(['stand', 'point', 'sit']), top, N, { idle: 1 }); put(R.pick(ODDITIES), at(w * .55, h + .03, 0), T, UP, N, .075 * s); }
}
function sector(kit, k) {
  const q = kit(930 + k), { R, B, put, who, pet } = q, n = SMALL ? 10 : 16, wind = (x, y, a) => curl(x, y, a), O = (m, i) => zone(m, i);
  const strip = (x0, y0, x1, y1, z, along, nn) => B.grid(n, 1, (u, v) => { const a = u * PHI, t = v < .5 ? 0 : 1; return { p: wind(mix(x0, x1, t), mix(y0, y1, t), a), n: nn(a), uv: [u * along, t] }; }, z), up = () => UP;
  strip(.30, 0, -.30, 0, O(Z.ORN, 1), 7, up); strip(.52, 0, .30, 0, O(Z.BAND, 2), 16, up); strip(-.30, 0, -.52, 0, O(Z.BAND, 2), 16, up); strip(-.52, .012, -1.30, .012, O(Z.ORN, 3), 5, up);
  /* the wall below the street, down to the next turn, and what is on it */
  const deep = Y0 * (1 - TURN) + .05; strip(.56, -deep, .56, .03, O(Z.ORN, 4), 4, inw); strip(.575, -.13, .575, -.03, O(Z.BAND, 5), 22, inw); strip(.60, .03, .50, .03, O(Z.METAL, 6), 1, up);
  const line = (x, y, r, z) => B.tube(Array.from({ length: n + 1 }, (_, i) => wind(x, y, i / n * PHI)), r, 5, z, { tu: 1 }); line(.565, .03, .018, O(Z.METAL, 6)); line(.57, -.15, .016, O(Z.METAL, 6)); line(-.53, .01, .014, O(Z.METAL, 6)); line(.545, .15, .008, O(Z.METAL, 6));
  for (let i = 0; i < 24; i++) { const a = (i + .5) / 24 * PHI; put('rodm', wind(.545, .09, a), tan(a), UP, inw(a), [.006, .062, .006]); if (i % 6 === 0) { put('ball', wind(.545, .175, a), X, UP, ZZ, .030); } }
  for (let i = 0; i < 6; i++) { const a = (i + .5) / 6 * PHI, s = shrink(a), T = tan(a), N = inw(a); if ((i + k) % 3 === 0) put(k % 2 ? 'port' : 'medal', wind(.565, -.58, a), T, N, mul(UP, -1), .24 * s, { tile: 1 }); else if ((i + k) % 3 === 1) { dark(B, wind(.55, -.98, a), N, .15 * s, .50 * s, zone(Z.DARK, 70 + i)); if (R.ok(.6)) who('stand', wind(.62, -1.0, a), N, { idle: 1 }); put('cube', wind(.66, -1.02, a), T, UP, N, [.19 * s, .02, .10 * s], { tile: 1 }); } else put('eyeball', wind(.52, -.55, a), T, N, UP, .13 * s, { tile: 1 }); }
  /* houses along the outer side, and in one sector of two a stair that climbs the wall to the turn above */
  const N = 6, w = ARC / N / 2, stair = k % 2 === 0; for (let i = 0; i < N; i++) { const a = (i + .5) / N * PHI; if (stair && i > 1 && i < 5) { if (i === 3) { put('sun', wind(-1.0, .5, a), tan(a), inw(a), mul(UP, -1), .20, { tile: 1 }); } continue; } house(q, a, -.84, w * R.f(.80, .92), k * 6 + i); }
  if (stair) { const high = Y0 * (1 / TURN - 1), m = Math.round(high / .056), a0 = PHI * .315, da = .066 / (R0 + .9), P = []; for (let i = 0; i < m; i++) { const a = a0 + i * da, y = (i + 1) * .056; if (a > PHI * .86) break; const s = shrink(a), p = wind(-.86, y, a); put('cube', add(p, [0, -.028 * s, 0]), tan(a), UP, inw(a), [.036, .028, .17 * s], { seed: 90 + i % 3, tile: 1 }); if (i % 3 === 0) { put('rodm', wind(-.70, y + .06, a), tan(a), UP, inw(a), [.005, .065, .005]); if (i % 9 === 0) { const b = wind(-.86, y / 2 - .03, a); put('column', wind(-.72, 0, a), tan(a), UP, inw(a), [.030, (y - .05) * s / 3.96, .030], { tile: 1 }); } } P.push(add(p, [0, .002, 0])); }
    B.tube(P.filter((_, i) => i % 3 === 0).map(p => add(p, add(mul(inw(PHI / 2), .16), [0, .125, 0]))), .009, 5, zone(Z.METAL, 6), { tu: 1 }); for (let i = 5; i < P.length - 2; i += 7) who('stand', P[i], tan(a0 + i * da), { path: P, at: i, dir: i % 2 ? 1 : -1 }); }
  /* lamps, and people everywhere */
  for (let i = 0; i < 3; i++) { const a = (i + .3) / 3 * PHI; put('rodm', wind(-.44, .22, a), X, UP, ZZ, [.010, .22, .010]); put('ball', wind(-.44, .47, a), X, UP, ZZ, .045, { house: 3 }); }
  const path = off => { const P = []; for (let a = .02; a < PHI - .02; a += RUN / R0 / shrink(a)) P.push(wind(off, .002, a)); return P; }, A = path(.17), C = path(-.17), crowd = SMALL ? 6 : 12; for (let i = 0; i < crowd; i++) { const P = i % 2 ? A : C, at = Math.min(P.length - 2, Math.floor((i + R()) / crowd * P.length)), d = R.ok(.5) ? 1 : -1; who('stand', P[at], tan(PHI / 2), { path: P, at, dir: d }); } { const M = path(0), at = Math.floor(M.length * .4); pet(R.pick(WALKERS), M[at], tan(.3), { path: M, at, dir: 1 }, null, 1); }
  for (let i = 0; i < 5; i++) { const a = R.f(.05, .95) * PHI; who(R.pick(['point', 'stand']), wind(.42, .002, a), inw(a), { idle: 1 }); } return q.done(true, true);
}
/* a whole turn at once, for the smallest ones in the middle: streets, walls and plain houses */
function round(kit) {
  const q = kit(950), { R, B } = q, n = 64, strip = (x0, y0, x1, y1, z, along, nn) => B.grid(n, 1, (u, v) => { const a = u * TAU, t = v < .5 ? 0 : 1; return { p: curl(mix(x0, x1, t), mix(y0, y1, t), a), n: nn(a), uv: [u * along, t] }; }, z), up = () => UP, deep = Y0 * (1 - TURN) + .05;
  strip(.30, 0, -.30, 0, zone(Z.ORN, 1), 56, up); strip(.52, 0, .30, 0, zone(Z.BAND, 2), 128, up); strip(-.30, 0, -.52, 0, zone(Z.BAND, 2), 128, up); strip(-.52, .012, -1.30, .012, zone(Z.ORN, 3), 40, up); strip(.56, -deep, .56, .03, zone(Z.ORN, 4), 32, inw); strip(.60, .03, .50, .03, zone(Z.METAL, 6), 1, up);
  for (let i = 0; i < 44; i++) { const a = (i + .5) / 44 * TAU, s = shrink(a), h = R.f(.55, 1.15), T = tan(a), N = inw(a), c = curl(-.84, h / 2, a); B.box(c, mul(T, .30 * s), mul(UP, h / 2 * s), mul(N, .27 * s), zone(Z.ORN, 40 + i % 9)); if (i % 3) B.lathe([[.36 * s, 0], [.02, .62 * s]], 4, zone(Z.BAND, 30 + i % 5), { c: add(c, mul(UP, h / 2 * s)), X: norm(add(T, N)), Y: UP, tu: 8, tv: 4 }); }
  return q.done(true);
}
function lamp(kit) { const q = kit(951); q.put('ball', [0, 0, 0], X, UP, ZZ, 1, { house: 3 }); return q.done(true); }
const NEAR = SMALL ? 14 : 24;
export class Whirl {
  constructor(hash) { this.hash = hash; }
  parts(kit) { return { sec: [0, 1, 2, 3].map(k => sector(kit, k)), turn: [round(kit)], lamp: [lamp(kit)] }; }
  scene(o) {
    const { seed, at, eye, sea, t } = o, g = gather(o, 4), k0 = Math.floor(at[2] / ARC), th = at[2] / R0 - k0 * PHI, off = [R0 - at[0], -Y0, 0], tone = seed % 90 + 5, first = o.lean ? -9 : -13;
    const place = (W, j, mid, r, more) => { const al = PHI * j - th, s = Math.exp(-B0 * al), A = [inw(al), UP, tan(al)], c = add(off, mul(add(add(mul(A[0], mid[0]), mul(UP, mid[1])), mul(A[2], mid[2])), s)); g.put(W, seat(A, off, s), c, r * s, { scale: s, tint: tone, inv: unseat(A, off, s), ...more }); }, m1 = curl(-.2, .2, PHI / 2);
    for (let j = first; j < NEAR; j++) { const i = k0 + j; place(this.W.sec[((i % 4) + 4) % 4], j, m1, 2.9); }
    for (let m = 0; m < 9; m++) place(this.W.turn[0], NEAR + m * PARTS, [0, Y0 * .85, 0], R0 * 1.35, { sun: false });
    { const s = .26; g.put(this.W.lamp[0], seat([X, UP, ZZ], add(off, [0, .10, 0]), s), off, s, { scale: s, tint: tone, sun: false }); }
    if (sea) for (let j = 0; j < 3; j++) sea.jelly((W, M, q, r, s, tint) => { const a = j * 2.1 + t * .03, c = [off[0] - Math.cos(a) * 3, 1.1 + j * .5, Math.sin(a) * 3]; M[12] += c[0]; M[13] += c[1]; M[14] += c[2]; g.put(W, M, add(q, c), r, { scale: s, tint }); }, [0, 0, 0], .30, t, j + 2);
    return { items: g.list(), bend: [0, 0], at: [at[0], at[2]], near: .03, far: 60, fog: [11, 34, .92, 0], glow: [off[0], off[1] + .4, 0, 7.5, .62], shadow: [clamp(off[0] * .25, -1, 1.4), 0, 0, 5.6] };
  }
  /* how high the ground is this far toward the middle: the streets of the inner turns lie lower, those of the outer ones higher */
  ground(x) { const r = Math.max(.04, (R0 - x) / R0), w = Math.log(r) / Math.log(TURN), m = Math.ceil(w - .36), s = TURN ** m; return [Y0 * (s - 1), s, (R0 - r * R0 / s)]; }
  clear(seed, p) { const [h, s, x] = this.ground(p[0]), free = p[1] - h - (x < -.50 ? 1.7 * s * smooth(-.50, -.62, x) : 0); return Math.max(p[1] < .7 ? .54 - Math.abs(p[0]) : -1, free * .8); }
  floor() { return 0; } get low() { return -3.4; } top() { return 6.5; } pace() { return 1; } get eye() { return .19; }
  mode(T, how) { if (how === 'walk') { T.p[0] = clamp(T.p[0], -.38, .38); } }
  /* along the street with the middle at one's side, then out over it, and back to the street */
  tour(s, seed) {
    const e = x => x * x * (3 - 2 * x), k = e(.5 - .5 * Math.cos(s * TAU / 74 + 1.75 + seed % 5 * .1)), x = mix(-.02, 3.5, k), y = mix(.74, 2.5, k) + .10 * Math.sin(s * .31), z = s, c = norm([R0 - x, -Y0 - y + 1.1, .9 - k * .3]), f = norm([.62, -.24, 1.25]), d = norm(add(mul(f, 1 - mix(.12, 1, k)), mul(c, mix(.12, 1, k))));
    return { p: [x, y, z], yaw: Math.atan2(d[0], d[2]), pitch: Math.asin(d[1]), bank: -.07 * (1 - k), pace: 1 };
  }
}

/* ── the crystal vortex ── */
const CL = 7.2, ROWS = 8, SIDES = 14, MID = 1.25;
export class Crystal extends Way {
  get L() { return CL; } get climb() { return 3.0; } get tall() { return 6; } get wide() { return 7.2; } get near() { return [2, 4]; } get fog() { return [9, 25, .96, 0]; } get sway() { return .16; } get ahead() { return 1.9; }
  road(z) { return .55 * Math.sin(z / CL * TAU); }
  parts(kit) { return { base: [0, 1, 2].map(k => Object.assign(this.piece(kit, k), { tone: 700 })) }; }
  /* the corners of the folds. Every second one stands inward, and each row is turned by one of them */
  corner(i, j, k) { const h = (a, b, c) => { const v = Math.sin((((a % ROWS) + ROWS) % ROWS) * 12.9898 + (((b % SIDES) + SIDES) % SIDES) * 78.233 + c * 37.7) * 43758.5453; return v - Math.floor(v); }, z = i / ROWS * CL, odd = (((i + j) % 2) + 2) % 2, jj = i === ROWS ? j + ROWS / 2 : j, a = (j + i * .5) / SIDES * TAU, edge = i % ROWS === 0, r = odd ? 1.72 + .34 * h(i, jj, edge ? 0 : k + 1) : 2.75 + .45 * h(i, jj, edge ? 0 : k + 1); return [this.road(z) + Math.cos(a) * r, this.level(z) + MID + Math.sin(a) * r, z + (edge ? 0 : (h(i, j, k + 9) - .5) * .30)]; }
  piece(kit, k) {
    const q = kit(960 + k), { R, B, put, who, pet } = q, W = this, mid = z => [W.road(z), W.level(z) + MID, z];
    const plate = (a, b, c, id) => { const m = mul(add(add(a, b), c), 1 / 3); let n = norm(cross(add(b, mul(a, -1)), add(c, mul(a, -1)))); const to = add(mid(m[2]), mul(m, -1)); if (n[0] * to[0] + n[1] * to[1] + n[2] * to[2] < 0) { n = mul(n, -1); [b, c] = [c, b]; } const z = zone([Z.ORN, Z.ORN, Z.BAND, Z.ORN, Z.PLAIN][id % 5], 20 + id % 11), u = norm(add(b, mul(a, -1))), v = cross(n, u), uv = p => { const d = add(p, mul(a, -1)); return [(d[0] * u[0] + d[1] * u[1] + d[2] * u[2]) * 1.6, (d[0] * v[0] + d[1] * v[1] + d[2] * v[2]) * 1.6]; }; const o = [a, b, c].map(p => B.vert(p, n, ...uv(p), z)); B.tri(...o); return { m, n }; }, faces = [];
    /* the rows are joined so that a whole length fits onto the next: the turn over one length is a whole number of corners */
    for (let i = 0; i < ROWS; i++) for (let j = 0; j < SIDES; j++) { const a = W.corner(i, j, k), b = W.corner(i, j + 1, k), c = W.corner(i + 1, j, k), d = W.corner(i + 1, j + 1, k); faces.push(plate(a, b, c, i * 3 + j * 5 + k), plate(b, d, c, i * 7 + j * 2 + k + 1)); }
    const gold = zone(Z.METAL, 50); for (let j = 0; j < SIDES; j++) { B.tube(Array.from({ length: ROWS + 1 }, (_, i) => W.corner(i, j, k)), .017, 5, gold, { tu: 1 }); for (let i = 0; i < ROWS; i++) { const a = W.corner(i, j, k), b = W.corner(i, j + 1, k); B.tube([a, b], .012, 4, gold, { tu: 1 }); if ((i + j) % 2) put('ball', a, X, UP, ZZ, .055, { seed: 60 + j % 3 }); } }
    /* a town on the folds: houses like cut stones, their roofs all toward the middle, with windows, ledges and people */
    faces.forEach(({ m, n }, i) => { const low = m[1] < W.level(m[2]) + .25 && Math.abs(m[0] - W.road(m[2])) < 1.0; if (low) return; const pick = R(); const T = norm(cross(Math.abs(n[1]) > .9 ? X : UP, n)), V = cross(n, T), many = pick < .50 ? 3 : pick < .74 ? 1 : 0;
      for (let h = 0; h < many; h++) { const w = many > 1 ? R.f(.09, .16) : R.f(.18, .26), tall = w * R.f(1.8, 3.8), c = add(m, add(mul(T, many > 1 ? (h - 1) * .30 : 0), mul(V, many > 1 ? R.f(-.16, .16) : 0))), sides = R.pick([4, 4, 6, 5]), z = zone(R.ok(.6) ? Z.ORN : Z.BAND, 70 + R.i(0, 9)); B.lathe([[w, -.12], [w, tall * .62]], sides, z, { c, X: T, Y: n, tu: sides, tv: 1.6 / w * .3 }); B.lathe([[w, tall * .62], [w * 1.12, tall * .62], [w * 1.12, tall * .66]], sides, gold, { c, X: T, Y: n, tu: 4 }); B.lathe([[w * 1.12, tall * .66], [.0, tall * 1.25]], sides, zone(Z.BAND, 82 + h + i % 5), { c, X: T, Y: n, tu: sides * 2, tv: 3 });
        for (let e = 0; e < sides; e++) { const a = (e + .5) / sides * TAU, d = add(mul(T, Math.cos(a)), mul(cross(T, n), Math.sin(a))), rr = w * Math.cos(Math.PI / sides); if (e % 2 === h % 2) put('port', add(add(c, mul(d, rr - .002)), mul(n, tall * .36)), n, d, cross(n, d), w * .30, { tile: 1 }); } }
      if (!many) { if (pick < .84) put(R.pick(['medal', 'sun', 'port']), add(m, mul(n, .01)), T, n, V, R.f(.16, .26), { tile: 1 }); else if (pick < .91) { put('port', add(m, mul(n, .01)), T, n, V, .20, { tile: 1 }); put('eyeball', add(m, mul(n, .02)), T, n, V, .12, { tile: 1 }); } else if (n[1] > .55) who(R.pick(['stand', 'point', 'sit']), m, [0, 0, -1], { idle: 1 }); } });
    /* the stairway in */
    const N = Math.round(CL / RUN), hw = .46, side = z => norm([1, 0, -W.slope(z)]), P = [], Q = []; for (let i = 0; i < N; i++) { const z = (i + .5) / N * CL, s = side(z), T = norm([W.slope(z), 0, 1]), y = W.level(z), p = [W.road(z), y, z]; put('cube', add(p, [0, -.045, 0]), s, UP, T, [hw, .045, CL / N * .56], { seed: 30 + i % 4, tile: 1 }); P.push(mad(p, s, .22)); Q.push(mad(p, s, -.22)); if (i % 4 === 0) for (const e of [1, -1]) { put('rodm', add(mad(p, s, e * hw), [0, .07, 0]), s, UP, T, [.007, .085, .007]); if (i % 20 === 0) put('ball', add(mad(p, s, e * hw), [0, .19, 0]), X, UP, ZZ, .040, { house: 3 }); } }
    for (const e of [1, -1]) { const L = h => Array.from({ length: 41 }, (_, i) => { const z = i / 40 * CL; return add(mad([W.road(z), W.level(z), z], side(z), e * hw), [0, h, 0]); }); B.tube(L(.155), .012, 6, gold, { tu: 1 }); B.strap(L(-.07), Array(41).fill(UP), Array.from({ length: 41 }, (_, i) => side(i / 40 * CL)), .035, .075, [gold, zone(Z.BAND, 90), gold, gold], { open: true }); }
    const n = SMALL ? 6 : 11; for (let i = 0; i < n; i++) { const L = i % 2 ? P : Q, at = Math.min(L.length - 2, Math.floor((i + R()) / n * L.length)), d = R.ok(.7) ? 1 : -1; who('stand', L[at], [0, 0, d], { path: L, at, dir: d }); } { const M = P.map((p, i) => mul(add(p, Q[i]), .5)), at = 30 + k * 12; pet(R.pick(WALKERS), M[at], ZZ, { path: M, at, dir: 1 }, null, 1); }
    return q.done(true, true);
  }
  lit(at, y, t) { const z = at[2] + 15; return [this.road(z) - at[0], this.level(z) + MID, 15, 9.5, .72]; }
  clear(seed, p) { const x = p[0] - this.road(p[2]), y = p[1] - this.level(p[2]) - MID; return p[1] - this.level(p[2]) < .55 ? Math.min(hwalk - Math.abs(x), 1.6 - Math.hypot(x, y)) : 1.55 - Math.hypot(x, y); }
  get low() { return -1e6; } top() { return 1e6; } high(s, seed) { return .78 + .30 * Math.sin(s * .17 + seed); } tip() { return .05; }
}
const hwalk = .52;
