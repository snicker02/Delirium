/* self.js — you: whoever travels, seen from outside. A figure in a red hat who walks where the feet are, spreads a pair of
   feathered wings in the air and sits in the front row of a car of the roller coaster; and where a camera beside, behind, in front of or above them is. */
import { add, sub, mul, mad, dot, cross, norm, clamp, mix, smooth, rotAbout } from './vec.js?v=2.67.0';
import { Builder, Z, zone } from './build.js?v=2.67.0';
import { person, packed, lowered } from './people.js?v=2.67.0';
import { FIG } from './accrete.js?v=2.67.0';
import { SEAT } from './fair.js?v=2.67.0';
import { UP, X, I3, TAU, seat } from './place.js?v=2.67.0';
export const VIEWS = { eyes: 'Through your own eyes', behind: 'Behind you', side: 'Beside you', front: 'Facing you', above: 'From above' };
export const WHO = { man: 'Man', lady: 'Woman', boy: 'Boy', girl: 'Girl', astro: 'Astronaut' };
/* round the figure, up over it, and how far off */
const ORBIT = { behind: [0, .20, .56], side: [-1.25, .10, .52], front: [Math.PI - .35, .06, .50], above: [0, .98, .84] }, SIZE = { astro: 1, man: 1, lady: .94, boy: .76, girl: .74 };
const WHITE = zone(Z.PLAIN, 254), RED = zone(Z.PLAIN, 255), GOLD = zone(Z.PLAIN, 249), BLANK = [-99, 0];
/* the figure and its hat in one, so that the hat goes wherever the head goes */
function body(who, pose) {
  if (who === 'astro') { const m = person(pose, 'suit'); return { v: new Float32Array(m.v), i: m.i }; }
  const m = person(pose, who === 'man' ? '' : who), b = new Builder(), big = who === 'boy' || who === 'girl' ? 1.42 : who === 'lady' ? .96 : 1, y = v => .895 + (v - .895) * big, r = v => v * big;
  b.lathe([[r(.050), y(.988)], [r(.118), y(.978), RED], [r(.122), y(.986), RED], [r(.074), y(.998), RED], [r(.074), y(1.018), zone(Z.METAL, 4)], [r(.070), y(1.020), RED], [r(.060), y(1.082), RED], [r(.045), y(1.094), RED], [0, y(1.088)]], 22, RED, { tu: 1, c: [0, -lowered(pose), 0] });
  const v = [...m.v], i = [...m.i], n = v.length / 9, d = b.done(); for (const x of d.v) v.push(x); for (const x of d.i) i.push(x + n); return { v: new Float32Array(v), i: new Uint32Array(i) };
}
/* one feather: a long leaf, a little hollow, from its root at p along d. n: which way it faces */
function feather(b, p, d, n, l, w, z) {
  const s = cross(n, d), W = t => w * Math.sqrt(Math.min(1, t * 5 + .12)) * Math.sqrt(Math.max(0, 1 - Math.pow(t, 3.2)));
  b.grid(6, 2, (t, u) => { const e = u * 2 - 1, q = add(mad(mad(p, d, t * l), s, e * W(t) + .10 * w * Math.sin(t * 2)), mul(n, -.16 * w * e * e - .10 * l * t * t)); return { p: q, n: norm(mad(n, s, e * .45)), uv: BLANK }; }, z);
}
/* half a wing, for the left side (1) or the right one (-1). x runs out along the arm, y up the back. The outer half turns at the wrist */
const ARM = .40; function wing(side, outer) {
  const b = new Builder(), v = (x, y, z = 0) => [side * x, y, z], N = [0, 0, 1], fan = (x, y, z, a, l, w, c, n = N) => feather(b, v(x, y, z), [side * Math.cos(a), Math.sin(a), 0], n, l, w, c), back = [0, 0, -1];
  const arm = x => outer ? .13 + .10 * x - .75 * x * x : .13 * Math.sin(Math.min(1, x / ARM) * Math.PI / 2), end = outer ? .34 : ARM;
  b.tube(Array.from({ length: 7 }, (_, i) => v(i / 6 * end, arm(i / 6 * end))), outer ? .017 : .024, 7, WHITE, { tu: 1 });
  const rows = outer ? [[10, .50, .74, .046, 0, WHITE], [9, .30, .42, .042, 1, GOLD], [8, .15, .20, .036, 2, WHITE]] : [[8, .46, .52, .052, 0, WHITE], [8, .28, .32, .046, 1, GOLD], [8, .15, .17, .040, 2, WHITE]];
  for (const [n, l0, l1, w, k, c] of rows) for (let i = 0; i < n; i++) { const u = i / (n - 1), x = mix(outer ? 0 : .015, end, u), a = outer ? mix(-1.42, -.10, Math.pow(u, .85)) : mix(-1.72, -1.44, u), l = mix(l0, l1, outer ? Math.sin(Math.min(1, u * 1.25) * Math.PI / 2) : u); for (const f of k ? [1, -1] : [1]) fan(x, arm(x), f * (k * .011 + i * .0008), a, l, w, c, f > 0 ? N : back); }
  return { parts: [], baked: b.done(), rings: [], keep: true, actors: 0 };
}
/* the three axes of somebody who looks along f, with u over their head */
const facing = (f, u) => { const Y = norm(u), Zf = norm(sub(f, mul(Y, dot(f, Y)))); return [cross(Y, Zf), Y, Zf]; }, lie = ([a, y, z], t) => { const c = Math.cos(t), s = Math.sin(t); return [a, mad(mul(y, c), z, s), mad(mul(z, c), y, -s)]; };
export class Self {
  constructor(R) { this.R = R; this.bodies = {}; this.wings = null; this.step = null; }
  /* the figure on the card, and how it holds itself at the moment */
  figure(who, pose) {
    return this.bodies[who + pose] ||= (() => {
      const name = 'me.' + who + '.' + pose, me = this, m = body(who, pose); this.R.setParts({ [name]: m }); const data = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 7, 0, 1, 0, 0, 0, 0, 0]);
      const W = this.R.upload(null, { parts: [{ name, data, n: 1 }], baked: { v: [], i: [] }, rings: [], keep: true, actors: 1, pose: () => { const s = me.step; data[16] = s ? s[0] : 0; data[17] = s ? s[1] : 0; data[19] = s ? 1 : 0; return [name]; } }, 900); return W;
    })();
  }
  /* q: the settings; T: the traveler (trip.js); at: where the camera is; F, U: ahead and up; own: how high the eyes are over the feet;
     eye: how high the camera is; bent: what the place does to a point; off: where the traveler is, seen from the camera */
  items(q, T, { off, eye = 0, F, U, own, bend, big = 1, far = 0, mood }) {
    const s = FIG * SIZE[q.who] * big, ride = mood === 'ride', air = T.wing || 0, sp = T.sp || 0, out = []; let A = facing(ride && T.ride && T.ride.C || F, U), o = off;
    const fly = smooth(0, 1, air), tilt = ride ? 0 : fly * mix(.16, 1.18, sp); if (T.tip) A = lie(A, -T.tip * fly); A = lie(A, tilt); if (T.lean) { const c = Math.cos(T.lean), k = Math.sin(T.lean), [a, b] = A; A = [mad(mul(a, c), b, -k), mad(mul(b, c), a, k), A[2]]; }
    /* on the ground the feet are what stays put; in the air the middle of the body */
    const feet = ride ? mad(mad(off, U, SEAT.y + .012 - .30), A[2], SEAT.front + .10) : add(mad(off, U, mix(-own * big, 0, fly)), mul(A[1], -.62 * s * fly)); o = feet;
    if (bend) { const c = bend(A, o); A = c.R; o = c.o; }
    /* walking: a foot goes back on the ground and forward through the air. In the air the legs trail, and paddle a little */
    const ph = T.bob, amp = T.amp || 0, foot = a => { const z = Math.sin(a) * .28 * amp, y = Math.max(0, Math.cos(a)) * .075 * amp; const k = Math.sin((T.flap ?? .9) * .5 + (a - ph)) * .035; return packed(mix(y - .03 * amp * Math.abs(Math.sin(a)), .035 + k * .4, fly), mix(z, -.07 + k, fly)); };
    this.step = ride || fly < .02 && amp < .02 ? null : [foot(ph), foot(ph + Math.PI)];
    const W = this.figure(q.who, ride ? 'ride' : 'stand'), dance = q.dance && !this.step && !ride && !(q.shades > 0), D = Math.max(.05, Math.hypot(o[0], o[1] - eye, o[2]) - .3), it = { dist: far ? 3 : D, scale: 1, sun: true, even: true, close: .4, me: true, ...(far ? { lens: far } : {}) }; W.posed = ''; for (const d of W.draws) d.folk = dance ? 1 : 0; out.push({ W, M: seat(A, o, s), tint: 7, ...it });
    /* an astronaut has no need of wings: two small flames under the pack */
    if (q.who === 'astro') { if (air > .04) { this.jet ||= this.R.upload(null, { parts: [], baked: { v: new Float32Array([0, .7, -.14, 0, 1, 0, 0, 0, 65790, 0, .7001, -.14, 0, 1, 0, 0, 0, 65790, 0, .7, -.1401, 0, 1, 0, 0, 0, 65790]), i: new Uint32Array([0, 1, 2]) }, rings: [], keep: true, actors: 0, fires: [1, -1].map(k => ({ p: [k * .044, .60, -.183], w: .034, h: .30, up: [0, -1, -.12] })) }, 930); const k = fly * (.55 + .35 * sp + .10 * Math.sin(T.flap ?? 0)); out.push({ W: this.jet, M: seat([A[0], mul(A[1], 1), A[2]], o, s), tint: 3, ...it, blaze: k }); } }
    else if (air > .04) {
      this.wings ||= [1, -1].map(k => [wing(k, false), wing(k, true)].map((g, i) => this.R.upload(null, g, 910 + i))); const w = s * (.12 + .88 * fly) * (q.who === 'boy' || q.who === 'girl' ? 1.1 : 1), f = T.flap ?? .9, wide = mix(1.45, 0, fly), a1 = wide + .16 + .58 * Math.sin(f) * fly, a2 = a1 + .10 + .50 * Math.sin(f - 1.0) * fly;
      [1, -1].forEach((k, i) => { const turn = a => { const x = mad(mul(A[0], Math.cos(a)), A[2], -k * Math.sin(a)), z = cross(x, A[1]), e = k * .22; return [rotAbout(x, z, e), rotAbout(A[1], z, e), z]; }, H = turn(a1), root = add(o, add(mul(A[0], k * .030 * s), add(mul(A[1], .745 * s), mul(A[2], -.055 * s)))), wrist = add(root, add(mul(H[0], k * ARM * w), mul(H[1], 0))); out.push({ W: this.wings[i][0], M: seat(H, root, w), tint: 3, ...it }, { W: this.wings[i][1], M: seat(turn(a2), wrist, w), tint: 3, ...it }); });
    }
    return out;
  }
}
/* where the camera goes: which way round, how high over, and how far off. In the air there is more to see */
export const orbit = (view, air, fov) => { const [a, e, d] = ORBIT[view]; return { a, e, d: d * (1 + .34 * air) * clamp(Math.tan(Math.PI * 31 / 180) / Math.tan(fov * Math.PI / 360), .62, 1.7) }; };
/* back from p along d as far as there is room, up to l */
export function room(free, p, d, l, skin) { for (let s = .10; s < l; s += .035) if (free(mad(p, d, s)) < skin) return Math.max(0, s - .035); return l; }
