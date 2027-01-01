/* escape.js — escape the dream: a walk through several worlds. Somewhere in each of them a door stands by itself, and through it one
   sees the next, which is stranger. The last one opens onto the morning.
   A door under a golden sun leads on. One under a moon leads back to where one has just been, and some are locked until their key is found.
   Where the doors stand is found by trying, as with the keys of the other game: somebody who is not seen walks straight on for a while,
   and a door is put across the way they went. So every door can be reached on foot, and nothing stands before it. */
import { Builder, zone } from './build.js?v=2.63.2';
import { DOOR, OPENS, axes, inside, out, leafAt, matrix } from './doors.js?v=2.63.2';
import { keyPart, haloPart, dice } from './hunt.js?v=2.63.2';
import { sub, len, clamp } from './vec.js?v=2.63.2';
import { seat } from './place.js?v=2.63.2';

/* n: how many worlds one comes through before the morning. far: how far off the door is */
export const DREAMS = {
  easy: { name: 'Light sleep', says: 'Three worlds. In each of them one door, close by, under a golden sun.', n: 3, far: [2.6, 5] },
  medium: { name: 'Deep sleep', says: 'Five worlds. Doors under a moon lead back, so look up before you go through.', n: 5, far: [3.5, 7.5], moons: 1 },
  hard: { name: 'Dream in a dream', says: 'Seven worlds, moon doors, and golden keys to find before the sun doors open.', n: 7, far: [4, 10], moons: 2, keys: true }
}; const RANK = Object.keys(DREAMS);
/* from a quiet place to a strange one, and what the morning looks like */
const TIERS = [['casas', 'mosaic', 'grove', 'paper'], ['cats', 'temple', 'forest'], ['cube', 'music', 'foundry', 'canvas'], ['works', 'moon', 'disco'], ['bonework', 'bones', 'nave']];
export const MORNING = 'clouds', WORLDS = [...TIERS.flat(), MORNING];
const PALS = [['garden', 'mosaic', 'paper'], ['lapis', 'carnival', 'winter'], ['bronze', 'lapis', 'carnival'], ['winter', 'bronze', 'lapis'], ['lapis', 'bronze', 'carnival']];
/* which worlds, and what they wear. Everything that has no place in a game is left as it always is */
export function dreamOf(seed, level) {
  const r = dice(seed * 7919 + 13), { n } = DREAMS[level], L = [], used = new Set();
  for (let i = 0; i < n; i++) { const u = i / (n - 1), t = Math.min(4, Math.round(u * 4)), T = TIERS[t].filter(w => !used.has(w)), w = T[Math.floor(r() * T.length)]; used.add(w); L.push({ w, seed: 1 + Math.floor(r() * 9000), look: { palette: PALS[t][Math.floor(r() * 3)], vivid: .5 + .4 * u, living: .8 * u * u, night: t === 4 ? .45 : 0, bg: t < 2 ? 'evening' : t < 4 ? 'space' : 'cosmos' } }); }
  return [...L, { w: MORNING, seed: 1 + Math.floor(r() * 9000), look: { palette: 'paper', vivid: .6, living: 0, night: 0, bg: 'clouds' } }];
}
/* a flat sign, .03 thick, that is the same from both sides. L: pairs of points, the inner and the outer edge */
function plate(b, L, z) {
  const H = .015, v = (q, s, n) => b.vert([s * H, q[1], q[0]], n, -99, 0, z), face = (P, s, n) => { const [a, c, e, d] = P.map(q => v(q, s, n)); b.tri(a, c, e); b.tri(a, e, d); };
  const edge = (p, q, o) => { const t = [q[0] - p[0], q[1] - p[1]], l = Math.hypot(...t); if (l < 1e-6) return; const n = [0, -t[0] / l * o, t[1] / l * o], k = [v(p, 1, n), v(p, -1, n), v(q, -1, n), v(q, 1, n)]; b.tri(k[0], k[1], k[2]); b.tri(k[0], k[2], k[3]); };
  for (let i = 0; i + 1 < L.length; i++) { const [a, c] = L[i], [d, e] = L[i + 1]; face([a, c, e, d], 1, [1, 0, 0]); face([a, d, e, c], -1, [-1, 0, 0]); edge(c, e, 1); edge(a, d, -1); }
}
export function sunSign() {
  const b = new Builder(), z = zone(14, 251), on = (r, a) => [Math.cos(a) * r, Math.sin(a) * r], N = 32; plate(b, Array.from({ length: N + 1 }, (_, i) => [[0, 0], on(.085, i / N * Math.PI * 2)]), z);
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, l = i & 1 ? .145 : .18; plate(b, [[on(.098, a - .17), on(.098, a - .17)], [on(.098, a), on(l, a)], [on(.098, a + .17), on(.098, a + .17)]], z); } return b.done();
}
export function moonSign() {
  const b = new Builder(), N = 30, L = []; for (let i = 0; i <= N; i++) { const u = i / N * 2 - 1, a = u * 2.25, o = [-Math.cos(a) * .15, Math.sin(a) * .15]; L.push([[o[0] + .105 * Math.cos(u * Math.PI / 2), o[1]], o]); } plate(b, L, zone(14, 249)); return b.done();
}

