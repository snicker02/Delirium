/* accrete.js — growing the machinery.
   Order matters. Stairs and ribs go on first and are stamped into the field;
   then parts from large to small, each finding the surface as it stands at that
   moment, host or machine. That is what makes the result an accretion and not
   a scatter: rivets sit on housings that sit on ribs that sit on the head. */
import { rng, add, sub, mul, mad, dot, cross, norm, len, dist, lerp3, perp, tangent, rotAbout, clamp, mix } from './vec.js?v=2.56.0';
import { Builder, Z, zone } from './build.js?v=2.56.0';
import { outline } from './host.js?v=2.56.0';
import { CRITTERS, WALKERS, CLIMBERS, SPINS, instead } from './critters.js?v=2.56.0';
import { FRACTALS, SPIRALS } from './fractals.js?v=2.56.0';
import { somebody, feet } from './people.js?v=2.56.0';
import { SHROOMS, PLANTS } from './flora.js?v=2.56.0';
import { strokes } from './words.js?v=2.56.0';
import { settle } from './settle.js?v=2.56.0';
import { serpents, serpentSkin, sweeps, hung, whirl, together, mouths, pearls, terraces, crowd } from './growths.js?v=2.56.0';
import { route, fixed, coilSkin } from './coils.js?v=2.56.0';

const TAU = Math.PI * 2, UP = [0, 1, 0];
export const FIG = .205, RISE = .052, RUN = .072, TREAD = .011;      // TREAD: how far the plate of a step stands above its line
const THIN = .10;
export const GEAR_TEETH = { gear12: 12, gear20: 20, gear32: 32 };

/* a vector given in a figure's own axes M, in the space of the object */
export const to = (M, v) => M ? [M[0][0] * v[0] + M[1][0] * v[1] + M[2][0] * v[2], M[0][1] * v[0] + M[1][1] * v[1] + M[2][1] * v[2], M[0][2] * v[0] + M[1][2] * v[1] + M[2][2] * v[2]] : v;
export function poser(parts, actors) {
  /* where everyone is at time t. Walkers go to the end of their route, turn and come back;
     all keep one pace, so those sharing a staircase never catch each other up. */
  const PACE = 1.5, TURN = 1.4, byName = Object.fromEntries(parts.map(p => [p.name, p.data])), moving = [...new Set(actors.map(a => a.part))];
  const there = (u, L) => { const C = 2 * (L + TURN); u = ((u % C) + C) % C; return u < L ? [u, 0, 1] : u < L + TURN ? [L, (u - L) / TURN, 1] : u < 2 * L + TURN ? [2 * L + TURN - u, 1, -1] : [0, 1 + (u - 2 * L - TURN) / TURN, -1]; };
  const ease = x => x * x * (3 - 2 * x);
  /* a point of somebody's way; before the first and after the last it goes on level */
  const point = (a, j) => { const n = a.path.length - 1, q = a.path; if (j < 0) return [2 * q[0][0] - q[1][0], q[0][1], 2 * q[0][2] - q[1][2]]; if (j > n) return [2 * q[n][0] - q[n - 1][0], q[n][1], 2 * q[n][2] - q[n - 1][2]]; return q[j]; };
  return (t, share) => {
    for (const a of actors) {
      const D = byName[a.part], o = a.i * 20, go = a.rank < share; let p = null, f = a.f, ph = 0, mode = 0, up = UP, toes = null; const human = !a.gait;
      if (a.path) {
        const L = a.path.length - 1, still = !go; mode = a.gait || 1;
        if (a.loop) {
          /* round and round: out at the end is in at the beginning. One more point before, two after, so that nobody jerks at the seam */
          const N = a.loop, v = (go ? t * PACE : 0) + (human ? .5 : 0), s = (((a.dir > 0 ? a.at + v : a.at - v) % N) + N) % N, i = 1 + Math.min(N - 1, Math.floor(s)), k = s + 1 - i, A = a.path[i], Bq = a.path[i + 1]; p = lerp3(A, Bq, k); if (!human) p[1] = mix(A[1], Bq[1], ease(clamp((k - .08) / .42, 0, 1)));
          const d = [0, 1, 2].map(j => mix(Bq[j] - a.path[i - 1][j], a.path[i + 2][j] - A[j], k)), y = Math.atan2(d[0], d[2]) + (a.dir > 0 ? 0 : Math.PI); f = [Math.sin(y), 0, Math.cos(y)]; ph = s * Math.PI * (a.dir > 0 ? 1 : -1); if (human) toes = feet(j => a.path[Math.max(0, Math.min(N + 2, j + 1))], s, 0, p, up, f, a.s, Math.round((a.dir > 0 ? a.at + v : a.at - v) - s) & 1);
        } else if (still) { p = a.side ? mad(a.path[a.at], a.side[a.at], .72 * a.hw) : a.path[a.at]; ph = 1.2; if (human) ph = mode = 0; if (a.ups) up = a.ups[a.at]; }
        else {
          const u0 = a.dir > 0 ? a.at : 2 * L + TURN - a.at, [s, h] = there(u0 + t * PACE * (a.pace || 1) + (human ? .5 : 0), L), i = Math.min(L - 1, Math.floor(s)), k = s - i, A = a.path[i], Bq = a.path[i + 1];
          p = lerp3(A, Bq, k); const e = Bq[1] > A[1] ? ease(clamp((k - .08) / .42, 0, 1)) : ease(clamp((k - .5) / .42, 0, 1)); if (a.side && !human) p[1] = mix(A[1], Bq[1], e); if (a.ups) up = norm(lerp3(a.ups[i], a.ups[i + 1], k));
          /* direction of travel, looked up a little ahead and behind so corners are rounded */
          const q0 = a.path[Math.max(0, i - 1)], q1 = a.path[Math.min(L, i + 2)]; let yaw = Math.atan2(q1[0] - q0[0], q1[2] - q0[2]); const turn = h <= 1 ? ease(h) : 1 + ease(h - 1); yaw += turn * Math.PI; f = a.ups ? rotAbout(tangent(up, sub(q1, q0)), up, turn * Math.PI) : [Math.sin(yaw), 0, Math.cos(yaw)];
          if (a.side) { const across = Math.cos(turn * Math.PI); p = mad(p, norm(lerp3(a.side[i], a.side[i + 1], k)), (-.2 - .32 * across) * a.hw); }
          if (human) { const w = a.side ? (-.2 - .32 * Math.cos(turn * Math.PI)) * a.hw : 0; toes = feet(j => a.side ? mad(point(a, j), a.side[Math.max(0, Math.min(L, j))], w) : point(a, j), s, h === 1 || h === 0 ? 0 : h % 1, p, up, f, a.s); }
          ph = s * Math.PI + (h > 0 && h < 1 ? h * TURN * Math.PI : h > 1 ? (h - 1) * TURN * Math.PI : 0); if (h > 1 || h === 1) ph = -ph; ph *= a.stride || 1;
        }
      } else if (a.ladder) {
        mode = 2; let y = a.y0; if (go) { const L = (a.hi - a.lo) / .042, u = there((a.y0 - a.lo) / .042 + t * 1.5, L); y = a.lo + u[0] * .042; ph = u[0] * Math.PI / 2; } p = mad(a.ladder, UP, y);
      } else if (a.wave) { mode = 3; ph = go ? t * 5 + a.rank * 40 : 0; }
      else if (a.gait) { mode = a.gait; const k = (t * .23 + a.rank) % 1; ph = !go ? 0 : a.gait === 9 ? (k < .16 ? k / .16 * Math.PI : 0) : a.gait === 8 ? t * 1.4 : 0; }
      else if (a.idle && go) { const y = Math.atan2(f[0], f[2]) + Math.sin(t * .5 + a.rank * 50) * .6 - Math.sin(a.rank * 50) * .6; f = [Math.sin(y), 0, Math.cos(y)]; }
      if (toes) p = mad(p, up, toes[2] * a.s); D[o + 16] = toes ? toes[0] : 0; D[o + 17] = toes ? toes[1] : 0;
      let X = cross(up, f); const s = a.hush ? 0 : a.s; if (a.M) { X = to(a.M, X); f = to(a.M, f); if (p) p = to(a.M, p); } if (a.ups) { D[o + 1] = up[0] * s; D[o + 5] = up[1] * s; D[o + 9] = up[2] * s; }
      D[o] = X[0] * s; D[o + 4] = X[1] * s; D[o + 8] = X[2] * s; D[o + 2] = f[0] * s; D[o + 6] = f[1] * s; D[o + 10] = f[2] * s;
      if (p) { D[o + 3] = p[0]; D[o + 7] = p[1]; D[o + 11] = p[2]; } D[o + 18] = ph; D[o + 19] = mode;
    }
    return moving;
  };
}

