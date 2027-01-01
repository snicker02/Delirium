/* deep.js — the fractal world: a room whose every doorway leads to the same room, smaller.
   A room is a cube that is open at the front. In the middle of each of its five walls is a
   square opening, and behind that stands a room Q times as large, turned so that its front is
   the opening. That goes on for ever inwards, and outwards too: every room is itself the
   small one of a larger room. Nothing overlaps, so all of it is really there.
   Each room has its own axes; the traveller is always kept in those of the room they are in,
   and the drawing is scaled so that a room feels the same size on entering it. */
import { add, sub, mul, norm, cross, dot, mix, clamp } from './vec.js?v=2.63.1';
import { Z, zone } from './build.js?v=2.63.1';
import { to } from './accrete.js?v=2.63.1';
import { pace } from './path.js?v=2.63.1';
import { HALF, Q, FORMS, NESTS, TWIST, gate, open, fit, nestParts } from './nests.js?v=2.63.1';
import { ODDITIES, TALL, WALKERS } from './critters.js?v=2.63.1';

const UP = [0, 1, 0], I3 = [[1, 0, 0], UP, [0, 0, 1]], TAU = Math.PI * 2;
export { HALF, Q };
const MOUTH = HALF * Q, C = HALF * .71, PIT = .27, DEEP = .12, WAY = .78;      // how wide and how deep the sunken rooms are: any deeper and they would reach into the rooms beyond the wall
/* each wall as a floor: its x, up and z. The last one is the far wall */
const WALLS = [I3, [[-1, 0, 0], [0, -1, 0], [0, 0, 1]], [[0, 1, 0], [-1, 0, 0], [0, 0, 1]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]], [[1, 0, 0], [0, 0, -1], [0, 1, 0]]];
/* the ways on: outward direction, and the axes of the room behind it. Its z goes outward, and what was up stays as close to up as can be */
const WAYS = [[0, 0, 1], [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0]].map(n => { const z = [0, 0, 1], a = cross(z, n), turn = v => n[2] ? v : [0, 1, 2].map(i => cross(a, v)[i] + a[i] * dot(a, v)); return { n, R: [turn([1, 0, 0]), turn(UP), n], c: mul(n, HALF * (1 + Q)) }; });
/* in the corkscrew every room is turned a little against the one before */
const WOUND = WAYS.map(({ n, R: [x, y, z], c }) => { const a = Math.cos(TWIST), b = Math.sin(TWIST); return { n, c, R: [add(mul(x, a), mul(y, b)), add(mul(y, a), mul(x, -b)), z] }; }), waysOf = form => form === 'spiral' ? WOUND : WAYS;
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
          if (home === 0) continue; if (k === home - 1) set(R.pick(ODDITIES), x, g, z, d, .062); else who(R.pick(['rest', 'stand', 'point']), [x, g, z], [d[0] * -1, 0, d[2] * -1], R.ok(.5) ? { idle: 1 } : null, M); } }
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

/* the rooms of the other shapes, two of each */
export const otherParts = (kit, form) => [0, 1].map(i => nestParts(kit, form, WALLS, 420 + FORMS.indexOf(form) * 7 + i + (form === 'spiral' ? 60 : 0)));

/* a room. Those around it are made up when somebody looks, and stay as they are */
class Room {
  constructor(id) { this.id = id; this.kids = []; this.up = null; this.way = -1; const h = k => unit(id, k); this.kind = Math.floor(h(1) * 3); this.turn = Math.floor(h(2) * 4); this.tint = 1 + Math.floor(h(3) * 60000); const t = h(4); this.form = FORMS[Math.floor(h(12) * FORMS.length)]; this.on = t < .34 ? 0 : 1 + Math.min(3, Math.floor((t - .34) / .165)); }
  kid(i) { let k = this.kids[i]; if (!k) { k = this.kids[i] = new Room(hash(this.id, 71 + i)); k.up = this; k.way = i; } return k; }
  parent() { if (!this.up) { const p = this.up = new Room(hash(this.id, 997)); this.way = Math.floor(unit(this.id, 9) * 5); p.kids[this.way] = this; } return this.up; }
}
const TURNS = [0, 1, 2, 3].map(k => { const c = [1, 0, -1, 0][k], s = [0, 1, 0, -1][k]; return [[c, s, 0], [-s, c, 0], [0, 0, 1]]; });
const mm = (A, B) => B.map(v => by(A, v)), outward = (G, R) => [0, 1, 2].map(k => { const e = [0, 0, 0]; e[k] = 1; return by(G, back(R, e)); });
/* the address of a room: how many rooms out from the first one, and from there which openings in.
   rings: through which opening of the next larger room each of those is entered. The same numbers as in Room, so that both agree */
