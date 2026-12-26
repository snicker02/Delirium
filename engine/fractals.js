/* fractals.js — gizmos made of smaller copies of themselves, and gizmos that wind.
   Like every part they stand on y = 0, grow along +Y and have a footprint of about 1. */
import { Builder, Z, zone } from './build.js?v=2.10.0';
import { add, sub, mul, mad, cross, norm } from './vec.js?v=2.10.0';

const TAU = Math.PI * 2, GOLD = Math.PI * (3 - Math.sqrt(5)), X = [1, 0, 0], Y = [0, 1, 0], W = [0, 0, 1];
const O = k => zone(Z.ORN, k), P = k => zone(Z.PLAIN, k), M = k => zone(Z.METAL, k), D = k => zone(Z.MEDAL, k), B = k => zone(Z.BAND, k), K = k => zone(Z.DARK, k);
const ring = a => [Math.cos(a), 0, Math.sin(a)], make = fn => { const b = new Builder(); fn(b); return b.done(); };

/* flat, middling and tall, like the odd gizmos, and how fast some of them turn */
export const FRACTALS = [['koch', 'circles'], ['sponge', 'cubes', 'flake', 'romanesco'], ['gasket', 'tree']];
export const SPIRALS = [['vortex', 'sunflower'], ['nautilus', 'fronds'], ['helix', 'corkscrew', 'lollipop']];
export const ALLFRACTALS = FRACTALS.flat(), ALLSPIRALS = SPIRALS.flat();
export const TURNS = { koch: .45, circles: .3, vortex: 1.2, sunflower: .35, helix: .8 };

/* a triangle, seen from the side n points to */
const tri = (b, p, q, r, z, uv) => { const n = norm(cross(sub(q, p), sub(r, p))), k = [p, q, r].map((v, i) => b.vert(v, n, uv ? uv[i][0] : v[0] * 1.5, uv ? uv[i][1] : (v[1] + v[2]) * 1.5, z)); b.tri(...k); };

/* the outline of a snowflake, and the triangles it is made of */
function flakeOf(r, turn, depth) {
  const T = [], go = (a, c, d) => {
    if (!d) return [a]; const e = sub(c, a), p = mad(a, e, 1 / 3), q = mad(a, e, 2 / 3), h = mul([e[2], 0, -e[0]], Math.sqrt(3) / 6), t = add(mad(a, e, .5), h); T.push([p, t, q]);
    return [...go(a, p, d - 1), ...go(p, t, d - 1), ...go(t, q, d - 1), ...go(q, c, d - 1)];
  }, V = [0, 1, 2].map(i => mul(ring(turn + i / 3 * TAU), r)); T.push(V); return { L: V.flatMap((v, i) => go(v, V[(i + 1) % 3], depth)), T };
}
function plate(b, r, turn, y0, y1, top, side) {
  const { L, T } = flakeOf(r, turn, 3), at = (p, y) => [p[0], y, p[2]], uv = p => [.5 + p[0] / r * .47, .5 + p[2] / r * .47];
  for (const t of T) { const q = t.map(p => at(p, y1)); if (cross(sub(q[1], q[0]), sub(q[2], q[0]))[1] < 0) q.reverse(); tri(b, ...q, top, q.map(uv)); }
  L.forEach((p, i) => { const q = L[(i + 1) % L.length], e = sub(q, p), out = [e[2], 0, -e[0]], F = [at(p, y0), at(q, y0), at(q, y1), at(p, y1)], n = cross(sub(F[1], F[0]), sub(F[2], F[0])); if (n[0] * out[0] + n[2] * out[2] < 0) F.reverse(); b.quad(...F, side, [[.5, .5], [.5, .5], [.5, .5], [.5, .5]]); });
}

