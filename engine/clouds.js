/* clouds.js — an ocean of patterned waves that curl over the traveler, billowing clouds, small boats,
   and now and then a head that floats in the sky with a city hanging upside down beneath it. */
import { add, sub, mul, mad, cross, clamp, mix, norm, smooth, rng } from './vec.js?v=2.33.2';
import { Builder, Z, zone } from './build.js?v=2.33.2';
import { grow } from './accrete.js?v=2.33.2';
import { libraryHost } from './host.js?v=2.33.2';
import { Way, towers, SMALL } from './ways.js?v=2.33.2';
import { UP, X, ZZ, TAU, seat, unseat } from './place.js?v=2.33.2';
const LONG = 12, swell = (x, z) => .20 * Math.sin(x * .9 + z / LONG * TAU * 2) + .09 * Math.sin(x * 1.7 - z / LONG * TAU * 3 + 1);
/* the outline of a wave one high, seen from the side: up the back, over the top, into a coil, and out again down the hollow front */
const OUT = (() => {
  const c = [.06, .63], back = [], coil = [], inner = [], front = [], N = 34; for (let i = 0; i <= 11; i++) { const u = i / 11; back.push([mix(-1.30, c[0] - .40, Math.pow(u, .78)), c[1] * u * u * (1.6 - .6 * u)]); }
  for (let i = 0; i <= N; i++) { const u = i / N, a = Math.PI - u * TAU * 1.22, r = mix(.37, .07, Math.pow(u, .85)), th = mix(.17, .012, Math.pow(u, .55)); coil.push([c[0] + Math.cos(a) * r * 1.08, c[1] + Math.sin(a) * r]); inner.push([c[0] + Math.cos(a) * (r - th) * 1.08, c[1] + Math.sin(a) * (r - th)]); }
  const e = inner[0]; for (let i = 1; i <= 12; i++) { const u = i / 12; front.push([e[0] - .06 * Math.sin(u * Math.PI) * (1 - u) + (1.10 - e[0]) * Math.pow(u, 2.2), e[1] * Math.pow(1 - u, 1.5)]); } return { back, coil, inner, front };
})();
function wave(seed) {
  const R = rng(seed), b = new Builder(), L = [...OUT.back, ...OUT.coil.slice(1), ...OUT.inner.slice().reverse(), ...OUT.front], n = L.length, cols = SMALL ? 20 : 34, ph = R() * TAU, wide = 1.75, o0 = OUT.back.length, o1 = o0 + OUT.coil.length - 1, o2 = o1 + OUT.inner.length;
  /* along the crest: highest near the end that was cut off, from there it runs out */
  const at = (i, v) => { const t = clamp(v, 0, 1) * 2 - 1, g = Math.max(0, t + .72) / 1.72, h = Math.max(.10, Math.pow(1 - Math.pow(g, 1.7), .8) * (.90 + .10 * smooth(-1, -.6, t))) * (1 + .04 * Math.sin(t * 7 + ph)), [x, y] = L[i]; return [x * mix(1, h, .75) - .55 * g * g, y * h - .02, t * wide * (1 - .10 * y)]; };
  const run = [0]; for (let i = 1; i < n; i++) run.push(run[i - 1] + Math.hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1]));
  const nrm = (i, v) => { const e = .01, a = at(Math.max(0, i - 1), v), c = at(Math.min(n - 1, i + 1), v), d = at(i, v - e), f = at(i, v + e); return norm(cross(sub(f, d), sub(c, a))); };
  const patch = (i0, i1, j0, j1, z, across) => b.grid(i1 - i0, j1 - j0, (u, v) => { const i = i0 + Math.round(u * (i1 - i0)), k = (j0 + Math.round(v * (j1 - j0))) / cols; return { p: at(i, k), n: mul(nrm(i, k), 1), uv: [run[i] * 3.2, across ? v * across : v] }; }, z);
  /* bands that run up the hollow and over, each in its own cloth, with cords between them */
  for (let j = 0; j < cols; j += 2) { patch(0, o0 + 3, j, j + 2, zone(j % 4 ? Z.BAND : Z.PLAIN, j % 4 ? 1 : 2), 1); patch(o0 + 3, o1 - 7, j, j + 2, zone(j % 4 ? Z.PLAIN : Z.BAND, j % 4 ? 2 : 1), 1); patch(o1 - 7, o1 + 7, j, j + 2, zone(Z.BONE, 20), 1); patch(o1 + 7, n - 1, j, j + 2, zone([Z.PLAIN, Z.BAND, Z.PLAIN][j / 2 % 3], [2, 11, 12][j / 2 % 3]), 1); if (!SMALL || j % 4 === 0) b.tube(L.map((_, i) => mad(at(i, j / cols), nrm(i, j / cols), .004)).filter((_, i) => i % 2 === 0 || i === n - 1), .010, 4, zone(Z.METAL, 24), { tu: 1 }); }
  /* the cut end: a scroll, with a rose in its eye */
  { const { back, coil, inner, front } = OUT, foot = [...front].reverse(), A = [...back, ...coil.slice(1)], C = [...foot.slice(0, back.length - 1), inner[0], ...inner.slice(1)], m = A.length, q = p => { const i = L.indexOf(p); return at(i, 0); }, ln = [0]; for (let i = 1; i < m; i++) ln.push(ln[i - 1] + Math.hypot(A[i][0] - A[i - 1][0], A[i][1] - A[i - 1][1]));
    b.grid(m - 1, 1, (u, v) => { const i = Math.round(u * (m - 1)); return { p: q(v ? C[i] : A[i]), n: [0, 0, -1], uv: [ln[i] * 7, v] }; }, zone(Z.ORN, 30)); for (const S of [A, C]) b.tube(S.map(q), .016, 6, zone(Z.METAL, 24), { tu: 1 }); }
  /* foam: claws along the lip, and drops that have come away */
  const m = SMALL ? 34 : 74; for (let i = 0; i < m; i++) { const v = .06 + .88 * (i + R()) / m, p = at(o0 + R.i(3, 15), v), h = 1 - v, s = R.f(.016, .042) * (.5 + h); b.sphere(add(p, [R.f(-.02, .05), R.f(-.05, .02), 0]), s, SMALL ? 6 : 8, SMALL ? 9 : 12, zone(Z.BONE, 20 + i % 3)); if (i % 3 === 0) { const q = add(p, [R.f(.05, .30), R.f(-.05, .26), R.f(-.05, .05)]); b.sphere(q, s * .45, 5, 7, zone(Z.BONE, 22)); } }
  const k = SMALL ? 20 : 46; for (let i = 0; i < k; i++) { const v = .05 + .9 * R(), a = o0 + R.i(5, 12), p = at(a, v), h = 1 - v; b.sphere(p, R.f(.025, .06) * (.4 + h), 5, 8, zone(Z.BONE, 20 + i % 3)); }
  return b.done();
}
/* a cloud: puffs on a flat floor, each with its own cloth and a scroll or a rose here and there */
function cloud(seed) {
  const R = rng(seed), b = new Builder(), P = [[-.12, .42, 0, .52], [.42, .34, .04, .42], [-.62, .26, 0, .36]], n = SMALL ? 14 : 30; for (let i = 0; i < n; i++) { const b0 = P[Math.floor(R() * Math.min(P.length, 9))], a = R.f(-.25, Math.PI + .25), s = R.ok(.5) ? 1 : -1, r = b0[3] * R.f(.42, .72); if (r < .07) continue; const e = R.f(.2, 1), q = [b0[0] + Math.cos(a) * b0[3] * .82 * 1.2, Math.max(.04, b0[1] + Math.sin(a) * b0[3] * .70 * e), b0[2] + s * b0[3] * .62 * (1 - .4 * e), r]; if (Math.abs(q[0]) < 1.35) P.push(q); } P.forEach(([x, y, z, r], i) => { b.sphere([x, y, z], r, SMALL ? 8 : 12, SMALL ? 12 : 20, zone(i % 7 === 4 ? Z.ORN : Z.BONE, 1 + i % 3), { tu: 5, tv: 3 }); if (i % 5 === 1) { const s = z < 0 ? -1 : 1, d = norm([R.f(-.4, .4), R.f(.1, .6), s]), c = mad([x, y, z], d, r * .97); b.lathe([[r * .46, 0], [r * .46, .03], [r * .38, .045], [r * .38, .045, zone(Z.MEDAL, 9 + i % 3)], [0, .045]], 18, zone(Z.METAL, 8), { c, Y: d, X: norm(cross(UP, d)) }); } });
  return b.done();
}
function hull() {
  const b = new Builder(), at = (u, v) => { const t = u * 2 - 1, w = .30 * Math.pow(1 - Math.abs(t) ** 2.4, .8) + .004, a = (v - .5) * Math.PI * 1.05; return [t * 1.0, -.20 * Math.cos(a) * (.55 + .45 * (1 - t * t)) + .34 * t * t * t * t + .20, Math.sin(a) * w]; };
  const out = (u, v) => { const e = .01, d = cross(sub(at(Math.min(1, u + e), v), at(Math.max(0, u - e), v)), sub(at(u, Math.min(1, v + e)), at(u, Math.max(0, v - e)))); return norm(d); };
  for (let k = 0; k < 3; k++) b.grid(18, 4, (u, v) => { const w = (k + v) / 3, n = out(clamp(u, .02, .98), w); return { p: at(u, w), n: n[1] > 0 ? mul(n, -1) : n, uv: [u * 14, v] }; }, zone(Z.BAND, 1 + k)); b.grid(18, 4, (u, v) => ({ p: mul(at(u, v), .985), n: UP, uv: [u * 6, v * 2] }), zone(Z.ORN, 5));
  for (const v of [0, 1]) b.tube(Array.from({ length: 19 }, (_, i) => at(i / 18, v)), .018, 6, zone(Z.METAL, 6), { tu: 1 }); return b.done();
}
/* the head and what hangs from it. Y = 0 is the plate between the two */
function island(kit) {
  const h = libraryHost('head', SMALL ? 2 : 1.4), g = grow(h, { density: .34, depth: .4, size: 1.12, bare: 1.05, gears: .8, pipes: .7, greeble: SMALL ? .2 : .5, ribs: .8, stairs: 2, stairW: 1.05, chains: .4, rings: 1, ringR: 1, spheres: 1, skulls: 0, people: 1.4, plinth: true, base: 'round', coils: 1, coilSize: .8, curl: 1, escher: .8, eyes: 4, gizmos: 1, fractals: 1, spirals: 1, critters: .6, shrooms: .4, plants: .4, hangs: .6, bands: 0, balloons: 0, seed: 1204 }); g.host = h; g.far = libraryHost('head', 3.4).mesh; return g;
}
const DOWN = [X, [0, -1, 0], [0, 0, -1]];
function below(kit) {
  const q = kit(905), { R, B, put, who } = q, z = k => zone([Z.ORN, Z.BAND, Z.METAL][k % 3], 50 + k); B.lathe([[0, -.95], [.7, -.9, z(0)], [1.5, -.55, z(0)], [2.05, -.18, z(1)], [2.12, .0, z(2)], [2.12, .06, z(3)], [0, .06]], 48, z(0), { tu: 16, tv: 3 });
  const T = []; for (let i = 0; i < 400 && T.length < (SMALL ? 20 : 38); i++) { const a = R() * TAU, big = T.length < 9, r = big ? R.f(.22, .34) : R.f(.09, .18), d = Math.sqrt(R()) * (1.95 - r), x = Math.cos(a) * d, w = Math.sin(a) * d; if (T.some(t => Math.hypot(t[0] - x, t[1] - w) < t[2] + r)) continue; T.push([x, w, r]); const y = -.88 + .72 * Math.pow(d / 2.05, 2.2) + .10, tall = R.f(.7, 1.3) * (1.3 - .35 * d); put('cany' + R.i(0, 4), [x, y, w], DOWN[0], DOWN[1], DOWN[2], [r, r * tall, r], { tile: 1 }); }
  for (let i = 0; i < 16; i++) { const a = (i + .5) / 16 * TAU, L = R.f(.4, 1.5), c = [Math.cos(a) * 2.02, -.10, Math.sin(a) * 2.02]; put('rodm', add(c, [0, -L / 2, 0]), X, UP, ZZ, [.008, L / 2, .008]); put(i % 3 ? 'lantern' : 'bauble', add(c, [0, -L, 0]), X, UP, ZZ, i % 3 ? .12 : .13, { house: i % 3 ? 3 : 0, tile: 1 }); const f = [Math.cos(a + .2), 0, Math.sin(a + .2)]; who(R.pick(['stand', 'sit', 'point']), add(mul(f, 2.0), [0, .062, 0]), f, { idle: 1 }); }
  for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + .5, c = [Math.cos(a) * .9, -2.6, Math.sin(a) * .9]; put('balloon', add(c, [Math.cos(a) * 2.4, -.2 + i * .6, Math.sin(a) * 2.4]), X, UP, ZZ, .22, { tile: 1 }); } return q.done(false, true);
}
function boat(kit, k) { const q = kit(910 + k), { put, who, B } = q; put('hull', [0, 0, 0], X, UP, ZZ, .62, { tile: 1 }); put('cube', [0, .045, 0], X, UP, ZZ, [.36, .008, .105], { seed: 8, tile: 1 }); put('rodm', [.06, .50, 0], X, UP, ZZ, [.012, .46, .012]); B.grid(6, 8, (u, v) => { const y = .32 + u * .60, w = .24 * (1 - .35 * u); return { p: [.06 + .13 * Math.sin(v * Math.PI) * (1 - .5 * u), y, (v - .5) * 2 * w], n: norm([1, .1, (v - .5)]), uv: [v * 2, u * 3] }; }, zone(Z.ORN, 60)); who('point', [-.22, .054, 0], [1, 0, 0], { wave: 1 }); who('stand', [.24, .054, .02], [1, 0, 0], { idle: 1 }); put('lantern', [-.50, .30, 0], X, UP, ZZ, .05, { house: 3 }); return q.done(true, true); }
export class Clouds extends Way {
  get L() { return LONG; } get tall() { return 6; } get wide() { return 14; } get near() { return [2, 3]; } get fog() { return [14, 32, 1, 0]; } get sway() { return .25; } get ahead() { return 2.6; } get shade() { return 8; }
  road(z) { const a = z / LONG * TAU; return 1.1 * Math.sin(a) + .35 * Math.sin(a * 2 + 2); }
  extra() { return { ...towers(), wave0: wave(3), wave1: wave(8), cloud0: cloud(2), cloud1: cloud(5), cloud2: cloud(9), hull: hull() }; }
  parts(kit) { const one = (name, k) => { const q = kit(920 + k); q.put(name, [0, 0, 0], X, UP, ZZ, 1, { tile: 1 }); return q.done(true); }; return { base: [0, 1].map(k => Object.assign(this.piece(kit, k), { tone: 700 })), wave: [one('wave0', 1), one('wave1', 2)], cloud: [0, 1, 2].map(k => one('cloud' + k, 4 + k)), head: island(kit), below: below(kit), boat: [boat(kit, 0), boat(kit, 1)] }; }
  piece(kit, k) {
    const q = kit(900 + k), { R, B, put } = q, far = 11, strips = SMALL ? 30 : 52; for (let j = 0; j < strips; j++) { const a = mix(-far, far, j / strips), b = mix(-far, far, (j + 1) / strips), n = SMALL ? 36 : 56; B.grid(n, 2, (u, v) => { const z = u * LONG, x0 = mix(b, a, v), x = x0 + this.road(z) * .9, y = swell(x0, z) - .02, e = .05; return { p: [x, y, z], n: norm([swell(x0 - e, z) - swell(x0 + e, z), 2 * e, swell(x0, z - e) - swell(x0, z + e)]), uv: [u * 15 * strips / 22, 1 - v] }; }, zone([Z.BAND, Z.PLAIN, Z.BAND, Z.PLAIN][j % 4], [40, 41, 42, 41][j % 4])); B.tube(Array.from({ length: n + 1 }, (_, i) => { const z = i / n * LONG; return [a + this.road(z) * .9, swell(a, z) - .01, z]; }), .014, 5, zone(j % 3 ? Z.METAL : Z.BONE, 48), { tu: 1 }); }
    /* foam on the swell, and fish that look out of it */
    for (let i = 0; i < (SMALL ? 30 : 80); i++) { const z = R() * LONG, x0 = R.f(-7, 7); put('pearl', [x0 + this.road(z) * .9, swell(x0, z) + .01, z], X, UP, ZZ, R.f(.03, .09), { seed: 5 + i % 3 }); } for (let i = 0; i < 5; i++) { const z = R() * LONG, x0 = R.f(1, 4) * (i % 2 ? 1 : -1); put('eyeball', [x0 + this.road(z) * .9, swell(x0, z) + .08, z], X, UP, ZZ, .12, { tile: 1 }); } return q.done(true);
  }
  more(g, o, j, p, m, h0) {
    const { seed, t } = o, H = k => this.hash(seed + 40 + k, j, 6), put = (W, A, c, s, r, tint, x) => g.put(W, seat(A, c, s), c, r * s, { scale: s, tint, inv: unseat(A, c, s), ...x });
    /* waves on both sides, curling toward the way. They heave, slowly */
    for (let i = 0; i < 6; i++) { const s = i % 2 ? 1 : -1, z = (i + .35 + .5 * H(i)) / 6 * LONG, big = i === 2 && H(30) < .7, size = big ? 3.0 : 1.25 + 1.1 * H(i + 8), d = big ? 2.9 : .8 + size * 1.0 + 1.3 * H(i + 16), up = Math.sin(t * .35 + i * 1.7 + j * 2.1) * .07, yaw = Math.atan(this.slope(z)) + s * (1.12 + .30 * H(i + 24)), x = [-Math.sin(yaw), 0, -Math.cos(yaw)], A = [x, UP, mul(cross(x, UP), -s)], lean = Math.sin(t * .35 + i * 1.7 + j * 2.1 + .9) * .035, c = [this.road(z) + s * d - 0 + p[0], -.12 + up, p[2] + z]; const A2 = [norm(add(A[0], [0, -lean, 0])), norm(add(UP, mul(A[0], lean))), A[2]]; put(this.W.wave[i % 4 < 2 ? 0 : 1], A2, c, size, 2.3, 11 + Math.floor(H(i + 32) * 3) * 17 + seed * 7 % 800); }
    /* clouds: a bank on the horizon, and some that drift past */
    for (let i = 0; i < 7; i++) { const s = i % 2 ? 1 : -1, low = i < 4, z = (i + H(i + 50)) / 7 * LONG, size = low ? 1.7 + 1.7 * H(i + 60) : .7 + .9 * H(i + 60), d = low ? 6.5 + 2.6 * H(i + 70) : 2 + 3.4 * H(i + 70), y = low ? .1 + 1.6 * H(i + 80) : 3.3 + 1.7 * H(i + 80), c = [this.road(z) + s * d + .35 * Math.sin(t * .05 + i + j) + p[0], y, p[2] + z], a = Math.PI / 2 * s + (H(i + 90) - .5) * .8, f = [Math.sin(a), 0, Math.cos(a)]; put(this.W.cloud[(i + j & 255) % 3], [cross(UP, f), UP, f], c, size, 1.6, 31 + Math.floor(H(i + 100) * 900)); }
    for (let i = 0; i < 2; i++) { const z = (i + .2 + .6 * H(i + 110)) / 2 * LONG + t * .06, s = i ? 1 : -1, x0 = s * (.75 + .5 * H(i + 112)), yaw = -Math.PI / 2 + Math.atan(this.slope(z)), f = [Math.cos(yaw + Math.PI / 2 + .0) * 0, 0, 1], X2 = norm([this.slope(z), .10 * Math.cos(t * .8 + i * 2 + j), 1]), side = norm(cross(X2, UP)), c = [this.road(z) + x0 + p[0], swell(x0, z) - .02 + .03 * Math.sin(t * .8 + i * 2 + j), p[2] + z]; put(this.W.boat[i], [X2, cross(side, X2), side], c, 1, .9, 51 + Math.floor(H(i + 114) * 900)); }
    /* one head to every two lengths */
    if (((j % 2) + 2) % 2 === 0) { const s = H(120) < .5 ? 1 : -1, z = 6 + H(121) * 3, c = [this.road(z) + s * (2.3 + H(122) * .8) + p[0], 3.55 + .10 * Math.sin(t * .22 + j), p[2] + z], k = .82, a = Math.PI + s * -.55 + .08 * Math.sin(t * .13 + j), f = [Math.sin(a), 0, Math.cos(a)], A = [cross(UP, f), UP, f]; put(this.W.head, A, add(c, [0, 1.8 * k * .86, 0]), k * .86, 2.6, 71 + Math.floor(H(123) * 900), { close: 0 }); put(this.W.below, A, c, k, 3.6, 91 + Math.floor(H(124) * 900)); }
  }
  lit(at) { return [this.road(at[2] + 25) * .4 - at[0], 2.6, 26, 12, .45]; }
  clear(seed, p) { return 9; } floor(p) { return swell(p[0] - this.road(p[2]) * .9, p[2]); } top() { return 8; } pace() { return 1.4; } get eye() { return .22; }
  high(s, seed) { return 1.0 + 1.5 * smooth(.3, 1, .5 + .5 * Math.sin(s * .15 + seed)); } tip(s, h) { return .13 - .05 * h; }
}
