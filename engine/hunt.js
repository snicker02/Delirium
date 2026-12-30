/* hunt.js — find the keys: a small game inside a world. Golden keys lie and hang where a walker can see them.
   Hiding works by trying: somebody who is not seen walks about by the same rules as the player, stops, looks, and leaves a key on
   something in plain sight. So no key is ever inside a wall or out of reach. Where they are travels in the challenge link, and
   everybody gets the same ones. */
import { Builder, zone } from './build.js?v=2.43.0';
import { add, sub, mul, dot, cross, norm, len, clamp } from './vec.js?v=2.43.0';

export const COUNT = 7, SIZE = .075;
/* the worlds one can play in. All of them are the same on a phone and on a computer. reach: how far from the start keys may be */
export const HUNTS = {
  toys: { reach: 8, look: { palette: 'carnival', vivid: 1, tfov: 74 } },
  library: { reach: 7, look: { palette: 'lapis', tfov: 80 } },
  temple: { reach: 10, look: { palette: 'lapis', vivid: .5, tfov: 80 } },
  works: { reach: 9, look: { palette: 'winter', tfov: 80 } }
};
/* a key one long each way, lying flat: y is its thin side and z runs from the teeth to the ring */
export function keyPart(glow) {
  const b = new Builder(), G = glow ? zone(14, 250) : zone(14, 251), ringOf = (r, c, n) => Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2; return [Math.cos(a) * r, 0, c + Math.sin(a) * r]; });
  b.tube(ringOf(.34, .62, 28), .105, 10, G, { closed: true, tu: 1 }); b.tube([[0, 0, .30], [0, 0, -.98]], .10, 10, G, { tu: 1 });
  b.box([0, 0, .20], [.17, 0, 0], [0, .13, 0], [0, 0, .06], G, .02); b.box([.20, 0, -.84], [.20, 0, 0], [0, .08, 0], [0, 0, .075], G, .02); b.box([.16, 0, -.56], [.16, 0, 0], [0, .08, 0], [0, 0, .075], G, .02); return b.done();
}
/* how a key lies: n is what it lies on, a how it is turned. On a wall it hangs by its ring */
export function axesOf(n, a) { const flat = Math.abs(n[1]) > .75, up = flat ? [Math.sin(a), 0, Math.cos(a)] : [0, 1, 0]; let z = norm(sub(up, mul(n, dot(up, n)))); if (!flat) { const s = cross(n, z), t = Math.sin(a) * .35; z = norm(add(mul(z, Math.cos(t)), mul(s, Math.sin(t)))); } return [cross(n, z), n, z]; }
export const dice = seed => { let s = seed >>> 0 || 1; return () => { s = Math.imul(s ^ s >>> 15, 1 | s); s = s + Math.imul(s ^ s >>> 7, 61 | s) ^ s; return ((s ^ s >>> 14) >>> 0) / 4294967296; }; };

/* where the walker looks: a view, w × h distances from bottom left, and where on it something flat enough is. Out come places for a key */
export function ledges(view, Z0, w, h, rnd, { near = .42, far = 2.3 } = {}) {
  const { eye, f, X, Y, fov, at } = view, tn = Math.tan(fov * Math.PI / 360), asp = w / h, spot = (i, j, z) => { const u = ((i + .5) / w * 2 - 1) * tn * asp * z, v = ((j + .5) / h * 2 - 1) * tn * z; return [0, 1, 2].map(k => eye[k] + f[k] * z + X[k] * u + Y[k] * v); }, out = [];
  for (let t = 0; t < 260 && out.length < 8; t++) {
    const i = Math.floor(w * (.08 + .84 * rnd())), j = Math.floor(h * (.08 + .84 * rnd())), z = Z0[j * w + i]; if (!(z > near && z < far)) continue; const r = Math.round(SIZE * 1.15 / z * h / (2 * tn)); if (r < 2 || i < r || j < r || i >= w - r || j >= h - r) continue;
    const P = (a, b) => spot(i + a, j + b, Z0[(j + b) * w + i + a]), c = P(0, 0), dx = sub(P(r, 0), P(-r, 0)), dy = sub(P(0, r), P(0, -r)); let n = norm(cross(dx, dy)); const back = norm(sub(eye, c)); if (dot(n, back) < 0) n = mul(n, -1); if (dot(n, back) < .38 || n[1] < -.55) continue;
    /* flat all round, or the key would stick in something or hang in the air */
    let flat = true; for (let a = 0; a < 8 && flat; a++) { const q = P(Math.round(Math.cos(a * Math.PI / 4) * r), Math.round(Math.sin(a * Math.PI / 4) * r)); flat = Math.abs(dot(sub(q, c), n)) < SIZE * .28; } if (!flat) continue;
    out.push({ p: [c[0] + at[0], c[1], c[2] + at[2]].map((v, k) => v + n[k] * SIZE * .20), n, a: rnd() * 6.283 });
  } return out;
}
/* where a point is on the picture: from -1 to 1 both ways, and how far in */
export function onView(view, p) { const { eye, f, X, Y, fov, at } = view, d = sub([p[0] - at[0], p[1], p[2] - at[2]], eye), z = dot(d, f), tn = Math.tan(fov * Math.PI / 360); return { x: dot(d, X) / z / tn / view.aspect, y: dot(d, Y) / z / tn, z, r: SIZE / z / tn, far: len(d) }; }

