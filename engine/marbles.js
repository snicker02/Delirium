/* marbles.js — the marble run: half a pipe, wide enough to ride in, that winds downhill for ever. Marbles come down it, some
   of them mirrors and some of glass, and swing up its sides in the bends. On the left a second chute goes down in loops round
   its pillars, on the right a third one zigzags, and a fourth crosses overhead. People watch from the edge and from stands.
   How the marbles move is in rolling.js. */
import { add, mul, cross, norm, clamp, mix, smooth } from './vec.js?v=2.43.0';
import { Z, zone } from './build.js?v=2.43.0';
import { RUN } from './accrete.js?v=2.43.0';
import { ODDITIES, WALKERS } from './critters.js?v=2.43.0';
import { UP, X, ZZ, TAU } from './place.js?v=2.43.0';
import { Way, SMALL, ring, turned, towers } from './ways.js?v=2.43.0';
const ML = 9, DOWN = -2.6, PIPE = .62, THICK = .045, WALK = [.70, .98], TALL = [6.1, 6.6, 4.4, 4.5, 5.6];
export class Marbles extends Way {
  get L() { return ML; } get climb() { return DOWN; } get tall() { return 10; } get wide() { return 9.5; } get near() { return [2, 3]; } get fog() { return [10, 24, 1, 0]; } get sway() { return .06; } get ahead() { return 1.8; }
  road(z) { const a = z / ML * TAU; return .95 * Math.sin(a) + .30 * Math.sin(a * 2 + 1); }
  /* the hill below: a valley under the run, with sides that climb */
  land(x, z) { const d = x - this.road(z), e = Math.max(0, Math.abs(d) - 1.6); return this.level(z) - 2.1 + e * e * .16 / (1 + e * .05) + .10 * Math.sin(z / ML * TAU * 3 + d * 1.7) * Math.min(1, e); }
  /* a spot off the middle of the run, square to it */
  spot(z, off, lift) { const s = this.slope(z), k = 1 / Math.hypot(1, s); return [this.road(z) + off * k, this.level(z) + lift, z - off * k * s]; }
  /* the other chutes: u from 0 to 1 along one length */
  chutes() {
    const at = (x, dy, z) => [this.road(z) + x, this.level(z) + dy, z], N = 3;
    return [
      { r: .19, C: u => { const a = u * N * TAU, z = u * ML + 1.02 * Math.sin(a), x = -3.35 - 1.02 * Math.cos(a); return [x + .5 * this.road(u * ML), DOWN * u + .55, z]; } },
      { r: .17, C: u => { const a = u * TAU * 2; return at(2.35 + .72 * Math.sin(a), .10 + .10 * Math.cos(a * 2), u * ML); } },
      { r: .15, C: u => { const a = u * TAU; return at(2.2 * Math.cos(a), 2.55 + .22 * Math.sin(a * 2), u * ML); } }
    ].map(c => { const T = u => norm(add(c.C(u + 1e-3), mul(c.C(u - 1e-3), -1))); let long = 0; for (let i = 0; i < 300; i++) long += Math.hypot(...add(c.C((i + 1) / 300), mul(c.C(i / 300), -1))); const lean = u => { const a = T(u - .006), b = T(u + .006); return Math.atan((a[2] * b[0] - a[0] * b[2]) / (.012 * long) * .42); }; return { ...c, T, long, lean }; });
  }
  extra() { return towers(); }
  parts(kit) { this.ch = this.chutes(); return { base: [0, 1, 2].map(k => Object.assign(this.piece(kit, k), { tone: 700, runs: this.runs() })) }; }
  runs() {
    /* the pull to the outside of a bend: how far up the side a marble goes */
    const W = this, long = Math.hypot(ML, DOWN), bend = z => (W.slope(z + .25) - W.slope(z - .25)) / .5, big = [[.02, .20, 0], [.155, .11, 1], [.235, .14, 0], [.31, .09, 1], [.40, .245, 0], [.545, .12, 0], [.62, .15, 1], [.70, .10, 0], [.80, .17, 0], [.90, .12, 1]];
    const main = { speed: .155, long, at: (u, b) => { const z = u * ML, q = clamp(-bend(z - .35) * .62 + b.A * Math.sin(u * TAU * b.m + b.h), -1.15, 1.15), R = PIPE - b.r, p = W.spot(z, Math.sin(q) * R, PIPE - Math.cos(q) * R), e = z + .02, q2 = clamp(-bend(e - .35) * .62 + b.A * Math.sin(e / ML * TAU * b.m + b.h), -1.15, 1.15), n = W.spot(e, Math.sin(q2) * R, PIPE - Math.cos(q2) * R); return [p, add(n, mul(p, -1))]; }, balls: big.map(([u, r, kind], i) => ({ u, r, kind, seed: 40 + i * 7, A: .10 + .12 * (i * .37 % 1), m: 3 + i % 3, h: i * 2.1 })) };
    return [main, ...this.ch.map((c, k) => ({ speed: [.055, .10, .095][k], long: c.long, at: u => { const C = c.C(u), T = c.T(u), s = norm(cross(UP, T)), up = cross(T, s), l = c.lean(u), R = c.r * .42; return [add(C, add(mul(up, c.r - Math.cos(l) * R), mul(s, Math.sin(l) * R))), T]; }, balls: Array.from({ length: SMALL ? [8, 5, 5][k] : [14, 8, 8][k] }, (_, i, ) => { const n = SMALL ? [8, 5, 5][k] : [14, 8, 8][k]; return { u: (i + .3 * (i * .618 % 1)) / n, r: c.r * .58, kind: (i + k) % 3 === 0 ? 1 : 0, seed: 300 + k * 50 + i * 7 }; }) }))];
  }
  piece(kit, k) {
    const q = kit(950 + k), { R, B, put, who, pet } = q, W = this, L = ML, O = i => zone(Z.ORN, i), M = i => zone(Z.METAL, i), S = i => zone(Z.BAND, i);
    /* the great half pipe: ornament up both sides, a band along the bottom, ribs below and a round edge */
    const n = SMALL ? 54 : 84, inner = [[-1.5708, -.30, O(1), 1.4], [-.30, .30, S(2), 2], [.30, 1.5708, O(1), 1.4]];
    const skin = (r, a, b, m, out, z, tu, tv) => B.grid(n, m, (u, v) => { const zz = u * L, f = mix(a, b, v), s = W.slope(zz), e = 1 / Math.hypot(1, s), sg = out ? 1 : -1; return { p: W.spot(zz, Math.sin(f) * r, PIPE - Math.cos(f) * r), n: norm([Math.sin(f) * e * sg, -Math.cos(f) * sg, -Math.sin(f) * e * s * sg]), uv: [u * tu, v * tv] }; }, z);
    for (const [a, b, z, tv] of inner) skin(PIPE, a, b, Math.round((b - a) * 7) + 1, false, z, z === S(2) ? 26 : 13, tv); skin(PIPE + THICK, -1.5708, 1.5708, 14, true, O(3), 11, 2.4);
    const along = (off, lift, r, z, m = n) => B.tube(Array.from({ length: m + 1 }, (_, i) => W.spot(i / m * L, off, lift)), r, 7, z, { tu: 1 });
    for (const s of [1, -1]) { along(s * (PIPE + THICK / 2), PIPE, .040, M(4)); along(s * .195, .032, .012, M(5)); }
    for (let i = 0; i < 18; i++) { const z = (i + .5) / 18 * L; B.tube(Array.from({ length: 15 }, (_, j) => { const f = mix(-1.5708, 1.5708, j / 14), r = PIPE + THICK + .01; return W.spot(z, Math.sin(f) * r, PIPE - Math.cos(f) * r); }), .026, 6, M(6), { tu: 1 }); if (i % 3 === 1) for (const s of [1, -1]) put('pearl', W.spot(z, s * (PIPE + .02), PIPE + .035), X, UP, ZZ, .038, { seed: 9 }); }
    /* a path on either side, level with the edge */
    for (const s of [1, -1]) { const [a, b] = WALK; for (const [y, z, up] of [[PIPE, O(7), 1], [PIPE - .06, O(8), -1]]) B.grid(n, 1, (u, v) => ({ p: W.spot(u * L, s * mix(a, b, v), y), n: [0, up, 0], uv: [u * 24, v] }), z); for (const [d, g] of [[a, -1], [b, 1]]) B.grid(n, 1, (u, v) => ({ p: W.spot(u * L, s * d, PIPE - .06 * v), n: [s * g, 0, 0], uv: [u * 60, v] }), S(9)); along(s * (b - .02), PIPE + .15, .010, M(10), 48); for (let i = 0; i < 36; i++) { const p = W.spot((i + .5) / 36 * L, s * (b - .02), PIPE + .075); put('rodm', p, X, UP, ZZ, [.006, .075, .006], { seed: 3 }); if (i % 6 === 2) put('ball', add(p, [0, .105, 0]), X, UP, ZZ, .030, { house: 3 }); } }
    /* pillars down to the hill */
    const pillar = (p, r) => { const y = W.land(p[0], p[2]) - .1, h = p[1] - y; if (h > .12) put('column', [p[0], y, p[2]], X, UP, ZZ, [r, h / 3.96, r], { tile: 1 }); };
    for (let i = 0; i < 6; i++) { const z = (i + .5) / 6 * L; pillar(W.spot(z, 0, -THICK), .13); for (const s of [1, -1]) pillar(W.spot(z, s * .84, PIPE - .06), .055); }
    /* the smaller chutes */
    W.ch.forEach((c, j) => {
      const m = (SMALL ? [120, 60, 54] : [190, 96, 84])[j], P = Array.from({ length: m + 1 }, (_, i) => { const u = i / m, T = c.T(u), s = norm(cross(UP, T)); return { p: c.C(u), T, s, up: cross(T, s) }; }), spot = (i, f, r) => add(P[i].p, add(mul(P[i].up, c.r - Math.cos(f) * r), mul(P[i].s, Math.sin(f) * r))), dir = (i, f) => add(mul(P[i].up, -Math.cos(f)), mul(P[i].s, Math.sin(f)));
      for (const [r, sg, z] of [[c.r, -1, j === 1 ? S(20) : O(20 + j)], [c.r + .02, 1, O(24 + j)]]) B.grid(m, 7, (u, v) => { const i = Math.round(u * m), f = mix(-1.5708, 1.5708, v); return { p: spot(i, f, r), n: mul(dir(i, f), sg), uv: [u * Math.round(c.long * 2.6), v * (sg < 0 && j === 1 ? 2 : 1)] }; }, z);
      for (const s of [1, -1]) B.tube(P.map((_, i) => spot(i, s * 1.5708, c.r + .01)), .017, 6, M(28 + j), { tu: 1 });
      if (j === 1) for (let i = 0; i < 9; i++) { const p = P[Math.round((i + .5) / 9 * m)].p; pillar(add(p, [0, -.02, 0]), .06); }
      if (j === 2) for (let i = 0; i < 6; i++) { const e = P[Math.round((i + .5) / 6 * m)], p = e.p, d = p[0] - W.road(p[2]); if (Math.abs(d) > 1.15) pillar(add(p, [0, -.02, 0]), .07); for (let l = 0; l < 3; l++) put('link', add(p, [0, -.05 - l * .055, 0]), l % 2 ? X : ZZ, UP, l % 2 ? ZZ : mul(X, -1), .026, { seed: 5 }); put('lantern', add(p, [0, -.27, 0]), X, UP, ZZ, .085, { house: 3 }); }
    });
    /* what the loops go round: a pillar with something on top, and arms to the chute */
    for (let i = 0; i < 3; i++) { const u0 = (i + .5) / 3, c = [-3.35 + .5 * W.road(u0 * L), 0, u0 * L], y = W.land(c[0], c[2]) - .1, top = DOWN * u0 + 1.75; put('column', [c[0], y, c[2]], X, UP, ZZ, [.17, (top - y) / 3.96, .17], { tile: 1 }); put('flange', [c[0], top, c[2]], X, UP, ZZ, .24, { tile: 1 }); if (i === k) { const f = norm([1, .1, -.5]); put('eyeball', [c[0], top + .36, c[2]], cross(UP, f), f, norm(cross(cross(UP, f), f)), .32, { tile: 1 }); } else put(i % 2 ? 'dome' : 'helix', [c[0], top + .03, c[2]], X, UP, ZZ, i % 2 ? .30 : .24, { tile: 1 });
      for (let j = 0; j < 8; j++) { const u = u0 + (j - 3.5) / 8 / 3, p = W.ch[0].C(u), d = [p[0] - c[0], 0, p[2] - c[2]], l = Math.hypot(...d); if (l < .5 || l > 1.6) continue; const f = mul(d, 1 / l); put('rodm', [c[0] + d[0] / 2, p[1] - .03, c[2] + d[2] / 2], cross(f, UP), f, UP, [.022, l / 2, .022], { seed: 6 }); } }
    /* stands for those who came to watch: rows that climb with the hill */
    for (const z0 of [2.2, 6.7]) { const s = z0 < 4 ? 1 : -1, d0 = s > 0 ? 4.0 : 5.1; for (let r = 0; r < 4; r++) for (let i = 0; i < 9; i++) { const z = z0 + (i - 4) * .30, x = W.road(z) + s * (d0 + r * .34), y = W.land(W.road(z0) + s * d0, z) + .30 + r * .20; put('cube', [x, y - .45, z], X, UP, ZZ, [.18, .45, .152], { seed: 60 + r, tile: 1 }); const f = [-s, 0, 0]; if ((i * 7 + r * 5 + k) % 10 < (SMALL ? 4 : 7)) who(['sit', 'stand', 'point'][(i + r * 2) % 3], [x - s * ((i + r * 2) % 3 ? 0 : .15), y, z], f, (i + r * 2) % 3 === 2 ? { wave: 1 } : { idle: 1 }); } }
    /* gates over the run */
    for (const z of [1.1, 5.6]) { const y = W.level(z), x = W.road(z), s = W.slope(z), t = norm([1, 0, -s]), f = cross(t, UP); for (const e of [1, -1]) { const p = W.spot(z, e * 1.12, 0); pillar(add(p, [0, 1.98, 0]), .07); put('ball', add(p, [0, 1.98 + .16, 0]), X, UP, ZZ, .09, { house: 3 }); } put('cube', [x, y + 1.92, z], t, UP, f, [1.2, .07, .07], { tile: 1 }); for (const e of [-1, 0, 1]) put(e ? 'gear20' : 'medal', add([x, y + 1.92, z], add(mul(t, e * .55), mul(f, -.08))), t, mul(f, -1), UP, e ? .17 : .25, { spin: e * .6, tile: 1 }); who('sit', add([x, y + 1.995, z], add(mul(t, .3), mul(f, -.05))), mul(f, -1)); }
    /* towers and growths on the hill, clear of everything that runs */
    const T = [], pick = (d0, d1, r) => { for (let i = 0; i < 50; i++) { const z = R.f(r * .7, L - r * .7), s = R.ok(.5) ? 1 : -1, d = R.f(d0, d1), x = W.road(z) + s * d; if ([2.2, 6.7].some(e => (e < 4 ? 1 : -1) === s && Math.abs(z - e) < 1.5 + r && d > 3.6 - r && d < 6.5 + r)) continue; if (s < 0 && Math.abs(d) < 5.2 + r && Math.abs(d) > 1.0 - r) continue; if (s > 0 && d < 3.55 + r) continue; if (T.every(t => Math.hypot(t[0] - x, t[1] - z) > (t[2] + r) * .9)) { T.push([x, z, r]); return [x, W.land(x, z) - .1 - r * .2, z]; } } return null; };
    const build = (m, d0, d1, r0, r1, h0, h1) => { for (let i = 0; i < m; i++) { const r = R.f(r0, r1), p = pick(d0, d1, r); if (!p) continue; const c = R.i(0, 4), A = turned(R() * TAU); put('cany' + c, p, A[0], A[1], A[2], [r, R.f(h0, h1) * r * 5 / TALL[c], r], { tile: 1 }); } }; build(9, 4.2, 6.8, .5, .85, .9, 1.7); build(SMALL ? 14 : 30, 3.8, 6.6, .16, .32, .9, 1.7);
    const low = ['shroom', 'parasol', 'agave', 'thistle', 'dome', 'finial', ...ODDITIES]; for (let i = 0; i < (SMALL ? 20 : 56); i++) { const z = R.f(.1, L - .1), d = R.f(1.0, 5) * (R.ok(.5) ? 1 : -1), x = W.road(z) + d, r = R.f(.07, .20), A = turned(R() * TAU); put(R.pick(low), [x, W.land(x, z), z], A[0], A[1], A[2], r, { tile: 1 }); }
    B.grid(36, 34, (u, v) => { const z = u * L, x = W.road(z) + mix(-7.4, 7.4, v), f = (a, b) => W.land(a, b), y = f(x, z); return { p: [x, y, z], n: norm([f(x - .05, z) - f(x + .05, z), .1, f(x, z - .05) - f(x, z + .05)]), uv: [v * 15, u * 10] }; }, O(40));
    /* people on the edge paths, some sitting on the pipe itself, and animals */
    for (const s of [1, -1]) { const P = []; let l = null; for (let z = .15; z < L - .15; z += .004) { const p = W.spot(z, s * .85, PIPE + .002); if (!l || Math.hypot(p[0] - l[0], p[2] - l[2]) >= RUN) P.push(l = p); } for (let i = 0; i < (SMALL ? 4 : 6); i++) { const at = Math.min(P.length - 2, Math.floor((i + R()) / 6 * P.length)), d = R.ok(.5) ? 1 : -1; who('stand', P[at], [0, 0, d], { path: P, at, dir: d }); } pet(R.pick(WALKERS), P[Math.floor(P.length * .4)], [0, 0, 1], { path: P, at: Math.floor(P.length * .4), dir: 1 }, null, 1); }
    for (let i = 0; i < 5; i++) { const s = i % 2 ? 1 : -1, z = (i + .5) / 5 * L; who(i % 2 ? 'point' : 'stand', W.spot(z, s * .755, PIPE + .002), [-s, 0, 0], i % 2 ? { wave: 1 } : { idle: 1 }); }
    for (let i = 0; i < 3; i++) { const A = turned(R() * TAU); put('balloon', [W.road(i * 3 + 1) + (i % 2 ? 3.4 : -5.2), W.level(i * 3 + 1) + R.f(3.6, 4.8), i * 3 + 1], A[0], A[1], A[2], R.f(.26, .40), { tile: 1 }); }
    return q.done(true, true);
  }
  lit(at, y) { return [this.road(at[2] + 21) * .3 - at[0], y - 4.4, 22, 11, .30]; }
  /* inside the pipe, or in the open above it, under the chute that crosses */
  clear(seed, p) { const d = Math.abs(p[0] - this.road(p[2])) / Math.hypot(1, this.slope(p[2]) * .8), h = p[1] - this.level(p[2]), inside = h < PIPE ? PIPE - Math.hypot(d, PIPE - h) : PIPE - d; return Math.min(1.78 - h, Math.max(inside, Math.min(1.42 - d, h - 1.02))); }
  top(p) { return this.level(p[2]) + 6; }
  floor(p) { const d = Math.min(.58, Math.abs(p[0] - this.road(p[2])) / Math.hypot(1, this.slope(p[2]))); return this.level(p[2]) + PIPE - Math.sqrt(PIPE * PIPE - d * d) + .002; }
  high(s, seed) { return .66 + .62 * smooth(.25, 1, .5 + .5 * Math.sin(s * .15 + seed)); } tip(s, h) { return .02 - .10 * smooth(.8, 1.3, h); }
}
