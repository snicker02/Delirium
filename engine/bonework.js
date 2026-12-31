/* bonework.js — halls that are half a machine and half an animal: ribs of bone on walls of dark steel, a spine for a roof beam,
   hoses along the walls, sacs that breathe, and gates of long teeth that open and shut without ever closing.
   One length of it fits onto itself, in two versions. Its steel and bone are the same in every palette, which only tints them. */
import { add, sub, mul, mad, cross, clamp, mix, norm } from './vec.js?v=2.48.0';
import { Builder, Z, zone, surfaceNets, dress } from './build.js?v=2.48.0';
import { skullRaw } from './host.js?v=2.48.0';
import { WALKERS } from './critters.js?v=2.48.0';
import { UP, X, ZZ, TAU, seat } from './place.js?v=2.48.0';
import { Way, SMALL, lane, steps } from './ways.js?v=2.48.0';

const LONG = 8.4, RIBS = 18, MID = 1.10, WIDE = 1.55, HIGH = 1.72, LOW = .74, GATE = .70, HALL = LONG * .56;
/* the finishes: gunmetal, steel, bone, old bone, oil, skin, brass */
const S = k => zone(Z.PLAIN, 61440 + k), IRON = S(0), STEEL = S(1), BONE = S(2), OLD = S(3), OIL = S(4), SKIN = S(5), BRASS = S(6);
const N = n => Math.max(6, Math.round(n * (SMALL ? .6 : 1)));
/* how much wider it is here: every length has one high hall in it */
const room = z => { const u = ((z - HALL) / LONG + 1.5) % 1 - .5; return 1 + .42 * Math.exp(-u * u * 42); };
/* a point of the section: a runs from the floor on the right over the roof to the floor on the left, s is how far out */
const cut = (a, s) => [WIDE * Math.cos(a) * s * (1 - .10 * Math.max(0, Math.sin(a)) ** 3), MID + HIGH * Math.sin(a) * s];
/* rings along a line, like a hose */
const hose = (b, P, r, z, wave = 5, cols = 8) => b.tube(P, u => r * (1 + .16 * Math.sin(u * P.length * TAU / wave)), cols, z, { tu: 1 });

