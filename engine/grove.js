/* grove.js — a cathedral that is a forest: pillars that twist as they rise, part into branches at a knot, and hold up a roof of stars.
   Light comes through colored glass on both sides, cool on one and warm on the other, and lies on the stone and on the floor.
   One length of it fits onto itself, in two versions. The finishes are those of mosaic.js. */
import { add, sub, mul, cross, dot, mix, norm, smooth } from './vec.js?v=2.56.0';
import { WALKERS } from './critters.js?v=2.56.0';
import { UP, X, ZZ, TAU } from './place.js?v=2.56.0';
import { Way, SMALL, turned, lane, steps } from './ways.js?v=2.56.0';
import { skin, pane, N, BARK, GLASS, GLOW, STAR, POOLS, LIME, DUSK, IRON, GOLD, MIX, FIRE, SEA, WHITE } from './mosaic.js?v=2.56.0';

const LONG = 8, IN = 1.32, OUT = 2.95, WALL = 4.15, HIGH = 4.35, SIDE = 3.45;
/* the roof is high over the way and lower at the sides */
const roof = d => HIGH - (HIGH - SIDE) * smooth(1.75, 2.35, Math.abs(d));
export class Grove extends Way {
  get L() { return LONG; } get tall() { return 5; } get wide() { return 7; } get near() { return [2, 3]; } get fog() { return [9, 25, .95, 0]; } get sway() { return .22; } get ahead() { return 2.2; } get shade() { return 6; }
  road(z) { return .16 * Math.sin(z / LONG * TAU); }
  parts(kit) { return { base: [0, 1].map(k => this.piece(kit, k)) }; }
  piece(kit, k) {
    const q = kit(1520 + k), { R, B: b, put, who, pet } = q, W = this;
    /* a pillar: two stars that turn against each other, so that its edges cross and it ends almost round. n: how many points */
    const pillar = (x, z, r, n, top) => {
      const knot = top * .60, f = (u, v) => { const a = v * TAU, t = u * Math.PI / n * 1.5, e = Math.max(Math.abs(Math.cos(n / 2 * (a + t))), Math.abs(Math.cos(n / 2 * (a - t)))) ** 1.0 * 1.2 - .2, base = 1 + .55 * (1 - u) ** 9 + .22 * smooth(.88, 1, u), q = r * (1 - .16 * u) * base * (.66 + .42 * e); return [x + Math.cos(a) * q, knot * u, z + Math.sin(a) * q]; };
      skin(b, N(34), n * (SMALL ? 6 : 10), f, BARK, null, p => [p[0] - x, 0, p[2] - z]); b.lathe([[r * 1.75, 0], [r * 1.75, .045], [r * 1.5, .06]], N(n * 4), k ? MIX : SEA, { c: [x, 0, z] });
      /* the knot, with lights in it */
      const c = [x, knot + r * .55, z], o = b.mark(); b.sphere([0, 0, 0], 1, N(14), N(24), BARK); b.warp(o, (p, m) => { const a = Math.atan2(p[2], p[0]), e = 1 + .08 * Math.cos(a * 4); return [add(c, [p[0] * r * 1.28 * e, p[1] * r * 1.45, p[2] * r * 1.28 * e]), norm([m[0], m[1] * .85, m[2]])]; }); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU, d = [Math.cos(a), 0, Math.sin(a)]; pane(b, add(c, mul(d, r * 1.385)), cross(UP, d), UP, r * .40, r * .68, GLOW, GOLD, r * .10, 2, 16); }
      /* branches, and twigs at the ends of them */
      const m = r > .15 ? 6 : 5, y1 = top - .16; for (let i = 0; i < m; i++) { const a = (i + .5 * (k & 1)) / m * TAU + .2, d = [Math.cos(a), 0, Math.sin(a)], g = r > .15 ? .82 : .62, p0 = add(c, mul(d, r * .65)), p1 = add([x, mix(c[1], y1, .42), z], mul(d, g * .42)), p2 = add([x, mix(c[1], y1, .72), z], mul(d, g * .74)); b.tube([p0, mul(add(p0, p1), .5), p1, mul(add(p1, p2), .5), p2], u => r * (.50 - .17 * u) * (1 + .4 * smooth(.8, 1, u) * .5), N(9), BARK, { tu: 1 }); b.sphere(p2, r * .40, N(7), N(9), BARK); for (let j = -1; j < 2; j++) { const e = a + j * .52, t = add([x, y1 + .10, z], mul([Math.cos(e), 0, Math.sin(e)], g * (j ? 1.12 : 1.28))); b.tube([p2, add(mul(add(p2, t), .5), [0, .05, 0]), t], u => r * (.30 - .10 * u + .16 * smooth(.7, 1, u)), N(7), BARK, { tu: 1 }); } }
    };
    for (let i = 0; i < 4; i++) for (const s of [1, -1]) { const z = 1 + i * 2; pillar(s * IN, z, i % 2 ? .165 : .19, i % 2 ? 6 : 8, HIGH); pillar(s * OUT, z, .125, i % 2 ? 8 : 6, SIDE); }
    /* the roof: a sheet of gold and stone, and in front of it stars: funnels with folds, round an opening full of light */
    skin(b, N(20), 44, (u, v) => { const d = mix(-WALL - .1, WALL + .1, v); return [d, roof(d) + .02, u * LONG]; }, DUSK, (u, v) => [0, .30], () => [0, -1, 0]);
    const star = (x, z, r, n) => { const y = roof(x) - .30, m = n * 2, at = (u, v) => { const j = Math.round(v * m), a = v * TAU, out = j % 2, e = r * mix(.17, out ? .80 : 1, u); return [x + Math.cos(a) * e, y + .30 * (1 - u) ** 1.7 + (out ? .055 : 0) * u, z + Math.sin(a) * e]; }; for (let j = 0; j < m; j++) { const o = b.n; for (let i = 0; i <= 4; i++) for (const w of [j, j + 1]) { const u = i / 4, p = at(u, w / m), e = sub(at(u, (j + 1) / m), at(u, j / m)), g = sub(at(Math.min(1, u + .05), (j + .5) / m), at(Math.max(0, u - .05), (j + .5) / m)); let nn = norm(cross(e, g)); if (nn[1] > 0) nn = mul(nn, -1); b.vert(p, nn, j + .5, u, STAR); } for (let i = 0; i < 4; i++) { const c = o + i * 2; b.tri(c, c + 1, c + 2); b.tri(c + 1, c + 3, c + 2); } } const o = b.vert([x, y + .29, z], [0, -1, 0], 0, 0, GLOW); for (let j = 0; j <= m; j++) { const a = j / m * TAU; b.vert([x + Math.cos(a) * r * .18, y + .285, z + Math.sin(a) * r * .18], [0, -1, 0], 0, 0, GLOW); } for (let j = 0; j < m; j++) b.tri(o, o + 1 + j, o + 2 + j); };
    for (let i = 0; i < 8; i++) { const z = i + .5; star(0, z, i % 2 ? .54 : .66, SMALL ? 12 : 18); for (const s of [1, -1]) { star(s * 1.02, i + (i ? 0 : 0) + .02 + .48 * ((i + 1) % 2), .40, SMALL ? 9 : 14); star(s * 2.55, z, .42, SMALL ? 9 : 14); star(s * 3.42, i + .5, .40, SMALL ? 9 : 12); } }
    /* the walls, and what lets in the light */
    for (const s of [1, -1]) {
      skin(b, N(20), 8, (u, v) => [s * WALL, mix(-.02, SIDE + .1, v), u * LONG], BARK, null, () => [-s, 0, 0]); const x = s * (WALL - .035), ax = [0, 0, -s], win = (y, z, w, h, e = 3) => pane(b, [x, y, z], ax, UP, w, h, GLASS, BARK, .032, e, N(e === 2 ? 26 : 34));
      for (let i = 0; i < 4; i++) { const z = 2 * i; for (const d of [.62, 1.38]) { win(1.0, z + d, .325, .72, 2.6); win(2.70, z + d, .325, .52, 2.6); } win(1.95, z + 1, .24, .24, 2); for (const d of [.50, 1.5]) win(1.95, z + d, .19, .17, 2); win(3.22, z + 1, .12, .12, 2); win(1.05, z + 1, .035, .5, 2.4); win(2.62, z + 1, .035, .3, 2.4);
        /* a thin tree of stone between the windows of one bay and the next */
        for (const [dz, l] of [[0, 0]]) { const p = [s * (WALL - .10), 0, z + .02]; b.tube([p, add(p, [0, 1.0, 0]), add(p, [0, 2.1, 0])], u => .085 - .025 * u, 8, BARK, { tu: 1 }); for (const w of [1, -1]) if (!(z === 0 && w < 0)) b.tube([add(p, [0, 2.05, 0]), add(p, [0, 2.6, w * .16]), add(p, [-s * .15, SIDE - .02, w * .42])], u => .058 - .02 * u, 7, BARK, { tu: 1 }); }
      }
      /* stairs that wind up round a post, with somebody on them */
      { const z = k ? 6 : 2, c = [s * 3.62, 0, z], n = 44, rise = .068, r1 = .40; b.lathe([[.05, 0], [.05, n * rise + .2]], 9, BARK, { c }); b.sphere(add(c, [0, n * rise + .25, 0]), .08, 7, 10, GOLD); const rail = []; for (let i = 0; i < n; i++) { const a = i * .30 + s, d = [Math.cos(a), 0, Math.sin(a)], t = cross(UP, d), y = i * rise; b.box(add(c, add(mul(d, r1 * .55), [0, y + .02, 0])), mul(d, r1 * .47), [0, .020, 0], mul(t, .075), LIME); const e = add(c, add(mul(d, r1), [0, y + .04, 0])); if (i % 3 === 0) b.tube([e, add(e, [0, .15, 0])], .006, 5, IRON, { tu: 1 }); rail.push(add(e, [0, .155, 0])); } b.tube(rail, .014, 6, GOLD, { tu: 1 }); for (const i of [7, 19, 33]) { const a = i * .30 + s, d = [Math.cos(a), 0, Math.sin(a)]; who('stand', add(c, add(mul(d, r1 * .62), [0, i * rise + .042, 0])), mul(cross(UP, d), i % 2 ? 1 : -1), { idle: 1 }); } }
    }
    /* lamps in the stone between the windows */
    for (const s of [1, -1]) for (let i = 0; i < 4; i++) { const z = 2 * i + 1; put('medal', [s * (WALL - .06), .22, z], ZZ, [-s, 0, 0], UP, .11, { tile: 1 }); }
    /* the floor, with the colors of the windows on it, and a band of tile */
    skin(b, N(36), 24, (u, v) => [mix(-WALL - .05, WALL + .05, v), 0, u * LONG], POOLS, (u, v) => [u * 32, v * 33], () => UP); for (const s of [1, -1]) b.grid(N(40), 1, (u, v) => { const p = lane(W, u * LONG, s * (v ? .52 : .60), .003); return { p, n: UP, uv: [0, 0] }; }, s > 0 ? FIRE : SEA);
    /* a crown of lamps that hangs over the way */
    { const c = [W.road(k ? 6 : 2), 3.02, k ? 6 : 2]; b.tube(Array.from({ length: N(44) }, (_, i) => { const a = i / N(44) * TAU; return add(c, [Math.cos(a) * .46, .03 * Math.sin(a * 7), Math.sin(a) * .46]); }), .022, 7, GOLD, { tu: 1, closed: true }); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU, p = add(c, [Math.cos(a) * .46, -.10, Math.sin(a) * .46]); b.tube([add(p, [0, .10, 0]), add(c, [Math.cos(a) * .06, .95, Math.sin(a) * .06])], .005, 4, IRON, { tu: 1 }); put('lantern', p, X, UP, ZZ, .062, { house: 3 }); } }
    /* benches, people and animals */
    for (let i = 0; i < 8; i++) { const s = i % 2 ? 1 : -1, z = i + .5 + (i % 2) * .0; const x = s * 2.12; b.box([x, .055, z], [.34, 0, 0], [0, .012, 0], [0, 0, .07], LIME, .004); for (const w of [1, -1]) b.box([x + w * .28, .02, z], [.02, 0, 0], [0, .025, 0], [0, 0, .06], LIME); if (i % 3 !== 1) who('sit', [x + R.f(-.2, .2), .068, z + (i % 4 < 2 ? .06 : -.06)], [0, 0, i % 4 < 2 ? 1 : -1]); }
    const A = steps(W, .25, LONG - .25, .26, .004), E = steps(W, .25, LONG - .25, -.26, .004), m = SMALL ? 6 : 10; for (let i = 0; i < m; i++) { const Q = i % 2 ? A : E, a = Math.min(Q.length - 2, Math.floor((i + R()) / m * Q.length)), d = R.ok(.5) ? 1 : -1; who('stand', Q[a], [0, 0, d], { path: Q, at: a, dir: d }); } for (let i = 0; i < 4; i++) { const s = i % 2 ? 1 : -1; who(R.pick(['point', 'stand']), [s * 3.15, 0, 2 * i + (i % 2 ? .3 : 1.6)], [s, 0, 0], { idle: 1 }); } { const Q = steps(W, .1, LONG - .1, .82, .002), a = Math.floor(.6 * Q.length); pet(R.pick(WALKERS), Q[a], ZZ, { path: Q, at: a, dir: 1 }, null, 1); }
    return q.done(true, true);
  }
  lit(at) { return [this.road(at[2] + 20) - at[0], 2.0, 20, 8, .24]; }
  clear(seed, p) {
    const x = Math.abs(p[0]), z = p[2], near = v => Math.abs(((z - v) / 2 + 100.5) % 1 - .5) * 2, y = p[1]; let c = Math.min(WALL - .22 - x, roof(p[0]) - .52 - y);
    /* the pillars grow wide at the top */ const dz = near(1), wide = y => .27 + .75 * smooth(2.55, 3.6, y); c = Math.min(c, Math.hypot(x - IN, dz) - wide(y), Math.hypot(x - OUT, dz) - (.21 + .55 * smooth(2.0, 2.9, y)));
    const k = this.which(seed, Math.floor(z / LONG)), w = ((z % LONG) + LONG) % LONG, v = k ? 6 : 2; c = Math.min(c, Math.hypot(x - 3.62, w - v) - .48, Math.max(Math.hypot(p[0] - this.road(v), w - v) - .58, 2.75 - y)); return c;
  }
  which(seed, j) { const n = 2; return (j % n + n + Math.floor(this.hash(seed + 2, 1, 1) * n)) % n; }
  floor() { return 0; } top() { return HIGH; } mode() {}
  high(s, seed) { return 1.05 + .42 * Math.sin(s * .16 + seed); } tip(s, h) { return .14 - .05 * (h - 1); }
}