const rings = new Map(), ring = (seed, k) => { let r = rings.get(seed); if (!r) { if (rings.size > 20) rings.clear(); rings.set(seed, r = { id: hash(seed, 5), l: [] }); } while (r.l.length <= k) { r.l.push(Math.floor(unit(r.id, 9) * 5)); r.id = hash(r.id, 997); } return r.l[k]; };
const down = (seed, out, ways, top) => { const l = []; for (let k = top - 1; k >= out; k--) l.push(ring(seed, k)); return l.concat(ways); };
/* from one room to another: how many times out, then which openings in */
const between = (seed, a, b) => { const top = Math.max(a.out, b.out), A = down(seed, a.out, a.ways, top), B = down(seed, b.out, b.ways, top); let k = 0; while (k < A.length && k < B.length && A[k] === B[k]) k++; return { outs: A.length - k, ins: B.slice(k) }; };
/* one room on: a number is an opening, -1 is out */
const step = (seed, { out, ways }, i) => i < 0 ? ways.length ? { out, ways: ways.slice(0, -1) } : { out: out + 1, ways } : !ways.length && out && i === ring(seed, out - 1) ? { out: out - 1, ways } : { out, ways: [...ways, i] };
const leaves = (seed, { out, ways }) => ways.length ? ways.at(-1) : ring(seed, out);      // the opening one comes out of
/* a view is a list of numbers: where in the room, ahead, up, and the address of the room */
const readView = v => ({ p: v.slice(0, 3), f: v.slice(3, 6), u: v.slice(6, 9), out: v[9], ways: v.slice(10) });
export const isView = v => Array.isArray(v) && v.length >= 10 && v.length < 4000 && v.every(Number.isFinite) && v.slice(0, 3).every(x => Math.abs(x) <= HALF + .01) && Math.hypot(...v.slice(3, 6)) > .5 && Math.hypot(...cross(v.slice(3, 6), v.slice(6, 9))) > .1 && v[9] >= 0 && v.slice(9).every(Number.isInteger) && v.slice(10).every(i => i >= 0 && i < 5);
const scaleAt = (p, WAYS) => { const far = (x, y, z, h) => Math.hypot(Math.max(0, Math.abs(x) - h), Math.max(0, Math.abs(y) - h), z), d0 = far(p[0], p[1], p[2] + HALF, HALF); let d1 = 1e9; for (const { n, R } of WAYS) { const l = back(R, p); d1 = Math.min(d1, far(l[0], l[1], l[2] - HALF, MOUTH)); } return Math.pow(Q, -d0 / (d0 + d1 + 1e-9)); };
/* turning to one side and up or down */
const aim = (f, up, ly, lp) => { let x = cross(f, up); const cl = Math.cos(ly), sl = Math.sin(ly), cp = Math.cos(lp), sp = Math.sin(lp); f = f.map((v, i) => v * cl - x[i] * sl); const f1 = f.map((v, i) => v * cp + up[i] * sp); up = up.map((v, i) => v * cp - f[i] * sp); return [norm(f1), up]; };
/* a direction of view as four numbers, and back */
const toQuat = (f, u) => { u = norm(u.map((v, i) => v - f[i] * dot(u, f))); const x = cross(u, f), [a, b, c] = [x, u, f], t = a[0] + b[1] + c[2]; if (t > 0) { const s = Math.sqrt(t + 1) * 2; return [(b[2] - c[1]) / s, (c[0] - a[2]) / s, (a[1] - b[0]) / s, s / 4]; } if (a[0] > b[1] && a[0] > c[2]) { const s = Math.sqrt(1 + a[0] - b[1] - c[2]) * 2; return [s / 4, (b[0] + a[1]) / s, (c[0] + a[2]) / s, (b[2] - c[1]) / s]; } if (b[1] > c[2]) { const s = Math.sqrt(1 + b[1] - a[0] - c[2]) * 2; return [(b[0] + a[1]) / s, s / 4, (c[1] + b[2]) / s, (c[0] - a[2]) / s]; } const s = Math.sqrt(1 + c[2] - a[0] - b[1]) * 2; return [(c[0] + a[2]) / s, (c[1] + b[2]) / s, s / 4, (a[1] - b[0]) / s]; };
const fromQuat = q => { const l = Math.hypot(...q) || 1, [x, y, z, w] = q.map(v => v / l); return [[2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y)], [2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w)]]; };

