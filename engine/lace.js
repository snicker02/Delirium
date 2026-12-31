/* lace.js — openwork. The form becomes a thin shell with openings cut through it, so that one looks inside.
   It is cut as solid geometry: shadows, the Darkroom and the machinery that grows on it all see real holes.
   round: openings of every size, packed until they nearly touch. woven: broad strands that pass over and under each other */
import { rng, dist, clamp } from './vec.js?v=2.46.0';
import { surfaceNets, dress, zone, Z } from './build.js?v=2.46.0';
import { HOSTS, Field, hollows } from './host.js?v=2.46.0';

export const LACES = { round: 'Round openings', woven: 'Woven strands' };
const THICK = .075, made = new Map();

/* openings, big ones first. Each keeps a rim between itself and the next */
function openings(h, amount, seed) {
  const R = rng(seed * 31 + 5), C = .3, H = new Map(), key = (a, b, c) => a + ',' + b + ',' + c, out = [], rim = .021 + .034 * (1 - amount), big = .13 + .15 * amount;
  const free = p => { let m = 9; const i = p.map(v => Math.floor(v / C)); for (let a = -2; a < 3; a++) for (let b = -2; b < 3; b++) for (let c = -2; c < 3; c++) for (const q of H.get(key(i[0] + a, i[1] + b, i[2] + c)) || []) m = Math.min(m, dist(p, q) - q[3]); for (const e of h.eyes) m = Math.min(m, dist(p, e) - e[3] * 1.25); return Math.min(m, (p[1] - (h.floor == null ? -1.5 : h.floor)) * 1.1); };
  for (let r = big; r > .024; r *= .82) for (let k = 0; k < 2200; k++) { const p = h.sampler.sample(R); if (free(p) < r + rim) continue; const q = [...p, r], i = p.map(v => Math.floor(v / C)), id = key(...i); out.push(q); if (!H.has(id)) H.set(id, []); H.get(id).push(q); }
  /* how deep a point is inside the nearest opening; negative outside of all */
  const near = new Map(), D = .15; for (const q of out) { const lo = q.map((v, i) => i < 3 ? Math.floor((v - q[3] - .12) / D) : 0), hi = q.map((v, i) => i < 3 ? Math.floor((v + q[3] + .12) / D) : 0); for (let a = lo[0]; a <= hi[0]; a++) for (let b = lo[1]; b <= hi[1]; b++) for (let c = lo[2]; c <= hi[2]; c++) { const id = (a + 64) + 128 * ((b + 64) + 128 * (c + 64)); let l = near.get(id); if (!l) near.set(id, l = []); l.push(q); } }
  const cut = p => { let m = -.12; const l = near.get((Math.floor(p[0] / D) + 64) + 128 * ((Math.floor(p[1] / D) + 64) + 128 * (Math.floor(p[2] / D) + 64))); if (l) for (const q of l) m = Math.max(m, q[3] - Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2])); return m; };
  return { out, cut };
}
/* strands that wind round the upright axis both ways. Each lies a little higher where it passes over */
function strands(f, amount, h) {
  const n = 9, w = .34 - .17 * amount, k = 1.55, eye = p => { let m = 9; for (const e of h.eyes) m = Math.min(m, Math.hypot(p[0] - e[0], p[1] - e[1], p[2] - e[2]) - e[3] * 1.35); return m; };
  return p => {
    const s = f(p); if (Math.abs(s) > .3) return s < 0 ? -s - THICK - .03 : s; const a = Math.atan2(p[0], p[2]) / (Math.PI * 2) * n, r = Math.max(.12, Math.hypot(p[0], p[2])), per = Math.PI * 2 * r / n; let d = 9;
    const u = a + p[1] * k, v = a - p[1] * k, slope = Math.hypot(1 / per, k), over = Math.cos(Math.PI * u) * Math.cos(Math.PI * v);      // positive where the first family is on top
    for (const [q, sg] of [[u, 1], [v, -1]]) { const e = (Math.abs(q - Math.round(q)) - w * .5) / slope; d = Math.min(d, Math.max(e, Math.abs(s + .045 - sg * over * .034) - .030)); }
    d = Math.min(d, Math.max(Math.abs(eye(p)) - .035, Math.abs(s + .04) - .04)); const lo = p[1] - (h.floor == null ? -1.5 : h.floor); return Math.min(d * .8, Math.max(Math.abs(lo - .04) - .05, Math.abs(s + .04) - .045));
  };
}
/* the largest balls that fit inside, one after the other */
function insides(F) {
  const P = []; for (let y = -1.25; y < 1.7; y += .1) for (let x = -1.3; x < 1.31; x += .1) for (let z = -1.3; z < 1.31; z += .1) { const d = -F.sd([x, y, z]); if (d > .17) P.push([x, y, z, d]); }
  const out = []; while (P.length && out.length < 9) { let b = null, m = .16; for (const q of P) { let r = q[3]; for (const o of out) r = Math.min(r, dist(q, o) - o[3] * .8); if (r > m) { m = r; b = q; } } if (!b) break; out.push([b[0], b[1], b[2], m]); } return out;
}
export function laced(h, S) {
  const amount = clamp(S.lace || 0, 0, 1); if (!amount) return h; const kind = S.laceK === 'woven' ? 'woven' : 'round', key = [h.id, h.label, amount.toFixed(2), kind, kind === 'round' ? S.seed : 0].join(); const old = made.get(key); if (old && old.from === h) return old;
  const L = HOSTS[h.id], f = L && L.f || (p => h.field.sd(p)); let lo = L && L.lo, hi = L && L.hi; if (!lo) { lo = [9, 9, 9]; hi = [-9, -9, -9]; const v = h.mesh.v; for (let i = 0; i < v.length; i += 9) for (let j = 0; j < 3; j++) { lo[j] = Math.min(lo[j], v[i + j] - .1); hi[j] = Math.max(hi[j], v[i + j] + .1); } }
  let g, holes = []; if (kind === 'woven') g = strands(f, amount, h); else { const o = openings(h, amount, S.seed); holes = o.out; g = p => { const s = f(p); return s > .2 ? s : Math.max(s, -(s + THICK), s > -.3 ? o.cut(p) : -9); }; }
  const m = surfaceNets(g, lo, hi, .028), field = new Field().fill(g), out = { ...h, from: h, lace: kind, solid: h.field, shell: field, holes, inside: insides(h.field), mesh: hollows(dress(m, () => zone(Z.ORN, 1)), field) };
  made.set(key, out); if (made.size > 3) made.delete(made.keys().next().value); return out;
}
