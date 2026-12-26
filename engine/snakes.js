/* snakes.js — they come out of a round opening, crawl to the next one and are gone.
   A route is a line over flat ground (x, height, z) that dives through openings; the
   whole body follows it exactly, which is how a snake moves. */
import { add, sub, mul, mad, cross, norm, dist, lerp3, tangent, clamp, mix } from './vec.js?v=2.10.0';
import { Z, zone } from './build.js?v=2.10.0';

const TAU = Math.PI * 2;
/* legs: [[x, z], [x, z], wave, turns] from one opening to another; between two legs it travels out of sight */
export function trail(legs, r, place = p => p) {
  const Q = [], deep = -.13, up = r * 3.1; let from = null;
  for (const [a, b, wave, turns] of legs) {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), d = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], s = [-d[1], d[0]], bow = r * 2.6;
    if (from) for (let i = 1; i < 8; i++) Q.push([mix(from[0], a[0], i / 8), deep - .03, mix(from[1], a[1], i / 8)]);
    for (let i = 0; i <= 4; i++) Q.push([a[0], mix(deep, up * .55, i / 4), a[1]]);
    const n = Math.max(24, Math.round(L / .018)); for (let i = 1; i < n; i++) { const t = i / n, x = t * L, e = Math.min(1, x / bow, (L - x) / bow), k = Math.sin(t * Math.PI), w = Math.sin(t * TAU * turns) * wave * Math.min(1, k * 2.2), h = r * .96 + (up - r) * Math.pow(1 - e, 1) * Math.sin(Math.PI * clamp(.5 + e * .5, 0, 1)); Q.push([a[0] + d[0] * x + s[0] * w, h, a[1] + d[1] * x + s[1] * w]); }
    for (let i = 0; i <= 4; i++) Q.push([b[0], mix(up * .55, deep, i / 4), b[1]]); from = b;
  }
  let P = Q; for (let k = 0; k < 3; k++) P = P.map((p, i) => i && i < P.length - 1 ? lerp3(p, lerp3(P[i - 1], P[i + 1], .5), .6) : p);
  /* even steps */
  const E = [P[0]], ds = .012; let acc = 0; for (let i = 1; i < P.length; i++) { const L = dist(P[i], P[i - 1]); let t = ds - acc; while (t <= L) { E.push(lerp3(P[i - 1], P[i], t / L)); t += ds; } acc = L - (t - ds); }
  let h = [1, 0, 0]; const N = E.map((p, i) => { const t = norm(sub(E[Math.min(E.length - 1, i + 1)], E[Math.max(0, i - 1)])), g = Math.hypot(t[0], t[2]); if (g > .2) h = [t[0] / g, 0, t[2] / g]; return norm(add([0, 1.001 - Math.abs(t[1]), 0], mul(h, -t[1]))); });
  /* the back stays the back, softly */
  const S = N.map((_, i) => { let v = [0, 0, 0]; for (let j = -5; j <= 5; j++) v = add(v, N[clamp(i + j, 0, N.length - 1)]); return norm(v); }), o = place([0, 0, 0]);
  return { P: E.map(place), N: S.map(n => sub(place(n), o)), ds, L: (E.length - 1) * ds, r };
}

