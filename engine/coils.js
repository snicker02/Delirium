/* coils.js — scrolls: tapering arms that rise out of a round mouth, sweep over the
   surface and either coil up round a second opening or dive back in through one.
   The skin is rebuilt from the stored route whenever the length changes, so an arm
   can withdraw into its mouth and grow out again. */
import { add, sub, mul, mad, dot, cross, norm, len, dist, lerp3, tangent, rotAbout, clamp } from './vec.js?v=2.10.0';
import { Z, zone } from './build.js?v=2.10.0';

const TAU = Math.PI * 2;
/* one route. q: {p, n}; G: the field as grown so far */
export function route(q, r0, R, G, o) {
  const P = [], N = [], W = []; let p = q.p, n = q.n, T = tangent(n, o.toward ? add(o.toward, [R.f(-.5, .5), R.f(-.5, .5), 0]) : [R.f(-1, 1), R.f(-1, 1), R.f(-1, 1)]);
  const put = (a, b, r) => { P.push(a); N.push(b); W.push(r); }, bend = r0 * 1.7;
  put(mad(p, n, -.16), T, r0); put(mad(p, n, -.05), T, r0);
  for (let i = 0; i <= 7; i++) { const a = i / 7 * Math.PI / 2; put(mad(mad(p, n, bend * Math.sin(a)), T, bend * (1 - Math.cos(a))), norm(add(mul(n, Math.sin(a)), mul(T, -Math.cos(a)))), r0); }
  p = P[P.length - 1]; const L = o.run, ds = .035, w = R.f(-1.3, 1.3), arch = o.arch, thin = arch ? .30 : .38; let r = r0;
  for (let s = 0; s < L; s += ds) {
    r = r0 * (1 - thin * s / L); T = rotAbout(T, n, w * ds); let a = mad(p, T, ds); const e = clamp(G.sd(a) - r * .95, -.05, .03); a = mad(a, G.grad(a, .1), -e);
    n = norm(lerp3(n, G.grad(a, .14), .25)); T = tangent(n, sub(a, p)); p = a; put(p, n, r);
  }
  let hole = null;
  if (arch) {      // down into another mouth
    const b = r * 1.7; const c = p; for (let i = 1; i <= 7; i++) { const a = i / 7 * Math.PI / 2; put(mad(mad(c, T, b * Math.sin(a)), n, -b * (1 - Math.cos(a))), norm(add(mul(n, Math.cos(a)), mul(T, Math.sin(a)))), r); }
    const e = P[P.length - 1], t = G.march(mad(e, n, r), mul(n, -1), .6); if (t == null) return null; const h = mad(e, n, r - t); if (dist(e, h) > .02) put(h, T, r * .9); put(mad(h, n, -.14), T, r * .8); hole = { p: h, n, r };
  } else {         // coil up: an equiangular spiral in the plane of the surface
    const e2 = mul(cross(n, T), o.hand), r1 = r, rho0 = r1 * 3.1 * o.curl, end = TAU * o.turns; let a = 0;
    while (a < end) { const k = Math.exp(-.155 * a), st = .15; a += st; p = mad(add(p, mul(add(mul(T, Math.cos(a)), mul(e2, Math.sin(a))), rho0 * k * st)), n, rho0 * k * st * .11); put(p, n, r1 * Math.exp(-.165 * a)); }
    hole = { p, n, r: r1 * .95, coil: rho0 };
    /* hold the whole coil clear of what is under it */
    const i0 = P.length - Math.ceil(end / .15), lift = P.map((a, i) => i < i0 ? 0 : Math.max(0, W[i] * .85 - G.sd(a))); let m = 0; for (let i = i0; i < P.length; i++) { m = Math.max(m, lift[i]); lift[i] = m; }
    if (m > r0 * 3) return null; const sm = lift.map((_, i) => { let s = 0, c = 0; for (let j = -9; j <= 9; j++) { const k = lift[clamp(i + j, 0, P.length - 1)]; s += k; c++; } return s / c; }); for (let i = Math.max(2, i0 - 9); i < P.length; i++) P[i] = mad(P[i], n, sm[i]);
    hole.top = m;
  }
  const S = [0], V = [0]; for (let i = 1; i < P.length; i++) { const d = dist(P[i], P[i - 1]); S.push(S[i - 1] + d); V.push(V[i - 1] + d / ((W[i] + W[i - 1]) / 2)); }
  return { P, N, W, S, V, L: S[S.length - 1], r0, arch, hole, root: q, hand: o.hand, spikes: o.spikes, sway: R() * TAU, rate: R.f(.35, .6) };
}