function organs() {
  const T = {}, make = f => { const b = new Builder(); f(b); return b.done(); };
  /* one bone of the spine, pointing down, 1 long */
  T.vertebra = make(b => {
    b.turn(u => [.30 * (1 - .30 * Math.sin(u * Math.PI)) * Math.min(1, u * 12, (1 - u) * 12), -.40 + .80 * u], N(12), N(16), BONE, { Y: ZZ, X });
    b.lathe([[.20, .40], [.20, .52], [0, .52]], N(14), OIL, { Y: ZZ, X });
    b.tube([[0, -.18, 0], [0, -.52, -.08], [0, -.86, -.30]], u => .115 * (1 - u * .86), 7, BONE, { tu: 1, caps: true });
    for (const s of [1, -1]) { b.tube([[s * .18, .02, 0], [s * .52, .06, -.05], [s * .86, -.10, -.16], [s * 1.06, -.34, -.20]], u => .12 * (1 - u * .72), 7, BONE, { tu: 1, caps: true }); b.sphere([s * .50, .06, -.05], .115, 6, 9, OLD); b.tube([[s * .15, -.12, .1], [s * .34, -.36, .05], [s * .38, -.56, -.12]], u => .06 * (1 - u * .6), 6, OLD, { tu: 1, caps: true }); }
  });
  /* a sac with ribs round it: it lies on the wall and breathes */
  T.lung = make(b => {
    b.turn(u => { const a = u * Math.PI; return [Math.sin(a) * (.42 + .10 * Math.sin(u * 3)) * (1 + .035 * Math.sin(u * 60)), -Math.cos(a) * .72]; }, N(44), N(20), SKIN);
    for (let i = 0; i < 6; i++) { const y = -.46 + i * .19, r = .50 * Math.sqrt(Math.max(.05, 1 - (y / .78) ** 2)) + .03; b.tube(Array.from({ length: 13 }, (_, j) => { const a = -1.5 + j / 12 * 3.0; return [Math.sin(a) * r, y + .07 * Math.cos(a * 2), Math.cos(a) * r]; }), u => .012 + .026 * Math.sin(u * Math.PI), 6, OLD, { tu: 1 }); }
    b.tube([[0, .66, 0], [.04, .84, -.04], [.16, 1.0, -.18]], .07, 8, STEEL, { tu: 1 });
  });
  /* one tooth of the gates: its root is at the middle, its point at 0,1,0 */
  T.tooth = make(b => { b.tube(Array.from({ length: 12 }, (_, i) => { const u = i / 11; return [.16 * Math.sin(u * 2.4), u, .05 * Math.sin(u * Math.PI)]; }), u => .105 * Math.pow(1 - u, .75) + .004, N(9), BONE, { tu: 1 }); b.sphere([0, 0, 0], .15, 8, 12, STEEL); b.lathe([[.17, -.03], [.17, .05], [.12, .08]], 14, OIL); });
  T.ram = make(b => { b.lathe([[0, 0], [.05, 0], [.05, .52], [.075, .53], [.075, .60], [0, .61]], N(12), STEEL); });
  T.barrel = make(b => { b.lathe([[0, 0], [.10, .0], [.12, .04], [.12, .10], [.095, .12], [.095, .50], [.12, .52], [.12, .60], [.055, .62]], N(16), IRON); for (let i = 0; i < 4; i++) b.lathe([[.095, .17 + i * .08], [.108, .19 + i * .08], [.095, .21 + i * .08]], N(16), BRASS); });
  /* what holds a sleeping head in the wall: a frame of spikes, hoses over the crown, and a muzzle with two more. Looks along z */
  T.harness = make(b => {
    for (let i = 0; i < 22; i++) { const a = -.95 + i / 21 * (Math.PI + 1.9), d = [Math.cos(a), Math.sin(a) * 1.25, 0], r = i % 2 ? .78 : .62; b.tube([mul(d, .30), add(mul(d, .46), [0, 0, .07]), add(mul(d, r), [0, 0, .02 + (i % 2) * .05])], u => .030 * (1 - u * .85) + .003, 6, i % 2 ? BONE : STEEL, { tu: 1 }); }
    for (const [r, w, z] of [[.34, .040, OIL], [.45, .022, BRASS]]) b.tube(Array.from({ length: 41 }, (_, i) => { const a = i / 40 * TAU; return [Math.cos(a) * r, Math.sin(a) * r * 1.28, -.02]; }), u => w * (1 + .18 * Math.sin(u * 200)), 7, z, { tu: 1 });
    for (const s of [1, -1]) { hose(b, Array.from({ length: 34 }, (_, i) => { const u = i / 33; return [s * (.05 + .42 * u * u + .07 * Math.sin(u * 3)), -.27 - .34 * Math.sin(u * 2.3), .33 + .14 * Math.sin(u * Math.PI) - .42 * u]; }), .036, OIL, 4); for (let k = 0; k < 3; k++) hose(b, Array.from({ length: 24 }, (_, i) => { const u = i / 23, a = u * 1.9; return [s * (.05 + k * .06) * (1 + u * .8), .10 + Math.sin(a) * (.54 - k * .05), .24 * Math.cos(a) - .05]; }), .020, k % 2 ? STEEL : OIL, 4, 6); }
    b.lathe([[.115, -.05], [.125, .03], [.09, .09], [.055, .09], [.055, .05], [0, .05]], N(18), STEEL, { c: [0, -.27, .28], Y: ZZ, X }); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; b.sphere([Math.cos(a) * .104, -.27 + Math.sin(a) * .104, .345], .014, 4, 6, BRASS); }
  });
  T.head = dress(surfaceNets(p => skullRaw(p), [-.9, -1.1, -1.25], [.9, 1.5, 1.0], SMALL ? .075 : .055), () => BONE);
  return T;
}
export class Bonework extends Way {
  get L() { return LONG; } get tall() { return 5; } get wide() { return 6; } get near() { return [2, 3]; } get fog() { return [5.5, 17, .985, 0]; } get sway() { return .16; } get ahead() { return 1.8; } get shade() { return 5; }
  road(z) { return .55 * Math.sin(z / LONG * TAU); }
  extra() { return organs(); }
  parts(kit) { const one = f => { const q = kit(1410); f(q); return q.done(true, true); }, lone = n => one(q => q.put(n, [0, 0, 0], X, UP, ZZ, 1, { tile: 1 })); return { base: [0, 1].map(k => this.piece(kit, k)), lung: lone('lung'), tooth: lone('tooth'), ram: lone('ram') }; }
  /* a place on the walls, s times as far out as the ribs stand */
  at(a, z, s = 1) { const [x, y] = cut(a, s * room(z)); return [this.road(z) + x, y + (room(z) - 1) * .62, z]; }
  in(a, z) { const p = this.at(a, z), q = this.at(a, z, .9); return norm(sub(q, p)); }
  /* the sacs: [angle, along, how large, its time] */
  sacs(k) { return (k ? [[.02, HALL - .62, .80], [Math.PI - .02, HALL + .62, .86]] : [[Math.PI - .02, HALL - .62, .86], [.02, HALL + .62, .80]]).map(([a, z, s], i) => ({ p: add(this.at(a, z, 1.03), [0, -.20, 0]), f: [-Math.sign(Math.cos(a)), 0, 0], s, t: i * 1.9 + k })); }
  rams(k) { return [1.62, 2.40, 6.9, 7.7].map((z, i) => { const s = (i + k) % 2 ? 1 : -1, a = s > 0 ? -.30 : Math.PI + .30; return { p: this.at(a, z, 1.0), s, t: i * 1.4 }; }); }
  piece(kit, k) {
    const q = kit(1400 + k), { R, B: b, put, who, pet } = q, W = this, n = N(150), m = N(46), e = LOW;
    /* the wall behind everything: steel, with folds that run along it and round it */
    const wall = (a, z) => { const u = z / LONG * TAU; return 1.20 + .022 * Math.sin(a * 22 + 1.4 * Math.sin(u * 2 + k)) + .020 * Math.max(0, Math.sin(u * 36)) + .05 * Math.sin(a * 3 + u * 2 + k * 2); };
    b.grid(n, m, (u, v) => { const z = u * LONG, a = mix(-e - .1, Math.PI + e + .1, v), at = (a, z) => W.at(a, z, wall(a, z)), p = at(a, z), d = .012, nn = norm(cross(sub(at(a, z + d), at(a, z - d)), sub(at(a + d, z), at(a - d, z)))), c = [W.road(z) - p[0], MID + .3 - p[1], 0]; return { p, n: nn[0] * c[0] + nn[1] * c[1] < 0 ? mul(nn, -1) : nn, uv: [u * 42, v * 14] }; }, IRON);
    /* ribs, with a knuckle where two bones meet, and thin ones of steel in between */
    for (let i = 0; i < RIBS; i++) { const z = (i + .5) / RIBS * LONG, L = 37, thin = i % 3 === 1; for (const s of [1, -1]) { const P = Array.from({ length: L }, (_, j) => { const u = j / (L - 1), a0 = mix(-e, Math.PI / 2 - .07, u), a = s > 0 ? a0 : Math.PI - a0; return add(W.at(a, z - .10 * Math.sin(u * Math.PI), 1.02 - (thin ? 0 : .025) * Math.sin(u * 9)), [0, 0, .16 * u * u]); }); b.tube(P, u => (thin ? .042 : .072) * (1 + .55 * Math.exp(-u * 9) + .30 * Math.exp(-((u - .46) ** 2) / .0012) + .22 * Math.exp(-((u - .80) ** 2) / .0010) - .38 * u), N(10), thin ? STEEL : BONE, { tu: 1 }); if (!thin) for (const j of [17, 29]) b.sphere(P[j], .088 - (j - 17) * .0016, 7, 10, OLD); } }
    /* the spine */
    const V = 24; for (let i = 0; i < V; i++) { const z = (i + .5) / V * LONG, p = W.at(Math.PI / 2, z, 1.0), t = norm(sub(W.at(Math.PI / 2, z + .05, 1), W.at(Math.PI / 2, z - .05, 1))), x = norm(cross(UP, t)); put('vertebra', p, x, cross(t, x), t, .40 * (.92 + .4 * (room(z) - 1)), { seed: 2, tile: 1 }); }
    /* two smaller ones along the shoulders, and one low on each side */
    for (const s of [1, -1]) for (const [a0, V, k] of [[.86, 52, .17], [-.20, 46, .13]]) for (let i = 0; i < V; i++) { const z = (i + .5) / V * LONG, a = s > 0 ? a0 : Math.PI - a0; if (Math.abs(z - GATE) < .14) continue; const p = W.at(a, z, 1.07), y = mul(W.in(a, z), -1), d = norm(sub(W.at(a, z + .05, 1.07), W.at(a, z - .05, 1.07))), x = norm(cross(y, d)); put('vertebra', p, x, cross(d, x), d, k * (.8 + .35 * room(z)), { seed: 2, tile: 1 }); }
    /* the sides of the floor are a cage of small ribs */
    for (const s of [1, -1]) for (let i = 0; i < (SMALL ? 26 : 44); i++) { const z = (i + .5) / (SMALL ? 26 : 44) * LONG, w = 1.02 * room(z) + .12; b.tube([lane(W, z, s * .60, -.02), lane(W, z, s * (.60 + (w - .6) * .4), .085), lane(W, z, s * (.60 + (w - .6) * .8), .10), lane(W, z, s * (w + .10), .02)], u => .030 - .010 * u, 6, i % 4 ? OLD : STEEL, { tu: 1 }); }
    /* hoses, some in a bundle, some alone, which all come back to where they began */
    const H = SMALL ? 150 : 300; for (const s of [1, -1]) for (let i = 0; i < (SMALL ? 5 : 8); i++) { const a0 = -.42 + i * .24 + R.f(-.03, .03), r = R.pick([.034, .046, .062]), h = R() * TAU, w = R.i(1, 3); hose(b, Array.from({ length: H + 1 }, (_, j) => { const z = j / H * LONG, u = z / LONG * TAU, a = a0 + .10 * Math.sin(u * w + h) + .03 * Math.sin(u * 5 + h); return W.at(s > 0 ? a : Math.PI - a, z, 1.105 + .03 * Math.sin(u * 2 + h)); }), r, [OIL, STEEL, OIL, SKIN, IRON, BRASS][(i + k) % 6], SMALL ? 3 : 4, SMALL ? 6 : 8); }
    /* loops that hang down from the roof */
    for (let i = 0; i < (SMALL ? 5 : 10); i++) { const z = R.f(.4, LONG - .6), a = Math.PI / 2 + R.f(-.75, .75), z1 = z + R.f(.25, .5), a1 = a + R.f(-.35, .35), P0 = W.at(a, z, 1.08), P1 = W.at(a1, z1, 1.08), d = R.f(.18, .42); if (Math.abs(z - GATE) < .3) continue; b.tube(Array.from({ length: 19 }, (_, j) => { const u = j / 18; return add(add(mul(P0, 1 - u), mul(P1, u)), [0, -d * Math.sin(u * Math.PI), 0]); }), R.f(.012, .022), 6, i % 2 ? OIL : STEEL, { tu: 1 }); }
    /* the floor: a plate with a bone down the middle, crossed by slats, and dark on both sides */
    const lay = (o0, o1, y, z, r) => b.grid(N(60), 1, (u, v) => { const zz = u * LONG, sl = W.slope(zz), w = 1 / Math.hypot(1, sl), o = v ? o0 : o1; return { p: [W.road(zz) + o * w, y, zz - o * w * sl], n: UP, uv: [u * r, v] }; }, z);
    lay(-2.4, 2.4, -.012, OIL, 20); for (const s of [1, -1]) { b.tube(Array.from({ length: N(60) + 1 }, (_, i) => lane(W, i / N(60) * LONG, s * .56, .0)), .034, 7, STEEL, { tu: 1 }); b.tube(Array.from({ length: N(60) + 1 }, (_, i) => lane(W, i / N(60) * LONG, s * .74, -.005)), .022, 6, BRASS, { tu: 1 }); }
    const F = 84; for (let i = 0; i < F; i++) { const z = (i + .5) / F * LONG, c = lane(W, z, 0, -.012), sl = W.slope(z), w = 1 / Math.hypot(1, sl), x = [w, 0, -w * sl], f = [w * sl, 0, w]; b.box(c, mul(x, .54), [0, .012, 0], mul(f, .034), i % 6 ? IRON : BRASS, .005, true); if (i % 2) b.box(add(c, [0, .002, 0]), mul(x, .075), [0, .012, 0], mul(f, .078), BONE, .010, true); }
    /* the gate: a ring of steel, and sockets for its teeth */
    { const c = [W.road(GATE), MID, GATE]; for (const [r, w, z] of [[1.40, .075, STEEL], [1.52, .06, OIL], [1.30, .030, BRASS]]) b.tube(Array.from({ length: 49 }, (_, i) => { const a = mix(-.86, Math.PI + .86, i / 48); return add(c, [Math.cos(a) * r, Math.sin(a) * r * 1.06, r === 1.52 ? .05 : 0]); }), u => w * (1 + .10 * Math.sin(u * 150)), N(9), z, { tu: 1 }); }
    /* faces asleep between the ribs, lamps behind the hoses, barrels for the pistons */
    const faces = k ? [[3.12, 1], [5.95, -1], [1.98, -1]] : [[3.12, -1], [5.95, 1], [7.32, 1]]; for (const [z, s] of faces) { const a = s > 0 ? .16 : Math.PI - .16, p = add(W.at(a, z, 1.03), [0, .02, 0]), f = norm([-s, -.10, 0]), x = norm(cross(UP, f)); put('harness', p, x, cross(f, x), f, .95 * room(z), { seed: 5, tile: 1 }); put('head', add(p, [0, .03, 0]), x, cross(f, x), f, [.25, .34, .27].map(v => v * room(z) * .95), { seed: 6, tile: 1 }); }
    for (let i = 0; i < 16; i++) { const z = (i + .28) / 16 * LONG, s = (i + k) % 2 ? 1 : -1, a0 = i % 4 < 2 ? .62 : -.38, a = s > 0 ? a0 : Math.PI - a0; if (Math.abs(z - GATE) > .25) put('lantern', W.at(a, z, 1.085), X, UP, ZZ, i % 4 < 2 ? .075 : .055, { house: 3 }); }
    for (const { p, s } of this.rams(k)) put('barrel', [p[0], 0, p[2]], X, UP, ZZ, 1, { seed: 4, tile: 1 });
    /* two altars in the hall: a skull on a column of the spine, with somebody in front of it */
    for (const s of [1, -1]) { const z = HALL + s * .05, x = W.road(z) + s * 1.42; for (let i = 0; i < 5; i++) put('vertebra', [x, .12 + i * .165, z], [0, 0, 1], [s, 0, 0], [0, 1, 0].map(v => v), .20, { seed: 2, tile: 1 }); put('head', [x, 1.10, z], [0, 0, s], UP, [-s, 0, 0], [.13, .17, .19], { tile: 1 }); if ((k ? 1 : -1) === s) who('point', [x - s * .52, 0, z], [s, 0, 0], { idle: 1 }); }
    /* people and animals */
    const A = steps(W, .25, LONG - .25, .24, .004), C = steps(W, .25, LONG - .25, -.24, .004), ppl = SMALL ? 5 : 8; for (let i = 0; i < ppl; i++) { const Q = i % 2 ? A : C, a = Math.min(Q.length - 2, Math.floor((i + R()) / ppl * Q.length)), d = R.ok(.5) ? 1 : -1; who('stand', Q[a], [0, 0, d], { path: Q, at: a, dir: d }); }
    for (let i = 0; i < 2; i++) { const Q = steps(W, .1, LONG - .1, i ? -.44 : .44, .002), a = Math.floor((i + .4) / 2 * Q.length); pet(R.pick(WALKERS), Q[a], ZZ, { path: Q, at: a, dir: 1 }, null, 1); }
    return q.done(true, true);
  }
  more(g, o, j, p) {
    const t = o.t, n = this.W.base.length, k = (j % n + n + Math.floor(this.hash(o.seed + 2, 1, 1) * n)) % n, on = v => add(v, p), low = o.ear ? o.ear[0] : 0;
    /* breathing: in quickly, out slowly, and deeper with the bass of a song */
    for (const { p: c, f, s, t: h } of this.sacs(k)) { const w = Math.sin(t * .8 + h + .5 * Math.sin(t * .8 + h)), a = s * (1 + .075 * w + .05 * low), q = on(c), x = cross(UP, f); g.put(this.W.lung, seat([mul(x, a), mul(UP, s * (1 + .025 * w)), mul(f, a * (1 + .05 * w))], q), q, s, { scale: s, tint: 5 }); }
    /* the teeth: they turn a little about their roots, one after the other */
    const T = SMALL ? 9 : 13, c = on([this.road(GATE), MID, GATE]); for (let i = 0; i < T; i++) { const a = mix(-.42, Math.PI + .42, i / (T - 1)), d = [Math.cos(a), Math.sin(a) * 1.06, 0], w = .5 + .5 * Math.sin(t * .55 + i * .42), y = norm(add(mul(d, -1), [0, 0, .25 + 1.1 * w])), r = add(c, mul(d, 1.40)), x = norm(cross(y, d[1] > .99 ? X : ZZ)), s = .40; g.put(this.W.tooth, seat([x, y, cross(x, y)], r, s), r, s * 1.2, { scale: s, tint: 5 }); }
    for (const { p: q, t: h } of this.rams(k)) { const y = .30 + .20 * Math.sin(t * .9 + h), c = on([q[0], y, q[2]]); g.put(this.W.ram, seat([X, UP, ZZ], c), add(c, [0, .3, 0]), .4, { tint: 5 }); }
  }
  lit(at) { return [this.road(at[2] + 11) - at[0], 1.5, 11.5, 6.5, .60]; }
  clear(seed, p) {
    const z = ((p[2] % LONG) + LONG) % LONG, r = room(z), x = Math.abs(p[0] - this.road(z)), y = p[1] - (r - 1) * .62 - MID; let d = (1 - Math.hypot(x / (WIDE * r), y / (HIGH * r))) * WIDE * r * .92 - .13;
const near = v => Math.abs(((z - v) / LONG + 1.5) % 1 - .5) * LONG;
    d = Math.min(d, Math.max(y > 0 ? .96 - Math.hypot(x, y) : .96 - x, near(GATE) - .30));
    /* what stands on the floor: pistons, and the two columns in the hall. And the sacs on the walls */
    for (const v of [1.62, 2.40, 6.9, 7.7]) d = Math.min(d, Math.max(1.0 - x, near(v) - .16, p[1] - 1.25)); d = Math.min(d, Math.max(Math.hypot(x - 1.42, near(HALL)) - .24, p[1] - 1.45)); for (const v of [-.62, .62]) d = Math.min(d, Math.max(1.45 - x, near(HALL + v) - .48)); return d;
  }
  floor() { return 0; } top() { return 2.45; }
  high(s, seed) { return .92 + .34 * Math.sin(s * .17 + seed); } tip() { return .05; }
}