/* the link. It was written by somebody else, so only what fits gets in */
const b64 = s => btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), r3 = v => +v.toFixed(3);
export const packHunt = ({ w, seed, keys, time }) => b64(JSON.stringify({ v: 1, w, s: seed, k: keys.map(k => [...k.p, ...k.n, k.a].map(r3)), ...(time ? { t: Math.max(1, Math.round(time)) } : {}) }));
export function unpackHunt(text) {
  try {
    if (text.length > 3000) return null; const o = JSON.parse(atob(text.replace(/-/g, '+').replace(/_/g, '/'))); if (!o || o.v !== 1 || !Object.hasOwn(HUNTS, o.w) || !Number.isInteger(o.s) || o.s < 0 || o.s > 1e6 || !Array.isArray(o.k) || o.k.length < 1 || o.k.length > 12) return null;
    const keys = o.k.map(k => { if (!Array.isArray(k) || k.length !== 7 || !k.every(v => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) < 200)) throw 0; const n = k.slice(3, 6); if (Math.abs(len(n) - 1) > .02) throw 0; return { p: k.slice(0, 3), n: norm(n), a: k[6] }; });
    return { w: o.w, seed: o.s, keys, time: Number.isInteger(o.t) && o.t > 0 && o.t < 86400 ? o.t : 0 };
  } catch { return null; }
}
export const clockOf = s => { s = Math.floor(s); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

/* one game. The app hands over: R() the renderer, up(part) puts a part on the card */
export class Hunt {
  constructor(up) { this.up = up; this.on = false; this.keys = []; this.W = null; }
  begin({ w, seed, keys, time = 0 }) { Object.assign(this, { w, seed, on: true, secs: 0, hints: 0, goal: time, hinted: null, keys: keys.map(k => ({ ...k, got: 0 })) }); }
  get left() { return this.keys.filter(k => !k.got).length; }
  get busy() { return this.on && (this.keys.some(k => k.got && k.got < 1.5) || !!this.hinted); }
  step(dt) { if (!this.on) return; if (this.left) this.secs += dt; for (const k of this.keys) if (k.got) k.got += dt; if (this.hinted) { this.hinted.t += dt; if (this.hinted.t > 6 || this.hinted.k.got) this.hinted = null; } }
  /* the keys as things of the scene. A found one shines, turns and rises, and is gone */
  items(R, at, eye) {
    if (this.R !== R) { this.R = R; this.W = [false, true].map((g, i) => this.up(keyPart(g), 401 + i)); } const out = [];
    for (const k of this.keys) {
      if (k.got > 1.5) continue; const u = k.got ? clamp(k.got / 1.5, 0, 1) : 0, near = this.hinted && this.hinted.k === k ? Math.sin(Math.min(1, this.hinted.t / 6) * Math.PI) * (.5 + .5 * Math.sin(this.hinted.t * 3 - 1.5)) : 0, s = SIZE * (u ? (1 + .5 * Math.sin(u * Math.PI)) * (1 - u * u * u) : 1 + .35 * near), A0 = axesOf(k.n, k.a), c = Math.cos(u * 5), q = Math.sin(u * 5), A = u ? A0.map(v => [v[0] * c + v[2] * q, v[1], v[2] * c - v[0] * q]) : A0;
      const p = [k.p[0] - at[0], k.p[1] + u * .22, k.p[2] - at[2]].map((v, i) => v + k.n[i] * (u * .08 + near * .02)); if (s < 1e-3) continue; const M = new Float32Array([...mul(A[0], s), 0, ...mul(A[1], s), 0, ...mul(A[2], s), 0, ...p, 1]);
      out.push({ W: this.W[u || near > .5 ? 1 : 0], M, dist: Math.max(.03, len(sub(p, eye)) - SIZE), scale: 1, tint: 3, even: true, sun: true });
    } return out;
  }
  /* seen(q): is something at that depth in sight there. slack: how far from the key a finger may be, in half heights */
  hit(view, x, y, slack, seen) {
    let best = null; for (const k of this.keys) { if (k.got) continue; const q = onView(view, k.p); if (q.z < .03 || q.far > 7) continue; const d = Math.hypot((x - q.x) * view.aspect, y - q.y), sure = this.hinted && this.hinted.k === k && q.far < 1.1; if (d > Math.max(q.r * 1.15, slack) || best && best.d < d || !(sure || seen(q))) continue; best = { k, d }; } return best && best.k;
  }
  take(k) { k.got = 1e-3; if (this.hinted && this.hinted.k === k) this.hinted = null; return this.left; }
  nearest(p) { return this.keys.filter(k => !k.got).sort((a, b) => len(sub(a.p, p)) - len(sub(b.p, p)))[0] || null; }
}
