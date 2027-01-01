/* mazegame.js — find the way out: a game in the Maze (maze.js). The number of the maze and the level say everything about it: how big
   it is, where the keys hang and where the way out is. So that is all a challenge link has to carry. */
import { Builder, zone } from './build.js?v=2.61.0';
import { add, mul, cross, dot, norm, mix, len, sub, clamp, rotAbout } from './vec.js?v=2.61.0';
import { UP, X, ZZ, I3, seat } from './place.js?v=2.61.0';
import { keyPart, haloPart, onView } from './hunt.js?v=2.61.0';
import { P, between, cellAt } from './maze.js?v=2.61.0';

const LOOK = { palette: 'mosaic', bg: 'evening', vivid: .7, tfov: 80 };
/* w: the world it is played in, if not the flat one */
export const MAZES = {
  easy: { name: 'Easy', says: 'A small maze with low walls. The tall tower stands over the way out, and you can see it from almost everywhere.', keys: 0, look: { ...LOOK, mzcells: 8, mzhigh: .3, mztwist: .5 } },
  medium: { name: 'Medium', says: 'A bigger maze with high walls. The door under the tower only opens once you have all three golden keys.', keys: 3, look: { ...LOOK, palette: 'carnival', mzcells: 11, mzhigh: .95, mztwist: .6 } },
  hard: { name: 'Hard', w: 'cubemaze', says: 'A maze on all six sides of a room. Walk up a ramp and the room slowly rolls, until that side is your floor. Three golden keys, each on a side of its own, and the tower hangs from the ceiling.', keys: 3, look: { ...LOOK, palette: 'carnival', cbside: 4, cbhigh: .5, mztwist: .6 } }
}; const RANK = Object.keys(MAZES), KEY = .10, HANG = .32, SIDES = [[1, 0], [0, 1], [-1, 0], [0, -1]];
/* where the keys hang: at the end of blind alleys, each as far as can be from the gate, the way out and the other keys */
export function keyCells(G, n) { const L = [G.start, G.exit], out = []; let pool = G.ends.length >= n ? G.ends : G.out.slice(1, -1);
  /* on a cube every key has a side to itself, and none is on the one where one begins */
  if (G.cube) { for (; out.length < n;) { const P = pool.filter(c => G.face(c) && !out.some(q => G.face(q) === G.face(c))), c = (P.length ? P : pool.filter(c => !out.includes(c))).reduce((b, c) => { const e = Math.min(...L.map(q => between(G, c, q).length)); return e > b[1] ? [c, e] : b; }, [-1, -1])[0]; out.push(c); L.push(c); } return out; }
  while (out.length < n) { let b = -1, d = -1; for (const c of pool) { if (out.includes(c)) continue; const e = Math.min(...L.map(q => between(G, c, q).length)); if (e > d) { d = e; b = c; } } out.push(b); L.push(b); } return out; }

const b64 = s => btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
/* size: the three settings of the Maze, when they are not those of the level */
const FLAT = [['mzcells', 6, 21], ['mzhigh', .24, 1.4], ['mztwist', 0, 1]], CUBE = [['cbside', 3, 8], ['cbhigh', .25, .66], ['mztwist', 0, 1]], sizes = level => MAZES[level].w ? CUBE : FLAT, r2 = v => Math.round(v * 100) / 100; export const sizeOf = (q, level) => { const L = MAZES[level].look, SIZES = sizes(level); return SIZES.some(([k]) => r2(q[k]) !== L[k]) ? Object.fromEntries(SIZES.map(([k]) => [k, r2(q[k])])) : null; };
export const packMaze = ({ seed, level, time, size }) => b64(JSON.stringify({ v: 1, s: seed, l: RANK.indexOf(level), ...(size ? { z: sizes(level).map(([k]) => size[k]) } : {}), ...(time ? { t: Math.max(1, Math.round(time)) } : {}) }));
/* written by somebody else, so only what fits gets in */
export function unpackMaze(text) { try { if (text.length > 200) return null; const o = JSON.parse(atob(text.replace(/-/g, '+').replace(/_/g, '/'))); if (!o || o.v !== 1 || !Number.isInteger(o.s) || o.s < 0 || o.s > 1e6 || !Number.isInteger(o.l) || !RANK[o.l]) return null; const z = o.z, SIZES = sizes(RANK[o.l]); if (z !== undefined && !(Array.isArray(z) && z.length === 3 && z.every((v, i) => Number.isFinite(v) && v >= SIZES[i][1] && v <= SIZES[i][2]) && Number.isInteger(z[0]))) return null; return { size: z ? Object.fromEntries(SIZES.map(([k], i) => [k, z[i]])) : null, seed: o.s, level: RANK[o.l], time: Number.isInteger(o.t) && o.t > 0 && o.t < 86400 ? o.t : 0 }; } catch { return null; } }