/* fewer things, larger and calmer, and great smooth arms between them */
const bolder = S => { const b = S.bold, less = (v, k) => (v || 0) * (1 - k * b); return { ...S, density: less(S.density, .72), greeble: less(S.greeble, .92), pipes: less(S.pipes, .72), chains: less(S.chains, .92), gears: less(S.gears, .25), gizmos: less(S.gizmos, .4), critters: less(S.critters, .5), eyes: Math.round(less(S.eyes, .7)), skulls: Math.round(less(S.skulls, .6)), ribs: Math.round(less(S.ribs, .5)), rings: Math.round(less(S.rings, .5)), stairs: Math.ceil(less(S.stairs, .5)), escher: less(S.escher, .7), size: S.size * (1 + .55 * b), bare: S.bare * (1 + .22 * b), coils: S.coils + Math.round(2 * b), coilSize: S.coilSize * (1 + .35 * b) }; };
export function grow(host, S) {
  if (S.bold > 0) S = bolder(S); if (S.under) S = { ...S, plinth: true, base: '0' };
  const R = rng(S.seed), hf = host.field, G = (host.shell || hf).copy(), floor = host.floor;
  const inst = new Map(), B = new Builder(), rings = [];
  let kz = 1, last = null; const kk = () => (kz = kz % 60000 + 1);
  const put = (part, p, X, Y, W, s, o) => {
    o = o || {}; if (typeof s === 'number') s = [s, s, s]; if (last = somebody(part, p, o.walks)) { part = last.name; s = s.map(v => v * last.k); }
    let a = inst.get(part); if (!a) inst.set(part, a = []);
    const m = (s[0] + s[1] + s[2]) / 3, tile = o.tile || (m < .10 ? .5 : m < .34 ? 1 : 2);
    a.push(X[0] * s[0], Y[0] * s[1], W[0] * s[2], p[0], X[1] * s[0], Y[1] * s[1], W[1] * s[2], p[1], X[2] * s[0], Y[2] * s[1], W[2] * s[2], p[2],
      o.seed == null ? Math.floor(R() * 60000) : o.seed, o.house || 0, tile, o.group || 0, o.spin || 0, o.phase || 0, 0, 0);
  };
  const frame = (n, want) => { const W = tangent(n, want || (Math.abs(n[1]) > .92 ? [0, 0, 1] : UP)); return [cross(n, W), n, W]; };
  const rod = (a, b, r, o) => { const Y = norm(sub(b, a)), X = perp(Y); put(o && o.metal ? 'rodm' : 'rod', lerp3(a, b, .5), X, Y, cross(X, Y), [r, dist(a, b) / 2, r], o); };

  /* figures that can move: each remembers its instance and its route. pose(t) moves them */
  const actors = [];
  const actor = (part, o) => { const w = last; if (w) { part = w.name; o = { ...o, s: o.s * w.k }; } actors.push({ part, i: inst.get(part).length / 20 - 1, rank: R(), ...o }); };

  /* a way of standing: three axes, the second one is "up" for whoever lives there */
  const E = S.escher || 0, SIDES = S.base === 'auto' || S.base == null ? host.sides || 0 : +S.base;
  const standing = (up, ahead) => { const f = tangent(up, ahead || (Math.abs(up[2]) > .9 ? UP : [0, 0, 1])); return [cross(up, f), up, f]; };
  const over = M => { const N = M || [[1, 0, 0], UP, [0, 0, 1]]; return [N[0], mul(N[1], -1), mul(N[2], -1)]; };   // the same place, head down
  const flat = p => Math.hypot(p[0], p[2]) / outline(SIDES, Math.atan2(p[0], p[2]));                          // distance from the middle of the base, as if it were round

  /* ── places to keep clear ── */
  const lanes = [];                                         // headroom over stairs
  const inLane = (p, r) => { for (const q of lanes) { const d = q[3] + r; if (Math.abs(p[0] - q[0]) < d && Math.abs(p[1] - q[1]) < d && Math.abs(p[2] - q[2]) < d && dist(p, q) < d) return true; } return false; };
  const bare = (p, r) => {                                  // 0 inside the window, 1 well outside
    let m = 1; if (S.bare <= 0) return 1; if (host.clear) return clamp(host.clear(p, r || 0) / .10 - (S.bare - 1) * .5, 0, 1);
    for (const b of host.bare) m = Math.min(m, clamp((dist(p, b) - (r || 0) - b[3] * S.bare) / .22, 0, 1));
    return m;
  };
  const cells = {}, hk = (x, y, z) => x + ',' + y + ',' + z;
  const room = (cls, p, r, k) => {                           // nothing of this class too close
    const c = cls === 'big' ? .5 : cls === 'mid' ? .25 : .1, H = cells[cls] || (cells[cls] = new Map()), i = p.map(v => Math.floor(v / c));
    for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let d = -1; d < 2; d++) for (const q of H.get(hk(i[0] + a, i[1] + b, i[2] + d)) || []) if (dist(q, p) < (q[3] + r) * k) return false;
    return () => { const h = hk(...i); if (!H.has(h)) H.set(h, []); H.get(h).push([...p, r]); };
  };

  /* a point on the surface as grown so far */
  const reach = .25 + S.depth * .5;
  const spot = (onGround) => {
    let p0, n0;
    if (S.plinth && R.ok(onGround == null ? .10 : onGround)) { const a = R() * TAU, r = Math.sqrt(R.f(.15, 1)) * 1.84; const k = outline(SIDES, a); p0 = [Math.sin(a) * r * k, floor, Math.cos(a) * r * k]; n0 = UP; if (hf.sd(p0) < .12) return null; }
    else { p0 = host.sampler.sample(R); n0 = hf.grad(p0); if (p0[1] < floor + .05 && n0[1] < -.5) return null; }
    const o = mad(p0, n0, reach), t = G.march(o, mul(n0, -1), reach + .1); if (t == null || t < .02) return null;
    const p = mad(o, n0, -t); return { p, n: G.grad(p, .07) };
  };
  /* how far the surface falls away under a footprint of radius r */
  const sag = (p, n, r) => { const u = perp(n), v = cross(n, u); let m = 0; for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; m = Math.max(m, G.sd(mad(mad(p, u, Math.cos(a) * r), v, Math.sin(a) * r))); } return m; };
  const seat = (p, n, r) => mad(p, n, -Math.min(sag(p, n, r * .85), r * .55));

  /* ── the base ── */
  if (S.under) hung({ S, floor, B, put, kk }); else if (S.plinth) {
    const y = floor, b = [zone(Z.ORN, kk()), zone(Z.ORN, kk()), zone(Z.METAL, kk()), zone(Z.BAND, kk()), zone(Z.ORN, kk()), zone(Z.PLAIN, kk())];
    const L = (prof, z, tu, tv) => B.lathe(prof, 120, z, { tu, tv }), v0 = B.mark();
    L([[2.20, y - .30], [2.20, y - .17]], b[4], 100, 7.6); L([[2.20, y - .17], [2.22, y - .16], [2.22, y - .14], [2.18, y - .135]], b[2], 72, 1);
    L([[2.18, y - .135], [2.02, y - .135]], b[3], 80, 6); L([[2.02, y - .135], [2.02, y - .025]], b[1], 110, 9); L([[2.02, y - .025], [2.035, y - .015], [2.035, y], [2.0, y + .005]], b[2], 72, 1);
    L([[2.0, y], [1.78, y]], b[0], 52, 4.5); L([[1.78, y], [1.755, y]], b[2], 40, 1); L([[1.755, y], [1.42, y]], b[4], 28, 3); L([[1.42, y], [1.39, y]], b[5], 40, 1); L([[1.39, y], [.7, y]], b[1], 18, 3); L([[.7, y], [0, y]], b[1], 6, 3);
    B.lathe([[0, y - .30], [2.20, y - .30]], 60, b[5]);
    /* give the round base its corners */
    if (SIDES) B.warp(v0, (p, n) => { const a = Math.atan2(p[0], p[2]), k = outline(SIDES, a), w = TAU / SIDES, m = Math.round((a + 1e-4) / w) * w, side = Math.hypot(n[0], n[2]); return [[p[0] * k, p[1], p[2] * k], side > .3 ? [Math.sin(m) * side, n[1], Math.cos(m) * side] : n]; });
  }
  const stampBase = () => { if (S.plinth) G.stampFn([-2.65, floor - .4, -2.65], [2.65, floor, 2.65], p => Math.max((flat(p) - 2.02) * .8, p[1] - floor)); };

  /* ── eyes ── */
  host.eyes.forEach((e, i) => { const d = norm([e[4], e[5], 1]); const [X, Y, W] = frame(d, UP); put('eyeball', [e[0], e[1], e[2]], X, Y, W, e[3], { seed: S.seed * 7 % 6000, tile: 1 }); });

  const smoothMax = (r, k, closed) => {
    const n = r.length, g = i => closed ? (i + n) % n : clamp(i, 0, n - 1);
    const a = r.map((_, i) => { let m = 0; for (let j = -k; j <= k; j++) m = Math.max(m, r[g(i + j)]); return m; });
    return a.map((_, i) => { let s = 0, w = 0; for (let j = -k; j <= k; j++) { const q = 1 - Math.abs(j) / (k + 1); s += a[g(i + j)] * q; w += q; } return s / w; });
  };

  /* ── stairs: climb the surface at a constant pitch ── */
  /* Everything here is worked out standing upright; M then turns it, so a flight can treat
     any direction as up. With Escher on, a flight is a slab with treads on both faces. */
  const walks = [], piers = [], TH = .15, two = E > 0;
  const trace = (a0, dir, y0, y1, width, M) => {
    const Q = []; let block = 0; let a = a0, y = y0, landing = 0, since = 0;
    for (let i = 0; i < 700 && y < y1; i++) {
      const d = [Math.sin(a), 0, Math.cos(a)]; let r = .28;
      for (const h of two ? [-.36, -.18, .02, .2, .38] : [.02, .2, .38]) { const o = [d[0] * 2.65, y + h, d[2] * 2.65], t = G.march(to(M, o), to(M, mul(d, -1)), 2.4, .015); if (t != null) r = Math.max(r, 2.65 - t); }
      const rc = r + width / 2, w = to(M, [d[0] * rc, y + .1, d[2] * rc]); let no = bare(w, width * .3) < .5; if (M && !no) no = r < .3 || rc + width / 2 > 2.0 || w[1] < floor + .42 || inLane(w, width * .5); if (!M && host.calm && !no) no = r < .3 || inLane(w, width * .4); if (no) block++;
      Q.push({ a, y, r, no }); const ds = .036; a += dir * ds / rc;
      if (landing > 0) landing -= ds; else { y += ds * RISE / RUN; since += ds; if (since > RUN * 15 && R.ok(.2)) { landing = .30; since = 0; } }
    }
    return { Q, block };
  };
  const flight = (a0, dir, y0, y1, width, clear, M) => {
    let Q; const free = M || host.calm;          // may start anywhere: take the longest clear stretch, all the way round
    if (free) { let top = 0; for (let i = 0; i < 14; i++) { const t = trace(a0 + i * .45, i % 2 ? -dir : dir, y0, y1, width, M).Q; let n = 0; t.forEach((q, k) => { n = q.no ? 0 : n + 1; if (n > top) { top = n; Q = t.slice(k - n + 1, k + 1); Q.dir = i % 2 ? -dir : dir; } }); } if (top < 18) return; dir = Q.dir; }
    else {
      let best = null; for (let i = 0; i < 9; i++) { const t = trace(a0 + (i % 2 ? -1 : 1) * Math.ceil(i / 2) * .3, dir, y0, y1, width); if (!best || t.block < best.block) best = t; if (!t.block) break; }
      Q = best.Q; if (best.block) { const k = Q.findIndex(q => q.no); if (k > 0) Q = Q.slice(0, k); }
    }
    if (Q.length < 12) return;
    const rs = smoothMax(Q.map(q => q.r), 9), P = Q.map((q, i) => { const r = rs[i] + width / 2 + clear; return [Math.sin(q.a) * r, q.y, Math.cos(q.a) * r]; });
    /* walk the smoothed line step by step */
    const at = [], out = [], T = []; let acc = 0;
    for (let i = 1; i < P.length; i++) { const seg = Math.hypot(P[i][0] - P[i - 1][0], P[i][2] - P[i - 1][2]); acc += seg; while (acc >= RUN) { acc -= RUN; const p = lerp3(P[i - 1], P[i], 1 - acc / seg); const t = norm([P[i][0] - P[i - 1][0], 0, P[i][2] - P[i - 1][2]]); at.push(p); T.push(t); out.push(mul(cross(t, UP), -dir)); } }
    const s0 = Math.floor(R() * 50000), hw = width / 2, line = [], W = p => to(M, p), U = W(UP), box = (p, i, h, o) => put('cube', W(p), W(T[i]), U, W(out[i]), h, o), post = (a, b, o) => rod(W(a), W(b), .0055, o);
    let level = y0;
    at.forEach((p, i) => {
      if (p[1] > level + RISE * .5) level += RISE; const q = [p[0], level, p[2]], even = i && line[i - 1] && Math.abs(line[i - 1][1] - level) < 1e-6;
      line.push(q); const cap = { seed: s0 + 10 + (even ? 1 : 0), tile: 1 };
      if (two) { box(mad(q, UP, -TH / 2), i, [RUN * .56, TH / 2, hw], { seed: s0 + i % 4, tile: 1 }); box(mad(q, UP, -TH - .004), i, [RUN * .60, .007, hw * 1.05], { ...cap, seed: cap.seed + 30 }); lanes.push([...W([q[0], q[1] - TH - .16, q[2]]), .19]); }
      else box(mad(q, UP, -RISE * .9), i, [RUN * .56, RISE * .9, hw], { seed: s0 + i % 4, tile: 1 });
      box(mad(q, UP, .004), i, [RUN * .60, .007, hw * 1.05], cap);
      lanes.push([...W([q[0], q[1] + .16, q[2]]), .19]);
      for (const s of [1, -1]) if (i % 2 === 0) for (const v of two ? [1, -1] : [1]) {
        const b = v < 0 ? mad(q, UP, -TH) : q, f = mad(b, out[i], s * hw * .97), h = mad(f, UP, .1 * v); if (s < 0 && hf.sd(W(h)) < .06 || v < 0 && (W(h)[1] < floor + .06 || hf.sd(W(h)) < .03)) continue;
        post(f, mad(f, UP, .125 * v), { seed: s0 + 20, metal: 1 }); if (i % 8 === 0) put('ball', W(mad(f, UP, .135 * v)), [1, 0, 0], UP, [0, 0, 1], .013, { seed: s0 + 21 }); }
    });
    if (line.length < 6) return;
    const n = line.length, sm = line.map((p, i) => { let y = 0, c = 0; for (let j = -3; j <= 3; j++) { const q = line[clamp(i + j, 0, n - 1)]; y += q[1]; c++; } return [p[0], y / c, p[2]]; });
    const rail = v => { let run = []; const z = zone(Z.METAL, kk()), end = () => { if (run.length > 3) B.tube(run, .0085, 6, z, { tu: 1 }); run = []; }; sm.forEach((p, i) => { const q = W(mad(mad(p, UP, v > 0 ? .127 : -TH - .127), out[i], hw * .97)); if (v < 0 && (q[1] < floor + .04 || hf.sd(q) < .02)) end(); else run.push(q); }); end(); };
    rail(1); if (two) rail(-1);
    const nrm = sm.map((p, i) => { const t = norm(sub(sm[Math.min(n - 1, i + 1)], sm[Math.max(0, i - 1)])), o = norm(cross(cross(t, UP), t)); return o; });
    if (!two) {   /* the carved string under the steps */
      B.strap(sm.map((p, i) => mad(p, nrm[i], -.115)), nrm, out, hw * .97, .062, [zone(Z.PLAIN, kk()), zone(Z.BAND, kk()), zone(Z.ORN, kk()), zone(Z.METAL, kk())]);
      for (const s of [1, -1]) B.tube(sm.map((p, i) => mad(mad(p, nrm[i], -.172), out[i], s * hw)), .012, 6, zone(Z.METAL, kk()), { tu: 1 });
    }
    sm.forEach((p, i) => { if (i % 2) return; G.stampBox(W(mad(p, nrm[i], two ? -TH / 2 : -.10)), W(T[i]), U, W(out[i]), [RUN * 1.1, two ? TH / 2 : .085, hw]); });
    for (let i = 5; i < n - 1; i += 7) piers.push([W(sm[i]), W(nrm[i]), W(out[i]), W(T[i]), hw, U]);
    walks.push({ line, T, out, hw, M });
    if (two) { const O = over(M), turn = q => [q[0], -q[1], -q[2]]; walks.push({ line: line.map(q => turn([q[0], q[1] - TH, q[2]])), T: T.map(turn), out: out.map(turn), hw, M: O, under: true }); }
  };
  const terrace = S.crowds > 0 ? terraces({ S, G, floor, B, kk, host, smoothMax }, S.crowds) : null;
  const F = [[-1.02, 1, 0, .98, .34], [-1.5, -1, 0, .95, .27], [1.9, 1, .30, 1.0, .24], [2.6, -1, .30, .95, .22], [.7, -1, 0, .32, .24]], topY = host.top || 1.45;
  for (let i = 0; i < Math.min(F.length, S.stairs); i++) { const f = F[i], j = i ? R.f(-.35, .35) : R.f(-.12, .12); flight(f[0] + j, f[1], mix(floor, topY, f[2]) + .01, mix(floor, topY, f[3]), f[4] * S.stairW, .012); }
  /* more flights, for which a side of the object is up */
  const ways = [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [1, 0, 0], [-1, 0, 0], [0, 0, 1]], more = host.slim ? 0 : Math.round(E * 6);
  for (let i = 0; i < more; i++) { const up = ways[i], t = hf.march(mul(up, 2.65), mul(up, -1), 2.6), e = t == null ? .8 : 2.65 - t, lo = i < 3 ? .08 : -.25; flight(R() * TAU, R.ok(.5) ? 1 : -1, up[2] ? -.7 : e * lo, Math.max(e * .98, .5), R.f(.20, .26) * S.stairW, .012, standing(up)); }
  stampBase();

  /* ── ribs: arches that follow the outline of the host ── */
  const arches = [];
  const loop = (c, u, v, a0, a1, off, closed) => {
    const n = Math.max(24, Math.round(Math.abs(a1 - a0) * 26)), r = [], D = [];
    for (let i = 0; i <= n; i++) { const a = mix(a0, a1, i / n), d = add(mul(u, Math.cos(a)), mul(v, Math.sin(a))), t = hf.march(mad(c, d, 2.8), mul(d, -1), 2.7, off); D.push(d); r.push(t == null ? null : 2.8 - t); }
    const hit = r.map((v, i) => v == null ? -1 : i).filter(i => i >= 0); if (hit.length < n * .3) return null;       // an open form: carry the line across the gaps
    for (let i = 0; i <= n; i++) if (r[i] == null) { const b = hit.find(k => k > i), a = hit.filter(k => k < i).pop(); r[i] = a == null ? r[b] : b == null ? r[a] : mix(r[a], r[b], (i - a) / (b - a)); }
    const q = smoothMax(r, host.calm ? 3 : closed ? 5 : 7, false); if (closed) { const m = (q[0] + q[n]) / 2; for (let i = 0; i < 6; i++) { const w = i / 6; q[i] = mix(m, q[i], w); q[n - i] = mix(m, q[n - i], w); } }
    return D.map((d, i) => mad(c, d, q[i]));
  };
  const rib = (P, side, w, h, o) => {
    if (!P) return; o = o || {}; const n = P.length, out = P.map((p, i) => { const t = norm(sub(P[Math.min(n - 1, i + 1)], P[Math.max(0, i - 1)])); let q = cross(side, t); const c = o.c || [0, 0, 0]; if (dot(q, sub(p, c)) < 0) q = mul(q, -1); return q; });
    B.strap(P, out, side, w, h, [zone(Z.BAND, kk()), zone(Z.ORN, kk()), zone(Z.PLAIN, kk()), zone(Z.METAL, kk())], { open: o.closed });
    const sd = Math.floor(R() * 50000); let run = 0;
    for (let i = 1; i < n; i++) { run += dist(P[i], P[i - 1]); if (run > .19) { run = 0; const t = norm(sub(P[i], P[i - 1])); put('cube', P[i], t, out[i], side, [.022, h * 1.25, w * 1.12], { seed: sd, tile: 1 }); for (const s of [1, -1]) put('rivet', mad(mad(P[i], out[i], h * 1.25), side, s * w * .7), ...frame(out[i]), .016, { seed: sd + 1 }); } }
    for (let i = 0; i + 2 < n; i += 2) { const t = norm(sub(P[i + 2], P[i])); if (!inLane(P[i], .02)) G.stampBox(lerp3(P[i], P[i + 2], .5), t, out[i], side, [dist(P[i], P[i + 2]) / 2, h, w]); }
    arches.push({ P, out, side, w, h }); return out;
  };
  const cy = .12, zf = (host.bare[0] ? host.bare[0][2] * .22 : 0) - .02;
  if (host.whirl) whirl({ S, hf, put, frame, B, kk, lanes });
  if (S.ribs > 0 && !host.slim) {
    const c = [0, cy, zf], sd = [0, 0, 1], P = loop(c, [1, 0, 0], UP, -.55, Math.PI + .5, .07); rib(P, sd, .125, .042, { c });
    /* the outer hoop and the lattice that ties it on: a girder */
    const Q = host.calm || S.bold > .3 ? null : loop(c, [1, 0, 0], UP, .12, Math.PI - .05, .33); if (P && Q) { rib(Q, sd, .07, .028, { c });
    if (two) { const o = arches[arches.length - 1].out; Q.forEach((q, i) => lanes.push([...mad(q, o[i], .17), .12])); }     // people walk along the top of it
    const s0 = Math.floor(R() * 50000), m = Math.round(Q.length / 3.2);
    const near = q => P.reduce((b, p) => dist(p, q) < dist(b, q) ? p : b);
    for (let i = 0; i < m; i++) { const a = Q[Math.round(i / m * (Q.length - 1))], b = Q[Math.round((i + 1) / m * (Q.length - 1))]; for (const z of [.05, -.05]) { const A = add(a, [0, 0, z]), N1 = near(b), n0 = near(a); rod(A, add(n0, [0, 0, z * 1.6]), .011, { seed: s0 }); rod(A, add(N1, [0, 0, z * 1.6]), .008, { seed: s0 + 1, metal: 1 }); } } }
  }
  if (S.ribs > 1 && !host.clear) { const b = host.bare[0], y = b ? clamp(b[1] - b[3] * S.bare * .95 - .10, -1.28, -.6) : -.72, c = [0, y, 0], v = norm([0, .10, 1]), side = norm(cross(v, [1, 0, 0])); rib(loop(c, [1, 0, 0], v, 0, TAU, .06, true), side, .075, .036, { c, closed: true }); }
  if (S.ribs > 2 && !host.clear && !host.slim) { const c = [0, cy, 0]; rib(loop(c, [0, 0, -1], UP, -.75, 1.62, .07), [1, 0, 0], .10, .04, { c }); }
  if (S.ribs > 3 && !host.clear && !host.slim) { const c = [0, .1, -.1], u = norm([1, .55, 0]), v = [0, 0, -1]; rib(loop(c, u, v, -.15, Math.PI + .15, .07), norm(cross(u, v)), .06, .032, { c }); }
  if (S.ribs > 4 && !host.clear && !host.slim) { const c = [0, .1, -.1], u = norm([1, -.75, 0]), v = [0, 0, -1]; rib(loop(c, u, v, -.15, Math.PI + .15, .09), norm(cross(u, v)), .055, .03, { c }); }

  /* piers and brackets that carry the stairs */
  for (const [p, n, o, t, hw, U] of piers) {
    if (two) { const q = mad(p, U, -TH * .55), d = hf.march(q, mul(o, -1), .9); if (d != null && d > .04) rod(q, mad(q, o, -d - .03), .026, { metal: 1 }); continue; }
    const q = mad(p, n, -.18), d = hf.march(q, mul(o, -1), .8); if (d != null && d > .04) { rod(q, mad(q, o, -d - .03), .022, { metal: 1 }); }
    const below = mad(q, o, hw * .55), t2 = S.plinth ? below[1] - floor : 0; let free = t2 > .16 && t2 < 1.5; for (let y = .12; y < t2 - .05 && free; y += .08) if (G.sd(mad(below, UP, -y)) < .035) free = false;
    if (free) { const s = Math.min(.055, t2 / 6); put('column', [below[0], floor, below[2]], t, UP, cross(t, UP), [s, t2 / 3.96, s], { tile: 1 }); }
  }

  /* ── giant ribbons: long bands that wind round the whole object, clear of everything, and close on themselves. They may carry words ── */
  const R4 = rng(S.seed * 19 + 11), tapes = [], text = S.bands > 0 && S.bandT ? strokes(S.bandT) : null;
  for (let k = 0; k < Math.round(S.bands || 0); k++) {
    const w = R4.f(.085, .15) * (k ? 1 : 1.25), h = .013; let best = null;
    for (let i = 0; i < 60; i++) {
      const turns = R4.pick([1, 1, 2]), q = turns === 1 ? R4.pick([2, 3]) : R4.pick([1, 3]), A = R4.f(.30, .85), ph = R4() * TAU, up0 = R4.f(-.05, .35), lean = norm([R4.f(-1, 1) * .8, 1, R4.f(-1, 1) * .6]), u = perp(lean), v = cross(lean, u), n = 150 * turns, D = [], r = [];
      for (let j = 0; j < n; j++) { const t = j / n * TAU, la = up0 + A * Math.sin(q * t + ph), a = t * turns, d = add(mul(add(mul(v, Math.cos(a)), mul(u, Math.sin(a))), Math.cos(la)), mul(lean, Math.sin(la))); D.push(d); const m = hf.march(mad([0, .05, 0], d, 2.6), mul(d, -1), 2.4, .02); r.push(m == null ? .7 : 2.6 - m); }
      const s = smoothMax(r, 9, true).map((v, j) => Math.min(2.2, Math.max(v, .85) + .30 + w * .5 + .13 * Math.cos(q * j / n * TAU + ph) + .16 * Math.max(0, Math.sin(q * 2 * j / n * TAU + ph * 1.7)))), P = D.map((d, j) => mad([0, .05, 0], d, s[j])); let bad = 0;
      P.forEach((p, j) => { if (p[1] < floor + w + .05) bad += 4; if (j % 3) return; if (p[2] > .1) for (const b of host.bare) if (Math.hypot(p[0] - b[0], p[1] - b[1]) < b[3] * S.bare * .95 + w * .6) { bad += 7; break; } if (inLane(p, w * .6)) bad += 1.5; for (const T of tapes) for (let z = 0; z < T.length; z += 6) if (dist(T[z], p) < .26) { bad += 1.2; break; } }); bad = bad / n + (turns === 1 ? .1 : 0); if (!best || bad < best.bad) best = { bad, P, n };
    }
    const { P, n } = best; { let x = 0; P.forEach((p, j) => { x += (P[(j + 1) % n][0] - p[0]) * Math.max(0, p[2]); }); if (x < 0) P.reverse(); }      // words read from left to right in front
    const g = j => P[(j + n) % n], roll = R4.f(.2, .5), rp = R4() * TAU, line = [], T = [], out = [], side = [];
    for (let j = 0; j <= n; j++) { const t = norm(sub(g(j + 1), g(j - 1))), o0 = tangent(t, sub(g(j), [0, .05, 0])), o = rotAbout(o0, t, roll * Math.sin(2 * j / n * TAU + rp)); line.push(g(j)); T.push(t); out.push(o); side.push(cross(o, t)); }
    const own = text && text.long > 0, z = [zone(own ? Z.PLAIN : k % 2 ? Z.ORN : Z.BAND, kk()), zone(Z.METAL, kk()), zone(Z.BAND, kk())]; B.strap(line, out, side, w, h, [...z, zone(Z.METAL, kk())], { open: true });
    for (const s of [1, -1]) B.tube(line.slice(0, n).map((p, j) => mad(p, side[j], s * w)), .011, 6, zone(Z.METAL, kk()), { closed: true, tu: 1 });
    if (own) {      // raised letters, all the way round, with a bead between
      const S1 = [0]; for (let j = 1; j <= n; j++) S1.push(S1[j - 1] + dist(line[j], line[j - 1])); const all = S1[n], big = w * 1.16, wide = big * .80, step0 = (text.long + 1.5) * wide, reps = Math.max(1, Math.min(14, Math.floor(all / step0))), step = all / reps, squeeze = Math.min(1, (step - wide) / ((text.long + .6) * wide)); const ink = zone(Z.DARK, kk()), bead = zone(Z.METAL, kk());
      const on = (s, v, up) => { s = ((s % all) + all) % all; let lo = 0, hi = n; while (hi - lo > 1) { const m = lo + hi >> 1; S1[m] <= s ? lo = m : hi = m; } const f = (s - S1[lo]) / (S1[hi] - S1[lo] || 1), o = norm(lerp3(out[lo], out[hi], f)); return mad(mad(lerp3(line[lo], line[hi], f), norm(lerp3(side[lo], side[hi], f)), v), o, up); };
      for (let i = 0; i < reps; i++) { for (const L of text.lines) { const Q = []; for (let j = 1; j < L.length; j++) { const m = Math.max(1, Math.ceil(Math.abs(L[j][0] - L[j - 1][0]) * 3)); for (let e = j === 1 ? 0 : 1; e <= m; e++) { const f = e / m; Q.push(on(i * step + (mix(L[j - 1][0], L[j][0], f) + .5) * wide * squeeze, (mix(L[j - 1][1], L[j][1], f) - .5) * big, h + .002)); } } if (Q.length > 1) B.tube(Q.filter((q, j) => !j || dist(q, Q[j - 1]) > 1e-4).length > 1 ? Q.filter((q, j) => !j || dist(q, Q[j - 1]) > 1e-4) : [Q[0], mad(Q[0], T[0], .004)], w * .085, 6, ink, { tu: 1, caps: true }); } const s = i * step + step - .35 * wide, c = on(s, 0, h); B.sphere(c, w * .20, 6, 10, bead); }
    }
    tapes.push(P); P.forEach((p, j) => { if (j % 4 === 0) lanes.push([...p, w * 1.15 + .02]); });
  }

  const snakes = S.serpents > 0 ? serpents({ S, hf, floor, host, lanes, inLane, smoothMax }, Math.round(S.serpents)) : null;
  if (S.bold > 0) sweeps({ S, hf, floor, host, lanes, inLane, smoothMax, B, kk, put, frame }, Math.max(1, Math.round(S.bold * 5)));

  /* ── scrolls: arms out of round mouths. They move, so nothing may grow on them ── */
  const coils = [];
  for (let k = 0; k < S.coils; k++) {
    const r0 = R.f(.078, .125) * S.coilSize; let best = null;
    for (let i = 0; i < 70; i++) {
      const q = spot(.0); if (!q || q.p[1] < floor + .25 || inLane(q.p, r0 * 1.6) || bare(q.p, r0 * 1.5) < .5) continue;
      const arch = R.ok(.3), c = route(q, r0, R, G, { run: R.f(.35, 1.0) * S.coilSize, arch, curl: S.curl, turns: R.f(1.35, 1.8), hand: R.ok(.5) ? 1 : -1, spikes: R.ok(.6) }); if (!c) continue;
      /* judge it: clear of stairs, faces and other arms, off the floor, and turned to the front */
      let bad = 0, front = 0; c.P.forEach((p, j) => { const r = c.W[j]; if (inLane(p, r)) bad += 1.4; if (bare(p, r) < .35) bad += .7; if (p[1] < floor + r) bad += 2; if (Math.hypot(p[0], p[1], p[2]) > 2.35) bad++; front += c.N[j][2] + p[2] * .3; });
      if (c.hole && (inLane(c.hole.p, r0) || c.hole.p[1] < floor + .1)) bad += c.P.length * .2;
      const v = bad / c.P.length * 6 - front / c.P.length * .55 - c.L * .12; if (bad < c.P.length * .16 && (!best || v < best.v)) best = { c, v };
    }
    if (!best) continue; const c = best.c; coils.push(c);
    put('port', mad(seat(c.root.p, c.root.n, r0 * 1.4), c.root.n, -.004), ...frame(c.root.n), r0 * 1.85, { tile: 1 });
    if (c.arch) put('port', seat(c.hole.p, c.hole.n, c.hole.r), ...frame(c.hole.n), c.hole.r * 1.85, { tile: 1 });
    else { const o = mad(c.hole.p, c.hole.n, .02), t = G.march(o, mul(c.hole.n, -1), 1); if (t != null) { const p = mad(o, c.hole.n, -t), n = G.grad(p, .1); put('port', seat(p, n, c.hole.r), ...frame(n), Math.min(c.hole.coil * .62, .2), { tile: 1 }); lanes.push([...p, c.hole.coil * .8]); } }
    c.P.forEach((p, j) => { if (j % 2 === 0) lanes.push([...p, c.W[j] * 1.25]); });
  }

  if (S.maws > 0) mouths({ S, G, floor, put, frame, lanes, inLane, bare, spot, seat, room }, S.maws, coils);
  (host.whorls || []).forEach((w, i) => coils.push(fixed(w, i < 2)));

  /* ── parts, large to small ── */
  const D = S.density, tops = [], posts = []; const spinOK = () => (R.ok(.5) ? 1 : -1) * R.f(.18, .6);
  const usable = (p, r, k) => p[1] > floor - .02 && Math.hypot(p[0], p[2]) < 2.45 && !inLane(p, r * k) && R() < bare(p, r * .9);
  /* a gear may be half buried, but not hang over the edge of the plinth */
  const overEdge = (c, Y, r) => c[1] - r * Math.sqrt(Math.max(0, 1 - Y[1] * Y[1])) < floor + .03 && flat(c) + r > 1.98;
  const gears = (c, X, Y, W, first, mod, chainN) => {
    /* one gear, then others that really mesh with it */
    let cur = { part: first, c, w: spinOK(), ph: R() * TAU }; const all = [cur];
    const radius = g => GEAR_TEETH[g.part] * mod;
    for (let k = 0, tries = 0; k < chainN && tries < 14; tries++) {
      const A = R.pick(all), part = R.pick(['gear12', 'gear12', 'gear20']), nb = GEAR_TEETH[part], na = GEAR_TEETH[A.part], al = R() * TAU, dir = add(mul(X, Math.cos(al)), mul(W, Math.sin(al)));
      const r2 = nb * mod, q = mad(A.c, dir, (na + nb) * mod * 1.02); if (all.some(g => g !== A && dist(g.c, q) < (radius(g) + r2) * 1.06)) continue;
      const s = G.sd(q); if (s < .02 || s > r2 * .95 || inLane(q, r2) || overEdge(q, Y, r2) || bare(q, r2) < .5) continue;
      const fa = (al + A.ph) / (TAU / na) - .5, db = .5 - (fa - Math.floor(fa)); const g = { part, c: q, w: -A.w * na / nb, ph: (db + .5) * TAU / nb - al - Math.PI };
      all.push(g); k++;
    }
    for (const g of all) {
      const r = radius(g), low = mad(g.c, Y, -r * .1); put(g.part, low, X, Y, W, r, { spin: g.w, phase: g.ph });
      const down = G.march(low, mul(Y, -1), .7); if (down != null && down > .01) rod(mad(low, Y, r * .1), mad(low, Y, -down - .03), Math.max(.012, r * .13), { metal: 1 });
      else { const n = G.grad(g.c), t = G.march(g.c, mul(n, -1), .9); if (t != null) rod(g.c, mad(g.c, n, -t - .04), Math.max(.012, r * .11), { metal: 1 }); }
    }
    return all.map(g => [g.c, radius(g)]);
  };
  const gearAt = (p, n, big) => {
    const mod = (big ? R.f(.0125, .019) : R.f(.0065, .0105)) * S.size, part = big ? R.pick(['gear32', 'gear20', 'gear20', 'gear32']) : R.pick(['gear12', 'gear20', 'gear12']), r = GEAR_TEETH[part] * mod;
    let X, Y, W, c;
    if (R.ok(.55)) { /* on edge, facing out of the outline */ Y = tangent(n, Math.abs(n[2]) > .8 ? [R.f(-1, 1), R.f(-1, 1), 0] : [0, 0, 1]); W = n; X = cross(Y, W); c = mad(p, n, r * R.f(.25, .62)); if (bare(c, r) < .4) return false; }
    else { [X, Y, W] = frame(n); c = mad(seat(p, n, r), n, r * .3 + R.f(.02, .10)); }
    const done = room(big ? 'big' : 'mid', c, r, .8); if (!done || inLane(c, r) || overEdge(c, Y, r)) return false;
    const made = gears(c, X, Y, W, part, mod, big ? R.i(1, 3) : R.i(0, 2)); done();
    for (const [q, rr] of made) G.stampBox(q, X, Y, W, [rr * .75, rr * .12, rr * .75]);
    return true;
  };
  const stand = (part, p, n, s, hgt, o) => {      // a part standing on the surface, stamped so others can grow on it
    o = o || {}; let [X, Y, W] = frame(n, o.want); const k = R.i(0, 3); for (let i = 0; i < k; i++) [X, W] = [W, mul(X, -1)];
    const q = seat(p, Y, s), ss = [s, s * (o.sy || 1), s]; put(part, q, X, Y, W, ss, o);
    if (o.stamp !== false) G.stampBox(mad(q, Y, hgt * ss[1] / 2), X, Y, W, [s * (o.fat || .9), hgt * ss[1] / 2, s * (o.fat || .9)]);
    const e = mad(q, Y, hgt * ss[1]); if (Y[1] > .85) tops.push([e, s]); posts.push(e); return true;
  };

  const skulls = Math.round(S.skulls);
  if (skulls > 0) {   // a few set by hand where they balance the picture, the rest where they land
    const sets = host.clear ? [[-1.28, 1.30, .13, .4], [1.34, 1.26, .11, -.4], [.35, 1.72, .08, .1]] : [[-1.32, 1.02, .34, .5], [1.42, .95, .22, -.6], [.35, 1.72, .15, .1]];
    for (let i = 0; i < Math.min(skulls, S.plinth ? 3 : 0); i++) { const [x, z, s, yaw] = sets[i], p = [x, floor + s * 1.0, z]; if (flat(p) + s * .6 > 2.0 || inLane([x, floor + s * .5, z], s * .5) || G.sd(p) < s * .55) continue; const f = norm([Math.sin(yaw), 0, Math.cos(yaw)]); put('skull', p, cross(UP, f), UP, f, s, { tile: 2 }); G.stampBox(p, cross(UP, f), UP, f, [s * .7, s * .95, s * .8]); room('big', p, s, 0)(); }
    for (let i = 0, k = 3; k < skulls && i < 400; i++) { const q = spot(.05); if (!q || q.n[1] < .1) continue; const s = R.f(.09, .20) * S.size, p = mad(q.p, UP, s * .85); if (!usable(p, s, 1) || !room('big', p, s, .9)) continue; const f = norm([p[0] * .8, 0, p[2] + .5]); put('skull', p, cross(UP, f), UP, f, s, { tile: 1 }); G.stampBox(p, cross(UP, f), UP, f, [s * .7, s * .95, s * .8]); room('big', p, s, .9)(); k++; }
  }

  const BIG = [['housing', 1.16, 3], ['block', 1.5, 3], ['turret', 2.5, 2.4], ['drum', 1.4, 2], ['dome', .8, 1.4], ['column', 3.9, 1.2], ['sun', .3, 1.5], ['port', .4, 1.8], ['horn', 1.6, 1.5]];
  const MID = [['drum', 1.4, 2], ['housing', 1.16, 1.6], ['block', 1.5, 2], ['gauge', .5, 2.6], ['flange', 1, 2], ['dome', .8, 1.6], ['piston', 2.8, 1.8], ['wheel', .9, 2], ['spring', 2.4, 1], ['medal', .2, 2.4], ['port', .4, 2.4], ['sun', .3, 1.6], ['turret', 2.5, 2.2], ['finial', 2.2, 1.6], ['horn', 1.6, 1.3], ['column', 3.9, .6]];
  const SML = [['pearl', 1.2, 4], ['medal', .2, 3], ['gauge', .5, 1.6], ['flange', 1, 2], ['dome', .8, 2], ['finial', 2, 1.6], ['drum', 1.4, 1.5], ['wheel', .9, .8], ['piston', 2.8, 1], ['block', 1.4, 1.4], ['turret', 2.5, .8]];
  const R2 = rng(S.seed * 13 + 5);                           // odd gizmos take the place of other parts, so nothing else changes
  const R3 = rng(S.seed * 17 + 9);                           // and so do fractals and spirals
  const wpick = L => { let t = 0; for (const q of L) t += q[2]; let x = R() * t; for (const q of L) if ((x -= q[2]) <= 0) return q; return L[0]; };
  const area = clamp(host.sampler.area / 18, .5, 1.6);
  const layer = (cls, L, count, r0, r1, gap, gearP) => {
    const want = Math.round(count * D * area); let n = 0;
    for (let i = 0; i < want * 14 && n < want; i++) {
      const q = spot(); if (!q) continue; const r = R.f(r0, r1) * S.size;
      if (R() < gearP * S.gears) { if (usable(q.p, r, .7) && gearAt(q.p, q.n, cls === 'big')) n++; continue; }
      const [part, h] = wpick(L), tall = h > 2, s = tall ? r * .55 : r; if (!usable(mad(q.p, q.n, h * s * .4), s, .8)) continue; if (tall && inLane(mad(q.p, q.n, h * s), s)) continue;
      const ok = room(cls, q.p, s, gap); if (!ok || sag(q.p, q.n, s * .8) > s * .75) continue;
      /* tall things stand upright where they can */
      let nn = q.n; if (tall && nn[1] > -.1) nn = norm(mad(nn, UP, part === 'turret' || part === 'column' ? 1.6 : .5));
      let odd = cls !== 'sml' && R2() < .17 * (S.gizmos || 0) ? instead(part, R2) : part, grand = 1;
      const x = R3(), f = .15 * (S.fractals || 0), w = .15 * (S.spirals || 0), m = Math.max(1, (f + w) / .92); if (cls !== 'sml' && odd === part && x * m < f + w) { odd = instead(part, R3, x * m < f ? 'fractals' : 'spirals'); if (odd !== part) grand = cls === 'big' ? 1.3 : 1.15; }
      stand(odd, q.p, nn, s * grand, h, { spin: (SPINS[odd] || 0) * (R2() < .5 ? 1 : -1), stamp: cls !== 'sml', fat: tall ? .8 : .9 }); ok(); n++;
    }
  };
  let topmost = -9; for (let i = 1; i < host.mesh.v.length; i += 9) topmost = Math.max(topmost, host.mesh.v[i]);
  /* showpieces: a few large fractals and spirals, some on the plinth and the rest where they are seen from the front */
  const shows = []; for (const [kind, sets] of [['fractals', FRACTALS], ['spirals', SPIRALS]]) { const n = Math.round(3 * (S[kind] || 0)), all = sets.flatMap((L, k) => L.map(id => [id, k])); let bag = []; for (let i = 0; i < n; i++) { if (!bag.length) bag = all.slice(); shows.push([...bag.splice(Math.floor(R3() * bag.length), 1)[0], i % 3 === 0 && S.plinth]); } }
  shows.sort((a, b) => (b[2] ? 1 : 0) - (a[2] ? 1 : 0)); let crowns = Math.max(S.fractals || 0, S.spirals || 0) > 1.4 ? 1 : 0;
  for (const [id, k, low] of shows) for (let i = 0; i < 300; i++) {
    const crown = !low && k > 0 && crowns > 0 && i < 200;
    const h = [.75, 1.8, 3][k], s = (crown ? .40 : low ? R.f(.21, .29) : R.f(.22, .33)) * S.size * [1.1, 1, .72][k]; let p, n;
    if (low) { const a = R.f(-1.5, 1.5), r = R.f(1.25, 1.8); p = [Math.sin(a) * r, floor, Math.cos(a) * r]; n = UP; if (flat(p) + s > 1.95 || G.sd([p[0], floor + s, p[2]]) < s * .95) continue; }
    else { const q = spot(.05); if (!q || q.n[2] < -.15 && q.n[1] < .5 || q.p[1] < floor + .12 || crown && (q.n[1] < .72 || q.p[1] < topmost - .22)) continue; p = q.p; n = k && q.n[1] > -.1 ? norm(mad(q.n, UP, .7)) : q.n; if (sag(p, q.n, s * .8) > s * .7) continue; }
    if (!usable(mad(p, n, h * s * .4), s, .8) || inLane(mad(p, n, h * s), s)) continue; const ok = room('big', p, s, .85); if (!ok) continue;
    stand(id, p, n, s, h, { spin: (SPINS[id] || 0) * (R3() < .5 ? 1 : -1), tile: 1, fat: .85 }); ok(); if (crown) crowns--; break;
  }
  /* a totem: a sun on the crown and emblems one below the other. The other half of the picture is this one again, turned round (main.js) */
  if (S.totem) {
    const c = [0, 2.7, 0], t = G.march(c, [0, -1, 0], 4); let y = t == null ? 1.4 : 2.7 - t; y = Math.min(y, 1.72); put('column', [0, y - .05, 0], [1, 0, 0], UP, [0, 0, 1], [.05, .36 / 3.96, .05], { tile: 1 }); for (const s of [1, -1]) { put('sun', [0, y + .56, s * .01], [s, 0, 0], [0, 0, s], UP, .27, { tile: 1, seed: S.seed + 5 }); } lanes.push([0, y + .5, 0, .34]);
    let k = 0; for (let q = Math.min(1.25, y - .22); q > floor + .16;) { const r = [.15, .11, .17, .12][k % 4] * S.size, o = [0, q, 2.6], m = G.march(o, [0, 0, -1], 5); q -= r * 2.1; if (m == null) continue; const p = mad(o, [0, 0, -1], m), n = norm(lerp3([0, 0, 1], G.grad(p, .12), .4)); n[0] = 0; if (bare(p, r * .7) < .25) continue; put(['medal', 'sun', 'port', 'gauge'][k % 4], mad(p, n, -.01), ...frame(norm(n)), r, { tile: 1, seed: S.seed + 40 + k }); room('big', p, r, .8) && room('big', p, r, .8)(); G.stampBox(p, ...frame(norm(n)), [r * .9, r * .12, r * .9]); k++; }
  }
  /* mushrooms, some with a town on the cap, and spiky plants. They look for the light: whatever the slope, they turn upward */
  const sprout = (kinds, n, r0, r1, up) => {
    for (let i = 0, k = 0; i < n * 60 && k < n; i++) {
      const giant = k < n * .22, onG = R4.ok(giant ? .55 : .3); let q; if (onG && S.plinth) { const a = giant ? R4.f(-1.9, 1.9) : R4() * TAU, r = R4.f(.9, 1.85); q = { p: [Math.sin(a) * r, floor, Math.cos(a) * r], n: UP }; if (G.sd([q.p[0], floor + .12, q.p[2]]) < .09) continue; } else { const p0 = host.sampler.sample(R4), n0 = hf.grad(p0), o = mad(p0, n0, .6), t = G.march(o, mul(n0, -1), .7); if (t == null) continue; const p = mad(o, n0, -t); q = { p, n: G.grad(p, .07) }; }
      if (q.n[1] < -.25 || q.p[1] < floor - .01) continue; const [id, h] = R4.pick(kinds), s = (giant ? R4.f(r1 * 1.7, r1 * 2.6) : R4.f(r0, r1)) * S.size * (id === 'shroomtown' && !giant ? 1.3 : 1), n1 = norm(mad(q.n, UP, up)), top = mad(q.p, n1, h * s * .78); if (onG && flat(q.p) + s * .5 > 1.98) continue;
      if (inLane(top, s) || inLane(mad(q.p, n1, h * s * .3), s * .3) || bare(top, s * .8) < .6 || G.sd(top) < s * .62 || top[1] > 2.35) continue; const ok = room('big', top, s, .8); if (!ok) continue; stand(id, q.p, n1, s, h, { stamp: false, tile: 1 }); G.stampBox(mad(q.p, n1, h * s * .8), ...frame(n1), [s * .7, h * s * .16, s * .7]); G.stampBox(mad(q.p, n1, h * s * .3), ...frame(n1), [s * .15, h * s * .3, s * .15]); ok(); k++;
    } };
  if (S.shrooms > 0) sprout(SHROOMS, Math.round(16 * S.shrooms * area), .055, .115, 1.7);
  if (S.plants > 0) sprout(PLANTS, Math.round(20 * S.plants * area), .06, .125, .9);
  layer('big', BIG, 46, .13, .25, .82, .42);

  /* ── pipes: walk the surface with square industrial bends ── */
  const pipe = (r, L, bundle) => {
    let s; for (let i = 0; i < 40 && !s; i++) { const q = spot(.03); if (q && bare(q.p, .05) > .5 && !inLane(q.p, .08)) s = q; } if (!s) return;
    const h = r * 1.5 + R.f(.0, .06), ds = .04; let p = G.settle(mad(s.p, s.n, h), h), n = G.grad(p), t = tangent(n, R.ok(.5) ? UP : [1, 0, .4]); if (R.ok(.5)) t = mul(t, -1);
    const P = [mad(p, n, -h - r), p], N = [n, n]; let run = 0, turn = 0, w = 0, next = R.f(.2, .6);
    for (let k = 0; k < L / ds; k++) {
      if (turn) { t = rotAbout(t, n, w * Math.PI / 8); turn--; } else if ((run += ds) > next) { run = 0; next = R.f(.2, .75); turn = 4; w = R.ok(.5) ? 1 : -1; }
      let q = mad(p, t, ds); const e = clamp(G.sd(q) - h, -.05, .035); q = mad(q, G.grad(q), -e * .8);
      if (inLane(q, r) || bare(q, r) < .15 || q[1] < floor + r || G.sd(q) < -.01) { if (!turn) { turn = 4; w = R.ok(.5) ? 1 : -1; } t = rotAbout(t, n, w * Math.PI / 5); if (k > L / ds * .4) break; continue; }
      if (dist(q, p) < .012) break;
      n = G.grad(q); t = tangent(n, sub(q, p)); P.push(q); N.push(n); p = q;
    }
    if (P.length < 9) return; P.push(mad(p, n, -h - r)); N.push(n);
    const sm = P.map((q, i) => i && i < P.length - 1 ? lerp3(q, lerp3(P[i - 1], P[i + 1], .5), .5) : q);
    for (let b = 0; b < bundle; b++) {
      const off = (b - (bundle - 1) / 2) * r * 2.5, Q = sm.map((q, i) => { const T = norm(sub(sm[Math.min(sm.length - 1, i + 1)], sm[Math.max(0, i - 1)])); return mad(q, cross(N[i], T), off); });
      const fin = R(), z = zone(fin < .55 ? Z.BAND : fin < .8 ? Z.METAL : Z.PLAIN, kk()); B.tube(Q, r, r > .035 ? 14 : 9, z, { tu: 2, stretch: .8 });
      const sd = Math.floor(R() * 50000); let acc = .1;
      for (let i = 1; i < Q.length - 1; i++) { acc += dist(Q[i], Q[i - 1]); if (acc > .17 || i === 1 || i === Q.length - 2) { acc = 0; const T = norm(sub(Q[i + 1], Q[i - 1])), X = perp(T), W = cross(X, T); put('rodm', Q[i], X, T, W, [r * 1.34, r * .34, r * 1.34], { seed: sd }); put('rod', Q[i], X, T, W, [r * 1.18, r * .62, r * 1.18], { seed: sd + 1 }); } }
      for (const [q, m] of [[Q[1], N[1]], [Q[Q.length - 2], N[N.length - 2]]]) { const g = G.march(q, mul(m, -1), .3); if (g != null) put('flange', mad(q, m, -g - r * .3), ...frame(m), [r * 1.9, r * .8, r * 1.9], { seed: sd }); }
    }
    for (let i = 1; i + 2 < sm.length; i += 2) G.stampCap(sm[i], sm[i + 2], r * (1 + (bundle - 1) * .9));
  };
  const nPipe = Math.round(34 * S.pipes * area); for (let i = 0; i < nPipe; i++) { const fat = i < nPipe * .3; pipe((fat ? R.f(.032, .055) : R.f(.010, .024)) * S.size, R.f(.7, 2.2), fat ? 1 : R.pick([1, 1, 2, 3])); }

  layer('mid', MID, 200, .05, .11, .78, .24);

  /* ── ladders ── */
  for (let i = 0, k = 0; i < 260 && k < Math.round(9 * S.stairs / 2 * area); i++) {
    const q = spot(0); if (!q || Math.abs(q.n[1]) > .35) continue; const n = norm([q.n[0], 0, q.n[2]]), L = R.f(.35, .8), base = mad(q.p, n, .035); let ok = bare(base, .1) > .5;
    for (let y = 0; y <= L && ok; y += .08) { const s = G.sd(mad(base, UP, y)); if (s < .008 || s > .14 || inLane(mad(base, UP, y), .02)) ok = false; } if (!ok) continue; k++;
    const X = cross(UP, n), sd = Math.floor(R() * 50000); for (const s of [1, -1]) rod(mad(base, X, s * .042), mad(mad(base, X, s * .042), UP, L), .0065, { seed: sd, metal: 1 });
    for (let y = .03; y < L; y += .042) rod(mad(mad(base, X, -.042), UP, y), mad(mad(base, X, .042), UP, y), .0042, { seed: sd + 1 }); lanes.push([...mad(mad(base, UP, L * .5), n, .1), .12]);
    if (R() < S.people * .6) { const foot = mad(base, n, .035), y = L * R.f(.1, .55); put('climb', mad(foot, UP, y), mul(X, -1), UP, mul(n, -1), FIG); if (L - FIG * .8 > .16) actor('climb', { ladder: foot, lo: .02, hi: L - FIG * .8, y0: y, f: mul(n, -1), s: FIG }); }
  }

  layer('sml', SML, 760, .016, .042, .9, 0);

  /* ── rivets in rows, along straight runs ── */
  const nr = Math.round(150 * D * area * S.greeble);
  for (let i = 0; i < nr; i++) {
    const q = spot(); if (!q || bare(q.p, 0) < R()) continue; let p = q.p, n = q.n, t = tangent(n, R.ok(.5) ? UP : [1, 0, 0]); const s = R.f(.007, .013), sd = Math.floor(R() * 60000), part = R.ok(.7) ? 'rivet' : 'pearl';
    for (let k = 0; k < 9; k++) { if (Math.abs(G.sd(p)) > .02 || inLane(p, 0)) break; put(part, mad(p, n, -.002), ...frame(n), s, { seed: sd }); p = G.settle(mad(p, t, s * 4.2), 0); n = G.grad(p); t = tangent(n, t); }
  }
  /* pearls round the edge of the bare window, like a setting round a stone */
  if (S.bare > .2) for (const b of host.bare) {
    const N = Math.round(b[3] * S.bare * 76), sd = Math.floor(R() * 60000);
    for (let i = 0; i < N; i++) { const a = i / N * TAU, r = b[3] * S.bare * .97, o = [b[0] + Math.cos(a) * r, b[1] + Math.sin(a) * r, 2.6], t = hf.march(o, [0, 0, -1], 3.2); if (t == null) continue; const p = mad(o, [0, 0, -1], t); if (p[2] < b[2] - .9 || G.sd(mad(p, hf.grad(p), .02)) < .008 || inLane(p, 0)) continue; put(i % 6 ? 'pearl' : 'medal', p, ...frame(hf.grad(p)), i % 6 ? .017 : .034, { seed: sd + (i % 6 ? i % 2 : 5) }); }
  }

  if (host.rim) { const sd = Math.floor(R() * 60000); host.rim.forEach(([x, y], i) => { if (y > floor + .02) put(i % 7 ? 'pearl' : 'medal', [x, y, host.deep - .004], ...frame([0, 0, 1]), i % 7 ? .0125 : .019, { seed: sd + (i % 7 ? i % 2 : 5) }); }); }

  /* ── chains and cables ── */
  const chain = (p, L) => { const s = .0165, st = s * 2.12, n = Math.floor(L / st), sd = Math.floor(R() * 60000); for (let i = 0; i < n; i++) { const q = mad(p, UP, -(i + .5) * st); i % 2 ? put('link', q, [1, 0, 0], UP, [0, 0, 1], s, { seed: sd }) : put('link', q, [0, 0, 1], UP, [-1, 0, 0], s, { seed: sd }); } const e = mad(p, UP, -n * st); if (R.ok(.6)) put('lantern', e, [1, 0, 0], UP, [0, 0, 1], R.f(.035, .06), { house: 3 }); else { const r = R.f(.03, .06); put('ball', mad(e, UP, -r), [1, 0, 0], UP, [0, 0, 1], r); } };
  const nc = Math.round(16 * S.chains), hang = arches.flatMap(a => a.P.filter((p, i) => p[1] > .1 && i % 3 === 0).map(p => mad(p, UP, -a.h)));
  for (let i = 0, k = 0; i < 300 && k < nc && hang.length; i++) { let p = R.pick(hang); p = add(p, [0, 0, R.f(-.1, .1)]); if (G.sd(mad(p, UP, -.1)) < .02) continue; const L = Math.min(R.f(.2, 1.0), (G.march(mad(p, UP, -.08), [0, -1, 0], 2) || .9) - .10); if (L < .14 || bare(mad(p, UP, -L * .6), 0) < .1 && R.ok(.7) || !room('chain', p, .05, 1)) continue; room('chain', p, .05, 1)(); chain(p, L); k++; }
  const nCable = Math.round(22 * S.chains);
  for (let i = 0, k = 0; i < 400 && k < nCable && posts.length > 4; i++) { const a = R.pick(posts), b = R.pick(posts), d = dist(a, b); if (d < .35 || d > 1.5) continue; const sag2 = d * R.f(.08, .25), P = []; let ok = true; for (let j = 0; j <= 16; j++) { const t = j / 16, q = lerp3(a, b, t); q[1] -= sag2 * 4 * t * (1 - t); if (j > 1 && j < 15 && (G.sd(q) < .01 || bare(q, 0) < .3 || inLane(q, 0))) ok = false; P.push(q); } if (!ok) continue; B.tube(P, .0058, 5, zone(R.ok(.5) ? Z.PLAIN : Z.METAL, kk()), { tu: 1 }); k++; }

  /* ornaments, moons and small balloons that hang from whatever juts out; and globes of wire and bottles */
  const dangle = (R4, n, sizes, long1, pick, tidy) => { const sd = zone(Z.METAL, kk()); for (let i = 0, k = 0; i < 900 && k < n; i++) {
    let p, peg = null; const r = R4.f(...sizes) * S.size; if (hang.length && R4.ok(.45)) p = add(R4.pick(hang), [0, 0, R4.f(-.12, .12)]); else { const p0 = host.sampler.sample(R4), n0 = hf.grad(p0); if (n0[1] > .35 || p0[1] < floor + .5) continue; const o = mad(p0, n0, .7), t = G.march(o, mul(n0, -1), .8); if (t == null) continue; p = mad(o, n0, -t - .01); const out = norm([n0[0], .15, n0[2]]), e = mad(p, out, r * 1.5 + .05); if (G.sd(e) < r * .9) continue; const p1 = p; peg = () => { rod(mad(p1, out, -.03), e, .008, { metal: 1 }); put('ball', e, [1, 0, 0], UP, [0, 0, 1], .014); }; if (!tidy) { peg(); peg = null; } p = e; }
    const L = R4.f(.05, long1), long = L + r * 3; let free = p[1] - long > floor + .03; for (let y = L; y <= long && free; y += .05) if (G.sd([p[0], p[1] - y, p[2]]) < r * .85 || inLane([p[0], p[1] - y, p[2]], r)) free = false; if (!free || bare([p[0], p[1] - L - r, p[2]], r) < .4 || !room('chain', p, r * 1.4, 1)) continue; room('chain', p, r * 1.4, 1)(); if (peg) peg(); const e = mad(p, UP, -L); B.tube([p, e], .004, 5, sd, { tu: 1 }); const a = R4.f(-.5, .5) + (p[2] < 0 ? Math.PI : 0) + p[0] * .5, f = [Math.sin(a), 0, Math.cos(a)]; put(pick(R4), e, cross(UP, f), UP, f, r, { tile: 1 }); k++; } };
  if (S.hangs > 0) dangle(R4, Math.round(22 * S.hangs), [.045, .095], .34, q => q.ok(.6) ? 'bauble' : 'crescent');
  if (S.globes > 0) {
    const R7 = rng(S.seed * 41 + 13); dangle(R7, Math.round(15 * S.globes), [.06, .125], .62, q => q.pick(['globe', 'globe', 'flask', 'flagon']), true);
    /* and larger ones that stand: on the very top, and round the foot */
    const stand1 = (x, z, r) => { const t = G.march([x, 2.7, z], [0, -1, 0], 4.3); if (t == null) return false; const y = 2.7 - t, p = [x, y + r, z]; if (inLane(p, r * .8) || y + r * 2 > 2.6) return false; for (let a = 0; a < TAU; a += .9) if (G.sd([x + Math.cos(a) * r * .8, y + r * 1.1, z + Math.sin(a) * r * .8]) < .01) return false; put('drum', mad([x, y, z], UP, -.05), [1, 0, 0], UP, [0, 0, 1], [r * .5, r * .22, r * .5], { tile: 1 }); const f = R7() * TAU, F1 = [Math.sin(f), 0, Math.cos(f)], up = r * .30; put('globe2', [x, y + up + r * 2.28 - .05, z], cross(UP, F1), UP, F1, r, { tile: 1 }); G.stampBox([x, y + up + r * .9, z], [1, 0, 0], UP, [0, 0, 1], [r * .8, r * .9, r * .8]); lanes.push([x, y + up + r * .9, z, r]); return true; };
    if (S.globes > .4) stand1(0, 0, .24) || stand1(0, -.1, .17); for (let i = 0, k = 0; i < 60 && k < Math.round(3 * S.globes); i++) { const a = R7() * TAU, d = R7.f(1.55, 1.8), r = R7.f(.13, .22) * Math.min(1.2, S.size); if (S.plinth && Math.abs(Math.sin(a)) > .2 && stand1(Math.sin(a) * d, Math.cos(a) * d, r)) k++; }
  }

  /* ── armillary rings ── */
  const RD = host.clear ? [[[-.10, .16, .98], 1.98], [[.14, .06, .98], 1.84], [[.04, -.12, .98], 2.12], [[-.18, 0, .98], 1.70], [[.10, .16, .98], 2.24]] : [[[-.52, .36, .80], 1.98], [[.66, .62, .42], 1.84], [[.10, .97, .22], 2.12], [[-.80, .30, -.45], 2.06], [[.30, .22, .92], 2.24]];
  /* on a form with corners they are frames: square, or hexagonal */
  const RS = SIDES === 3 ? 4 : SIDES, rk = RS ? outline(RS, 0) : 1, sideOf = a => RS ? Math.round(a / (TAU / RS)) * TAU / RS : a, offCorner = a => RS ? TAU / RS / 2 - Math.abs(a - sideOf(a)) : 9;
  let riders = 0; for (let g = 0; g < Math.min(RD.length, S.rings); g++) {
    const N = norm(add(RD[g][0], [R.f(-.09, .09), R.f(-.09, .09), R.f(-.09, .09)])), r = RD[g][1] * S.ringR, u = perp(N), v = cross(N, u), c = [0, .08, host.clear ? -host.deep - .5 : 0], b = new Builder(), gap = .042;
    const dirAt = a => add(mul(u, Math.cos(a)), mul(v, Math.sin(a))), at = (a, q) => mad(c, dirAt(a), q * outline(RS, a)), circ = q => Array.from({ length: 160 }, (_, i) => at(i / 160 * TAU, q));
    b.tube(circ(r + gap), .013, 8, zone(Z.METAL, 1), { closed: true, tu: 1 }); b.tube(circ(r - gap), .013, 8, zone(Z.PLAIN, 2), { closed: true, tu: 1 });
    const group = g + 1, ties = 48; for (let i = 0; i < ties; i++) { const a = i / ties * TAU; rod(at(a, r - gap), at(a, r + gap), .0065, { group, metal: 1, seed: 900 + g }); }
    const ns = Math.round(7 * S.spheres); let a = R() * TAU; const balls = [];
    for (let i = 0; i < ns; i++) { const s = R.ok(.35) ? R.f(.12, .19) : R.f(.045, .10), p = at(a, r); balls.push([a, s]); put('ball', p, u, N, v, s, { group, tile: s > .11 ? 2 : 1, house: i % 3 ? 2 : 3 }); const t = cross(N, dirAt(sideOf(a))); for (const k of [1, -1]) put('rodm', mad(p, t, k * s * .97), N, t, cross(N, t), [gap * 1.7, .014, gap * 1.7], { group }); a += TAU / ns * R.f(.7, 1.3); }
    /* people ride the ring on both of its faces */
    if (two) for (let i = 0; i < Math.round(9 * E * S.people); i++) { const a = R() * TAU, v = R.ok(.55) ? 1 : -1, out = dirAt(sideOf(a)), foot = mad(at(a, r), out, v * (gap * rk + .013)); if (offCorner(a) < .08 || balls.some(b => Math.abs(((a - b[0] + Math.PI) % TAU + TAU) % TAU - Math.PI) * r < b[1] + .10)) continue; balls.push([a, .03]); const up = mul(out, v), M = standing(up, N), k = R.ok(.5) ? 1 : -1, s = FIG * R.f(.88, 1), w = R.ok(.35), part = w ? 'point' : 'stand', f = [0, 0, k]; put(part, foot, to(M, cross(UP, f)), up, to(M, f), s, { group }); riders++; actor(part, { M, f, s, [w ? 'wave' : 'idle']: 1 }); }
    rings.push({ c, axis: N, rate: (g % 2 ? -1 : 1) * (.10 + .03 * g), mesh: b.done() });
    /* arms that hold it to the machine */
    for (let i = 0, k = 0; i < 40 && k < 3; i++) { const q = at(R() * TAU, r), d = norm(sub([0, clamp(q[1], -1.2, 1.2) * .7, 0], q)), t = G.march(q, d, 1.6); if (t == null || t < .08 || t > 1.1 || bare(mad(q, d, t), 0) < 1 || inLane(mad(q, d, t), .05)) continue; const e = mad(q, d, t); rod(q, mad(e, d, .05), .013, { metal: 1 }); put('drum', mad(e, d, .03), ...frame(mul(d, -1)), .045); put('drum', q, ...frame(d), .032); put('rod', mad(q, d, t * .5), perp(d), d, cross(perp(d), d), [.024, .05, .024]); k++; }
  }

  /* hot-air balloons, drifting round it all */
  if (S.balloons > 0) { const groups = [1, -1].map((v, g) => { rings.push({ c: [0, 0, 0], axis: norm([g ? .05 : -.04, 1, .03]), rate: v * (.045 + .02 * g) }); return rings.length; }), n = Math.round(S.balloons); for (let i = 0; i < n; i++) { const g = i % 2, a = (i + R4.f(-.25, .25)) / n * TAU + (n < 3 ? .7 : 0), s = R4.f(.13, .20), r = g ? 2.02 : 1.86, y = R4.f(-.1, 1.0) + (g ? .35 : 0), p = [Math.sin(a) * r, y, Math.cos(a) * r], b = R4() * TAU, f = [Math.sin(b), 0, Math.cos(b)]; put('balloon', p, cross(UP, f), UP, f, s, { group: groups[g], tile: 1, house: 0 }); put('point', mad(p, UP, s * .20), cross(UP, f), UP, f, s * .72, { group: groups[g] }); } }

  /* ── figures, for scale ── */
  let folk = riders; const who = (part, p, f, route, M) => { const s = FIG * R.f(.92, 1.06), w = to(M, p); put(part, w, to(M, cross(UP, f)), to(M, UP), to(M, f), s, { walks: route && route.path }); folk++; if (!route || !route.path) { const c = room('folk', w, .06, 1); if (c) c(); } if (route) actor(part, { ...route, f, s, M }); };
  /* a stroll: feel forward over ground that is level, open and nobody else's */
  const stroll = (p, a) => {
    const P = [p]; for (let k = 0; k < 34; k++) {
      let hit = null; const want = a + R.f(-.25, .25);
      for (const d of [0, .35, -.35, .7, -.7, 1.1, -1.1]) {
        const q = add(p, [Math.sin(want + d) * RUN, 0, Math.cos(want + d) * RUN]), m = G.march(add(q, [0, .10, 0]), [0, -1, 0], .16); if (m == null) continue; q[1] += .10 - m;
        if (Math.abs(q[1] - p[1]) > .03 || flat(q) > 1.95 || G.grad(q, .07)[1] < .9 || G.sd(mad(q, UP, .12)) < .05 || inLane(q, 0) || !room('sml', q, .03, 1) || !room('path', q, .05, 1) || !room('folk', q, .05, 1)) continue;
        hit = [q, want + d]; break;
      }
      if (!hit) break; [p, a] = hit; P.push(p);
    }
    if (P.length < 7) return null; P.forEach(q => room('path', q, .05, 0)()); return P;
  };
  const np = Math.round(26 * S.people);
  for (const w of walks) {
    /* the longest stretch with headroom: machinery, floor or the form itself may close the rest, above all underneath */
    const open = w.line.map(q => { const a = to(w.M, [q[0], q[1] + .11, q[2]]), b = to(w.M, [q[0], q[1] + .19, q[2]]); return Math.min(a[1], b[1]) > floor + .03 && G.sd(a) > .045 && G.sd(b) > .035; }); let from = 0, n = 0, to1 = 0; if (!w.M) to1 = w.line.length; else open.forEach((ok, i) => { n = ok ? n + 1 : 0; if (n > to1 - from) { to1 = i + 1; from = i + 1 - n; } });
    if (to1 - from < 8) continue; const path = w.line.slice(from, to1).map(p => [p[0], p[1] + TREAD, p[2]]), side = w.out.slice(from, to1), T = w.T.slice(from, to1), sure = w.M ? 3 : 1;
    for (let i = 2; i < path.length - 1; i++) if (R() < .115 * S.people * sure || w.M && i % 12 === 3 && S.people > .3) { const edge = mad(path[i], side[i], .72 * w.hw), up = R.ok(.65) ? 1 : -1, q = R(); q < .72 ? who('stand', edge, mul(T[i], up), { path, side, hw: w.hw, at: i, dir: up }, w.M) : q < .86 ? who('stand', edge, side[i], { idle: 1 }, w.M) : who('point', edge, side[i], { wave: 1 }, w.M); actors.at(-1).on = w; i += 2; }
  }
  /* people for whom the wall is the floor. They keep their feet on the surface, whichever way it faces */
  const climb = (p, n) => {
    const P = [p], N = [n]; let t = rotAbout(perp(n), n, R() * TAU);
    for (let k = 0; k < 40; k++) {
      let hit = null; for (const d of [0, .4, -.4, .8, -.8, 1.2, -1.2]) {
        const v = rotAbout(t, n, d + R.f(-.15, .15)), o = mad(mad(p, v, RUN), n, .10), m = G.march(o, mul(n, -1), .17); if (m == null) continue; const q = mad(o, n, -m), nn = norm(lerp3(n, G.grad(q, .10), .5));
        if (dot(n, G.grad(q, .10)) < .86 || Math.abs(m - .10) > .035 || q[1] < floor + .15 || G.sd(mad(q, nn, .12)) < .07 || inLane(q, .02) || !room('sml', q, .03, 1) || !room('path', q, .05, 1) || !room('folk', q, .05, 1)) continue; hit = [q, nn, v]; break;
      }
      if (!hit) break; p = hit[0]; n = hit[1]; t = tangent(n, hit[2]); P.push(p); N.push(n);
    }
    if (P.length < 6) return null; P.forEach(q => room('path', q, .05, 0)()); return { path: P, ups: N, at: 0, dir: 1 };
  };
  const nw = Math.round(30 * E * S.people);
  for (let i = 0, k = 0; i < 900 && k < nw; i++) {
    const q = spot(0); if (!q || q.n[1] > .85 || q.p[1] < floor + .2 || inLane(q.p, .03) || G.sd(mad(q.p, q.n, .12)) < .07 || bare(q.p, 0) < .5 && R.ok(.55) || !room('folk', q.p, .07, 1) || !room('path', q.p, .06, 1) || !room('sml', q.p, .03, 1)) continue;
    const way = k % 4 < 3 ? climb(q.p, q.n) : null, M = standing(q.n, rotAbout(perp(q.n), q.n, R() * TAU)), s = FIG * R.f(.9, 1.04), part = way ? 'stand' : R.pick(['stand', 'point', 'rest']);
    put(part, q.p, M[0], M[1], M[2], s, { walks: way }); folk++; k++; if (way) actor(part, { ...way, f: M[2], s }); else { room('folk', q.p, .06, 0)(); if (part !== 'rest') actor(part, { M, f: [0, 0, 1], s, [part === 'point' ? 'wave' : 'idle']: 1 }); }
  }
  if (two && !host.calm && arches[1]) {      // along the top of the outer hoop
    const A = arches[1], P = [], N = []; let acc = 0; for (let i = 1; i < A.P.length; i++) { const L = dist(A.P[i], A.P[i - 1]); acc += L; while (acc >= RUN) { acc -= RUN; const k = 1 - acc / L, n = norm(lerp3(A.out[i - 1], A.out[i], k)); P.push(mad(lerp3(A.P[i - 1], A.P[i], k), n, A.h * 1.12)); N.push(n); } }
    let from = 0; for (let i = 0; i <= P.length; i++) if (i === P.length || G.sd(mad(P[i], N[i], .13)) < .06 || !room('folk', P[i], .06, 1) || !room('path', P[i], .05, 1)) { if (i - from >= 8) for (let k = 0; k < Math.ceil((i - from) / 14 * E * S.people); k++) { const path = P.slice(from, i); if (!k) path.forEach(q => room('path', q, .05, 0)()); const ups = N.slice(from, i), at = Math.min(path.length - 2, 1 + k * 11), M = standing(ups[at]), s = FIG * R.f(.92, 1.04); put('stand', path[at], M[0], M[1], M[2], s, { walks: true }); folk++; actor('stand', { path, ups, at, dir: 1, f: M[2], s }); } from = i + 1; }
  }
  for (let i = 0, k = 0; i < 600 && k < np; i++) {
    const onG = R.ok(.45); let q;
    if (!onG && tops.length && R.ok(.5)) { const t = R.pick(tops); q = { p: t[0], n: UP }; const m = G.march(add(q.p, [0, .12, 0]), [0, -1, 0], .3); if (m == null) continue; q.p = add(q.p, [0, .12 - m, 0]); } else q = spot(onG ? 1 : 0);
    if (!q || q.n[1] < .93 || inLane(q.p, 0) || G.sd(mad(q.p, UP, .12)) < .055 || !room('folk', q.p, .06, 1) || !room('path', q.p, .06, 1)) continue; const claim = room('folk', q.p, .06, 1);
    const a = Math.atan2(q.p[0], q.p[2]) + R.f(-1.2, 1.2), f = [Math.sin(a), 0, Math.cos(a)]; const part = R.pick(['stand', 'walk', 'walk', 'point', 'rest']), P = part === 'walk' ? stroll(q.p, a) : null; claim(); P ? who('stand', q.p, f, { path: P, at: 0, dir: 1 }) : who(part, q.p, f, part === 'point' ? { wave: 1 } : part === 'stand' ? { idle: 1 } : null); k++;
  }

  /* eyes that grew where nobody asked for one: on stalks, or peering out of a port */
  const eyeWide = host.eyes.map(() => .40);
  for (let i = 0, k = 0; i < 700 && k < (S.eyes || 0); i++) {
    const q = spot(.12); if (!q || q.p[1] < floor - .01 || inLane(q.p, .05) || bare(q.p, .05) < .7) continue; const r = R.f(.05, .125), L = R.ok(.7) ? R.f(.12, .36) : 0, n = norm(add(q.n, [R.f(-.3, .3), R.f(-.1, .4), R.f(-.3, .3)])), top = mad(q.p, n, L + r * .75);
    if (G.sd(top) < r * 1.05 && L || inLane(top, r) || !room('eye', top, r * 1.5, 1) || !room('folk', top, r + .05, 1) || !room('path', top, r + .05, 1)) continue; room('eye', top, r * 1.5, 0)();
    const f = frame(n); if (L) { const B1 = [q.p, mad(mad(q.p, n, L * .5), f[0], L * R.f(-.25, .25)), mad(q.p, n, L)], P = Array.from({ length: 9 }, (_, j) => { const t = j / 8; return lerp3(lerp3(B1[0], B1[1], t), lerp3(B1[1], B1[2], t), t); }); B.tube(P, t => r * (.42 - .16 * t), 8, zone(Z.BAND, kk()), { tu: 1 }); put('flange', mad(q.p, n, -.005), ...f, r * .55); } else put('port', mad(q.p, n, -.004), ...f, r * 1.7, { tile: 1 });
    put('eyeball', top, ...f, r, { tile: 1 }); eyeWide.push(1.15); k++;
  }

  /* ── animals: some stroll where people do, some walk up whatever there is ── */
  let beasts = 0; const nb = Math.round(19 * (S.critters || 0)), beast = (id, p, M, o) => { const c = CRITTERS[id], s = c.size * R.f(.85, 1.2); put(id, p, M[0], M[1], M[2], s, { tile: 1 }); actor(id, { gait: c.gait, pace: c.pace, stride: c.stride, f: M[2], s, ...o }); beasts++; };
  /* on the stairs, among the people and at their pace */
  for (const w of walks) for (let i = 3; i < w.line.length - 3; i++) if (R() < .05 * (S.critters || 0)) { const p = w.line[i], h = to(w.M, [p[0], p[1] + .15, p[2]]); if (G.sd(h) < .04 || h[1] < floor + .05) continue; let a = i, b = i; const ok = q => { const e = to(w.M, [q[0], q[1] + .13, q[2]]); return e[1] > floor + .03 && G.sd(e) > .035; }; while (a > 0 && ok(w.line[a - 1])) a--; while (b < w.line.length - 1 && ok(w.line[b + 1])) b++; if (b - a < 6) continue;
    const id = R.pick([...WALKERS, ...WALKERS, 'beetle', 'snail']), up = R.ok(.5) ? 1 : -1, M = [mul(cross(UP, w.T[i]), up), UP, mul(w.T[i], up)].map(v => to(w.M, v)); beast(id, to(w.M, p), M, { path: w.line.slice(a, b + 1), side: w.out.slice(a, b + 1), hw: w.hw, at: i - a, dir: up, M: w.M, f: mul(w.T[i], up), pace: 1 }); actors.at(-1).on = w; i += 4; }
  for (let i = 0, k = 0; i < 2600 && k < nb; i++) {
    const kind = k % 4; let q;
    const walks2 = kind < 2; q = spot(walks2 ? .5 : 0); if (!q || (walks2 ? q.n[1] < .93 : q.p[1] < floor + .1) || inLane(q.p, .02) || G.sd(mad(q.p, q.n, .12)) < .06 || !room('folk', q.p, .07, 1) || !room('path', q.p, .06, 1) || !room('eye', q.p, .05, 1) || bare(q.p, 0) < .3 && R.ok(.5)) continue;
    const id = R.pick(walks2 ? WALKERS : CLIMBERS); if (walks2) { const a = R() * TAU, P = stroll(q.p, a), M = standing(UP, [Math.sin(a), 0, Math.cos(a)]); if (P) beast(id, q.p, M, { path: P, at: 0, dir: 1 }); else if (i > 300) { room('folk', q.p, .07, 0)(); beast(id, q.p, M); } else continue; } else { const way = climb(q.p, q.n); if (!way) continue; const M = standing(q.n); beast(id, q.p, M, way); } k++;
  }

  if (S.pearls > 0) pearls({ S, hf, G, floor, put, bare, inLane, host }, S.pearls, S.lean);
  if (terrace) crowd({ S, G, floor, inLane }, terrace, S.crowds, S.lean, who);
  /* openwork: pearls round the larger openings, and inside, balls that shine and a winding stair */
  if (host.lace) {
    const R5 = rng(S.seed * 23 + 7), sd = Math.floor(R5() * 60000); for (const q of host.holes) { if (q[3] < .075) continue; const c = q.slice(0, 3), n = hf.grad(c, .08), u = perp(n), v = cross(n, u), r = q[3] + .013, N = Math.round(TAU * r / .031); for (let i = 0; i < N; i++) { const a = i / N * TAU, p = hf.settle(mad(mad(c, u, Math.cos(a) * r), v, Math.sin(a) * r), .002); if (G.sd(mad(p, hf.grad(p), .03)) < .008 || inLane(p, 0) || p[1] < floor + .02) continue; put(i % 6 ? 'pearl' : 'rivet', p, ...frame(hf.grad(p)), i % 6 ? .0125 : .016, { seed: sd + (i % 6 ? i % 2 : 5) }); } }
    host.inside.forEach((q, i) => { const c = q.slice(0, 3), r = q[3] * (i ? .62 : .5), z = zone(14, (i * 5 + S.seed) % 12); put('ball', c, [1, 0, 0], UP, [0, 0, 1], r, { house: i % 2 ? 2 : 3, tile: 2 }); for (let k = 0; k < 7; k++) { const d = norm([R5.f(-1, 1), R5.f(-1, 1), R5.f(-1, 1)]), p = mad(c, d, r + R5.f(.03, .12)); if (hf.sd(p) < -THIN) B.sphere(p, R5.f(.018, .04), 8, 12, z); } });
    const b = host.inside[0]; if (b && b[3] > .3) { const rr = b[3] * .80, w = b[3] * .17, z1 = zone(Z.ORN, kk()), z2 = zone(Z.METAL, kk()), da = RUN / rr; let y = floor + .02, k = 0, on = [], rail = []; const endRail = () => { if (rail.length > 3) B.tube(rail, .008, 6, z2, { tu: 1 }); rail = []; };
      for (let a = R5() * TAU; y < 1.9 && k < 160; a += da, y += RISE, k++) { const o = [Math.sin(a), 0, Math.cos(a)], t = [Math.cos(a), 0, -Math.sin(a)], p = [b[0] + o[0] * rr, y, b[2] + o[2] * rr]; if (hf.sd(p) > -.12 || hf.sd(mad(p, UP, .2)) > -.10) { endRail(); continue; } B.box(p, mul(t, RUN * .62), [0, RISE * .55, 0], mul(o, w), z1, .006); rail.push(add(mad(p, o, -w * .9), [0, .15, 0])); if (k % 2 === 0) rod(mad(p, o, -w * .9), add(mad(p, o, -w * .9), [0, .15, 0]), .005, { metal: 1 }); if (R5() < .16 * S.people) { const m = R5.ok(.5) ? 1 : -1; who(R5.ok(.7) ? 'stand' : 'point', mad(p, UP, RISE * .55), mul(t, m), null); } } endRail(); }
  }
  const baked = B.done(); folk -= settle(host, baked, inst, actors); for (let i = actors.length; i--;) if (actors[i].s < 1e-3) actors.splice(i, 1);
  const parts = [...inst].map(([name, a]) => ({ name, data: new Float32Array(a), n: a.length / 20 })), pose = poser(parts, actors);
  return { beasts, eyeWide, field: G, odd: actors.filter(a => a.M || a.ups).length, coils: together(coils.length ? coilSkin(coils) : null, snakes ? serpentSkin(snakes) : null), nCoils: coils.length - (host.whorls || []).length, pose, actors: actors.length, cast: actors, flights: walks, parts, baked, rings, folk, count: parts.reduce((s, p) => s + p.n, 0) };
}
