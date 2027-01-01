/* portals.js — Portal rings: a ring of sparks opens in the air, and in it is another world. Whoever flies through is there, and
   further on the next ring opens. The worlds are those one can also visit by themselves; here their ways are cut into
   lengths, and the end of one lies exactly where the next begins. What is beyond a ring is really there, cut off at its
   rim, and what stands behind the ring in this world has a hole there (render.js, cutting). */
import { add, sub, mul, dot, clamp, mix, smooth } from './vec.js?v=2.63.3';
import { Z, zone } from './build.js?v=2.63.3';
import { UP, X, ZZ, TAU, seat, unseat, gather, heading, through } from './place.js?v=2.63.3';
import { cog } from './works.js?v=2.63.3';

export const BEYOND = ['temple', 'clouds', 'canyon', 'isles', 'pagodas', 'forest'];
const RIM = 1.45, HIGH = 1.5, SIDES = 11;
/* the ring, one wide: fine wheels, runes, and sparks that fly off along it */
function ring(kit) {
  const q = kit(1900), { B: b, put } = q, at = (a, r, z = 0) => [Math.cos(a) * r, Math.sin(a) * r, z], loop = (r, t, z, f = 0) => b.tube(Array.from({ length: 72 }, (_, i) => at(i / 72 * TAU, r, f)), t, 8, z, { closed: true, tu: 1 });
  loop(1.03, .034, zone(Z.METAL, 1)); loop(1.085, .016, zone(Z.METAL, 2), .02); loop(1.085, .016, zone(Z.METAL, 2), -.02); put('pring', [0, 0, 0], X, ZZ, [0, -1, 0], [1.13, .012, 1.13], { seed: 3, house: 3 });
  for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, e = at(a, 1), t = [-e[1], e[0], 0]; for (const s of [1, -1]) b.lathe([[.050, 0], [.050, .016, zone(Z.METAL, 3)], [.040, .022, zone(Z.MEDAL, 6 + i % 5)], [0, .024]], 16, zone(Z.METAL, 3), { c: at(a, 1.085, s * .012), Y: [0, 0, s], X: t }); }
  const g = q.done(true, true); g.fires = Array.from({ length: 44 }, (_, i) => { const a = (i + (i % 3) * .2) / 44 * TAU, e = at(a, 1), t = [-e[1], e[0], 0], u = .45 + .5 * ((i * 7) % 5) / 5; return { p: at(a, 1.06), up: add(mul(t, 1), mul(e, u * .45)).map(v => v / Math.hypot(1, u * .45)), w: .11, h: .42 + .34 * ((i * 5) % 7) / 7 }; }); return g;
}
export class Portals {
  constructor(hash) { this.hash = hash; this.secs = new Map(); this.held = new Map(); this.kids = BEYOND; this.told({ t: 0 }); }
  told({ t, fold }) { const f = fold || {}; this.t = t * (f.speed ?? 1); this.pieces = +(f.pieces ?? 1); }
  get long() { return [34, 26, 19][this.pieces]; }
  extra() { return { pring: cog(60, 0, .955) }; }
  parts(kit) { return { ring: ring(kit) }; }
  kid(name) { return this.city.own[name]; }
  /* length k, between ring k and ring k + 1: which world, and what has to be added to a place in it to get the place here */
  sec(seed, k) {
    const key = seed + '|' + this.long; if (this.made !== key) { this.made = key; this.secs.clear(); this.held.clear(); this.now = null; }
    const S = this.secs, h = (i, n) => this.hash(seed * 7 + 90 + n, i, 5), step = i => 1 + Math.floor(h(i, 1) * (BEYOND.length - 1)), L = this.long;
    const make = (i, w, x, y) => { const kid = this.kid(BEYOND[w]), z0 = Math.floor(2 + h(i, 2) * 9) * 7, a = [kid.road(z0), kid.level(z0) + HIGH, z0], b = [kid.road(z0 + L), kid.level(z0 + L) + HIGH, z0 + L], C = [x, y, i * L], o = sub(C, a), s = { i, w, name: BEYOND[w], kid, o, C, E: add(b, o) }; S.set(i, s); return s; };
    if (!S.size) make(0, Math.floor(h(0, 3) * BEYOND.length), 0, HIGH); if (S.size > 400) { S.clear(); return this.sec(seed, k); }
    let up = 0; while (!S.has(k)) { if (k > 0) { let i = k; while (!S.has(i - 1)) i--; const p = S.get(i - 1); make(i, (p.w + step(i)) % BEYOND.length, p.E[0], p.E[1]); } else { let i = k; while (!S.has(i + 1)) i++; const n = S.get(i + 1), w = (n.w - step(i + 1) + BEYOND.length) % BEYOND.length, s = make(i, w, 0, 0), d = sub(n.C, s.E); s.o = add(s.o, d); s.C = add(s.C, d); s.E = add(s.E, d); } if (++up > 9999) break; }
    return S.get(k);
  }
  /* what is there for whoever stands in length k: usually its own world, but whoever went past a ring instead of through it is still where they were */
  inThe(seed, k) { const s = this.sec(seed, k); return this.held.get(k) || s; }
  where(seed, p) { const k = Math.floor(p[2] / this.long); if (this.now != null && Math.abs(this.now - k) === 1 && !this.held.has(k)) { const C = this.sec(seed, Math.max(k, this.now)).C; if (Math.abs(p[2] - C[2]) < 3 && Math.hypot(p[0] - C[0], p[1] - C[1]) > RIM) return this.inThe(seed, this.now); } return this.inThe(seed, k); }
  tick(T, seed) { this.follow(seed, T.p); }
  follow(seed, p) {
    this.sec(seed, 0); const k = Math.floor(p[2] / this.long); if (k === this.now) return; if (this.now != null && Math.abs(k - this.now) === 1) { const C = this.sec(seed, Math.max(k, this.now)).C; if (Math.abs(p[2] - C[2]) < 3 && Math.hypot(p[0] - C[0], p[1] - C[1]) > RIM) { this.held.set(k, this.inThe(seed, this.now)); if (this.held.size > 60) this.held.clear(); } } this.now = k;
  }
  scene(o) {
    this.told(o); const { seed, at, view } = o, L = this.long; this.follow(seed, at); const k = Math.floor(at[2] / L), here = this.inThe(seed, k), eye = o.eye || [0, at[1], 0], items = [], rings = [];
    /* a world, moved to where it lies here */
    const world = (s, x) => { const [ox, oy, oz] = s.o, S = this.city.ownScene(s.name, { ...o, at: [at[0] - ox, at[1] - oy, at[2] - oz], eye: [eye[0], eye[1] - oy, eye[2]], past: o.past && o.past.map(e => ({ ...e, eye: [e.eye[0], e.eye[1] - oy, e.eye[2]] })) }); for (const it of S.items) { const M = it.M.slice(); M[13] += oy; const more = x(M, it); if (more) items.push({ ...it, M, inv: it.inv && (v => it.inv([v[0], v[1] - oy, v[2]])), ...more }); } return S; };
    const holes = [], open = z => 1 - smooth(L * .36, L * .56, Math.abs(z)); let nigh = null;
    for (const w of [k, k + 1]) {
      const C = this.sec(seed, w).C, z = C[2] - at[2], b = open(z), beyond = w > k ? w : w - 1, other = this.inThe(seed, beyond); if (b < .02) continue; if (!nigh || Math.abs(z) < Math.abs(nigh.z)) nigh = { z, other };
      const c = [C[0] - at[0], C[1], z], r = RIM * b, spin = this.t * .35 + w; rings.push([c, r, spin, w]); if (other.name === here.name && other.o === here.o) continue;
      const V = Array.from({ length: SIDES }, (_, i) => { const a = i / SIDES * TAU + .1; return [c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r, z]; }); holes[w - k] = { hole: V.slice(), gap: through(V, eye), z }; const cut = through(V, eye);
      const see = gather(o, 0).seen(c, r + .2); if (!see || Math.abs(z) > .3 && view.f[2] * z < 0 && Math.abs(view.f[2]) > .95) continue; const s = Math.sign(z) || 1; world(other, (M, it) => it.out || (M[14] - z) * s < -13 ? null : { pane: V, cut, sun: false, dist: Math.max(it.dist, .3) });
    }
    /* a piece that reaches past a ring has a hole where the ring is */
    const S = world(here, M => { const a = holes[1] ? M[14] + 9.5 - holes[1].z : -1, b = holes[0] ? holes[0].z - (M[14] - 9.5) : -1; return a > 0 && a >= b ? { hole: holes[1].hole, gap: holes[1].gap } : b > 0 ? { hole: holes[0].hole, gap: holes[0].gap } : {}; });
    for (const [c, r, a, w] of rings) { const A = [[Math.cos(a), Math.sin(a), 0], [-Math.sin(a), Math.cos(a), 0], ZZ]; items.push({ W: this.W.ring, M: seat(A, c, r), dist: Math.max(.1, Math.abs(c[2]) * .8), scale: r, even: true, tint: 70 + (w & 7), sun: false, close: 1.1, inv: unseat(A, c, r) }); }
    /* the haze of both worlds, close to a ring */
    const F = nigh ? nigh.other.kid.fog : here.kid.fog, h = nigh ? .5 * (1 - smooth(0, 5, Math.abs(nigh.z))) : 0, by = new Map(); for (const it of items) by.has(it.W) ? by.get(it.W).push(it) : by.set(it.W, [it]);
    return { items: [...by.values()].flat(), bend: [0, 0], at: [at[0], at[2]], near: .03, far: 90, sparks: rings.length > 0, fog: here.kid.fog.map((v, i) => mix(v, F[i], h)), shadow: [S.shadow[0], S.shadow[1] + here.o[1], S.shadow[2], S.shadow[3]] };
  }
  local(seed, p) { const s = this.where(seed, p); return { s, q: sub(p, s.o) }; }
  clear(seed, p) {
    const { s, q } = this.local(seed, p); let d = s.kid.clear(seed, q); const w = Math.round(p[2] / this.long), C = this.sec(seed, w).C, r = Math.hypot(p[0] - C[0], p[1] - C[1]); return Math.min(d, Math.hypot(r - RIM * 1.08, p[2] - C[2]) - .12);
  }
  floor(p, seed = 0) { const { s, q } = this.local(seed, p); return s.kid.floor(q, seed) + s.o[1]; }
  top() { return 1e6; } get low() { return -1e6; }
  pace() { return 1.05; } get eye() { return .19; } get tight() { return 4; }
  rise() { return 0; }
  tour(s, seed) { s += 24;          // not far from the first ring
   
    const L = this.long, at = u => { const z = u * .6, k = Math.floor(z / L), c = this.sec(seed, k), q = z - c.o[2]; return { p: [c.kid.road(q) + c.o[0], c.kid.level(q) + HIGH + c.o[1], z] }; }, e = heading(at, s, .5, 5), a = at(s - .1).p, b = at(s + .1).p; return { p: at(s).p, yaw: e.yaw, pitch: e.pitch * .8, bank: 0, pace: 1.35 / Math.max(.3, Math.hypot(...sub(b, a)) / .2) };
  }
}
