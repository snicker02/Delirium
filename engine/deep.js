/* deep.js — the fractal world: a room whose every doorway leads to the same room, smaller.
   A room is a cube that is open at the front. In the middle of each of its five walls is a
   square opening, and behind that stands a room Q times as large, turned so that its front is
   the opening. That goes on for ever inwards, and outwards too: every room is itself the
   small one of a larger room. Nothing overlaps, so all of it is really there.
   Each room has its own axes; the traveller is always kept in those of the room they are in,
   and the drawing is scaled so that a room feels the same size on entering it. */
import { add, mul, norm, cross, dot, mix, clamp } from './vec.js?v=2.10.0';
import { Z, zone } from './build.js?v=2.10.0';
import { to } from './accrete.js?v=2.10.0';
import { ODDITIES, TALL, WALKERS } from './critters.js?v=2.10.0';

const UP = [0, 1, 0], I3 = [[1, 0, 0], UP, [0, 0, 1]], TAU = Math.PI * 2;
export const HALF = 1.7, Q = .36;
const MOUTH = HALF * Q, C = HALF * .71, PIT = .27, DEEP = .12, WAY = .78;      // how wide and how deep the sunken rooms are: any deeper and they would reach into the rooms beyond the wall
/* each wall as a floor: its x, up and z. The last one is the far wall */
const WALLS = [I3, [[-1, 0, 0], [0, -1, 0], [0, 0, 1]], [[0, 1, 0], [-1, 0, 0], [0, 0, 1]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]], [[1, 0, 0], [0, 0, -1], [0, 1, 0]]];
/* the ways on: outward direction, and the axes of the room behind it. Its z goes outward, and what was up stays as close to up as can be */
const WAYS = [[0, 0, 1], [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0]].map(n => { const z = [0, 0, 1], a = cross(z, n), turn = v => n[2] ? v : [0, 1, 2].map(i => cross(a, v)[i] + a[i] * dot(a, v)); return { n, R: [turn([1, 0, 0]), turn(UP), n], c: mul(n, HALF * (1 + Q)) }; });
const back = (R, v) => R.map(a => dot(a, v)), by = (R, v) => to(R, v), hash = (a, b) => { let h = Math.imul(a ^ 0x9e3779b9, 374761393) ^ Math.imul(b + 29, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return h >>> 0; }, unit = (a, b) => hash(a, b) / 4294967296;

/* the furniture. Two worlds for every kind of room: its walls, and all that stands on them */
export function deepParts(kit, doubleStairs) {
  const cuts = [1, 1.477 / HALF, 1.2 / HALF, .937 / HALF, Q, .5 / HALF, .25 / HALF].map(v => v * HALF), L = [...cuts.map(v => -v), 0, ...cuts.slice().reverse()], a0 = C - PIT, a1 = C + PIT;
  const walls = seed => {
    const q = kit(seed), { B, zk } = q; for (const M of WALLS) {
      const z = { rim: zone(Z.BAND, zk()), edge: zone(Z.BAND, zk()), cell: Array.from({ length: 8 }, () => zone(Z.ORN, zk())), pit: Array.from({ length: 4 }, () => zone(Z.ORN, zk())), side: zone(Z.BAND, zk()) }, y = -HALF, quad = (P, k, uv) => B.quad(...P.map(p => to(M, p)), k, uv);
      for (let i = 0; i + 1 < L.length; i++) for (let j = 0; j + 1 < L.length; j++) {
        const [a, b, c, d] = [L[i], L[i + 1], L[j], L[j + 1]], u = (a + b) / 2, v = (c + d) / 2, au = Math.abs(u), av = Math.abs(v), m = Math.max(au, av); if (m < MOUTH) continue; if (au < .5 && av > a0 && av < a1 || av < .5 && au > a0 && au < a1) continue;
        const k = m > a1 ? z.edge : m < a0 ? z.rim : z.cell[(u > .5 ? 2 : u < -.5 ? 0 : 1) * 3 + (v > .5 ? 2 : v < -.5 ? 0 : 1) & 7], T = 1.55; quad([[a, y, c], [a, y, d], [b, y, d], [b, y, c]], k, [[a, c], [a, d], [b, d], [b, c]].map(e => e.map(w => w * T + .5)));
      }
      /* four sunken rooms, one beside every edge of the opening */
      for (let s = 0; s < 4; s++) { const A = s * Math.PI / 2, ca = Math.round(Math.cos(A)), sa = Math.round(Math.sin(A)), t = p => [ca * p[0] + sa * p[2], p[1], ca * p[2] - sa * p[0]], y1 = y - DEEP, w = .5; quad([[-w, y1, a0], [-w, y1, a1], [w, y1, a1], [w, y1, a0]].map(t), z.pit[s], [[0, 0], [0, 1.1], [2, 1.1], [2, 0]]);
        const E = [[-w, a0], [w, a0], [w, a1], [-w, a1]]; for (let e = 0; e < 4; e++) { const p = E[e], r = E[(e + 1) % 4], l = Math.hypot(r[0] - p[0], r[1] - p[1]) * 2; quad([[p[0], y1, p[1]], [r[0], y1, r[1]], [r[0], y, r[1]], [p[0], y, p[1]]].map(t).reverse().map((v, i, o) => o[(i + 1) % 4]), z.side, [[0, 0], [l, 0], [l, .3], [0, .3]]); } }
    } return q.done(true);
  };
  const things = (seed, stairs) => {
    const q = kit(seed), { R, put, who, pet, B, zk } = q, y = -HALF;
    WALLS.forEach((M, w) => {
      const p = (...v) => to(M, v), ax = f => { const X = to(M, cross(UP, f)), F = to(M, f); return [X, to(M, UP), F]; }, set = (part, x, h, z, f, s, o) => put(part, p(x, h, z), ...ax(f), s, o), bar = (x, h, z, s, o) => put('cube', p(x, h, z), ...M, s, { tile: 1, ...o });
      /* the frame of the opening, and those of the sunken rooms */
      for (const s of [1, -1]) { bar(0, y + .02, s * (MOUTH + .035), [MOUTH + .07, .035, .035]); bar(s * (MOUTH + .035), y + .02, 0, [.035, .035, MOUTH]); for (const t of [1, -1]) { set('gear20', s * (MOUTH + .035), y + .055, t * (MOUTH + .035), [0, 0, 1], .075); set('pearl', s * (MOUTH + .035), y + .07, t * (MOUTH + .035), [0, 0, 1], .035); } }
      for (const s of [1, -1]) for (const e of [a0, a1]) { bar(0, y + .008, s * e, [.52, .02, .018], { seed: 900 + w }); bar(s * e, y + .008, 0, [.018, .02, .52], { seed: 900 + w }); }
      for (let s = 0; s < 4; s++) { const A = s * Math.PI / 2, t = (u, v) => [Math.cos(A) * u + Math.sin(A) * v, Math.cos(A) * v - Math.sin(A) * u], d = [Math.sin(A), 0, Math.cos(A)], g = y - DEEP, home = s + w & 3;
        const [lx, lz] = t(.42, C + .18); set('lantern', lx, g, lz, d, .05, { house: 3 }); for (const [u, k] of [[-.32, 0], [.02, 1], [.24, 2]]) { const [x, z] = t(u, C + R.f(-.1, .12)); if (home === 0 && k === 1) { const [cx, cz] = t(0, C); set('eyeball', cx, g + .02, cz, d, .2, { tile: 1 }); continue; }
          if (home === 0) continue; if (k === home - 1) set(R.pick(ODDITIES), x, g, z, d, .062); else who(R.pick(['sit', 'stand', 'point']), [x, g, z], [d[0] * -1, 0, d[2] * -1], R.ok(.5) ? { idle: 1 } : null, M); } }
      /* where a wall meets the next: one thing that is tall and one that is not */
      const cell = (sx, sz, tall) => { const x = sx * C, z = sz * C, f = norm([-sx, 0, -sz]); if (tall) { set('drum', x, y, z, f, [.27, .075, .27]); set(R.pick(TALL), x, y + .13, z, f, .20, { tile: 2 }); for (let i = 0; i < 3; i++) { const a = R.f(0, TAU); who('stand', [x + Math.sin(a) * .36, y, z + Math.cos(a) * .36], [Math.sin(a), 0, Math.cos(a)], { idle: 1 }, M); } }
        else { set(R.pick(['sun', 'medal', 'gauge', 'port', 'dome']), x, y, z, f, .25, { tile: 2 }); for (let i = 0; i < 4; i++) { const a = (i + .5) / 4 * TAU; set(R.pick(['turret', 'finial', 'ball', 'horn', 'piston', 'coil', 'fan'].filter(n => n !== 'coil')), x + Math.sin(a) * .36, y + .01, z + Math.cos(a) * .36, f, .045); } } };
      if (w < 4) { cell(-1, -1, true); cell(1, -1, false); }
      /* people go round the opening, and animals along the edge */
      const line = (x0, z0, x1, z1) => { const n = Math.round(Math.hypot(x1 - x0, z1 - z0) / .072); return Array.from({ length: n + 1 }, (_, i) => [mix(x0, x1, i / n), y, mix(z0, z1, i / n)]); }, go = (P, d) => { const i = R.i(2, P.length - 3), f = norm(P[1].map((v, k) => (v - P[0][k]) * d)); return [P[i], f, { path: P, at: i, dir: d }]; }, e = 1.585;
      for (const s of [1, -1]) { const d = R.ok(.5) ? 1 : -1; who('stand', ...go(line(-WAY, s * WAY, WAY, s * WAY), d), M); if (R.ok(.7)) who('stand', ...go(line(s * WAY, -WAY, s * WAY, WAY), -d), M); if (w < 4) pet(R.pick(WALKERS), ...go(line(s * e, -1.45, s * e, stairs ? .8 : 1.45), d), M, .8); }
    });
    /* two staircases wind from the floor to the ceiling in the far corners, with people on both sides of every step */
    if (stairs) for (const s of [1, -1]) { const P = [], turns = 1.62, r = .30, c = HALF - .43; for (let i = 0; i <= 150; i++) { const t = i / 150, a = s * t * turns * TAU + .4; P.push([s * c + Math.cos(a) * r, -HALF + .02 + t * (2 * HALF - .06), c + Math.sin(a) * r]); } doubleStairs(q, P, .10, .16); put('column', [s * c, -HALF, c], ...I3, [.10, 2 * HALF / 3.96, .10], { tile: 1 }); }
    return q.done(true);
  };
  return [[walls(401), things(411, true)], [walls(402), things(412, true)], [walls(403), things(413, false)]];
}

/* a room. Those around it are made up when somebody looks, and stay as they are */
class Room {
  constructor(id) { this.id = id; this.kids = []; this.up = null; this.way = -1; const h = k => unit(id, k); this.kind = Math.floor(h(1) * 3); this.turn = Math.floor(h(2) * 4); this.tint = 1 + Math.floor(h(3) * 60000); const t = h(4); this.on = t < .34 ? 0 : 1 + Math.min(3, Math.floor((t - .34) / .165)); }
  kid(i) { let k = this.kids[i]; if (!k) { k = this.kids[i] = new Room(hash(this.id, 71 + i)); k.up = this; k.way = i; } return k; }
  parent() { if (!this.up) { const p = this.up = new Room(hash(this.id, 997)); this.way = Math.floor(unit(this.id, 9) * 5); p.kids[this.way] = this; } return this.up; }
}
const TURNS = [0, 1, 2, 3].map(k => { const c = [1, 0, -1, 0][k], s = [0, 1, 0, -1][k]; return [[c, s, 0], [-s, c, 0], [0, 0, 1]]; });
const mm = (A, B) => B.map(v => by(A, v));

export class Deep {
  constructor() { this.trail = []; this.seed = null; }
  reset(seed) { this.seed = seed; this.room = new Room(hash(seed, 5)); this.p = [0, 0, -HALF]; this.f = [0, 0, 1]; this.u = UP; this.G = I3; this.s = 0; this.n = 0; this.w = 0; this.exit = this.room.on; this.off = [0, 0, 0]; this.at = [0, 0, 0]; this.yaw = null; this.free = false; this.v = [0, 0, 0]; this.trail.length = 0; }
  /* into a smaller room, or out into the larger one. All that is known in the old axes is told in the new */
  #move(point, turn, room) { this.p = point(this.p); this.off = turn(this.off, true); this.f = turn(this.f); this.u = turn(this.u); for (const e of this.trail) { e.eye = point(e.eye); e.f = turn(e.f); e.up = turn(e.up); } this.room = room; }
  #in(i) { const { R, c } = WAYS[i]; this.#move(v => mul(back(R, v.map((x, k) => x - c[k])), 1 / Q), (v, len) => { const o = back(R, v); return len ? mul(o, 1 / Q) : o; }, this.room.kid(i)); this.G = mm(this.G, R); this.n++; let r = this.room; for (let k = 0; k < 9 && r; k++) r = r.up; if (r) r.up = null; }
  #out() { const up = this.room.parent(), { R, c } = WAYS[this.room.way], i = this.room.way; this.#move(v => add(mul(by(R, v), Q), c), (v, len) => { const o = by(R, v); return len ? mul(o, Q) : o; }, up); this.G = [0, 1, 2].map(k => { const e = [0, 0, 0]; e[k] = 1; return by(this.G, back(R, e)); }); this.n--; return i; }
  /* how much larger all is drawn: 1 at the front, 1 / Q at the mouth of the next room, so that crossing over shows nothing */
  scale(p = this.p) { const far = (x, y, z, h) => Math.hypot(Math.max(0, Math.abs(x) - h), Math.max(0, Math.abs(y) - h), z), d0 = far(p[0], p[1], p[2] + HALF, HALF); let d1 = 1e9; for (const { n, R } of WAYS) { const l = back(R, p); d1 = Math.min(d1, far(l[0], l[1], l[2] - HALF, MOUTH)); } return Math.pow(Q, -d0 / (d0 + d1 + 1e-9)); }
  /* the way through a room, from its front to one of its openings */
  #way(i, t) { const n = WAYS[i].n, a = [0, 0, -HALF], b = [0, 0, -HALF + HALF * .95], d = mul(n, HALF), c = mul(n, HALF * .12), m = 1 - t; return [0, 1, 2].map(k => m * m * m * a[k] + 3 * m * m * t * b[k] + 3 * m * t * t * c[k] + t * t * t * d[k]); }
  #ahead(t) { if (t <= 1) return this.#way(this.exit, t); const { R, c } = WAYS[this.exit], k = this.room.kid(this.exit); return add(mul(by(R, this.#way(k.on, Math.min(1, t - 1))), Q), c); }
  /* along the way by itself */
  glide(dt, speed) {
    if (this.free) { this.free = false; let b = -2; WAYS.forEach(({ n }, i) => { const d = dot(n, this.f) + (i === 0 ? .05 : 0); if (d > b) { b = d; this.exit = i; } }); let m = 1e9; for (let t = 0; t < 1; t += .02) { const d = Math.hypot(...this.#way(this.exit, t).map((v, i) => v - this.p[i])); if (d < m) { m = d; this.w = t; } } this.off = this.#way(this.exit, this.w).map((v, i) => this.p[i] - v); }
    const N = Math.max(1, Math.ceil(dt / .02)), h = dt / N; for (let j = 0; j < N; j++) {
      const p0 = this.p, k = this.scale(), e = .004, quick = t => { const u = Math.min(t, 1 - e), a = this.#way(this.exit, u), b = this.#way(this.exit, u + e); return Math.hypot(...b.map((v, i) => v - a[i])) / e || 1; }, L = quick(this.w); this.w += h * speed / k / L; this.off = mul(this.off, Math.exp(-h * 1.6));
      if (this.w >= 1) { let over = (this.w - 1) * L / Q; this.p = add(this.#way(this.exit, 1), this.off); this.#track(p0, k); this.#in(this.exit); this.exit = this.room.on; this.w = over = over / quick(0); this.p = add(this.#way(this.exit, over), this.off); } else { this.p = add(this.#way(this.exit, this.w), this.off); this.#track(p0, k); }
      const q = this.#way(this.exit, this.w), g = norm(this.#ahead(this.w + .30).map((v, i) => v - q[i])), r = 1 - Math.exp(-h * speed * 2.6); this.f = norm(this.f.map((v, i) => mix(v, g[i], r)));
      /* what is up follows, and comes to rest square with the room */
      let up = [0, 0, 0], best = -2; for (const v of [[1, 0, 0], [-1, 0, 0], UP, [0, -1, 0], [0, 0, 1], [0, 0, -1]]) { const d = dot(v, this.u); if (Math.abs(dot(v, this.f)) < .8 && d > best) { best = d; up = v; } } this.u = this.u.map((v, i) => mix(v, up[i], h * speed * .5)); this.#square();
    } this.s = this.n + this.w;
  }
  #track(p0, k) { const d = by(this.G, this.p.map((v, i) => (v - p0[i]) * k)); this.at = add(this.at, d); }
  #square() { const d = dot(this.u, this.f); this.u = norm(this.u.map((v, i) => v - this.f[i] * d)); }
  /* the same place on the way every time, for a picture that was asked for */
  seek(seed, s) { this.reset(seed); let left = 4000; while (this.s < s && left--) this.glide(.02, 1); }
  /* by hand: keys, drags and pushes as the other places have them (trip.js) */
  fly(trip, dt, speed) {
    this.free = true; const K = trip.keys, has = (...a) => a.some(k => K.has(k)) ? 1 : 0, turn = (v, k, a) => { const c = Math.cos(a), s = Math.sin(a), x = cross(k, v), d = dot(k, v) * (1 - c); return [0, 1, 2].map(i => v[i] * c + x[i] * s + k[i] * d); };
    if (this.yaw === null) { this.yaw = trip.yaw; this.pitch = trip.pitch; } trip.yaw -= (has('ArrowRight') - has('ArrowLeft')) * dt * 1.5; const dy = trip.yaw - this.yaw, dp = trip.pitch - this.pitch; trip.pitch = 0; this.yaw = trip.yaw; this.pitch = 0;
    if (dy) this.f = norm(turn(this.f, this.u, dy)); if (dp) { const x = norm(cross(this.f, this.u)); this.f = norm(turn(this.f, x, dp)); this.u = turn(this.u, x, dp); } this.#square();
    let a = has('w', 'ArrowUp') - has('s', 'ArrowDown') + (trip.auto ? 1 : 0), b = has('d') - has('a'), c = has(' ', 'e') - has('c', 'q'); if (trip.nudge) { a += clamp(trip.nudge, -6, 6); trip.nudge *= Math.exp(-dt * 9); if (Math.abs(trip.nudge) < .02) trip.nudge = 0; }
    /* speed is kept as ahead, aside and up, which stay the same from room to room */
    const top = 1.25 * speed * (has('Shift') ? 2.6 : 1), V = this.v ||= [0, 0, 0], ease = 1 - Math.exp(-dt * 6); [a, b, c].forEach((x, i) => { V[i] += (x * top - V[i]) * ease; }); if (trip.v.some(x => x)) { V[1] += dot(trip.v, norm(cross(trip.dir(), UP))); V[2] += trip.v[1]; trip.v = [0, 0, 0]; }
    const quick = Math.hypot(...V), N = Math.max(1, Math.ceil(quick * dt / .04)); for (let j = 0; j < N; j++) {
      const p0 = this.p, k = this.scale(), x = cross(this.f, this.u), d = [0, 1, 2].map(i => (this.f[i] * V[0] + x[i] * V[1] + this.u[i] * V[2]) * dt / N / k); this.p = add(this.p, d); const gap = this.clear(this.p), skin = .10 / k;
      if (gap < skin) { const e = .01, g = norm([0, 1, 2].map(i => { const u = this.p.slice(), v = this.p.slice(); u[i] += e; v[i] -= e; return this.clear(u) - this.clear(v); })); this.p = add(this.p, mul(g, skin - gap)); } this.#track(p0, k);
      if (this.p[2] < -HALF) { this.#out(); continue; } const i = WAYS.findIndex(({ n }) => dot(n, this.p) > HALF); if (i >= 0) { const l = back(WAYS[i].R, this.p); if (Math.max(Math.abs(l[0]), Math.abs(l[1])) < MOUTH) this.#in(i); else this.p = this.p.map(v => clamp(v, -HALF + .02, HALF - .02)); }
    } this.s = this.n + .5; return quick > .002 || !!dy || !!dp || a || b || c;
  }
  /* room to move, in the units of this room */
  clear(p) { let d = 1e9; for (const { n } of WAYS) d = Math.min(d, HALF - dot(n, p)); for (const { n, R } of WAYS) if (dot(n, p) > HALF - .4) { const l = back(R, p); d = Math.max(d, MOUTH - Math.max(Math.abs(l[0]), Math.abs(l[1]))); } return d; }
  /* the camera stands at 0 and the world keeps its bearings, whatever room we are in */
  camera(fov, roll, ly = 0, lp = 0) { return this.seen({ eye: this.p, f: this.f, up: this.u }, fov, roll, ly, lp); }
  seen(e, fov, roll = 0, ly = 0, lp = 0) {
    const k = this.scale(), eye = by(this.G, e.eye.map((v, i) => (v - this.p[i]) * k)); let f = by(this.G, e.f), up = by(this.G, e.up), x = cross(f, up); const cl = Math.cos(ly), sl = Math.sin(ly), cp = Math.cos(lp), sp = Math.sin(lp); f = f.map((v, i) => v * cl - x[i] * sl); x = cross(f, up); const f1 = f.map((v, i) => v * cp + up[i] * sp); up = up.map((v, i) => v * cp - f[i] * sp); f = norm(f1); x = norm(cross(f, up)); up = up.map((v, i) => v * Math.cos(roll) + x[i] * Math.sin(roll)); x = norm(cross(f, up)); const Y = cross(x, f), kt = 2 * Math.tan(fov * Math.PI / 360), yaw = Math.atan2(f[0], f[2]);
    return { eye, at: add(eye, f), dist: 1, fov, yaw, up, f, X: x, Y, pan: [-yaw / kt, Math.asin(clamp(f[1], -1, 1)) / kt] };
  }
  /* every room that can be seen from any of the views, through whatever openings lie between */
  scene(W, houses, o) {
    const { views, lean } = o, k = this.scale(), found = new Map(), items = [], least = lean ? .045 : .02, deepest = lean ? 4 : 6;
    const T0 = { R: this.G, c: by(this.G, mul(this.p, -k)), s: k }, put = (T, v) => add(mul(by(T.R, v), T.s), T.c);
    for (const V of views) {
      const tn = Math.tan(V.fov * Math.PI / 360) * 1.03, tx = tn * V.aspect; const hole = (P, box) => { const L = P.map(p => { const d = p.map((v, i) => v - V.eye[i]); return [dot(d, V.X), dot(d, V.Y), dot(d, V.f)]; }); if (L.every(l => l[2] <= 1e-3)) return null; if (L.some(l => l[2] < .03)) return box; const x = L.map(l => l[0] / l[2]), y = L.map(l => l[1] / l[2]), b = [Math.max(box[0], Math.min(...x)), Math.max(box[1], Math.min(...y)), Math.min(box[2], Math.max(...x)), Math.min(box[3], Math.max(...y))]; return b[0] < b[2] && b[1] < b[3] ? b : null; };
      const square = (T, R, z, h) => [[-h, -h], [h, -h], [h, h], [-h, h]].map(([a, b]) => put(T, by(R, [a, b, z])));
      const visit = (room, T, box, lv, from) => {
        const d = Math.hypot(...T.c.map((v, i) => v - V.eye[i])), size = T.s * HALF; if (lv && size / Math.max(d - size, .05) < least) return; const was = found.get(room); if (!was || was.lv > lv) found.set(room, { room, T, lv, d: Math.hypot(...T.c) }); if (lv >= deepest) return;
        WAYS.forEach(({ R, c }, i) => { if (i === from) return; const b = hole(square(T, R, HALF, MOUTH), box); if (b) visit(room.kid(i), { R: mm(T.R, R), c: put(T, c), s: T.s * Q }, b, lv + 1, -1); });
        if (from !== -1) { const b = hole(square(T, I3, -HALF, HALF), box); if (b) { const up = room.parent(), { R, c } = WAYS[room.way], s = T.s / Q, Ru = [0, 1, 2].map(j => { const e = [0, 0, 0]; e[j] = 1; return by(T.R, back(R, e)); }); visit(up, { R: Ru, s, c: T.c.map((v, j) => v - by(Ru, c)[j] * s) }, b, lv + 1, room.way); } }
      }; visit(this.room, T0, [-tx, -tn, tx, tn], 0, 9);
    }
    const mat = (R, s, c) => new Float32Array([...mul(R[0], s), 0, ...mul(R[1], s), 0, ...mul(R[2], s), 0, ...c, 1]);
    for (const { room, T, lv, d } of found.values()) {
      const R = mm(T.R, TURNS[room.turn]), M = mat(R, T.s, T.c), inv = v => mul(back(R, v.map((x, i) => x - T.c[i])), 1 / T.s), near = Math.max(.05, d - HALF * 1.75 * T.s), L = W[room.kind], big = T.s * HALF / near; items.push({ W: L[0], M, dist: near, scale: T.s, tint: room.tint, even: true, inv }); if (big > .10) items.push({ W: L[1], M, dist: near, scale: T.s, tint: room.tint, even: true, sun: near < 3, inv });
      /* a room without staircases has four of the city's great objects on its far wall */
      if (room.kind === 2 && big > (lean ? .5 : .22)) for (let i = 0; i < 4; i++) { if (lean && i % 3) continue; const h = houses[Math.floor(unit(room.id, 20 + i) * houses.length)], s = .165, x = i & 1 ? 1 : -1, y = i & 2 ? 1 : -1, Rh = mm(R, mm(WALLS[4], [[0, 0, -y], UP, [y, 0, 0]].map(v => v))), c = put({ R, s: T.s, c: T.c }, [x * C, y * C, HALF - 1.8 * s]), e = Math.hypot(...put({ R, s: T.s, c: T.c }, [x * C, y * C, HALF - .4])); items.push({ W: h.W, M: mat(Rh, s * T.s, c), dist: Math.max(.05, e - 3 * s * T.s), scale: s * T.s, tint: 1 + Math.floor(unit(room.id, 30 + i) * 60000), sun: e < 4, inv: v => mul(back(Rh, v.map((q, j) => q - c[j])), 1 / s / T.s) }); }
    }
    items.sort((a, b) => a.dist - b.dist); const group = new Map(); for (const it of items) group.has(it.W) ? group.get(it.W).push(it) : group.set(it.W, [it]);
    return { items: [...group.values()].flat(), bend: [0, 0], at: [this.at[0], this.at[2]], near: .02, far: 60, fog: [4.5, 13, .90, 0], shadow: [...by(this.G, mul(this.f, 1.9)), 3.9], rooms: found.size };
  }
}