const HEAD = 16, BODY = 74, COL = 12, EYE = [4, 6], RINGS = HEAD + BODY;
/* list: routes with { len: length of the body, speed, start: how far along at time 0, rest: how far it goes on out of sight before it comes again } */
export function snakeSkin(list) {
  const ev = 2 * (EYE[0] + 1) * (EYE[1] + 1), per = (RINGS + 1) * (COL + 1) + ev + 9, v = new Float32Array(list.length * per * 9), idx = [];
  list.forEach((c, k) => {
    const o = k * per; for (let r = 0; r < RINGS; r++) for (let j = 0; j < COL; j++) { const a = o + r * (COL + 1) + j, d = a + COL + 1; idx.push(a, d, a + 1, a + 1, d, d + 1); }
    let q = o + (RINGS + 1) * (COL + 1); for (let e = 0; e < 2; e++) { for (let r = 0; r < EYE[0]; r++) for (let j = 0; j < EYE[1]; j++) { const a = q + r * (EYE[1] + 1) + j, d = a + EYE[1] + 1; idx.push(a, d, a + 1, a + 1, d, d + 1); } q += (EYE[0] + 1) * (EYE[1] + 1); }
    for (let i = 0; i < 9; i++) idx.push(q + i);
  });
  const at = (c, s) => { const u = clamp(s / c.ds, 0, c.P.length - 1.001), i = Math.floor(u), f = u - i, n = c.P.length - 1, T = norm(lerp3(sub(c.P[i + 1], c.P[Math.max(0, i - 1)]), sub(c.P[Math.min(n, i + 2)], c.P[i]), f)), N = tangent(T, lerp3(c.N[i], c.N[i + 1], f)); return { p: lerp3(c.P[i], c.P[i + 1], f), T, N, B: cross(T, N) }; };
  /* how thick it is, x radii behind the nose of a body X radii long */
  const girth = (x, X) => x < 1.9 ? 1.25 * Math.sqrt(clamp(1 - ((x - 1.9) / 1.92) ** 2, 0, 1)) : x < 4.2 ? mix(1.25, .76, .5 - .5 * Math.cos((x - 1.9) / 2.3 * Math.PI)) : mix(.76, 1, clamp((x - 4.2) / 6, 0, 1)) * Math.pow(clamp((X - x) / (X * .42), 0, 1), .7);
  const update = t => {
    list.forEach((c, k) => {
      const lap = c.L + c.len + c.rest, head = ((c.start + t * c.speed) % lap + lap) % lap, r0 = c.r, X = c.len / r0, meal = .25 + .5 * ((t * .035 + k * .37) % 1); let o = k * per * 9;
      const w = (p, n, a, b, z) => { v[o] = p[0]; v[o + 1] = p[1]; v[o + 2] = p[2]; v[o + 3] = n[0]; v[o + 4] = n[1]; v[o + 5] = n[2]; v[o + 6] = a; v[o + 7] = b; v[o + 8] = z; o += 9; };
      for (let i = 0; i <= RINGS; i++) {
        const x = i <= HEAD ? 5 * (i / HEAD) ** 1.4 : mix(5, X, (i - HEAD) / BODY), s = head - x * r0, q = at(c, s), gone = s <= 0 || s >= c.L, u = x / X, R = gone ? 1e-4 : r0 * Math.max(.004, girth(x, X) + .42 * Math.exp(-(((u - meal) / .035) ** 2)) * (u > .15 ? 1 : 0)), flat = x < 4 ? .72 : 1;
        for (let j = 0; j <= COL; j++) { const a = j / COL * TAU, ca = Math.cos(a) * flat, sa = Math.sin(a), d = add(mul(q.N, ca), mul(q.B, sa)); w(mad(q.p, d, R), norm(add(mul(q.N, Math.cos(a)), mul(q.B, sa * flat))), j / COL, x, zone(Z.SCROLL, k * 16 + (x < 4.4 ? 5 : Math.floor(u * 9) % 2))); }
      }
      const s = head - 1.55 * r0, q = at(c, s), out = s > 0 && s < c.L, er = out ? r0 * .30 : 1e-4;
      for (const e of [1, -1]) { const m = add(mad(q.p, q.N, r0 * .62), mul(q.B, e * r0 * .74)); for (let r = 0; r <= EYE[0]; r++) for (let j = 0; j <= EYE[1]; j++) { const a = r / EYE[0] * Math.PI, b = j / EYE[1] * TAU, d = add(add(mul(q.B, e * Math.cos(a)), mul(q.N, Math.sin(a) * Math.cos(b))), mul(q.T, Math.sin(a) * Math.sin(b))); w(mad(m, d, er), d, .5, .5, r === 0 ? zone(Z.DARK, 1) : zone(Z.PLAIN, k * 16 + 7)); } }
      /* the tongue: now and then, a quick one */
      const f = at(c, head), g = (t * .55 + k * .31) % 1, L = head > r0 && head < c.L - r0 * 4 ? r0 * 2.6 * Math.max(0, Math.sin(clamp(g / .28, 0, 1) * Math.PI)) * (.8 + .2 * Math.sin(t * 40)) : 0, a = f.p, m = mad(a, f.T, L * .6), n = f.N, W = (p, x) => mad(p, f.B, x * r0 * .16), z = zone(Z.PLAIN, k * 16 + 8), H = L > 0 ? 1 : 0;
      for (const p of [W(a, H), W(a, -H), W(m, 0), W(m, H * .8), W(m, -H * .2), W(mad(m, f.T, L * .5), H * 3), W(m, H * .2), W(m, -H * .8), W(mad(m, f.T, L * .5), -H * 3)]) w(p, n, .5, .5, z);
    });
    return v;
  };
  update(0); return { v, i: new Uint32Array(idx), update, n: list.length };
}