/* an arm that lies over one of the Scroll form's own spirals and stays put */
export function fixed([cx, cy, cz, R0, a0, dir, turns, thick, lift], spikes) {
  const P = [], N = [], W = [], end = turns * TAU, n = 110;
  for (let i = 0; i <= n; i++) { const q = i / n * end, k = Math.exp(-.158 * q), a = a0 + dir * q; P.push([cx + R0 * k * Math.cos(a), cy + R0 * k * Math.sin(a), cz + lift * (1 - k)]); N.push([0, 0, 1]); W.push(R0 * k * thick * 1.035 + .003); }
  const S = [0], V = [0]; for (let i = 1; i <= n; i++) { const d = dist(P[i], P[i - 1]); S.push(S[i - 1] + d); V.push(V[i - 1] + d / ((W[i] + W[i - 1]) / 2)); }
  return { P, N, W, S, V, L: S[n], r0: W[0], hand: dir, spikes, rate: 0, still: true };
}

const SEG = 5, ROW = 34, COL = 18, SPK = 30;
export function coilSkin(list) {
  const nv = SEG * (ROW + 1) * (COL + 1), per = nv + SPK * 6, v = new Float32Array(list.length * per * 9), idx = [];
  list.forEach((c, k) => {
    const o = k * per; for (let s = 0; s < SEG; s++) for (let r = 0; r < ROW; r++) for (let j = 0; j < COL; j++) { const a = o + (s * (ROW + 1) + r) * (COL + 1) + j, b = a + 1, d = a + COL + 1; idx.push(a, d, b, b, d, d + 1); }
    for (let s = 0; s < SPK * 6; s++) idx.push(o + nv + s);
  });
  /* the arm at length fraction g: a point, its frame and its radius at distance s */
  const at = (c, s, end) => {
    let lo = 0, hi = c.S.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; c.S[m] <= s ? lo = m : hi = m; }
    const k = clamp((s - c.S[lo]) / (c.S[hi] - c.S[lo] || 1), 0, 1), n = c.P.length - 1, p = lerp3(c.P[lo], c.P[hi], k), T0 = sub(c.P[hi], c.P[Math.max(0, lo - 1)]), T1 = sub(c.P[Math.min(n, hi + 1)], c.P[lo]), T = norm(lerp3(norm(T0), norm(T1), k));
    const N = tangent(T, lerp3(c.N[lo], c.N[hi], k)); let r = c.W[lo] + (c.W[hi] - c.W[lo]) * k; const left = end - s, tip = c.r0 * 7; if (left < tip && end < c.L - 1e-4) r *= Math.sqrt(clamp(left / tip, 0, 1)); return { p, T, N, B: cross(T, N), r, v: c.V[lo] + (c.V[hi] - c.V[lo]) * k };
  };
  const update = (t, amount) => {
    list.forEach((c, k) => {
      const g = 1 - amount * .86 * (.5 - .5 * Math.cos(t * c.rate)), end = c.L * g, vEnd = at(c, end, end).v; let o = k * per * 9;
      const w = (p, n, a, b, z) => { v[o] = p[0]; v[o + 1] = p[1]; v[o + 2] = p[2]; v[o + 3] = n[0]; v[o + 4] = n[1]; v[o + 5] = n[2]; v[o + 6] = a; v[o + 7] = b; v[o + 8] = z; o += 9; };
      for (let s = 0; s < SEG; s++) for (let r = 0; r <= ROW; r++) {
        const u = (s + r / ROW) / SEG, q = at(c, u * end, end), R = u >= 1 ? .001 : q.r;
        for (let j = 0; j <= COL; j++) { const a = j / COL * TAU, d = add(mul(q.N, Math.cos(a)), mul(q.B, Math.sin(a) * c.hand)); w(mad(q.p, d, R), d, j / COL, vEnd - q.v, zone(Z.SCROLL, k * 16 + s)); }
      }
      /* a comb of blades along the outside of the curve */
      for (let s = 0; s < SPK; s++) {
        const x = .16 + .74 * s / SPK, on = c.spikes && !c.arch, a = at(c, x * end, end), b = at(c, (x + .62 * .74 / SPK) * end, end), side = q => mul(q.B, c.hand), A = mad(a.p, side(a), a.r * .90), B = mad(b.p, side(b), b.r * .90), tip = on ? add(mad(mad(b.p, side(b), b.r * 2.05), b.T, -a.r * .10), mul(b.N, b.r * .12)) : A, m = on ? mad(lerp3(A, B, .5), a.N, a.r * .30) : A, D = on ? B : A;
        const n1 = norm(add(a.N, mul(a.T, -.55))), n2 = norm(add(a.N, mul(a.T, .55))), z1 = zone(Z.PLAIN, k * 16 + 9 + s % 2), z2 = zone(Z.PLAIN, k * 16 + 9 + s % 2); for (const q of [A, m, tip]) w(q, n1, .5, .5, z1); for (const q of [m, D, tip]) w(q, n2, .5, .5, z2);
      }
    });
    return v;
  };
  update(0, 0); return { v, i: new Uint32Array(idx), update };
}