/* the link. It was written by somebody else, so only what fits gets in */
const b64 = s => btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), r2 = v => +v.toFixed(2);
export const packDream = ({ seed, level, rooms, time }) => b64(JSON.stringify({ v: 1, s: seed, l: RANK.indexOf(level), r: rooms.map(q => [q.floor, q.start, q.sun || [], q.moons, q.key || []].map(function f(v) { return Array.isArray(v) ? v.map(f) : r2(v); })), ...(time ? { t: Math.max(1, Math.round(time)) } : {}) }));
export function unpackDream(text) {
  try {
    if (text.length > 6000) return null; const o = JSON.parse(atob(text.replace(/-/g, '+').replace(/_/g, '/'))), level = o && RANK[o.l]; if (!o || o.v !== 1 || !level || !Number.isInteger(o.s) || o.s < 0 || o.s > 1e6 || !Array.isArray(o.r) || o.r.length !== DREAMS[level].n + 1) return null;
    const ok = (a, n) => { if (!Array.isArray(a) || a.length !== n || !a.every(v => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) < 200)) throw 0; return a; };
    const rooms = o.r.map((q, i) => { if (!Array.isArray(q) || q.length !== 5 || !Array.isArray(q[3]) || q[3].length > 2) throw 0; const last = i === o.r.length - 1; return { floor: ok([q[0]], 1)[0], start: ok(q[1], 3), sun: last ? null : ok(q[2], 3), moons: q[3].map(m => ok(m, 3)), key: q[4].length ? ok(q[4], 2) : null }; });
    return { seed: o.s, level, rooms, time: Number.isInteger(o.t) && o.t > 0 && o.t < 86400 ? o.t : 0 };
  } catch { return null; }
}