/* circles in the gaps between circles, each touching its three neighbors (Descartes) */
function kissing(least) {
  const r = 1 / (1 + 2 / Math.sqrt(3)), S = [0, 1, 2].map(i => { const a = i / 3 * TAU + Math.PI / 2; return { k: 1 / r, z: [Math.cos(a) * (1 - r), Math.sin(a) * (1 - r)] }; }), all = S.map(c => ({ ...c, d: 0 }));
  /* the other circle that touches a, c and e: d is the one already known */
  const other = (a, c, e, d) => { const k = 2 * (a.k + c.k + e.k) - d.k, w = [0, 1].map(i => (2 * (a.k * a.z[i] + c.k * c.z[i] + e.k * e.z[i]) - d.k * d.z[i]) / k); return { k, z: w }; };
  const fill = (a, c, e, d, n) => { const q = other(a, c, e, d); if (1 / q.k < least) return; all.push({ ...q, d: n }); fill(a, c, q, e, n + 1); fill(a, e, q, c, n + 1); fill(c, e, q, a, n + 1); };
  const outer = { k: -1, z: [0, 0] }, k0 = 3 / r + 2 * Math.sqrt(3) / r, mid = { k: k0, z: [0, 0] }; all.push({ ...mid, d: 1 });
  fill(S[0], S[1], mid, S[2], 2); fill(S[1], S[2], mid, S[0], 2); fill(S[2], S[0], mid, S[1], 2);
  fill(outer, S[0], S[1], S[2], 1); fill(outer, S[1], S[2], S[0], 1); fill(outer, S[2], S[0], S[1], 1); return all;
}

/* arms of a whirlpool, from the rim to the middle; y(r) is the lie of the dish */
function whirl(b, o, R, arms, wind, y, z) {
  const ZZ = cross(o.X, o.Y), rows = 22, at = (r, a) => mad(add(add(o.c, mul(o.X, Math.cos(a) * r)), mul(ZZ, Math.sin(a) * r)), o.Y, y(r));
  for (let k = 0; k < arms; k++) b.grid(rows, 4, (u, v) => { const r = R * Math.pow(1 - u, 1.35) + .001, a = (k + v) / arms * TAU + wind * Math.log(R / (r + .05)), e = .01, s = (y(r + e) - y(Math.max(0, r - e))) / (e + Math.min(e, r)), d = add(mul(o.X, Math.cos(a)), mul(ZZ, Math.sin(a))); return { p: at(r, a), n: norm(add(o.Y, mul(d, -s))), uv: [v, u * 5] }; }, z(k));
}

