/* hunt.js — find the keys: a small game inside a world. Golden keys lie and hang where a walker can see them.
   Hiding works by trying: somebody who is not seen walks about by the same rules as the player, stops, looks, and leaves a key on
   something in plain sight. So no key is ever inside a wall or out of reach. Where they are travels in the challenge link, and
   everybody gets the same ones. */
import { Builder, zone } from './build.js?v=2.57.0';
import { add, sub, mul, dot, cross, norm, len, clamp } from './vec.js?v=2.57.0';

/* how hard it is. n: how many keys, size: how big they are, wide: how far from the start they may be, as a part of what the world allows */
export const LEVELS = {
  easy: { name: 'Easy', says: 'Five big keys in rings of light, close by.', n: 5, size: .105, wide: .5, glow: true },
  medium: { name: 'Medium', says: 'Seven keys, a bit farther apart.', n: 7, size: .088, wide: .72 },
  hard: { name: 'Hard', says: 'Seven small keys, and they can be anywhere.', n: 7, size: .075, wide: 1 }
}, HARDEST = 'hard'; const RANK = Object.keys(LEVELS);
/* the worlds one can play in. All of them are the same on a phone and on a computer. reach: how far from the start keys may be. room: it has walls all round, so every level uses all of it */
export const HUNTS = {
  cube: { reach: 4.2, room: true, look: { palette: 'winter', vivid: .5, tfov: 80 } },
  toys: { reach: 8, look: { palette: 'carnival', vivid: 1, tfov: 74 } },
  library: { reach: 7, look: { palette: 'lapis', tfov: 80 } },
  temple: { reach: 10, look: { palette: 'lapis', vivid: .5, tfov: 80 } },
  works: { reach: 9, look: { palette: 'winter', tfov: 80 } }
};
export const reachOf = (w, level) => HUNTS[w].reach * (HUNTS[w].room ? 1 : LEVELS[level].wide);
/* a key one long each way, lying flat: y is its thin side and z runs from the teeth to the ring */
export function keyPart(glow) {
  const b = new Builder(), G = glow ? zone(14, 250) : zone(14, 251), ringOf = (r, c, n) => Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2; return [Math.cos(a) * r, 0, c + Math.sin(a) * r]; });
  b.tube(ringOf(.34, .62, 28), .105, 10, G, { closed: true, tu: 1 }); b.tube([[0, 0, .30], [0, 0, -.98]], .10, 10, G, { tu: 1 });
  b.box([0, 0, .20], [.17, 0, 0], [0, .13, 0], [0, 0, .06], G, .02); b.box([.20, 0, -.84], [.20, 0, 0], [0, .08, 0], [0, 0, .075], G, .02); b.box([.16, 0, -.56], [.16, 0, 0], [0, .08, 0], [0, 0, .075], G, .02); return b.done();
}
/* the ring of light round a key that is meant to be found */
export function haloPart() { const b = new Builder(); b.tube(Array.from({ length: 36 }, (_, i) => [Math.cos(i / 18 * Math.PI) * 1.35, 0, Math.sin(i / 18 * Math.PI) * 1.35]), .075, 8, zone(14, 250), { closed: true, tu: 1 }); return b.done(); }
/* how a key lies: n is what it lies on, a how it is turned. On a wall it hangs by its ring */
export function axesOf(n, a) { const flat = Math.abs(n[1]) > .75, up = flat ? [Math.sin(a), 0, Math.cos(a)] : [0, 1, 0]; let z = norm(sub(up, mul(n, dot(up, n)))); if (!flat) { const s = cross(n, z), t = Math.sin(a) * .35; z = norm(add(mul(z, Math.cos(t)), mul(s, Math.sin(t)))); } return [cross(n, z), n, z]; }
export const dice = seed => { let s = seed >>> 0 || 1; return () => { s = Math.imul(s ^ s >>> 15, 1 | s); s = s + Math.imul(s ^ s >>> 7, 61 | s) ^ s; return ((s ^ s >>> 14) >>> 0) / 4294967296; }; };