/* one game. A room: floor, start [x, z, yaw], sun [x, z, yaw], moons [[x, z, yaw]], key [x, z]. yaw: which way one goes through */
export class Escape {
  constructor(up) { this.up = up; this.on = false; this.rooms = []; }
  begin({ seed, level, rooms, time = 0 }) { Object.assign(this, { seed, level, rooms, worlds: dreamOf(seed, level), on: true, i: 0, secs: 0, goal: time, hints: 0, back: 0, got: 0, won: false, t: 0, lit: 0, open: {}, said: 0, been: new Set() }); this.set = { seed, level, rooms }; this.come(0); }
  come(i) { this.i = i; this.got = this.been.has(i) ? 9 : 0; this.lit = 0; this.open = {}; this.said = 0; this.L = null; }
  get here() { return this.worlds[this.i]; } get room() { return this.rooms[this.i]; } get locked() { return !!this.room.key && !this.got; }
  get busy() { return this.on && !this.won; }
  pose(i) { const { start: [x, z, yaw], floor } = this.rooms[i]; return { p: [x, floor + .19, z], yaw }; }
  /* the doors of this world: the one that leads on, those that lead back, and, shut behind us, the one we came out of */
  doors() {
    if (this.L) return this.L; const { floor, sun, moons, start } = this.room, at = (key, [x, z, yaw], more) => ({ key, kind: 'dream', p: [x, floor, z], R: axes(yaw - Math.PI / 2), yaw, ...more }), L = [];
    if (sun) { const to = this.i + 1, s = this.rooms[to]; L.push(at('sun', sun, { sun: true, to, B: this.exit(to, s.start, s.floor, .12) })); }
    moons.forEach((m, k) => { const to = Math.max(0, this.i - 1), r = this.rooms[to]; L.push(at('moon' + k, m, { moon: true, to, B: to < this.i ? this.exit(to, [r.sun[0] - Math.sin(r.sun[2]) * 1.15, r.sun[1] - Math.cos(r.sun[2]) * 1.15, r.sun[2]], r.floor, 0) : this.exit(to, r.start, r.floor, .12) })); });
    if (this.i) L.push(at('past', [start[0] - Math.sin(start[2]) * .38, start[1] - Math.cos(start[2]) * .38, start[2] + Math.PI], { past: true })); return this.L = L;
  }
  /* a door seen from its far side: one comes out of it walking towards yaw */
  exit(to, [x, z, yaw], floor, back) { return { kind: this.worlds[to].w, p: [x - Math.sin(yaw) * back, floor, z - Math.cos(yaw) * back], R: axes(yaw + Math.PI / 2), look: this.worlds[to], i: to }; }
  shut(d) { return d.past || d.sun && this.locked; }
  nearest(p) { let b = null; for (const d of this.doors()) { const e = Math.hypot(d.p[0] - p[0], d.p[2] - p[2]); if (!b || e < b.dist) b = { ...d, dist: e }; } return b; }
  /* the one that stands open, for the picture of what lies beyond */
  view(p) { const d = this.nearest(p); return d && !this.shut(d) && d.dist < OPENS && (this.open[d.key] || 0) > .02 ? d : null; }
  step(dt, p) {
    if (!this.on || this.won) return ''; this.secs += dt; this.t += dt; this.said = Math.max(0, this.said - dt); let say = ''; const n = this.nearest(p); this.lit = Math.max(0, this.lit - dt);
    for (const d of this.doors()) { const to = !this.shut(d) && n && n.key === d.key && n.dist < OPENS - .2 ? 1 : 0, o = this.open[d.key] || 0; this.open[d.key] = clamp(o + Math.sign(to - o) * dt / 1.3, 0, 1); }
    if (this.got && this.got < 9) this.got += dt; const k = this.room.key; if (k && !this.got && Math.hypot(k[0] - p[0], k[1] - p[2]) < .42) { this.take(); say = 'key'; }
    if (n && n.sun && this.locked && n.dist < .95 && !this.said) { this.said = 9; say = 'locked'; } return say;
  }
  take() { this.got = 1e-3; this.been.add(this.i); }
  /* did that step go through an opening? Through a shut one nobody gets, from either side */
  passed(p0, p) { for (const d of this.doors()) { const a = inside(d.R, sub(p0, d.p)), l = inside(d.R, sub(p, d.p)); if (Math.abs(l[2]) > DOOR.w + .05 || l[1] < -.2 || l[1] > DOOR.h) continue; if (this.shut(d)) { const s = d.past ? .03 : .09; if (a[0] < 0 !== l[0] < 0 || Math.abs(l[0]) < s && Math.abs(l[0]) < Math.abs(a[0])) return { d, stop: true }; } else if (a[0] < -.08 && l[0] >= -.08 && l[0] < .6) return { d, l }; } return null; }
  target() { return this.locked ? { p: [this.room.key[0], this.room.floor + .2, this.room.key[1]], key: true } : { p: this.doors()[0].p.map((v, i) => v + (i === 1 ? .55 : 0)) }; }
  items(R, at, eye, leaves, frame) {
    if (this.R !== R) { this.R = R; this.W = [keyPart(false), keyPart(true), haloPart(), sunSign(), moonSign()].map((g, i) => this.up(g, 441 + i)); } const out = [], t = this.t, I = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
    for (const d of this.doors()) {
      const p = sub(d.p, [at[0], 0, at[2]]), D = Math.max(.1, len(sub([p[0], p[1] + .4, p[2]], eye)) - .6), u = this.open[d.key] || 0, o = u * u * (3 - 2 * u), it = { dist: D, scale: 1, even: true, sun: true }; if (D > 26) continue;
      out.push({ W: frame, M: matrix(d.R, p), tint: 9, gate: o > 0 ? 1 : 0, ...it }, { W: leaves[d.moon ? 1 : 0], M: leafAt(d.R, p, o), tint: d.moon ? 41 : 23, ...it }); if (d.past) continue;
      const y = p[1] + DOOR.h + .47 + .012 * Math.sin(t * 1.1 + (d.moon ? 2 : 0)); out.push({ W: this.W[d.sun ? 3 : 4], M: seat(d.R, [p[0], y, p[2]], 1.15), tint: 3, ...it });
      /* rings of light go up slowly over each of them, so that it can be made out from far off */
      for (let k = 0; k < 4; k++) { const v = (t * .09 + k / 4) % 1, s = .20 * (1 - .55 * v) * Math.min(1, v * 6, (1 - v) * 4); if (s > .01) out.push({ W: this.W[2], M: seat(I, [p[0], y + .28 + v * 1.5, p[2]], s), tint: 3, ...it, sun: false }); }
      if (d.sun && this.lit > 0) { const s = .55 * (1 + .1 * Math.sin(t * 2)) * Math.min(1, this.lit); out.push({ W: this.W[2], M: seat(I, [p[0], p[1] + .03, p[2]], s), tint: 3, ...it, sun: false }); }
    }
    const k = this.room.key; if (k && this.got < 1.5) { const g = this.got, u = clamp(g / 1.5, 0, 1), a = t * .7 + u * 5, s = .13 * (1 - u * u), p = [k[0] - at[0], this.room.floor + .24 + .012 * Math.sin(t * 1.3) + u * .45, k[1] - at[2]], D = len(sub(p, eye)), A = [[Math.cos(a), 0, -Math.sin(a)], [-Math.sin(a), 0, -Math.cos(a)], [0, 1, 0]], it = { dist: Math.max(.03, D - .15), scale: 1, tint: 3, even: true }; if (s > 1e-3 && D < 24 && !(u && D < .3)) { out.push({ W: this.W[u ? 1 : 0], M: seat(A, p, s), ...it, sun: true }); if (!u) out.push({ W: this.W[2], M: seat(A, p, .135 * (1.05 + .1 * Math.sin(t * 1.6))), ...it, sun: false }); } }
    return out;
  }
  end() { this.on = false; }
}
/* through the one and out of the other: a point, and a direction */
export const carry = (d, p) => out(d.B.R, inside(d.R, sub(p, d.p))).map((v, i) => v + d.B.p[i]), turn = (d, v) => out(d.B.R, inside(d.R, v));
/* from everything the walker tried: a place for each door, as far off as the level asks, and not too close to one another */
export function choose(C, start, far, n, rnd) {
  const L = [], left = C.slice(); while (L.length < n && left.length) { const want = far[0] + (far[1] - far[0]) * (L.length ? rnd() : .5 + .5 * rnd()), score = c => Math.abs(c.dist - want) + (L.some(q => Math.hypot(q.p[0] - c.p[0], q.p[1] - c.p[1]) < 1.7) ? 50 : 0); left.sort((a, b) => score(a) - score(b)); const c = left.shift(); if (score(c) >= 50) break; L.push(c); } return L;
}