export function fractalParts() {
  const T = {};
  /* ── smaller copies of themselves ── */
  T.gasket = make(b => {
    b.box([0, .06, 0], [1.02, 0, 0], [0, .06, 0], [0, 0, 1.02], M(1), .02);
    const go = (c, a, h, d, k) => { if (d) { [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([x, z], i) => go([c[0] + x * a / 2, c[1], c[2] + z * a / 2], a / 2, h / 2, d - 1, d === 3 ? i : k)); return go([c[0], c[1] + h / 2, c[2]], a / 2, h / 2, d - 1, d === 3 ? 4 : k); }
      const q = [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([x, z]) => [c[0] + x * a, c[1], c[2] + z * a]), t = [c[0], c[1] + h, c[2]]; q.forEach((p, i) => tri(b, p, q[(i + 1) % 4], t, i & 1 ? O(2 + k) : P(2 + k), [[0, 0], [1, 0], [.5, 1]])); b.quad(q[3], q[2], q[1], q[0], M(8)); };
    go([0, .12, 0], .96, 2.1, 3, 0); b.sphere([0, 2.30, 0], .10, 10, 14, M(9));
  });
  T.cubes = make(b => {
    const go = (c, a, d, from, k) => { b.box(c, [a, 0, 0], [0, a, 0], [0, 0, a], d ? O(k) : P(k), d > 1 ? a * .06 : 0); if (!d) return; [X, Y, W, mul(X, -1), mul(W, -1), mul(Y, -1)].forEach((n, i) => { if (n[0] * from[0] + n[1] * from[1] + n[2] * from[2] > .5) return; const q = mad(c, n, a * 1.5); if (q[1] - a / 2 < -.001) return; go(q, a / 2, d - 1, mul(n, -1), k + 1 + i % 2); }); };
    go([0, .52, 0], .52, 3, [0, -1, 0], 1);
  });
  T.sponge = make(b => {
    const s = .2, N = 9, on = (x, y, z) => { if (Math.min(x, y, z) < 0 || Math.max(x, y, z) >= N) return false; for (let i = 0; i < 2; i++) { if ((x % 3 === 1) + (y % 3 === 1) + (z % 3 === 1) > 1) return false; x = Math.floor(x / 3); y = Math.floor(y / 3); z = Math.floor(z / 3); } return true; }, A = [X, Y, W];
    for (let x = 0; x < N; x++) for (let y = 0; y < N; y++) for (let z = 0; z < N; z++) if (on(x, y, z)) for (let i = 0; i < 3; i++) for (const f of [1, -1]) {
      const n = mul(A[i], f), q = [x + n[0], y + n[1], z + n[2]]; if (on(...q)) continue; const rim = Math.min(...q) < 0 || Math.max(...q) >= N, c = [(x - 4) * s + n[0] * s / 2, (y + .5) * s + n[1] * s / 2, (z - 4) * s + n[2] * s / 2], J = mul(A[(i + 1) % 3], s / 2), Q = mul(A[(i + 2) % 3], s / 2 * f);
      const g = [x, y, z], u = g[(i + 1) % 3], v = g[(i + 2) % 3]; b.quad(sub(sub(c, J), Q), sub(add(c, J), Q), add(add(c, J), Q), add(sub(c, J), Q), rim ? O(1 + i) : (Math.floor(u / 3) + Math.floor(v / 3)) & 1 ? P(5) : M(6), rim ? [[u / 3, v / 3 * f], [(u + 1) / 3, v / 3 * f], [(u + 1) / 3, (v + 1) / 3 * f], [u / 3, (v + 1) / 3 * f]] : [[.5, .5], [.5, .5], [.5, .5], [.5, .5]]);
    }
  });
  T.flake = make(b => {
    const go = (c, r, d, from) => { b.sphere(c, r, [4, 8, 16][d], [6, 12, 24][d], d === 2 ? O(1) : d ? B(3) : P(5), { X: Math.abs(from[1]) > .9 ? X : norm(cross(Y, from)), Y: from, tu: 6, tv: 3 }); if (!d) return; const A = norm(Math.abs(from[1]) > .9 ? X : cross(Y, from)), C = cross(from, A);
      for (let i = 0; i < 9; i++) { const up = i > 5, a = (i % 6) / (up ? 3 : 6) * TAU + (up ? .5 : 0), e = up ? .96 : .12, n = add(mul(add(mul(A, Math.cos(a)), mul(C, Math.sin(a))), Math.cos(e)), mul(from, Math.sin(e))); go(mad(c, n, r * 1.36), r * .36, d - 1, n); } };
    b.lathe([[.42, 0], [.42, .08], [.18, .16], [.14, .46]], 20, M(8)); go([0, .92, 0], .56, 2, Y);
  });
  T.romanesco = make(b => {
    const cone = (c, n, r, h, k, cols, z) => { const A = norm(Math.abs(n[1]) > .9 ? cross(W, n) : cross(Y, n)); b.lathe(cols < 6 ? [[r, 0], [0, h]] : [[r, 0], [r * .62, h * .55], [0, h]], cols, z, { c, Y: n, X: A, tu: 1 }); return A; };
    b.lathe([[.62, 0], [.98, .22], [.96, .34]], 24, M(1)); b.turn(u => [.94 * (1 - Math.pow(u, 1.25)) + .01, .30 + 1.3 * u], 8, 20, P(2));
    for (let i = 0; i < 68; i++) { const t = 1 - Math.sqrt((67.5 - i) / 68), a = i * GOLD, r = .94 * (1 - Math.pow(t, 1.25)), s = .235 * (1 - t * .86), n = norm([Math.cos(a), .62 + t, Math.sin(a)]), c = [Math.cos(a) * r, .32 + 1.28 * t, Math.sin(a) * r], z = 3 + i % 5, A = cone(c, n, s * .8, s * 1.7, 0, 9, P(z)), C = cross(A, n);
      for (let j = 0; j < 9; j++) { const u = j / 9, e = j * GOLD, d = add(mul(A, Math.cos(e)), mul(C, Math.sin(e))); cone(mad(mad(c, n, s * 1.5 * u), d, s * .74 * (1 - u)), norm(add(d, mul(n, .7 + u))), s * .30 * (1 - u * .6), s * .55 * (1 - u * .5), 0, 5, j % 3 ? P(z) : M(9)); } }
    cone([0, 1.52, 0], Y, .09, .28, 0, 8, M(9));
  });
  T.tree = make(b => {
    b.lathe([[.55, 0], [.55, .08], [.30, .14], [.17, .30]], 20, M(1)); const go = (p, n, A, l, r, d) => {
      const e = mad(p, n, l); b.tube(d > 1 ? [p, mad(mad(p, n, l * .5), A, l * .05), e] : [p, e], t => r * (1 - .28 * t), d > 3 ? 8 : d > 1 ? 5 : 4, d > 3 ? B(2) : d & 1 ? P(3) : O(4), { tu: 2 }); if (!d) { b.sphere(e, .085, 4, 7, P(5 + (Math.round(p[0] * 40) & 3))); return; }
      if (d > 2) b.sphere(e, r * .95, 4, 7, M(9)); const C = cross(n, A); for (const s of [1, -1]) { const m = norm(mad(n, A, s * .66)); go(e, m, norm(add(mul(C, .92), mul(cross(m, C), .3 * s))), l * .76, r * .70, d - 1); } };
    go([0, .10, 0], Y, X, .72, .135, 6);
  });
  T.koch = make(b => { [[1, .16], [.74, .15], [.53, .14], [.36, .13], [.22, .12]].reduce((y, [r, h], i) => { plate(b, r, i * Math.PI / 6 * 1, y, y + h, i & 1 ? P(2 + i) : D(2 + i), i & 1 ? M(1) : P(9)); return y + h; }, 0); b.sphere([0, .74, 0], .10, 8, 12, M(1)); });
  T.circles = make(b => {
    b.lathe([[1.04, 0], [1.04, .16], [.985, .17], [.985, .08]], 48, M(1)); b.lathe([[1, .08], [0, .08]], 40, K(2));
    for (const { k, z, d } of kissing(.032)) { const r = 1 / k * .975, h = .12 + r * .26, n = r > .2 ? 30 : r > .08 ? 18 : 10, o = { c: [z[0], 0, z[1]] }; if (r > .08) b.lathe([[r, .07], [r, h], [r * .90, h + r * .06], [r * .84, h], [r * .84, h, D(3 + d)], [0, h]], n, M(4 + d % 3), o); else b.lathe([[r, .07], [r, h], [0, h + r * .5]], n, P(3 + d), o); }
  });

  /* ── things that wind ── */
  T.vortex = make(b => { b.lathe([[1.05, 0], [1.05, .20], [.98, .22], [.96, .17]], 48, M(1)); whirl(b, { c: [0, 0, 0], X, Y }, .97, 14, 1.75, r => .15 + .55 * Math.pow(1 - Math.min(1, r / .97), 2.2), k => k & 1 ? P(2) : (k >> 1) & 1 ? P(3) : zone(Z.PLAIN, 4)); b.sphere([0, .70, 0], .085, 10, 14, M(5)); });
  T.sunflower = make(b => {
    b.lathe([[.72, 0], [.72, .10]], 32, M(1)); b.turn(u => [.74 * Math.cos(u * 1.57), .10 + .26 * Math.sin(u * 1.57)], 6, 28, K(2)); for (let k = 0; k < 2; k++) for (let i = 0; i < 16; i++) { const d = ring((i + k * .5) / 16 * TAU), t = cross(Y, d), at = (r, s, y) => add(add(mul(d, r), mul(t, s)), [0, y, 0]); for (const s of [1, -1]) { const q = [at(.68, 0, .17 - k * .06), at(1.10 - k * .02, 0, .25 - k * .07), at(.90, s * .115, .13 - k * .06)]; if (s > 0) q.reverse(); if (cross(sub(q[1], q[0]), sub(q[2], q[0]))[1] < 0) q.reverse(); tri(b, ...q, k ? O(4) : P(3)); tri(b, q[2], q[1], q[0], M(1)); } }
    for (let i = 0; i < 170; i++) { const r = .71 * Math.sqrt((i + .5) / 170), a = i * GOLD, y = .10 + .26 * Math.sqrt(Math.max(0, 1 - (r / .74) ** 2)), s = .034 + .020 * r; b.lathe([[s, -.03], [s * .86, .045], [0, .075]], 6, i % 8 < 1 ? M(9) : i % 3 ? P(5 + i % 3) : P(8), { c: [Math.cos(a) * r, y, Math.sin(a) * r] }); }
  });
  T.nautilus = make(b => {
    const n = 150, turns = 2.7, g = .176, R1 = .74, w = .60, Q = [], S = []; for (let i = 0; i <= n; i++) { const a = i / n * turns * TAU, r = R1 * Math.exp(-g * a) * 1.0, q = a + .35; Q.push([-Math.cos(q) * r, Math.sin(q) * r, 0]); S.push(Math.max(.012, r * w * .92)); }
    const low = Math.min(...Q.map((p, i) => p[1] - S[i])); Q.forEach(p => { p[1] -= low - .10; }); const f = t => S[Math.round(t * n)];
    for (let k = 0; k < 15; k++) { const i0 = k * 10, i1 = i0 + 10; b.tube(Q.slice(i0, i1 + 1), t => S[Math.round(i0 + t * 10)] * (1 + .05 * Math.sin(t * Math.PI)), 16, k & 1 ? B(2) : O(3), { tu: 4, up: W }); if (k) { const T0 = norm(sub(Q[i0 + 1], Q[i0 - 1])); b.lathe([[S[i0] * 1.0, -S[i0] * .045], [S[i0] * 1.07, 0], [S[i0] * 1.0, S[i0] * .045]], 24, M(1), { c: Q[i0], Y: T0, X: W }); } }
    const m = norm(sub(Q[0], Q[1])), r = f(0), o = { c: Q[0], Y: m, X: W }; b.lathe([[r, -.02], [r * 1.12, .03], [r * .96, .06], [r * .80, .01]], 28, M(4), o); b.lathe([[r * .82, .01], [r * .5, -.06], [0, -.10]], 24, K(5), o); b.sphere(mad(Q[0], m, .04), r * .40, 14, 18, zone(Z.IRIS, 6), { X: W, Y: m });
    b.box([0, .06, 0], [.62, 0, 0], [0, .06, 0], [0, 0, .40], M(1), .02);
  });
  T.fronds = make(b => {
    const curl = (p, d, n, L, r, depth, z) => { const Q = [p], N = depth ? 40 : 20; let t = d, q = p; for (let i = 1; i <= N; i++) { const u = i / N, k = .02 + 6.6 * Math.pow(u, 2.6), c = Math.cos(k * TAU / N * 1.35), s = Math.sin(k * TAU / N * 1.35), e = cross(n, t); t = norm(add(mul(t, c), mul(e, s))); q = mad(q, t, L / N * (1.25 - u * .85)); Q.push(q); if (depth && i > 5 && i < 30 && i % 5 === 1) curl(q, norm(add(mul(e, -1), mul(t, .55))), mul(n, 1), L * .30 * (1 - u * .55), r * .42 * (1 - u * .5), depth - 1, z + 1); }
      b.tube(Q, u => r * (1 - .72 * u), depth ? 8 : 4, depth ? B(z) : P(z + 2), { tu: 2, caps: true, stretch: 1.2 }); b.sphere(q, r * (depth ? .75 : .8), 4, 6, M(9)); };
    b.lathe([[.50, 0], [.50, .10], [.30, .16], [.22, .30], [0, .30]], 20, M(1)); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + .3, d = ring(a), s = i & 1 ? .82 : 1; curl(add(mul(d, .10), [0, .18, 0]), norm([d[0] * .22, 1, d[2] * .22]), norm(cross(Y, d)), 2.9 * s, .085, 1, 2 + i); }
  });
  T.helix = make(b => {
    const H = 3.1, n = 84, at = (t, o) => { const a = t * TAU * 2.1 + o; return [Math.cos(a) * .52, .22 + t * H, Math.sin(a) * .52]; }; b.lathe([[.80, 0], [.80, .10], [.66, .14], [.60, .24], [0, .24]], 28, M(1)); b.lathe([[.60, .20 + H], [.66, .26 + H], [.40, .34 + H], [0, .40 + H]], 28, M(1));
    for (const o of [0, Math.PI]) b.tube(Array.from({ length: n + 1 }, (_, i) => at(i / n, o)), .10, 10, o ? B(2) : B(3), { tu: 2 }); for (let i = 1; i < 22; i++) { const p = at(i / 22, 0), q = at(i / 22, Math.PI), m = mul(add(p, q), .5); b.tube([p, m], .034, 6, P(4 + i % 4), { tu: 1 }); b.tube([m, q], .034, 6, P(5 + i % 4), { tu: 1 }); b.sphere(m, .062, 6, 9, M(9)); }
  });
  T.corkscrew = make(b => {
    b.lathe([[1.0, 0], [1.0, .10], [.92, .14], [0, .14]], 32, M(1)); b.lathe([[.17, .14], [.10, 2.5]], 14, B(2), { tu: 3, tv: 4 }); const N = 58, rail = []; for (let i = 0; i < N; i++) { const t = i / N, a = t * TAU * 3.4, r = .92 * (1 - .74 * t), d = ring(a), s = cross(Y, d), y = .18 + t * 2.24; b.box(add(mul(d, r * .55), [0, y, 0]), mul(d, r * .45), [0, .028, 0], mul(s, r * .19), i & 1 ? P(3) : O(4), 0); rail.push(add(mul(d, r * .97), [0, y + .20, 0])); if (i % 3 === 0) b.tube([add(mul(d, r * .97), [0, y, 0]), rail[i]], .014, 5, M(5), { tu: 1 }); }
    b.tube(rail, .026, 6, M(5), { tu: 1 }); b.sphere([0, 2.62, 0], .20, 14, 20, O(6), { tu: 6, tv: 3 }); b.lathe([[.05, 2.80], [0, 3.05]], 8, M(5));
  });
  T.lollipop = make(b => {
    b.lathe([[.50, 0], [.50, .10], [.20, .18], [.075, .30]], 20, M(1)); b.lathe([[.075, .28], [.075, 1.60]], 12, B(2), { tu: 2, tv: 6 }); const c = [0, 2.24, 0]; b.lathe([[.70, -.14], [.76, 0], [.70, .14]], 40, M(3), { c, Y: W, X });
    for (const s of [1, -1]) whirl(b, { c, X, Y: mul(W, s) }, .71, 10, 1.5, r => .13 + .12 * (1 - (r / .71) ** 2), k => k & 1 ? P(4) : (k >> 1) & 1 ? P(5) : P(7)); for (const s of [1, -1]) b.sphere(add(c, [0, 0, s * .25]), .075, 8, 12, M(3)); b.sphere([0, 3.04, 0], .07, 8, 12, M(3));
  });
  return T;
}