/* where the walker looks: a view, w × h distances from bottom left, and where on it something flat enough is. Out come places for a key */
export function ledges(view, Z0, w, h, rnd, { near = .42, far = 2.3, size = .075 } = {}) {
  const { eye, f, X, Y, fov, at } = view, tn = Math.tan(fov * Math.PI / 360), asp = w / h, spot = (i, j, z) => { const u = ((i + .5) / w * 2 - 1) * tn * asp * z, v = ((j + .5) / h * 2 - 1) * tn * z; return [0, 1, 2].map(k => eye[k] + f[k] * z + X[k] * u + Y[k] * v); }, out = [];
  for (let t = 0; t < 260 && out.length < 8; t++) {
    const i = Math.floor(w * (.08 + .84 * rnd())), j = Math.floor(h * (.08 + .84 * rnd())), z = Z0[j * w + i]; if (!(z > near && z < far)) continue; const r = Math.round(size * 1.15 / z * h / (2 * tn)); if (r < 2 || i < r || j < r || i >= w - r || j >= h - r) continue;
    const P = (a, b) => spot(i + a, j + b, Z0[(j + b) * w + i + a]), c = P(0, 0), dx = sub(P(r, 0), P(-r, 0)), dy = sub(P(0, r), P(0, -r)); let n = norm(cross(dx, dy)); const back = norm(sub(eye, c)); if (dot(n, back) < 0) n = mul(n, -1); if (dot(n, back) < .38 || n[1] < -.55) continue;
    /* flat all round, or the key would stick in something or hang in the air */
    let flat = true; for (let a = 0; a < 8 && flat; a++) { const q = P(Math.round(Math.cos(a * Math.PI / 4) * r), Math.round(Math.sin(a * Math.PI / 4) * r)); flat = Math.abs(dot(sub(q, c), n)) < size * .28; } if (!flat) continue;
    out.push({ p: [c[0] + at[0], c[1], c[2] + at[2]].map((v, k) => v + n[k] * size * .20), n, a: rnd() * 6.283 });
  } return out;
}
/* where a point is on the picture: from -1 to 1 both ways, and how far in */
export function onView(view, p, size = .075) { const { eye, f, X, Y, fov, at } = view, d = sub([p[0] - at[0], p[1], p[2] - at[2]], eye), z = dot(d, f), tn = Math.tan(fov * Math.PI / 360); return { x: dot(d, X) / z / tn / view.aspect, y: dot(d, Y) / z / tn, z, r: size / z / tn, far: len(d) }; }