/* three steps on the ground, walking along z. They shine; those of a way walked twice are dark */
function prints(z) { const b = new Builder(); for (const [i, w] of [.09, .255, .42].entries()) { const s = i % 2 ? .036 : -.036; b.tube(Array.from({ length: 9 }, (_, j) => [s * (1 + j * .02), -.008, w - .014 + j * .0068]), u => .008 + .0125 * Math.sin(Math.PI * (.12 + .82 * u)), 14, z, { tu: 1 }); b.sphere([s, -.007, w - .032], .0145, 7, 12, z); } return b.done(); }
/* an arrow on the ground, pointing along z */
function arrow() { const b = new Builder(), z = zone(14, 250), a = .11; for (const s of [1, -1]) b.box([s * .058, .008, .0], mul([s * .72, 0, -.70], a * .78), [0, .008, 0], mul([.70, 0, s * .72], .022), z, .004); return b.done(); }

/* one game. up(part, i) puts a part on the card */
export class MazeGame {
  constructor(up) { this.up = up; this.on = false; this.keys = []; }
  begin(world, { seed, level, time = 0 }) {
    const n = MAZES[level].keys; Object.assign(this, { world, seed, level, on: true, secs: 0, hints: 0, goal: time, trail: new Map(), been: new Set(), hint: null, won: false, open: n ? 0 : 1, said: 0, map: 0 }); const G = this.G = world.lay(seed);
    this.cell = G.start; this.been.add(G.start); this.keys = keyCells(G, n).map(c => { const s = G.show.get(c); return G.cube ? { c, got: 0, b: s ? [s.u, HANG, s.v] : [0, HANG, 0] } : { c, got: 0, p: s ? [s.x, HANG, s.z] : [G.x(c), HANG, G.z(c)] }; }); world.bare = new Set(this.keys.map(k => k.c)); world.bars = [1, 1 - this.open]; this.out = 0;
    /* one begins inside, looking down the first passage */
    const d = [0, 1, 2, 3].find(d => G.open[G.start] >> d & 1); if (G.cube) { world.turn = I3; world.roll = null; this.hang(); const f = world.frame(G.start), v = add(mul(f[0], SIDES[d][0]), mul(f[2], SIDES[d][1])); return { p: G.at(G.start, 0, .19, 0), yaw: Math.atan2(v[0], v[2]) }; } return { p: [G.x(G.start), .19, G.z(G.start) - (d === 1 ? .15 : 0)], yaw: Math.atan2(SIDES[d][0], SIDES[d][1]) };
  }
  /* is the maze that stands there now still the one of this game? */
  same(seed) { return this.world.lay(seed) === this.G; }
  /* where things are, on the flat and on the cube. at: u, h, v from the middle of a cell. axes: what is across, up and along there */
  at(c, u, h, v) { const G = this.G; return G.cube ? this.world.out(G.at(c, u, h, v)) : [G.x(c) + u, h, G.z(c) + v]; }
  axes(c) { return this.G.cube ? this.world.frame(c) : I3; }
  cellAt(p) { return this.G.cube ? this.world.cellOf(p) : cellAt(this.G, p); }
  toward(c, d) { const [A, , C] = this.axes(c), s = SIDES[d]; return add(mul(A, s[0]), mul(C, s[1])); }
  dir(a, b) { if (this.G.cube) return this.G.dir(a, b); const q = b - a; return q === 1 ? 0 : q === -1 ? 2 : q > 0 ? 1 : 3; }
  /* the keys roll along with the room */
  hang() { if (this.G.cube) for (const k of this.keys) { k.p = this.at(k.c, ...k.b); k.up = this.axes(k.c)[1]; } }
  /* from one cell to the next: places to put something, with the way on and what is up there. On the cube that may lead over an edge */
  along(a, d, e, more) { const s = SIDES[d], f = this.toward(a, d), u = this.axes(a)[1], on = t => ({ p: this.at(a, s[0] * t, more, s[1] * t), f, u }); if (!this.G.cube || this.G.face(a) === this.G.face(e)) return [on(.25), on(.75)]; const b = this.G.dir(e, a), z = SIDES[b], g = mul(this.toward(e, b), -1), w = this.axes(e)[1], P = this.at(a, s[0] * .5, more, s[1] * .5), Q = this.at(e, z[0] * .5, more, z[1] * .5); return [on(.25), { p: mul(add(P, Q), .5), f: norm(add(f, g)), u: norm(add(u, w)) }, { p: this.at(e, z[0] * .25, more, z[1] * .25), f: g, u: w }]; }
  end() { this.on = false; if (this.world) { this.world.bars = [0, 0]; this.world.bare = null; } }
  get left() { return this.keys.filter(k => !k.got).length; }
  get busy() { return this.on && (!!this.hint || this.keys.some(k => !k.got || k.got < 1.5) || !this.left && this.open < 1); }
  /* what happened just now: 'key', 'locked' (at the door, and it is shut), 'out', or nothing */
  step(dt, p) {
    if (!this.on) return ''; if (!this.won) this.secs += dt; this.t = (this.t || 0) + dt; let say = ''; this.hang(); const cube = this.G.cube; for (const k of this.keys) if (k.got) k.got += dt; else if (cube ? len(sub(p, k.p)) < .43 : Math.hypot(p[0] - k.p[0], p[2] - k.p[2]) < .40 && p[1] < 1) { this.take(k); say = 'key'; }
    if (!this.left && this.open < 1) { this.open = Math.min(1, this.open + dt / 2.5); const u = this.open; this.world.bars[1] = 1 - u * u * (3 - 2 * u); }
    if (this.hint && (this.hint.t += dt) > 14) this.hint = null; const G = this.G, c = this.cellAt(p); this.said = Math.max(0, this.said - dt);
    if (c >= 0 && c !== this.cell) { this.went(this.cell, c); this.cell = c; this.been.add(c); this.map++; if (this.hint) { const i = this.hint.L.indexOf(c); if (i < 0 && !this.hint.L.some(q => between(G, q, c).length < 3) || i === this.hint.L.length - 1) this.hint = null; } }
    if (cube) { const d = len(sub(p, this.at(G.exit, 0, .19, 0))); if (this.left && !say && !this.said && d < 1 && this.dir(G.exit, G.from[G.exit]) >= 0 && c === G.from[G.exit]) { this.said = 8; say = 'locked'; } if (!this.won && c === G.exit && !this.left && this.open > .8 && d < .45) { this.won = true; say = 'out'; } return say; }
    if (this.left && Math.abs(p[0] - G.ex) < .5 && G.long - p[2] < .45 && p[2] < G.long && !this.said) { this.said = 8; say = say || 'locked'; }
    if (!this.won && p[2] > G.long + .45) { this.won = true; say = 'out'; } return say;
  }
  /* from one cell to the next. After a jump over several cells, all of them */
  went(a, b) { const L = between(this.G, a, b); for (let i = 1; i < L.length; i++) { const u = L[i - 1], v = L[i], d = this.dir(u, v); this.been.add(u); for (const [c, s, on] of [[u, d, 1], [v, this.G.cube ? this.dir(v, u) : (d + 2) % 4, 0]]) { const id = c * 4 + s, w = this.trail.get(id); this.trail.set(id, { n: w ? w.n + 1 : 1, on }); } } }
  take(k) { k.got = 1e-3; this.map++; this.hint = null; return this.left; }
  /* the nearest key, by the way one has to walk, or the way out */
  route(p) { const G = this.G, a = this.cellAt(p), at = a < 0 ? this.cell : a, L = this.left ? this.keys.filter(k => !k.got).map(k => between(G, at, k.c)) : [between(G, at, G.exit)]; return L.sort((x, y) => x.length - y.length)[0]; }
  /* the next stretch of it lights up. Returns which way that begins */
  show(p) { const L = this.route(p), cut = L.slice(0, 8); this.hints++; this.hint = { L: cut, t: 0, all: L.length, end: cut.length === L.length }; const G = this.G; if (G.cube) { let v; if (L.length < 2) { const k = this.left && this.keys.find(k => k.c === L[0]); v = sub(k ? k.p : this.at(G.exit, 0, .19, 0), p); } else { const d = this.dir(L[0], L[1]); v = G.face(L[0]) === G.face(L[1]) ? sub(this.at(L[1], 0, 0, 0), p) : this.toward(L[0], d); } return { yaw: Math.atan2(v[0], v[2]), far: L.length - 1 }; } const q = L[1] ?? (this.left ? null : G.exit); let to; if (L.length < 2) { const k = this.left && this.keys.find(k => k.c === L[0]); to = k ? k.p : [G.ex, 0, G.long]; } else to = [G.x(q), 0, G.z(q)]; return { yaw: Math.atan2(to[0] - p[0], to[2] - p[2]), far: L.length - 1 }; }
  items(R, at, eye, f) {
    if (this.R !== R) { this.R = R; this.W = [keyPart(false), keyPart(true), haloPart(), prints(zone(14, 250)), prints(zone(14, 251)), arrow()].map((g, i) => this.up(g, 421 + i)); } const out = [], G = this.G, t = this.t || 0;
    this.hang(); const lay = (w, x, f, up, s, more) => { const p = [x[0] - at[0], x[1], x[2] - at[2]], d = sub(p, eye), D = len(d); if (D > 11 || d[0] * f[0] + d[1] * f[1] + d[2] * f[2] < -.6) return; out.push({ W: this.W[w], M: seat([cross(up, f), up, f], p, s), dist: Math.max(.03, D - .4), scale: 1, tint: 3, even: true, sun: false, ...more }); };
    const put = (w, x, y, z, yaw, s) => lay(w, [x, y, z], [Math.sin(yaw), 0, Math.cos(yaw)], UP, s);
    if (G.cube) for (const [id, w] of this.trail) { const c = id >> 2, d = id & 3, f = this.toward(c, d), u = this.axes(c)[1], v = SIDES[d], z = w.n > 1 ? 4 : 3; if (w.on) { lay(z, this.at(c, 0, .004, 0), f, u, 1); const e = G.step(c, d)[0]; if (G.face(e) !== G.face(c)) { const m = this.along(c, d, e, .006)[1]; for (const s of [-.52, 0]) lay(z, add(m.p, mul(m.f, s)), m.f, m.u, 1); } } else lay(z, this.at(c, v[0] * .5, .004, v[1] * .5), mul(f, -1), u, 1); }
    else for (const [id, w] of this.trail) { const c = id >> 2, d = id & 3, v = SIDES[d], yaw = Math.atan2(v[0], v[1]); if (w.on) put(w.n > 1 ? 4 : 3, G.x(c), .004, G.z(c), yaw, 1); else put(w.n > 1 ? 4 : 3, G.x(c) + v[0] * P / 2, .004, G.z(c) + v[1] * P / 2, yaw + Math.PI, 1); }
    /* the hint: arrows that swell one after the other, slowly */
    if (this.hint) { const { L, t: h, end } = this.hint, life = Math.min(1, h / .8, (14 - h) / 1.5); for (let i = 0; i < L.length; i++) { const nx = i + 1 < L.length ? L[i + 1] : end && !G.cube && L[i] === G.exit && !this.left ? L[i] + G.n : -1; if (nx < 0) continue; const d = this.dir(L[i], nx), v = SIDES[d]; if (G.cube) this.along(L[i], d, nx, .014).forEach((m, j, A) => { const w = .5 + .5 * Math.sin(h * 2.2 - (i + (j + .5) / A.length) * 1.1), s = life * (.85 + .45 * w * w); if (s > .02) lay(5, m.p, m.f, m.u, s); }); for (const e of G.cube ? [] : [.25, .75]) { const w = .5 + .5 * Math.sin(h * 2.2 - (i + e) * 1.1), s = life * (.85 + .45 * w * w); if (s > .02) put(5, G.x(L[i]) + v[0] * e * P, .012, G.z(L[i]) + v[1] * e * P, Math.atan2(v[0], v[1]), s); } } }
    /* rings of light round the tower, so that it can be made out from the other side of the room */
    if (G.cube) { const A = this.axes(G.exit); for (const [y, r] of [[1.0, .46], [1.7, .36]]) { const q = this.at(G.exit, 0, y, 0), p = [q[0] - at[0], q[1], q[2] - at[2]], D = len(sub(p, eye)); out.push({ W: this.W[2], M: seat(A, p, r * (1 + .06 * Math.sin(t * 1.1 + y * 2))), dist: Math.max(.03, D - r), scale: 1, tint: 3, even: true, sun: false }); } }
    /* the keys stand upright and turn. A found one rises, shining, and is gone */
    for (const k of this.keys) { if (k.got > 1.5) continue; const u = k.got ? clamp(k.got / 1.5, 0, 1) : 0, a = t * .7 + k.c + u * 5, s = KEY * (u ? (1 + .5 * Math.sin(u * Math.PI)) * (1 - u * u * u) : 1), hi = .012 * Math.sin(t * 1.3 + k.c) + u * .25, up = k.up || UP, p = [k.p[0] - at[0] + up[0] * hi, k.p[1] + up[1] * hi, k.p[2] - at[2] + up[2] * hi], D = len(sub(p, eye)); if (s < 1e-3 || D > 16) continue; const [ax, , az] = this.axes(k.c), x = add(mul(ax, Math.cos(a)), mul(az, -Math.sin(a))), y = add(mul(ax, Math.sin(a)), mul(az, Math.cos(a))), it = { dist: Math.max(.03, D - KEY), scale: 1, tint: 3, even: true }; out.push({ W: this.W[u ? 1 : 0], M: seat([x, mul(y, -1), up], p, s), ...it, sun: true }); if (!u) out.push({ W: this.W[2], M: seat([x, mul(y, -1), up], p, KEY * (1.05 + .10 * Math.sin(t * 1.6 + k.c))), ...it, sun: false }); }
    return out;
  }
  /* a key under the finger, if it is near enough to be taken */
  hit(view, x, y, slack, seen) { for (const k of this.keys) { if (k.got) continue; const q = onView(view, k.p, KEY); if (q.z < .03 || q.far > 2.2) continue; if (Math.hypot((x - q.x) * view.aspect, y - q.y) < Math.max(q.r * 1.4, slack) && seen(q)) return k; } return null; }
  /* the map: only where somebody has been. Up is towards the tower, and right is right for whoever looks that way */
  draw(cv, p, yaw) {
    if (this.G.cube) return this.net(cv, p, yaw); const G = this.G, { n } = G, g = cv.getContext('2d'), W = cv.width, m = W * .05, top = W * .10, s = (W - 2 * m) / n, px = x => W - m - (x / P + G.mid + .5) * s, py = z => W + top - m - z / P * s; g.clearRect(0, 0, W, cv.height); g.lineCap = 'round';
    g.fillStyle = '#ffffff1f'; g.fillRect(m, top + m, s * n, s * n); g.fillStyle = '#3b4a63'; for (const c of this.been) g.fillRect(px(G.x(c) + P / 2) - .5, py(G.z(c) + P / 2) - .5, s + 1, s + 1);
    /* the way one has walked */
    g.strokeStyle = '#ffd56a'; g.lineWidth = Math.max(1.5, s * .13); for (const [id, w] of this.trail) { const c = id >> 2, v = SIDES[id & 3]; g.globalAlpha = w.n > 1 ? .35 : .95; g.beginPath(); g.moveTo(px(G.x(c)), py(G.z(c))); g.lineTo(px(G.x(c) + v[0] * P / 2), py(G.z(c) + v[1] * P / 2)); g.stroke(); } g.globalAlpha = 1;
    g.strokeStyle = '#e8eaf0'; g.lineWidth = Math.max(1.5, s * .11); g.beginPath(); for (const c of this.been) for (let d = 0; d < 4; d++) { if (G.open[c] >> d & 1) continue; const v = SIDES[d], x = G.x(c) + v[0] * P / 2, z = G.z(c) + v[1] * P / 2; g.moveTo(px(x - v[1] * P / 2), py(z - v[0] * P / 2)); g.lineTo(px(x + v[1] * P / 2), py(z + v[0] * P / 2)); } g.stroke();
    const dot = (x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }; for (const k of this.keys) if (!k.got && this.been.has(k.c)) dot(px(k.p[0]), py(k.p[2]), s * .22, '#ffc21a');
    /* the tower, and whoever is looking */
    { const x = px(G.ex), y = py(G.long), r = Math.max(5, W * .035); g.fillStyle = this.left ? '#c9862b' : '#58d68a'; g.beginPath(); g.moveTo(x, y - r * 2.4); g.lineTo(x + r, y - r * .9); g.lineTo(x + r * .7, y); g.lineTo(x - r * .7, y); g.lineTo(x - r, y - r * .9); g.closePath(); g.fill(); }
    { const x = px(p[0]), y = py(p[2]), r = Math.max(6, s * .42), u = [-Math.sin(yaw), -Math.cos(yaw)], v = [-u[1], u[0]]; g.fillStyle = '#ff6a4d'; g.strokeStyle = '#14161b'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x + u[0] * r, y + u[1] * r); g.lineTo(x - u[0] * r * .7 + v[0] * r * .7, y - u[1] * r * .7 + v[1] * r * .7); g.lineTo(x - u[0] * r * .3, y - u[1] * r * .3); g.lineTo(x - u[0] * r * .7 - v[0] * r * .7, y - u[1] * r * .7 - v[1] * r * .7); g.closePath(); g.fill(); g.stroke(); }
  }
  /* the map of the cube, folded open: the side one stands on is in the middle, its four neighbors around it, and what is overhead in a corner.
     When the room rolls, the map slides along */
  net(cv, p, yaw) {
    const G = this.G, { n, IN } = G, g = cv.getContext('2d'), w = cv.width, H = cv.height, gap = .5, s = Math.min((w - 12) / (3 * n + 2 * gap), (H - 12) / (3 * n + 2 * gap)), size = s * n, cx = w / 2, cy = 6 + s * (1.5 * n + gap), world = this.world, r = world.roll, step = s * (n + gap), D0 = r ? r.d : null, k = r ? r.t * r.t * (3 - 2 * r.t) : 0, turn0 = r ? r.from : world.turn;
    g.clearRect(0, 0, w, H); g.lineCap = 'round'; const quarter = (A, d) => A.map(v => rotAbout(v, cross(d, UP), -Math.PI / 2).map(Math.round)), Z = [0, 0, 1], X = [1, 0, 0];
    const ox = D0 ? D0[0] * step * k : 0, oy = D0 ? D0[2] * step * k : 0, dot2 = (x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
    /* one side, as it would lie if it were the floor. Right on the map is right for whoever looks up it */
    const side = (A, dx, dz) => {
      const X0 = cx - dx * step + ox, Y0 = cy - dz * step + oy, base = dx === 0 && dz === 0, on = q => [X0 - (A[0][0] * q[0] + A[1][0] * q[1] + A[2][0] * q[2]) * s, Y0 - (A[0][2] * q[0] + A[1][2] * q[1] + A[2][2] * q[2]) * s], up = A.map(a => a[1]), f = [0, 1, 2, 3, 4, 5].find(f => dot(G.up(f), up) > .9);
      g.fillStyle = base ? '#ffffff38' : '#ffffff1f'; g.fillRect(X0 - size / 2, Y0 - size / 2, size, size); const cell = f * n * n; g.fillStyle = base ? '#465a7a' : '#36435a'; for (let c = cell; c < cell + n * n; c++) if (this.been.has(c)) { const q = on(G.at(c)); g.fillRect(q[0] - s / 2 - .5, q[1] - s / 2 - .5, s + 1, s + 1); }
      const line = (a, b) => { const u = on(a), v = on(b); g.moveTo(...u); g.lineTo(...v); }; g.strokeStyle = '#ffd56a'; g.lineWidth = Math.max(1.5, s * .13); for (const [id, t] of this.trail) { const c = id >> 2, v = SIDES[id & 3]; if (G.face(c) !== f) continue; g.globalAlpha = t.n > 1 ? .4 : .95; g.beginPath(); line(G.at(c), G.at(c, v[0] * .5, 0, v[1] * .5)); g.stroke(); } g.globalAlpha = 1;
      g.strokeStyle = '#e8eaf0'; g.lineWidth = Math.max(1.3, s * .11); g.beginPath(); for (let c = cell; c < cell + n * n; c++) if (this.been.has(c)) for (let d = 0; d < 4; d++) if (!(G.open[c] >> d & 1)) { const v = SIDES[d]; line(G.at(c, v[0] * .5 - v[1] * .5, 0, v[1] * .5 + v[0] * .5), G.at(c, v[0] * .5 + v[1] * .5, 0, v[1] * .5 - v[0] * .5)); } g.stroke();
      /* a ramp one has come past is orange */
      g.strokeStyle = '#ff9d3c'; g.lineWidth = Math.max(2.5, s * .24); g.beginPath(); for (const [a, d, c, b] of G.ramps) for (const [x, y] of [[a, d], [c, b]]) if (G.face(x) === f && this.been.has(x)) { const v = SIDES[y]; line(G.at(x, v[0] * .52 - v[1] * .26, 0, v[1] * .52 + v[0] * .26), G.at(x, v[0] * .52 + v[1] * .26, 0, v[1] * .52 - v[0] * .26)); } g.stroke();
      for (const k of this.keys) if (!k.got && G.face(k.c) === f && this.been.has(k.c)) dot2(...on(G.at(k.c)), s * .26, '#ffc21a'); if (G.face(G.exit) === f) dot2(...on(G.at(G.exit)), s * .34, this.left ? '#c9862b' : '#58d68a');
    };
    side(turn0, 0, 0); for (const d of [X, Z, [-1, 0, 0], [0, 0, -1]]) side(quarter(turn0, d), d[0], d[2]); side(quarter(quarter(turn0, [0, 0, -1]), [0, 0, -1]), -1, -1);
    { let q = [p[0], p[2]]; if (r) q = [mix(r.p0[0], r.p0[0] + (D0[0] ? D0[0] * (gap + .1) : 0), k), mix(r.p0[2], r.p0[2] + (D0[2] ? D0[2] * (gap + .1) : 0), k)]; const x = cx - q[0] * s + ox, y = cy - q[1] * s + oy, R = Math.max(7, s * .5), u = [-Math.sin(yaw), -Math.cos(yaw)], v = [-u[1], u[0]]; g.fillStyle = '#ff6a4d'; g.strokeStyle = '#14161b'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x + u[0] * R, y + u[1] * R); g.lineTo(x - u[0] * R * .7 + v[0] * R * .7, y - u[1] * R * .7 + v[1] * R * .7); g.lineTo(x - u[0] * R * .3, y - u[1] * R * .3); g.lineTo(x - u[0] * R * .7 - v[0] * R * .7, y - u[1] * R * .7 - v[1] * R * .7); g.closePath(); g.fill(); g.stroke(); }
  }
}