/* one smooth move through a list of views, by way of the openings that lie between their rooms.
   In every room it is one curve that stays between the walls, and all curves join without a corner */
export function deepCourse(views, { seed, times, unit: far = 1.5, form = 'cubes' } = {}) {
  const WAYS = waysOf(form), plain = !NESTS[form] || form === 'cubes', D = plain ? null : new Deep().told(form), roomOf = at => { D.place(seed, [0, 0, 0, 0, 0, 1, 0, 1, 0, at.out, ...at.ways]); const r = D.room; return p => D.clear(p, r); };
  const V = views.map(readView), n = V.length, P = [];      // P: the points it goes through. before, after: the same point as known in the room it comes from and in the one it goes to
  let at = V[0], G = I3; const quats = []; const see = v => { const q = toQuat(by(G, v.f), by(G, v.u)), l = quats.at(-1); quats.push(l && dot(l, q) + l[3] * q[3] < 0 ? q.map(x => -x) : q); };
  V.forEach((v, k) => {
    if (k) { const { outs, ins } = between(seed, at, v); for (const i of [...Array(outs).fill(-1), ...ins]) { const w = i < 0 ? leaves(seed, at) : i; at = step(seed, at, i); G = i < 0 ? outward(G, WAYS[w].R) : mm(G, WAYS[w].R); P.push({ w, into: i >= 0, room: at, G, a: 0, b: 0 }); } }
    see(v); P.push({ key: k, room: at, G, before: v.p, after: v.p });
  });
  const inner = (w, p) => mul(back(WAYS[w].R, p.map((x, i) => x - WAYS[w].c[i])), 1 / Q), outer = (w, p) => add(mul(by(WAYS[w].R, p), Q), WAYS[w].c);
  const put = c => { const s = [c.a, c.b, -HALF], l = outer(c.w, s); c.before = c.into ? l : s; c.after = c.into ? s : l; }; P.forEach(c => { if (c.w !== undefined) put(c); });
  /* pull it tight like a string, but not all the way when both ends are far: the middle of a doorway looks best */
  for (let pass = 0; pass < 14; pass++) P.forEach((c, i) => { if (c.w === undefined) return; let a = P[i - 1].after, b = P[i + 1].before; if (c.into) a = inner(c.w, a); else b = inner(c.w, b); const d = b[2] - a[2]; if (Math.abs(d) < 1e-6) return; const t = clamp((-HALF - a[2]) / d, 0, 1), k = mix(1, .55, Math.min(1, Math.min(Math.abs(a[2] + HALF), Math.abs(b[2] + HALF)) / HALF)), top = HALF * .72; c.a = clamp(mix(a[0], b[0], t) * k, -top, top); c.b = clamp(mix(a[1], b[1], t) * k, -top, top); if (!plain) [c.a, c.b] = fit(form, c.a, c.b); put(c); });
  /* which way it goes through every point */
  const turnOn = (c, v) => c.w === undefined ? v : c.into ? back(WAYS[c.w].R, v) : by(WAYS[c.w].R, v), same = (a, b) => Math.hypot(...a.map((v, i) => v - b[i])) < 1e-6;
  P.forEach((c, i) => {
    let j = i, k = i; while (j > 0 && same(P[j - 1].after, c.before) && P[j - 1].key !== undefined && c.key !== undefined) j--; while (k < P.length - 1 && same(P[k + 1].before, c.after) && P[k + 1].key !== undefined && c.key !== undefined) k++;
    const a = j ? turnOn(c, norm(c.before.map((v, m) => v - P[j - 1].after[m]))) : null, b = k < P.length - 1 ? norm(P[k + 1].before.map((v, m) => v - c.after[m])) : null; let d = a && b ? add(a, b) : a || b || [0, 0, 1];
    if (c.w !== undefined) d = add(plain ? d : mul(d, .15), c.into ? [0, 0, 1] : mul(WAYS[c.w].n, -1)); else if (Math.hypot(...d) < .2) { const u = V[c.key].u; d = cross(a, Math.abs(dot(a, u)) < .9 ? u : V[c.key].f); }      // straight back where it came from: a small loop
    c.go = norm(d); c.came = c.w === undefined ? c.go : c.into ? by(WAYS[c.w].R, c.go) : back(WAYS[c.w].R, c.go);
  });
  const M = 40, L = [], curves = [], mark = [0], W = [], turns = [], inside = (p, d, h, free) => { let s = 1; if (!plain) { const least = Math.min(.16, free(p)); for (let i = 0; i < 40 && free(add(p, mul(d, h * s))) < least; i++) s *= .9; return add(p, mul(d, h * (free(add(p, mul(d, h * s))) < least ? 0 : s))); } for (let i = 0; i < 3; i++) { const most = Math.max(HALF - .16, Math.abs(p[i])), e = p[i] + d[i] * h; if (Math.abs(e) > most) s = Math.min(s, (most - Math.sign(e) * p[i]) / Math.abs(d[i] * h)); } return add(p, mul(d, h * Math.max(0, s))); };
  const on = (c, t) => { const m = 1 - t; return [0, 1, 2].map(k => m * m * m * c.p[0][k] + 3 * m * m * t * c.p[1][k] + 3 * m * t * t * c.p[2][k] + t * t * t * c.p[3][k]); };
  /* it never touches the rim of a doorway */
  const push = (c, p) => { for (let n = 0; n < 4; n++) { const d = c.free(p), e = .004; if (d >= .054) break; const g = [0, 1, 2].map(i => { const u = p.slice(), v = p.slice(); u[i] += e; v[i] -= e; return c.free(u) - c.free(v); }), l = Math.hypot(...g); if (l < 1e-7) break; p = add(p, mul(g, (.054 - d) / l)); } return p; };
  /* what it takes is spread along the curve, so that it goes round the rim in a wide bend */
  const bow = c => { const P0 = Array.from({ length: M + 1 }, (_, j) => on(c, j / M)); if (!c.free || P0.every(p => c.free(p) >= .036)) return null; let O = P0.map(() => [0, 0, 0]); for (let n = 0; n < 60; n++) { O = O.map((o, j) => !j || j === M ? o : o.map((v, i) => (O[j - 1][i] + O[j + 1][i]) * .49 + v * .02)); O = O.map((o, j) => !j || j === M ? o : sub(push(c, add(P0[j], o)), P0[j])); } return O; }, along = (c, t) => { const p = on(c, t); if (!c.bow) return p; const j = Math.min(M - 1, Math.floor(t * M)), f = t * M - j, a = c.bow, k = i => a[Math.max(0, Math.min(M, i))], f2 = f * f, f3 = f2 * f; return p.map((v, i) => v + .5 * (2 * k(j)[i] + (k(j + 1)[i] - k(j - 1)[i]) * f + (2 * k(j - 1)[i] - 5 * k(j)[i] + 4 * k(j + 1)[i] - k(j + 2)[i]) * f2 + (3 * k(j)[i] - k(j - 1)[i] - 3 * k(j + 1)[i] + k(j + 2)[i]) * f3)); };
  for (let i = 0; i + 1 < P.length; i++) { const a = P[i], b = P[i + 1], free = plain ? null : roomOf(a.room), h = Math.hypot(...a.after.map((v, k) => v - b.before[k])) * .36; if (a.key !== undefined) curves.push([]); const c = { free, room: a.room, G: a.G, p: [a.after, inside(a.after, a.go, h, free), inside(b.before, mul(b.came, -1), h, free), b.before], l: [0] }; let p = a.after; c.bow = bow(c); for (let j = 1; j <= M; j++) { const q = along(c, j / M), m = mul(add(p, q), .5); c.l.push(c.l[j - 1] + Math.hypot(...q.map((v, k) => v - p[k])) * scaleAt(m, WAYS) / far); p = q; } curves.at(-1).push(c); }
  /* the view turns evenly from one keyframe to the next, however many rooms lie between */
  const all = curves.map(l => { let s = 0; for (const c of l) { c.from = s; s += c.l[M]; } return s; }), angle = (a, b) => 2 * Math.acos(Math.min(1, Math.abs(dot(a, b) + a[3] * b[3])));
  all.forEach((s, k) => W.push(Math.max(.02, s + angle(quats[k], quats[k + 1])))); const slope = W.map((h, k) => quats[k].map((v, j) => (quats[k + 1][j] - v) / h));
  quats.forEach((_, k) => turns.push(slope[0].map((_, j) => { if (n < 3 || !k) return slope[0][j]; if (k === n - 1) return slope[n - 2][j]; const a = slope[k - 1][j], b = slope[k][j]; return a * b <= 0 ? 0 : Math.sign(a) * Math.min(Math.abs(a * W[k] + b * W[k - 1]) / (W[k - 1] + W[k]), 3 * Math.abs(a), 3 * Math.abs(b)); })));
  const facing = (k, x) => { const h = W[k], x2 = x * x, x3 = x2 * x; return quats[k].map((a, j) => (2 * x3 - 3 * x2 + 1) * a + (x3 - 2 * x2 + x) * h * turns[k][j] + (3 * x2 - 2 * x3) * quats[k + 1][j] + (x3 - x2) * h * turns[k + 1][j]); };
  const E = []; let run = 0; curves.forEach((l, k) => { let was = null, x0 = 0; l.forEach((c, i) => { for (let j = i ? 1 : 0; j <= M; j++) { const x = all[k] > 1e-4 ? (c.from + c.l[j]) / all[k] : (i * M + j) / (l.length * M), q = facing(k, x), m = Math.hypot(...q), r = q.map(v => v / m); if (was) run += (x - x0) * all[k] + angle(was, r); else if (k) { was = r; x0 = x; continue; } was = r; x0 = x; E.push([k, i, j, x]); L.push(run); } }); mark.push(run); });
  const len = run || 1, { stops, find } = pace(L, mark.map((v, k) => k === n - 1 ? 1 : v / len), times);
  return { tight: false, len, stops, at(t) { const [a, e] = find(t), [k, i, j, x] = E[a + 1]; let [k0, i0, j0, x0] = E[a]; if (k0 !== k) { i0 = 0; j0 = 0; x0 = 0; } else if (i0 !== i) j0 = 0; const c = curves[k][i], [f, u] = fromQuat(facing(k, mix(x0, x, e))), g = norm(back(c.G, f)), v = back(c.G, u); return [...along(c, mix(j0, j, e) / M), ...g, ...norm(v.map((y, m) => y - g[m] * dot(v, g))), c.room.out, ...c.room.ways]; } };
}