/* the link. It was written by somebody else, so only what fits gets in */
const b64 = s => btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), r3 = v => +v.toFixed(3);
export const packHunt = ({ w, seed, keys, time, level = HARDEST, flat }) => b64(JSON.stringify({ v: 1, w, s: seed, l: RANK.indexOf(level), ...(flat ? { f: 1 } : {}), k: keys.map(k => [...k.p, ...k.n, k.a].map(r3)), ...(time ? { t: Math.max(1, Math.round(time)) } : {}) }));
export function unpackHunt(text) {
  try {
    if (text.length > 3000) return null; const o = JSON.parse(atob(text.replace(/-/g, '+').replace(/_/g, '/'))); if (!o || o.v !== 1 || !Object.hasOwn(HUNTS, o.w) || !Number.isInteger(o.s) || o.s < 0 || o.s > 1e6 || !Array.isArray(o.k) || o.k.length < 1 || o.k.length > 12) return null;
    const keys = o.k.map(k => { if (!Array.isArray(k) || k.length !== 7 || !k.every(v => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) < 200)) throw 0; const n = k.slice(3, 6); if (Math.abs(len(n) - 1) > .02) throw 0; return { p: k.slice(0, 3), n: norm(n), a: k[6] }; });
    /* the first links did not say how hard it was, and their keys could be on any floor */
    return { w: o.w, seed: o.s, level: RANK[o.l] || HARDEST, flat: o.f === 1, keys, time: Number.isInteger(o.t) && o.t > 0 && o.t < 86400 ? o.t : 0 };
  } catch { return null; }
}
export const clockOf = s => { s = Math.floor(s); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

/* one game. The app hands over: R() the renderer, up(part) puts a part on the card */
export class Hunt {
  constructor(up) { this.up = up; this.on = false; this.keys = []; this.W = null; }
  /* the square round the start that holds every key, with a little room to spare */
  fence(p) { this.home = [p[0], p[2]]; this.half = 1.2 + Math.max(0, ...this.keys.map(k => Math.max(Math.abs(k.p[0] - p[0]), Math.abs(k.p[2] - p[2])))); this.away = false; this.awayT = 0; }
  inside(p, more = 0) { return !this.home || Math.max(Math.abs(p[0] - this.home[0]), Math.abs(p[2] - this.home[1])) <= this.half + more; }
  /* out of it: the way back. The edge is a little wide, so that nobody who walks along it is told twice */
  outside(p) { return this.inside(p, .4) ? null : [this.home[0] - p[0], this.home[1] - p[2]]; }
  begin({ w, seed, keys, time = 0, level = HARDEST }) { Object.assign(this, { w, seed, level, size: LEVELS[level].size, glow: !!LEVELS[level].glow, on: true, secs: 0, hints: 0, goal: time, hinted: null, keys: keys.map(k => ({ ...k, got: 0 })) }); }
  get left() { return this.keys.filter(k => !k.got).length; }
  get busy() { return this.on && (this.keys.some(k => k.got && k.got < 1.5) || !!this.hinted); }
  step(dt) { if (!this.on) return; if (this.left) this.secs += dt; for (const k of this.keys) if (k.got) k.got += dt; if (this.hinted) { this.hinted.t += dt; if (this.hinted.t > 6 || this.hinted.k.got) this.hinted = null; } }
  /* the keys as things of the scene. A found one shines, turns and rises, and is gone */
  items(R, at, eye) {
    if (this.R !== R) { this.R = R; this.W = [keyPart(false), keyPart(true), haloPart()].map((g, i) => this.up(g, 401 + i)); } const out = [];
    for (const k of this.keys) {
      if (k.got > 1.5) continue; const u = k.got ? clamp(k.got / 1.5, 0, 1) : 0, near = this.hinted && this.hinted.k === k ? Math.sin(Math.min(1, this.hinted.t / 6) * Math.PI) * (.5 + .5 * Math.sin(this.hinted.t * 3 - 1.5)) : 0, s = this.size * (u ? (1 + .5 * Math.sin(u * Math.PI)) * (1 - u * u * u) : 1 + .35 * near), A0 = axesOf(k.n, k.a), c = Math.cos(u * 5), q = Math.sin(u * 5), A = u ? A0.map(v => [v[0] * c + v[2] * q, v[1], v[2] * c - v[0] * q]) : A0;
      const p = [k.p[0] - at[0], k.p[1] + u * .22, k.p[2] - at[2]].map((v, i) => v + k.n[i] * (u * .08 + near * .02)); if (s < 1e-3) continue; const M = new Float32Array([...mul(A[0], s), 0, ...mul(A[1], s), 0, ...mul(A[2], s), 0, ...p, 1]);
      out.push({ W: this.W[u || near > .5 ? 1 : 0], M, dist: Math.max(.03, len(sub(p, eye)) - this.size), scale: 1, tint: 3, even: true, sun: true });
      /* it breathes, slowly */
      if (this.glow && !u) { const r = this.size * (1 + .12 * Math.sin(this.secs * 1.8 + k.a)), H = M.slice(); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) H[i * 4 + j] = A[i][j] * r; out.push({ W: this.W[2], M: H, dist: Math.max(.03, len(sub(p, eye)) - this.size * 1.4), scale: 1, tint: 3, even: true, sun: false }); }
    } return out;
  }
  /* seen(q): is something at that depth in sight there. slack: how far from the key a finger may be, in half heights */
  hit(view, x, y, slack, seen) {
    let best = null; for (const k of this.keys) { if (k.got) continue; const q = onView(view, k.p, this.size); if (q.z < .03 || q.far > 7) continue; const d = Math.hypot((x - q.x) * view.aspect, y - q.y), sure = this.hinted && this.hinted.k === k && q.far < 1.1; if (d > Math.max(q.r * 1.15, slack) || best && best.d < d || !(sure || seen(q))) continue; best = { k, d }; } return best && best.k;
  }
  take(k) { k.got = 1e-3; if (this.hinted && this.hinted.k === k) this.hinted = null; return this.left; }
  nearest(p) { return this.keys.filter(k => !k.got).sort((a, b) => len(sub(a.p, p)) - len(sub(b.p, p)))[0] || null; }
}
