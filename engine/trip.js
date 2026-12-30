/* trip.js — moving through a place: along the route, flying, or on foot */
import { clamp, norm, cross } from './vec.js?v=2.45.0';
/* where one begins in the worlds made of rooms */
const START = { rooms: [.83, -1.18, 0], library: [.8, .24, 0], cube: [-1.3, .5, -1.4], works: [0, .5, .5], foundry: [0, .6, .5], marbles: [.6, .7, .5], paper: [1.6, .4, .5], nave: [0, .4, .5], disco: [.7, .9, -2.6], funnel: [0, .5, 0], blocks: [0, .5, 0], bones: [0, .8, .5], forest: [1.1, .5, .5], canyon: [1, .9, .5], clouds: [.4, 1.2, .5], picture: [4, 2.4, .5], whirl: [0, .8, .5], crystal: [0, .8, .5], temple: [0, .9, 3.4], isles: [0, .8, .5], orbit: [0, .8, .5], moon: [0, .6, .5], pagodas: [0, .8, .5], music: [0, .7, .5], toys: [.4, 1.2, .4], kaleido: [.3, .4, .5], folding: [0, .9, .5], blossom: [0, 0, .5], shards: [0, 0, 9], clockwork: [14.2, 2.4, 0], slicing: [4.35, 1.2, .5], portals: [0, 1.5, 4], mobius: [38, 3, 0], cubes: [12.5, 12.5, .5], wave: [0, 9, .5] };
/* flat: in a game, how high the floor is that nobody leaves on foot. held: somebody just tried to */
export class Trip {
  constructor() { this.keys = new Set(); this.reset(); }
  reset() { this.ride = null; this.lift = 0; this.goal = null; this.p = this.kind === 'hall' ? [0, .4, 0] : this.kind === 'stairs' ? [2, .3, .5] : this.kind === 'alice' ? [0, .19, .5] : START[this.kind] ? START[this.kind].slice() : this.kind === 'fair' ? [8.1, .9, 2.7] : [2.7, .9, 2.7]; this.yaw = 0; this.pitch = 0; this.s = this.from || 0; this.ly = 0; this.lp = 0; this.idle = 9; this.v = [0, 0, 0]; this.bob = 0; this.bank = 0; this.auto = false; }
  /* a different kind of place: begin at its front door */
  enter(kind) { if (this.kind === kind) return; this.kind = kind; this.reset(); }
  /* drag to look. On the route the view drifts back to straight ahead */
  look(dx, dy, mode) { if (mode === 'glide') { this.ly += dx; this.lp = clamp(this.lp + dy, -1.3, 1.3); this.idle = 0; } else { this.yaw += dx; this.pitch = clamp(this.pitch + dy, -1.45, 1.45); } }
  push(d) { this.nudge = (this.nudge || 0) + d; }
  slide(dx, dy) { const f = this.dir(), r = norm(cross(f, [0, 1, 0])); for (let i = 0; i < 3; i++) this.v[i] += r[i] * dx * 3 + (i === 1 ? dy * 3 : 0); }
  dir() { const c = Math.cos(this.pitch); return [Math.sin(this.yaw) * c, Math.sin(this.pitch), Math.cos(this.yaw) * c]; }
  /* in a seat of the roller coaster: up is wherever the track says it is */
  coast(tr, dt, speed) { this.s += dt * speed * tr.on(this.s).v; this.idle += dt; if (this.idle > 2.2) { const k = Math.exp(-dt * 1.1); this.ly = Math.atan2(Math.sin(this.ly), Math.cos(this.ly)) * k; this.lp *= k; } const e = tr.on(this.s), a = tr.on(this.s + .45); this.ride = { T: norm(e.T.map((v, i) => v + a.T[i])), U: e.U }; this.p = e.p.map((v, i) => v + e.U[i] * .30 - e.T[i] * .10); this.yaw = Math.atan2(this.ride.T[0], this.ride.T[2]); this.pitch = Math.asin(clamp(this.ride.T[1], -1, 1)); this.bank = 0; }
  /* The sky hangs by how far one has turned, not by the direction alone, or it would jump at due south and straight up. sky: that far, where the road itself turns over */
  /* along a route that also says which way to look, and how fast it goes there */
  follow(tour, dt, speed) { this.lift = 0; this.s += dt * speed * (tour(this.s).pace || 1); this.idle += dt; if (this.idle > 2.2) { const k = Math.exp(-dt * 1.1); this.ly = Math.atan2(Math.sin(this.ly), Math.cos(this.ly)) * k; this.lp *= k; } const e = tour(this.s), by = Math.atan2(Math.sin(e.yaw - this.yaw), Math.cos(e.yaw - this.yaw)); this.p = e.p; this.yaw = Math.abs(by) < 1 ? this.yaw + by : e.yaw; this.pitch = e.pitch; this.bank = e.bank || 0; this.ride = e.U ? { T: e.T, U: e.U, sky: e.sky } : null; }
  glide(city, rt, dt, speed) {
    if (rt.ride) return this.coast(rt.ride, dt, speed); this.ride = null; if (rt.tour) return this.follow(rt.tour, dt, speed);
    this.s += dt * speed; this.idle += dt; if (this.idle > 2.2) { const k = Math.exp(-dt * 1.1); this.ly = Math.atan2(Math.sin(this.ly), Math.cos(this.ly)) * k; this.lp *= k; }
    const at = u => { const a = city.on(rt, this.s + u - .5), b = city.on(rt, this.s + u + 1.1); return [Math.atan2(b[0] - a[0], b[2] - a[2]), Math.atan2(b[1] - a[1], Math.hypot(b[0] - a[0], b[2] - a[2]))]; }, h = at(.1), h2 = at(1.3); const turn = Math.atan2(Math.sin(h2[0] - h[0]), Math.cos(h2[0] - h[0]));
    this.p = city.on(rt, this.s); this.yaw += Math.atan2(Math.sin(h[0] - this.yaw), Math.cos(h[0] - this.yaw)); this.pitch = h[1] * .75 + (rt.tip ? rt.tip(this.p[1]) : 0); this.bank = turn * .32; }
  /* what the hands ask for: on, to the side, up */
  wish(walk) { const K = this.keys, has = (...a) => a.some(k => K.has(k)) ? 1 : 0; let on = has('w', 'ArrowUp') - has('s', 'ArrowDown') + (this.auto ? 1 : 0); return { on, side: has('d') - has('a'), up: walk ? 0 : has(' ', 'e') - has('c', 'q'), run: has('Shift') ? 2.6 : 1, turn: has('ArrowRight') - has('ArrowLeft') }; }
  free(city, kind, seed, dt, speed, walk, over) {
    this.ride = null; if (walk && city.own[kind] && city.own[kind].walk) { const w = this.wish(true); this.yaw -= w.turn * dt * 1.5; if (this.nudge) { const n = clamp(this.nudge, -6, 6), f = this.dir(); for (const i of [0, 2]) this.v[i] += f[i] * n * dt * 4; this.nudge *= Math.exp(-dt * 9); if (Math.abs(this.nudge) < .02) this.nudge = 0; } return city.own[kind].walk(this, dt, speed, seed); }
    const mine = city.own[kind]; if (mine && mine.tick) mine.tick(this, seed, walk);
    const K = this.keys, has = (...a) => a.some(k => K.has(k)) ? 1 : 0, f0 = this.dir(), f = walk ? norm([f0[0], 0, f0[2]]) : f0, r = norm(cross(f, [0, 1, 0])), run = has('Shift') ? 2.6 : 1;
    let a = has('w', 'ArrowUp') - has('s', 'ArrowDown') + (this.auto ? 1 : 0), b = has('d') - has('a'), c = walk ? 0 : has(' ', 'e') - has('c', 'q'); this.yaw -= (has('ArrowRight') - has('ArrowLeft')) * dt * 1.5; if (this.nudge) { const n = clamp(this.nudge, -6, 6); a += n; this.nudge *= Math.exp(-dt * 9); if (Math.abs(this.nudge) < .02) this.nudge = 0; }
    const top = (walk ? .75 : 1.5) * (kind === 'hall' ? .62 : city.own[kind] ? city.own[kind].pace(this.p) : 1) * speed * run, k = 1 - Math.exp(-dt * 6); for (let i = 0; i < 3; i++) this.v[i] += ((f[i] * a + r[i] * b + (i === 1 ? c : 0)) * top - this.v[i]) * k;
    const steps = Math.max(1, Math.ceil(Math.hypot(...this.v) * dt / .05)), skin = kind === 'alice' ? .045 : .09;
    const stay = walk && this.flat != null;
    for (let n = 0; n < steps; n++) { for (let i = 0; i < 3; i++) { const was = this.p[i]; this.p[i] += this.v[i] * dt / steps; if (stay && Math.abs(city.ground(kind, seed, this.p) - this.flat) > .06) { this.p[i] = was; this.v[i] = 0; this.held = true; } } for (let t = city.own[kind] && city.own[kind].tight || 1; t > 0; t--) { const d = city.clear(kind, seed, this.p, over); if (d >= skin) break; { const e = .03, q = this.p, g = [0, 1, 2].map(i => { const u = q.slice(), v = q.slice(); u[i] += e; v[i] -= e; return city.clear(kind, seed, u, over) - city.clear(kind, seed, v, over); }), m = norm(walk ? [g[0], 0, g[2]] : g); for (let i = 0; i < 3; i++) q[i] += m[i] * (skin - d); } } }
    if (kind === 'alice') city.own.alice.lead(this.p, this.v, dt);
    const g = city.ground(kind, seed, this.p), ceil = city.own[kind] ? city.own[kind].top(this.p) : kind === 'hall' ? 1.0 : kind === 'mirrors' ? 7 : kind === 'tunnel' ? 4.75 : kind === 'planet' ? 15 : 12; this.bank *= Math.exp(-dt * 4); this.ly = this.lp = 0;
    if (walk) { const sp = Math.hypot(this.v[0], this.v[2]); this.bob += sp * dt * 14; const own = city.own[kind]; this.lift = (this.lift || 0) + ((own && own.rise ? own.rise(this.p, this.yaw) : 0) - (this.lift || 0)) * (1 - Math.exp(-dt * 4)); const y = g + (own && own.eye || .19) + Math.sin(this.bob) * .006 * Math.min(1, sp * 3); this.p[1] += (y - this.p[1]) * (1 - Math.exp(-dt * 9)); this.v[1] = 0; } else { this.lift = 0; this.p[1] = clamp(this.p[1], (city.own[kind] && city.own[kind].low || g) + .07, ceil); }
    return a || b || c || Math.hypot(...this.v) > .002 || walk && Math.abs(g + (city.own[kind] && city.own[kind].eye || .19) - this.p[1]) > .01 || K.size > 0;
  }
  /* the camera: flat ground slides past underneath, so it always stands at 0, y, 0 */
  camera(fov, roll) {
    if (this.ride) { const { T, U } = this.ride, cl = Math.cos(this.ly), sl = Math.sin(this.ly), S = norm(cross(T, U)), V = cross(S, T), h = [0, 1, 2].map(i => T[i] * cl - S[i] * sl), cp = Math.cos(this.lp), sp = Math.sin(this.lp), f = norm(h.map((v, i) => v * cp + V[i] * sp)), X = norm(cross(f, V)), Y = cross(X, f), up = Y.map((v, i) => v * Math.cos(roll) + X[i] * Math.sin(roll)), X2 = norm(cross(f, up)), eye = [0, this.p[1], 0], sky = this.ride.sky, yaw = sky ? sky[0] + this.ly : Math.atan2(f[0], f[2]), rise = sky ? sky[1] + this.lp : Math.asin(clamp(f[1], -1, 1)); return { eye, at: eye.map((v, i) => v + f[i]), dist: 1, fov, yaw, up, f, X: X2, Y: cross(X2, f), pan: [-yaw / (2 * Math.tan(fov * Math.PI / 360)), rise / (2 * Math.tan(fov * Math.PI / 360))] }; }
    const yaw = this.yaw + this.ly, pitch = clamp(this.pitch + this.lp + (this.lift || 0), -1.5, 1.5), c = Math.cos(pitch), f = [Math.sin(yaw) * c, Math.sin(pitch), Math.cos(yaw) * c], X = norm(cross(f, [0, 1, 0])), Y = cross(X, f), a = this.bank + roll, up = [0, 1, 2].map(i => Y[i] * Math.cos(a) + X[i] * Math.sin(a)), X2 = norm(cross(f, up)), eye = [0, this.p[1], 0];
    return { eye, at: eye.map((v, i) => v + f[i]), dist: 1, fov, yaw, up, f, X: X2, Y: cross(X2, f), pan: [-yaw / (2 * Math.tan(fov * Math.PI / 360)), pitch / (2 * Math.tan(fov * Math.PI / 360))] };
  }
}
