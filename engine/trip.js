/* trip.js — moving through a place: along the route, flying, or on foot */
import { clamp, norm, cross } from './vec.js?v=2.6.1';
export class Trip {
  constructor() { this.keys = new Set(); this.reset(); }
  reset() { this.p = this.kind === 'hall' ? [0, .4, 0] : [2.7, .9, 2.7]; this.yaw = 0; this.pitch = 0; this.s = this.from || 0; this.ly = 0; this.lp = 0; this.idle = 9; this.v = [0, 0, 0]; this.bob = 0; this.bank = 0; this.auto = false; }
  /* a different kind of place: begin at its front door */
  enter(kind) { if (this.kind === kind) return; this.kind = kind; this.reset(); }
  /* drag to look. On the route the view drifts back to straight ahead */
  look(dx, dy, mode) { if (mode === 'glide') { this.ly += dx; this.lp = clamp(this.lp + dy, -1.3, 1.3); this.idle = 0; } else { this.yaw += dx; this.pitch = clamp(this.pitch + dy, -1.45, 1.45); } }
  push(d) { this.nudge = (this.nudge || 0) + d; }
  slide(dx, dy) { const f = this.dir(), r = norm(cross(f, [0, 1, 0])); for (let i = 0; i < 3; i++) this.v[i] += r[i] * dx * 3 + (i === 1 ? dy * 3 : 0); }
  dir() { const c = Math.cos(this.pitch); return [Math.sin(this.yaw) * c, Math.sin(this.pitch), Math.cos(this.yaw) * c]; }
  glide(city, rt, dt, speed) {
    this.s += dt * speed; this.idle += dt; if (this.idle > 2.2) { const k = Math.exp(-dt * 1.1); this.ly = Math.atan2(Math.sin(this.ly), Math.cos(this.ly)) * k; this.lp *= k; }
    const at = u => { const a = city.on(rt, this.s + u - .5), b = city.on(rt, this.s + u + 1.1); return [Math.atan2(b[0] - a[0], b[2] - a[2]), Math.atan2(b[1] - a[1], Math.hypot(b[0] - a[0], b[2] - a[2]))]; }, h = at(.1), h2 = at(1.3); const turn = Math.atan2(Math.sin(h2[0] - h[0]), Math.cos(h2[0] - h[0]));
    this.p = city.on(rt, this.s); this.yaw += Math.atan2(Math.sin(h[0] - this.yaw), Math.cos(h[0] - this.yaw)); this.pitch = h[1] * .75; this.bank = turn * .32; }
  free(city, kind, seed, dt, speed, walk) {
    const K = this.keys, has = (...a) => a.some(k => K.has(k)) ? 1 : 0, f0 = this.dir(), f = walk ? norm([f0[0], 0, f0[2]]) : f0, r = norm(cross(f, [0, 1, 0])), run = has('Shift') ? 2.6 : 1;
    let a = has('w', 'ArrowUp') - has('s', 'ArrowDown') + (this.auto ? 1 : 0), b = has('d') - has('a'), c = walk ? 0 : has(' ', 'e') - has('c', 'q'); this.yaw -= (has('ArrowRight') - has('ArrowLeft')) * dt * 1.5; if (this.nudge) { const n = clamp(this.nudge, -6, 6); a += n; this.nudge *= Math.exp(-dt * 9); if (Math.abs(this.nudge) < .02) this.nudge = 0; }
    const top = (walk ? .75 : 1.5) * (kind === 'hall' ? .62 : 1) * speed * run, k = 1 - Math.exp(-dt * 6); for (let i = 0; i < 3; i++) this.v[i] += ((f[i] * a + r[i] * b + (i === 1 ? c : 0)) * top - this.v[i]) * k;
    const steps = Math.max(1, Math.ceil(Math.hypot(...this.v) * dt / .05)), skin = .09;
    for (let n = 0; n < steps; n++) { for (let i = 0; i < 3; i++) this.p[i] += this.v[i] * dt / steps; const d = city.clear(kind, seed, this.p); if (d < skin) { const e = .03, q = this.p, g = [0, 1, 2].map(i => { const u = q.slice(), v = q.slice(); u[i] += e; v[i] -= e; return city.clear(kind, seed, u) - city.clear(kind, seed, v); }), m = norm(walk ? [g[0], 0, g[2]] : g); for (let i = 0; i < 3; i++) q[i] += m[i] * (skin - d); } }
    const g = city.ground(kind, seed, this.p), ceil = kind === 'hall' ? 1.0 : kind === 'mirrors' ? 7 : kind === 'tunnel' ? 4.75 : 12; this.bank *= Math.exp(-dt * 4); this.ly = this.lp = 0;
    if (walk) { const sp = Math.hypot(this.v[0], this.v[2]); this.bob += sp * dt * 14; const y = g + .19 + Math.sin(this.bob) * .006 * Math.min(1, sp * 3); this.p[1] += (y - this.p[1]) * (1 - Math.exp(-dt * 9)); this.v[1] = 0; } else this.p[1] = clamp(this.p[1], g + .07, ceil);
    return a || b || c || Math.hypot(...this.v) > .002 || walk && Math.abs(g + .19 - this.p[1]) > .01 || K.size > 0;
  }
  /* the camera: flat ground slides past underneath, so it always stands at 0, y, 0 */
  camera(fov, roll) {
    const yaw = this.yaw + this.ly, pitch = clamp(this.pitch + this.lp, -1.5, 1.5), c = Math.cos(pitch), f = [Math.sin(yaw) * c, Math.sin(pitch), Math.cos(yaw) * c], X = norm(cross(f, [0, 1, 0])), Y = cross(X, f), a = this.bank + roll, up = [0, 1, 2].map(i => Y[i] * Math.cos(a) + X[i] * Math.sin(a)), X2 = norm(cross(f, up)), eye = [0, this.p[1], 0];
    return { eye, at: eye.map((v, i) => v + f[i]), dist: 1, fov, yaw, up, f, X: X2, Y: cross(X2, f), pan: [-yaw / (2 * Math.tan(fov * Math.PI / 360)), pitch / (2 * Math.tan(fov * Math.PI / 360))] };
  }
}