/* from a room to the one behind an opening, and to the one that it is part of */
const below = (T, i, WAYS) => ({ R: mm(T.R, WAYS[i].R), c: add(mul(by(T.R, WAYS[i].c), T.s), T.c), s: T.s * Q });
const above = (room, T, WAYS) => { room.parent(); const { R, c } = WAYS[room.way], s = T.s / Q, Ru = [0, 1, 2].map(j => { const e = [0, 0, 0]; e[j] = 1; return by(T.R, back(R, e)); }); return { R: Ru, s, c: T.c.map((v, j) => v - by(Ru, c)[j] * s) }; };
export class Deep {
  constructor() { this.trail = []; this.seed = null; this.kind = 'cubes'; this.ways1 = WAYS; }
  /* another shape for all rooms. The traveller stays where they were, or as near to it as there is room */
  told(kind) {
    if (!NESTS[kind]) kind = 'cubes'; if (kind === this.kind) return this; const { seed, s, free } = this, v = seed === null || !free ? null : this.view(); this.kind = kind; this.ways1 = waysOf(kind); if (seed === null) return this;
    this.seed = null; if (!v) this.seek(seed, s); else { this.place(seed, v); for (let i = 0; i < 40 && this.clear(this.p) < .05; i++) this.p = mul(this.p, .92); } this.trail.length = 0; return this;
  }
  form(room = this.room) { return this.kind === 'mixed' ? room.form : this.kind; }
  reset(seed) { this.seed = seed; this.room = new Room(hash(seed, 5)); this.out = 0; this.ways = []; this.p = [0, 0, -HALF]; this.f = [0, 0, 1]; this.u = UP; this.G = I3; this.s = 0; this.n = 0; this.w = 0; this.exit = this.room.on; this.off = [0, 0, 0]; this.at = [0, 0, 0]; this.yaw = null; this.free = false; this.v = [0, 0, 0]; this.trail.length = 0; }
  /* into a smaller room, or out into the larger one. All that is known in the old axes is told in the new */
  #move(point, turn, room) { this.p = point(this.p); this.off = turn(this.off, true); this.f = turn(this.f); this.u = turn(this.u); for (const e of this.trail) { e.eye = point(e.eye); e.f = turn(e.f); e.up = turn(e.up); } this.room = room; }
  #in(i) { const { R, c } = this.ways1[i]; this.#move(v => mul(back(R, v.map((x, k) => x - c[k])), 1 / Q), (v, len) => { const o = back(R, v); return len ? mul(o, 1 / Q) : o; }, this.room.kid(i)); this.G = mm(this.G, R); this.n++; Object.assign(this, step(this.seed, this, i));
    /* far behind, only the way back is kept. All else there grows again the same whenever it is seen */
    let r = this.room, way = -1; for (let k = 0; k < 6 && r; k++) { way = r.way; r = r.up; } if (r) r.kids.forEach((k, j) => { if (j !== way && k.id === hash(r.id, 71 + j)) delete r.kids[j]; }); }
  #out() { const up = this.room.parent(), { R, c } = this.ways1[this.room.way], i = this.room.way; this.#move(v => add(mul(by(R, v), Q), c), (v, len) => { const o = by(R, v); return len ? mul(o, Q) : o; }, up); this.G = outward(this.G, R); this.n--; Object.assign(this, step(this.seed, this, -1)); return i; }
  /* what is seen now, and going back to it: see isView */
  view(ly = 0, lp = 0) { const [f, u] = aim(this.f, this.u, ly, lp); return [...this.p, ...f, ...u, this.out, ...this.ways]; }
  place(seed, v) {
    if (this.seed !== seed) this.reset(seed); const to = readView(v), { outs, ins } = between(seed, this, to); for (let k = 0; k < outs; k++) this.#out(); for (const i of ins) this.#in(i);
    const p0 = this.p, k = this.scale(to.p); this.p = to.p; this.f = norm(to.f); this.u = to.u; this.#square(); if (outs + ins.length > 3 || Math.hypot(...p0.map((x, i) => x - to.p[i])) * k > .8) this.trail.length = 0; else this.#track(p0, k);
    this.free = true; this.yaw = null; this.v = [0, 0, 0]; this.off = [0, 0, 0]; this.s = this.n + .5; }
  /* how much larger all is drawn: 1 at the front, 1 / Q at the mouth of the next room, so that crossing over shows nothing */
  scale(p = this.p) { return scaleAt(p, this.ways1); }
  /* the way through a room, from its front to one of its openings */
  #way(i, t) { const n = WAYS[i].n, a = [0, 0, -HALF], b = [0, 0, -HALF + HALF * .95], d = mul(n, HALF), c = mul(n, HALF * .12), m = 1 - t; return [0, 1, 2].map(k => m * m * m * a[k] + 3 * m * m * t * b[k] + 3 * m * t * t * c[k] + t * t * t * d[k]); }
  #ahead(t) { if (t <= 1) return this.#way(this.exit, t); const { R, c } = this.ways1[this.exit], k = this.room.kid(this.exit); return add(mul(by(R, this.#way(k.on, Math.min(1, t - 1))), Q), c); }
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
      if (this.p[2] < -HALF) { this.#out(); continue; } const i = WAYS.findIndex(({ n }) => dot(n, this.p) > HALF); if (i >= 0) { const l = back(this.ways1[i].R, this.p); if (gate(this.form(), l, MOUTH) > 0) this.#in(i); else this.p = this.p.map(v => clamp(v, -HALF + .02, HALF - .02)); }
    } this.s = this.n + .5; return quick > .002 || !!dy || !!dp || a || b || c;
  }
  /* the room that a spot lies in, for a camera that hangs behind the traveler and may still be, or already be, next door. The spot is seen from the traveler */
  home(v) {
    const k = this.scale(); let room = this.room, T = { R: this.G, c: by(this.G, mul(this.p, -k)), s: k };
    for (let n = 0; n < 3; n++) { const l = mul(back(T.R, v.map((x, i) => x - T.c[i])), 1 / T.s), i = WAYS.findIndex(({ n }) => dot(n, l) > HALF); if (l[2] < -HALF) { T = above(room, T, this.ways1); room = room.parent(); } else if (i >= 0) { T = below(T, i, this.ways1); room = room.kid(i); } else return { room, T, l }; } return { room, T, l: [HALF, HALF, HALF] };
  }
  /* room round such a spot */
  roomy(v) { const { room, T, l } = this.home(v); return this.clear(l, room) * T.s; }
  /* room to move, in the units of this room */
  clear(p, room = this.room) {
    const form = this.form(room), mixed = this.kind === 'mixed'; if (form !== 'cubes' || mixed) {
      let d = open(form, p, this.ways1, mixed && (i => this.form(room.kid(i))));
      if (p[2] < .4 - HALF) d = Math.min(d, Math.max(p[2] + HALF, Math.min(gate(form, p, HALF), mixed ? gate(this.form(room.parent()), p, HALF) : 9))); return d;
    }
    let d = 1e9; for (const { n } of WAYS) d = Math.min(d, HALF - dot(n, p)); for (const { n, R } of WAYS) if (dot(n, p) > HALF - .4) { const l = back(R, p); d = Math.max(d, MOUTH - Math.max(Math.abs(l[0]), Math.abs(l[1]))); } return d; }
  /* the camera stands at 0 and the world keeps its bearings, whatever room we are in */
  camera(fov, roll, ly = 0, lp = 0) { return this.seen({ eye: this.p, f: this.f, up: this.u }, fov, roll, ly, lp); }
  seen(e, fov, roll = 0, ly = 0, lp = 0) {
    const k = this.scale(), eye = by(this.G, e.eye.map((v, i) => (v - this.p[i]) * k)); let [f, up] = aim(by(this.G, e.f), by(this.G, e.up), ly, lp), x = norm(cross(f, up)); up = up.map((v, i) => v * Math.cos(roll) + x[i] * Math.sin(roll)); x = norm(cross(f, up)); const Y = cross(x, f), kt = 2 * Math.tan(fov * Math.PI / 360), yaw = Math.atan2(f[0], f[2]);
    return { eye, at: add(eye, f), dist: 1, fov, yaw, up, f, X: x, Y, pan: [-yaw / kt, Math.asin(clamp(f[1], -1, 1)) / kt] };
  }
  /* every room that can be seen from any of the views, through whatever openings lie between */
  scene(W, houses, o) {
    const { views, lean } = o, WAYS = this.ways1, k = this.scale(), found = new Map(), items = [], least = lean ? .045 : .02, deepest = lean ? 4 : 6;
    const T0 = { R: this.G, c: by(this.G, mul(this.p, -k)), s: k }, put = (T, v) => add(mul(by(T.R, v), T.s), T.c);
    for (const V of views) {
      const tn = Math.tan(V.fov * Math.PI / 360) * 1.03, tx = tn * V.aspect; const hole = (P, box) => { const L = P.map(p => { const d = p.map((v, i) => v - V.eye[i]); return [dot(d, V.X), dot(d, V.Y), dot(d, V.f)]; }); if (L.every(l => l[2] <= 1e-3)) return null; if (L.some(l => l[2] < .03)) return box; const x = L.map(l => l[0] / l[2]), y = L.map(l => l[1] / l[2]), b = [Math.max(box[0], Math.min(...x)), Math.max(box[1], Math.min(...y)), Math.min(box[2], Math.max(...x)), Math.min(box[3], Math.max(...y))]; return b[0] < b[2] && b[1] < b[3] ? b : null; };
      const square = (T, R, z, h) => [[-h, -h], [h, -h], [h, h], [-h, h]].map(([a, b]) => put(T, by(R, [a, b, z])));
      const visit = (room, T, box, lv, from) => {
        const d = Math.hypot(...T.c.map((v, i) => v - V.eye[i])), size = T.s * HALF; if (lv && size / Math.max(d - size, .05) < least) return; const was = found.get(room); if (!was || was.lv > lv) found.set(room, { room, T, lv, d: Math.hypot(...T.c) }); if (lv >= deepest) return;
        WAYS.forEach(({ R, c }, i) => { if (i === from) return; const b = hole(square(T, R, HALF, MOUTH), box); if (b) visit(room.kid(i), below(T, i, WAYS), b, lv + 1, -1); });
        if (from !== -1) { const b = hole(square(T, I3, -HALF, HALF), box); if (b) visit(room.parent(), above(room, T, WAYS), b, lv + 1, room.way); }
      }; const h = V.near ? this.home(V.eye) : null; visit(h ? h.room : this.room, h ? h.T : T0, [-tx, -tn, tx, tn], 0, 9);
    }
    const mat = (R, s, c) => new Float32Array([...mul(R[0], s), 0, ...mul(R[1], s), 0, ...mul(R[2], s), 0, ...c, 1]);
    for (const { room, T, lv, d } of found.values()) {
      const form = this.form(room), R = mm(T.R, TURNS[form === 'flakes' ? room.turn & 2 : room.turn]), M = mat(R, T.s, T.c), inv = v => mul(back(R, v.map((x, i) => x - T.c[i])), 1 / T.s), near = Math.max(.05, d - HALF * 1.75 * T.s), L = form === 'cubes' ? W[room.kind] : o.other(form)[room.kind & 1], big = T.s * HALF / near; items.push({ W: L[0], M, dist: near, scale: T.s, tint: room.tint, even: true, inv }); if (big > .10) items.push({ W: L[1], M, dist: near, scale: T.s, tint: room.tint, even: true, sun: near < 3, inv });
      /* a room without staircases has four of the city's great objects on its far wall */
      if (form === 'cubes' && room.kind === 2 && big > (lean ? .5 : .22)) for (let i = 0; i < 4; i++) { if (lean && i % 3) continue; const h = houses[Math.floor(unit(room.id, 20 + i) * houses.length)], s = .165, x = i & 1 ? 1 : -1, y = i & 2 ? 1 : -1, Rh = mm(R, mm(WALLS[4], [[0, 0, -y], UP, [y, 0, 0]].map(v => v))), c = put({ R, s: T.s, c: T.c }, [x * C, y * C, HALF - 1.8 * s]), e = Math.hypot(...put({ R, s: T.s, c: T.c }, [x * C, y * C, HALF - .4])); items.push({ W: h.W, M: mat(Rh, s * T.s, c), dist: Math.max(.05, e - 3 * s * T.s), scale: s * T.s, tint: 1 + Math.floor(unit(room.id, 30 + i) * 60000), sun: e < 4, inv: v => mul(back(Rh, v.map((q, j) => q - c[j])), 1 / s / T.s) }); }
    }
    items.sort((a, b) => a.dist - b.dist); const group = new Map(); for (const it of items) group.has(it.W) ? group.get(it.W).push(it) : group.set(it.W, [it]);
    return { items: [...group.values()].flat(), bend: [0, 0], at: [this.at[0], this.at[2]], near: .02, far: 60, fog: [4.5, 13, .90, 0], /* the shadows belong to the room and not to the traveller: otherwise they would be drawn anew, a little differently, at every step */ shadow: this.kind === 'cubes' ? [...by(this.G, mul(this.f, 1.9)), 3.9] : [...T0.c, 3.3 * k], graze: this.kind === 'cubes' ? 0 : 1, rooms: found.size };
  }
}
