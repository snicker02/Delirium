/* landcity.js — a city made of real land. Every city, village and township of a county is a block of its own height, with streets
   along its borders, windows in its walls and Delirium's own buildings on its roofs. The county is laid out over and over:
   mirrored, so that it meets itself at the edges, or turned a different way each time. Where it does not line up there is a square.
   The land comes from Landitory: ten counties are here (land0.js, lands/), or any flat-topped model that was sent over. */
import { add, mul, cross, clamp, mix, norm, smooth, rng } from './vec.js?v=2.67.0';
import { Builder, Z, zone, BOXUV } from './build.js?v=2.67.0';
import { RUN } from './accrete.js?v=2.67.0';
import { WALKERS, ODDITIES } from './critters.js?v=2.67.0';
import { SMALL } from './ways.js?v=2.67.0';
import { UP, X, ZZ, TAU, seat, unseat, gather, heading } from './place.js?v=2.67.0';
import { decode, triangulate, inset } from './landgeo.js?v=2.67.0';
import { LAND0, LANDS } from './land0.js?v=2.67.0';

export const PICKS = { ...LANDS, mine: 'My land from Landitory' };
export const WAYS = { mirror: 'Mirrored', turn: 'Each one turned', both: 'Mirrored and turned', spin: 'Each one at any angle', same: 'All the same way' };
export const RISES = { random: 'At random', cities: 'Cities tall', size: 'Largest tallest', small: 'Smallest tallest', dome: 'High in the middle', hills: 'Like hills', flat: 'All the same' };
const BASE = 1.8, STREET = 1.3, PLATE = .12, HW = .26, SPRING = .34, CROWN = .68, SIZES = [1, .8, .62], LIM = .7, CELL = .7, KNOT = 6, FAR = SMALL ? 24 : 42, O = k => zone(Z.ORN, k), M = k => zone(Z.METAL, k), B = k => zone(Z.BAND, k);
/* the arch of a tunnel: how high it is at t to one side of its middle */
const arch = (t, k) => k * (SPRING + (CROWN - SPRING) * Math.sqrt(Math.max(0, 1 - t * t / HW / HW / k / k))), ARCS = [-1, -.92, -.72, -.4, 0, .4, .72, .92, 1].map(v => v * HW);
const ranks = a => { const r = []; a.map((v, i) => [v, i]).sort((p, q) => p[0] - q[0]).forEach(([, i], k) => { r[i] = a.length > 1 ? k / (a.length - 1) : 1; }); return r; };

/* the flat tops of a model, each with its edge, and everything else as it is. null if it is no land. Land that lies the other way, as files for printing do (Z up), is laid down */
export function landOf(raw) { const L = flatLand(raw); if (L) return L; const p = raw.pos, q = new Float32Array(p.length); for (let i = 0; i < p.length; i += 3) { q[i] = p[i]; q[i + 1] = p[i + 2]; q[i + 2] = -p[i + 1]; } return flatLand({ pos: q, idx: raw.idx }); }
function flatLand(raw) {
  const { pos, idx } = raw, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < pos.length; i++) { lo[i % 3] = Math.min(lo[i % 3], pos[i]); hi[i % 3] = Math.max(hi[i % 3], pos[i]); } const w = hi[0] - lo[0], d = hi[2] - lo[2], big = Math.max(w, d); if (!(hi[1] - lo[1] < .75 * Math.min(w, d)) || !(big > 0)) return null;
  const P = i => [-(pos[i * 3] - (lo[0] + hi[0]) / 2) / big, (pos[i * 3 + 1] - lo[1]) / big, -(pos[i * 3 + 2] - (lo[2] + hi[2]) / 2) / big], n = pos.length / 3, up = new Int32Array(n).fill(-1), root = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, tops = [], tris = []; let flat = 0;
  for (let t = 0; t < idx.length; t += 3) { const I = [idx[t], idx[t + 1], idx[t + 2]], V = I.map(P), c = cross(V[1].map((v, k) => v - V[0][k]), V[2].map((v, k) => v - V[0][k])), l = Math.hypot(...c); if (l < 1e-12) continue; const m = mul(c, 1 / l), low = Math.max(V[0][1], V[1][1], V[2][1]) < 1e-5; if (low) continue; const top = m[1] > .999; tris.push({ V, m, top }); if (top) { flat += l / 2; tops.push([I, tris.length - 1]); for (const i of I) if (up[i] < 0) up[i] = i; const a = root(I[0]); for (const i of I) up[root(i)] = a; } }
  if (flat < .05 * w * d / big / big) return null; const parts = new Map(); for (const [I, k] of tops) { const r = root(I[0]); let p = parts.get(r); if (!p) parts.set(r, p = { E: new Map(), h: tris[k].V[0][1], area: 0, town: 0 }); tris[k].part = p; p.area += Math.abs((tris[k].V[1][0] - tris[k].V[0][0]) * (tris[k].V[2][2] - tris[k].V[0][2]) - (tris[k].V[1][2] - tris[k].V[0][2]) * (tris[k].V[2][0] - tris[k].V[0][0])) / 2; for (let j = 0; j < 3; j++) { const a = I[j], b = I[(j + 1) % 3]; if (!p.E.delete(b + '|' + a)) p.E.set(a + '|' + b, [...tris[k].V[j], ...tris[k].V[(j + 1) % 3]]); } }
  return { w: w / big, d: d / big, parts: [...parts.values()].map(p => Object.assign(p, { loops: [0, 1].map(k => loopsOf(p.E, k)), edges: [...p.E.values()].map(e => [e[0], e[2], e[3], e[5]]), E: null })), tris };
}

/* the edges of a flat top, joined into rings. Where two corners touch there are two ways on: way says which */
function loopsOf(E, way) {
  const from = new Map(); for (const [k, e] of E) { const [a, b] = k.split('|'); (from.get(a) || from.set(a, []).get(a)).push({ b, p: [e[0], e[2]], q: [e[3], e[5]] }); } const rings = [];
  for (const L of from.values()) while (L.length) { let e = L.pop(); const r = [], first = e; for (let n = 0; n < 1e5; n++) { r.push(e.p); const N = from.get(e.b); if (!N || !N.length) break; let j = 0; if (N.length > 1) { const a = Math.atan2(e.p[1] - e.q[1], e.p[0] - e.q[0]), turn = f => { let t = a - Math.atan2(f.q[1] - f.p[1], f.q[0] - f.p[0]); while (t <= 1e-9) t += TAU; return way ? -t : t; }; for (let i = 1; i < N.length; i++) if (turn(N[i]) < turn(N[j])) j = i; } e = N.splice(j, 1)[0]; } if (r.length > 2) rings.push(r); }
  return rings;
}
const ringArea = r => { let a = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += r[j][0] * r[i][1] - r[i][0] * r[j][1]; return a / 2; };

export class LandCity {
  constructor(hash) { this.hash = hash; this.data = new Map([['columbus', LAND0]]); this.key = this.made = ''; this.raw = null; this.set({}); }
  /* land from further away. Until it is here, whatever was there before stays */
  async fetch(id, then) { if (this.data.has(id) || this.asked === id || id === 'mine') return; this.asked = id; try { const r = await fetch(new URL('../lands/' + id + '.json', import.meta.url)); if (!r.ok) throw new Error('HTTP ' + r.status); this.data.set(id, await r.json()); } catch (e) { this.data.set(id, null); then(e); return; } finally { if (this.asked === id) this.asked = ''; } then(); }
  set(o) {
    o = { pick: 'columbus', seed: 1, way: 'mirror', rule: 'random', tall: 1, road: .3, size: 18, life: 1, turn: 0, tip: 0, bore: .6, ...o }; if (o.pick === 'mine' ? !this.raw : !this.data.get(o.pick)) o.pick = this.o && this.key && this.has(this.o.pick) ? this.o.pick : 'columbus'; this.o = o; this.way = o.way;
    const key = [o.pick, o.pick === 'mine' ? this.rawId : 0, o.rule, o.pick === 'mine' ? 0 : o.seed, o.tall, o.road, o.size, o.turn, o.tip, o.bore, o.way === 'turn' || o.way === 'both' ? 1 : o.way === 'spin' ? 2 : 0].join(); if (key !== this.key) { this.key = key; this.shape(o); this.over = new Map(); this.news = true; } const made = [key, this.cells().join(), o.quick ? 0 : o.life].join();
    if (this.lain !== o.way + o.seed) { this.lain = o.way + o.seed; this.over = new Map(); } if (made !== this.made) { this.made = made; if (this.W) for (const w of Object.values(this.W).flat()) w.free(); this.W = null; }
  }
  has(id) { return id === 'mine' ? !!this.raw : !!this.data.get(id); }
  /* how large the place for one copy is */
  cells() { if (this.o.tip) return this.tipped(); const { w, d } = this, s = Math.max(w, d); return this.way === 'turn' || this.way === 'both' ? [s, s] : this.way === 'spin' ? [this.round * 2, this.round * 2] : [w, d]; }

  /* Tipped up, the land stands on its south edge, on a plate of its own, and everything on it sticks out towards whoever comes along.
     N is what was up, T what was north, and O where the middle of the plate is. STREET is what stays free in front of it and behind it */
  tipped() { const { w } = this, { deep } = this.lean, s = Math.max(w, deep) + 2 * STREET, r = Math.hypot(w, deep) + 2 * STREET; return this.way === 'turn' || this.way === 'both' ? [s, s] : this.way === 'spin' ? [r, r] : [w, deep + 2 * STREET]; }
  tilt() { const a = this.o.tip * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), H = Math.max(this.high, ...this.stand.map(q => q.y + 5.6 * q.s)) + .1; this.lean = { c, s, H, deep: this.d * c + H * s, tall: this.d * s + H * c, O: [0, this.d / 2 * s + PLATE * c + .006, H * s / 2] }; }
  /* a place beside one copy, as the land sees it, and the other way about for directions */
  onto(x, y, z) { const { c, s, O } = this.lean, v = y - O[1], w = z - O[2]; return [x, v * c - w * s, v * s + w * c]; }

  /* ── the land, in its own measure: its middle at 0, 0, and its north far away ── */
  shape(o) {
    const mine = o.pick === 'mine' && this.raw, L = mine || this.data.get(o.pick), k = o.size / (mine ? 1 : Math.max(L.w, L.d)), R = rng(o.seed * 31 + 7), b = new Builder(), blocks = []; 
    /* turned first, and then as large as it is when it lies like that, so that the copies still meet */
    const ta = o.turn * Math.PI / 180, tc = Math.cos(ta), ts = Math.sin(ta), box = [1e9, -1e9, 1e9, -1e9]; let ox = 0, oz = 0; const spun = (x, z) => o.turn ? [x * tc + z * ts - ox, z * tc - x * ts - oz] : [x, z], see = (x, z) => { const p = spun(x, z); box[0] = Math.min(box[0], p[0]); box[1] = Math.max(box[1], p[0]); box[2] = Math.min(box[2], p[1]); box[3] = Math.max(box[3], p[1]); };
    this.w = L.w * k; this.d = L.d * k; const spin = pts => { if (!o.turn) return; for (const [x, z] of pts) see(x, z); ox = (box[0] + box[1]) / 2; oz = (box[2] + box[3]) / 2; this.w = box[1] - box[0]; this.d = box[3] - box[2]; };
    if (mine) {
      spin(L.tris.flatMap(t => t.V.map(v => [v[0] * k, v[2] * k])));
      L.parts.forEach((p, n) => {
        const h = p.h * k * o.tall, road = Math.min(o.road, o.size * .03) / 2, S = 1024; for (const loops of p.loops) {
          let R0 = loops.map(l => l.map(q => spun(q[0] * k, q[1] * k))); if (R0.reduce((t, l) => t + ringArea(l), 0) > 0) R0 = R0.map(l => l.reverse()); const outer = R0.filter(l => ringArea(l) < 0).map(l => [l]); for (const l of R0) if (ringArea(l) > 0) { const at = outer.filter(q => this.within(q[0].map((v, i) => [...v, ...q[0][(i + 1) % q[0].length]]), (l[0][0] + l[1][0]) / 2, (l[0][1] + l[1][1]) / 2)).sort((x, y) => Math.abs(ringArea(x[0])) - Math.abs(ringArea(y[0])))[0]; if (at) at.push(l); }
          const was = blocks.length; let ok = true; for (const q of inset(outer.map(rs => rs.map(l => l.flatMap(v => [-v[0] * S, v[1] * S]))), road * S)) { const rings = q.map(l => { const t = []; for (let j = 0; j < l.length; j += 2) t.push([-l[j] / S, l[j + 1] / S]); return t; }); if (this.block(blocks, rings, h, n) === false) ok = false; } if (ok) return; blocks.length = was;
        }
        /* no outline to be had: it stays as it was made */
        const P = { h, edges: p.edges.map(e => [...spun(e[0] * k, e[1] * k), ...spun(e[2] * k, e[3] * k)]), area: p.area * k * k, i: n }; for (const t of L.tris) if (t.part === p) b.tri(...t.V.map(v => { const q = spun(v[0] * k, v[2] * k); return b.vert([q[0], h, q[1]], UP, q[0] * 1.15, q[1] * 1.15, O(20 + n * 5)); })); for (const [x0, z0, x1, z1] of P.edges) { const l = Math.hypot(x1 - x0, z1 - z0) || 1, m = [(z0 - z1) / l, 0, (x1 - x0) / l], v = [[x0, 0, z0, 0], [x1, 0, z1, l], [x1, h, z1, l], [x0, h, z0, 0]].map(([x, y, z, u]) => b.vert([x, y, z], m, u * 1.6, y * 1.6, O(21 + n * 5))); b.tri(v[0], v[1], v[2]); b.tri(v[0], v[2], v[3]); } blocks.push({ P, raw: true });
      });
    } else {
      const A = L.pieces.map(([name, town, s]) => { const g = decode(s); let a = 0, x = 0, y = 0, n = 0; for (const p of g) for (const r of p) for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) a += (r[j] * r[i + 1] - r[i] * r[j + 1]) / 2; for (let i = 0; i < g[0][0].length; i += 2) { x += g[0][0][i]; y += g[0][0][i + 1]; n++; } return { town, g, a, x: (x / n - L.w / 2) / Math.max(L.w, L.d) * 2, y: (y / n - L.d / 2) / Math.max(L.w, L.d) * 2 }; });
      spin(A.flatMap(a => a.g.flatMap(p => { const r = p[0], q = []; for (let j = 0; j < r.length; j += 2) q.push([-(r[j] - L.w / 2) * k, (r[j + 1] - L.d / 2) * k]); return q; })));
      const r0 = A.map(() => R()), f = o.seed * 1.7, h = { random: () => r0, cities: () => ranks(A.map(a => a.a)).map((v, i) => A[i].town ? .45 + .55 * v : .30 * r0[i]), size: () => ranks(A.map(a => a.a)), small: () => ranks(A.map(a => -a.a)), dome: () => A.map(a => Math.cos(Math.min(1, Math.hypot(a.x, a.y)) * 1.5708)), hills: () => A.map(a => .5 + .3 * Math.sin(a.x * 3.1 + f) * Math.cos(a.y * 2.7 + f * .6) + .2 * Math.sin(a.x * 5.3 - a.y * 4.1 + f)), flat: () => A.map(() => .45) }[o.rule]();
      A.forEach((a, i) => { const high = mix(.35, 3.3, h[i]) * o.tall, road = Math.min(o.road, o.size * .03) / 2 / k; for (const p of inset(a.g.map(p => p.map(r => Array.from(r))), road)) this.block(blocks, p.map(r => { const q = []; for (let j = 0; j < r.length; j += 2) q.push(spun(-(r[j] - L.w / 2) * k, (r[j + 1] - L.d / 2) * k)); return q; }), high, i); });
    }
    this.list = blocks.map(q => q.P); this.tops = undefined; this.index(); this.dig(o.bore); for (const q of blocks) if (!q.raw) this.raise(b, q); this.land = b.done(); this.chart();
  }
  /* one block: walls with windows, a parapet, and a roof */
  block(blocks, rings, h, i) {
    const area = Math.abs(rings.reduce((s, r) => s + r.reduce((t, p, j) => { const q = r[(j + 1) % r.length]; return t + p[0] * q[1] - q[0] * p[1]; }, 0), 0)) / 2; if (area < .012) return true; const S = 1024, whole = R => { const x = [], y = [], id = R.map(r => r.map(p => { x.push(Math.round(-p[0] * S)); y.push(Math.round(p[1] * S)); return x.length - 1; })); return { x, y, id, t: triangulate(x, y, id) }; };
    const lip = .035, high = h + .045, flat = R => R.map(r => r.flatMap(p => [-p[0] * S, p[1] * S])), IN = inset([flat(rings)], lip * S)[0].map(r => { const q = []; for (let j = 0; j < r.length; j += 2) q.push([-r[j] / S, r[j + 1] / S]); return q; }); let roof = whole(IN), rim = true; if (!roof.t) { roof = whole(rings); rim = false; } if (!roof.t) return false;
    const P = { h, edges: [], area, i, tun: [] }; for (const r of rings) r.forEach((p, j) => { const q = r[(j + 1) % r.length]; if (Math.hypot(q[0] - p[0], q[1] - p[1]) >= 1e-6) P.edges.push([p[0], p[1], q[0], q[1]]); }); blocks.push({ P, rings, IN, roof, rim }); return true;
  }
  /* tunnels: straight through the buildings from one open street to another, square to the wall they begin in, and on through as many neighbours as stand in the way */
  dig(much) {
    this.tunnels = []; if (!(much > 0)) return; const { w, d, list } = this, R = rng(this.o.seed * 97 + list.length * 131 + 17), OPEN = .24, LONG = 7, tops = list.map(P => P.h), walls = []; let sum = 0;
    const frame = list.map(P => { let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (const e of P.edges) { x0 = Math.min(x0, e[0]); x1 = Math.max(x1, e[0]); z0 = Math.min(z0, e[1]); z1 = Math.max(z1, e[1]); } return [(x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2]; });
    list.forEach((P, k) => { if (P.tun && P.h > CROWN * .62 + .2) for (const e of P.edges) { const l = Math.hypot(e[2] - e[0], e[3] - e[1]); if (l > .1) walls.push([sum += l, e, l, k]); } }); if (!walls.length) return;
    const pickWall = () => { const v = R() * sum; let a = 0, b = walls.length - 1; while (a < b) { const m = a + b >> 1; if (walls[m][0] < v) a = m + 1; else b = m; } return walls[a]; }, at = (T, s, t) => [T.u[0] * s + T.v[0] * (T.t + t), T.u[1] * s + T.v[1] * (T.t + t)], from = (T, s, t) => { const q = at(T, s, t); return Math.abs(q[0]) < w / 2 + .1 && Math.abs(q[1]) < d / 2 + .1 && !this.roofAt(...q); };
    const cut = (E, T, t) => { const c = []; for (const [x0, z0, x1, z1] of E) { const a = x0 * T.v[0] + z0 * T.v[1] - T.t - t, b = x1 * T.v[0] + z1 * T.v[1] - T.t - t; if (a > 0 !== b > 0) { const f = a / (a - b); c.push(mix(x0, x1, f) * T.u[0] + mix(z0, z1, f) * T.u[1]); } } return c.sort((x, y) => x - y); };
    /* all there is to go through along T, or nothing if it can't be done neatly */
    const plan = (T, start) => {
      const H = HW * T.k, runs = []; for (let k = 0; k < list.length; k++) { const [x, z, a, b] = frame[k], s = x * T.u[0] + z * T.u[1], rs = a * Math.abs(T.u[0]) + b * Math.abs(T.u[1]); if (s + rs < start - .7 || s - rs > start + LONG + 1 || Math.abs(x * T.v[0] + z * T.v[1] - T.t) > a * Math.abs(T.v[0]) + b * Math.abs(T.v[1]) + H + .05) continue; runs.push(k); }
      /* first along the middle, to see how far it goes */
      const spans = []; for (const k of runs) { const c = cut(list[k].edges, T, 0); for (let j = 0; j + 1 < c.length; j += 2) if (c[j + 1] > start - .02) spans.push([c[j], c[j + 1], k]); } spans.sort((a, b) => a[0] - b[0]); if (!spans.length || Math.abs(spans[0][0] - start) > .02) return null;
      let end = spans[0][1], n = 1; while (n < spans.length && spans[n][0] < end + OPEN) end = Math.max(end, spans[n++][1]); if (end - start < .35 || end - start > LONG) return null;
      /* then all across it: whatever stands in the way anywhere has to be high enough, and comes into it whole */
      let A = start, B = end, rows = []; const met = new Set(); for (const k of runs) { const E = list[k].edges.filter(q => { const a = q[0] * T.v[0] + q[1] * T.v[1] - T.t, b = q[2] * T.v[0] + q[3] * T.v[1] - T.t; return Math.min(a, b) < H + .06 && Math.max(a, b) > -H - .06; }), ts = [-H - .05, -H * .5, 0, H * .5, H + .05]; for (const q of E) { const t = q[0] * T.v[0] + q[1] * T.v[1] - T.t, s = q[0] * T.u[0] + q[1] * T.u[1]; if (Math.abs(t) < H + .05 && s > start - 1 && s < end + 1) ts.push(t - 1e-5, t + 1e-5); } if (ts.length > 400) return null; for (const t of ts) { const c = cut(E, T, t); for (let j = 0; j + 1 < c.length; j += 2) if (c[j + 1] > start - 1 && c[j] < end + 1) rows.push([c[j], c[j + 1], k]); } }
      for (let more = true; more;) { more = false; rows = rows.filter(r => { if (r[1] < A - .03 || r[0] > B + .03) return true; if (!list[r[2]].tun || tops[r[2]] < CROWN * T.k + .16) { A = -1e9; return false; } A = Math.min(A, r[0]); B = Math.max(B, r[1]); met.add(r[2]); more = true; return false; }); if (A < start - .6 || B > end + .6) return null; }
      T.a = A - .004; T.b = B + .004; T.through = [...met]; T.c = start - A + B - end - Math.min(2.5, end - start) * .12 + R() * .2; return T;
    };
    const wanted = Math.round(6 + w * d / 11); for (let n = 0, miss = 0; n < wanted && miss < 12;) { let best = null; for (let i = 0, found = 0; i < 70 && found < 4; i++) {
        const k = SIZES[i % 4 === 3 ? 2 : i % 4 === 2 ? 1 : 0], H = HW * k, [, e, l, own] = pickWall(); if (l < (i < 40 ? .3 : .12) || tops[own] < CROWN * k + .2) continue; const f = R.f(.2, .8), u = [-(e[3] - e[1]) / l, (e[2] - e[0]) / l], x = mix(e[0], e[2], f), z = mix(e[1], e[3], f); if (this.within(list[own].edges, x - u[0] * .01, z - u[1] * .01)) { u[0] = -u[0]; u[1] = -u[1]; }
        const T = { k, u, v: [-u[1], u[0]], t: 0 }; T.t = x * T.v[0] + z * T.v[1]; const s0 = x * u[0] + z * u[1]; if (!from(T, s0 - .1, 0) || !from(T, s0 - OPEN, 0) || !plan(T, s0) || !from(T, T.a - .1, 0) || !from(T, T.a - .17, H * .7) || !from(T, T.a - .17, -H * .7) || !from(T, T.a - .06, H * .6) || !from(T, T.a - .06, -H * .6)) continue; if (best && T.c >= best.c || !from(T, T.b + .1, 0) || !from(T, T.b + .17, H * .7) || !from(T, T.b + .17, -H * .7) || !from(T, T.b + .06, H * .6) || !from(T, T.b + .06, -H * .6)) continue;
        /* not into another one */
        const p = at(T, T.a, 0), q = at(T, T.b, 0), far = (q0, a, b) => { const x = b[0] - a[0], y = b[1] - a[1], f = clamp(((q0[0] - a[0]) * x + (q0[1] - a[1]) * y) / (x * x + y * y), 0, 1); return Math.hypot(q0[0] - a[0] - x * f, q0[1] - a[1] - y * f); }, side = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
        if (this.tunnels.some(o => { const a = at(o, o.a, 0), b = at(o, o.b, 0); return Math.min(far(p, a, b), far(q, a, b), far(a, p, q), far(b, p, q)) < H + HW * o.k + .35 || side(p, q, a) > 0 !== side(p, q, b) > 0 && side(a, b, p) > 0 !== side(a, b, q) > 0; })) continue; best = T; found++; }
      if (!best) { miss++; continue; } n++;
      /* the last word: is there room to go through? */
      for (const k of best.through) list[k].tun.push(best); let free = true; for (let s = best.a - .12; free && s <= best.b + .12; s += .03) if (this.gap(...[at(best, s, 0)].flatMap(q => [q[0], .12, q[1]])) < .1) free = false; if (free) this.tunnels.push(best); else { for (const k of best.through) list[k].tun.pop(); n--; miss++; }
    }
    /* all that there is room for, and then as many of them as were asked for: the same ones stay as the slider goes up */
    for (const T of this.tunnels.splice(Math.ceil(this.tunnels.length * Math.min(1, much)))) for (const k of T.through) list[k].tun = list[k].tun.filter(q => q !== T);
  }
  raise(b, { P, rings, IN, roof, rim }) {
    const { h, i } = P, S = 1024, high = h + .045, zr = O(20 + i * 5), zw = O(21 + i * 5), zb = B(22 + i * 5), zm = M(23 + i * 5), vs = roof.x.map((x, j) => b.vert([-x / S, h, roof.y[j] / S], UP, -x / S * 1.15, roof.y[j] / S * 1.15, zr)); for (let j = 0; j < roof.t.length; j += 3) b.tri(vs[roof.t[j]], vs[roof.t[j + 1]], vs[roof.t[j + 2]]);
    /* y0 and y1: a height, or one for each end */
    const quad = (p, q, y0, y1, n, z, u0, u1, s = 1) => { const [a0, c0] = [].concat(y0, y0), [a1, c1] = [].concat(y1, y1), a = b.vert([p[0], a0, p[1]], n, u0, a0 * s, z), c = b.vert([q[0], c0, q[1]], n, u1, c0 * s, z), d = b.vert([q[0], c1, q[1]], n, u1, c1 * s, z), e = b.vert([p[0], a1, p[1]], n, u0, a1 * s, z); b.tri(a, c, d); b.tri(a, d, e); };
    const along = (T, p) => { const s = p[0] * T.u[0] + p[1] * T.u[1]; return s > T.a - .003 && s < T.b + .003; }, side = (T, p) => p[0] * T.v[0] + p[1] * T.v[1] - T.t, TRIM = .05, cutsOf = T => [-HW * T.k - TRIM, ...ARCS.map(v => v * T.k), HW * T.k + TRIM];
    rings.forEach((r, ri) => { let run = 0; r.forEach((p, j) => {
      const q = r[(j + 1) % r.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l < 1e-6) return;
      /* the rings run round with the land on their left, as seen on a map, and x points west here */
      const n = [(p[1] - q[1]) / l, 0, (q[0] - p[0]) / l], u0 = run, u1 = run += l, foot = Math.min(.07, h * .2), band = Math.min(.11, h * .25), top = rim ? high : h;
      let bits = [0, 1]; for (const T of P.tun) { const a = side(T, p), c = side(T, q); if (Math.abs(a - c) > 1e-7) for (const t of cutsOf(T)) { const f = (t - a) / (c - a); if (f > 1e-5 && f < 1 - 1e-5) bits.push(f); } } bits.sort((x, y) => x - y);
      for (let k = 0; k + 1 < bits.length; k++) { const fa = bits[k], fc = bits[k + 1], pa = [mix(p[0], q[0], fa), mix(p[1], q[1], fa)], pc = [mix(p[0], q[0], fc), mix(p[1], q[1], fc)], ua = mix(u0, u1, fa), uc = mix(u0, u1, fc), mid = [(pa[0] + pc[0]) / 2, (pa[1] + pc[1]) / 2], T = P.tun.find(T => Math.abs(side(T, mid)) < HW * T.k + TRIM && along(T, mid)), H = T ? HW * T.k : 0, in1 = T && Math.abs(side(T, mid)) < H, out = v => [v[0] + n[0] * .012, v[1] + n[2] * .012];
        if (in1) { const y = [arch(clamp(side(T, pa), -H, H), T.k), arch(clamp(side(T, pc), -H, H), T.k)]; quad(pa, pc, y, h - band, n, zw, ua * 1.6, uc * 1.6, 1.6); quad(out(pa), out(pc), y, y.map(v => v + TRIM), n, zm, ua * 3, uc * 3, 3); continue; }
        quad(pa, pc, 0, foot, n, zm, ua * 3, uc * 3, 3); quad(pa, pc, foot, h - band, n, zw, ua * 1.6, uc * 1.6, 1.6); if (T) quad(out(pa), out(pc), 0, SPRING * T.k + TRIM, n, zm, ua * 3, uc * 3, 3); }
      { const a = [[p, 0, u0], [q, 0, u1], [q, 1, u1], [p, 1, u0]].map(([v, t, u]) => b.vert([v[0], mix(h - band, top, t), v[1]], n, u * 7, t, zb)); b.tri(a[0], a[1], a[2]); b.tri(a[0], a[2], a[3]); }
      if (rim) { const p2 = IN[ri][j], q2 = IN[ri][(j + 1) % r.length], a = [[p, u0, 0], [q, u1, 0], [q2, u1, 1], [p2, u0, 1]].map(([v, u, t]) => b.vert([v[0], high, v[1]], UP, u * 4, t, zm)); b.tri(a[0], a[1], a[2]); b.tri(a[0], a[2], a[3]); quad(p2, q2, h, high, mul(n, -1), zm, u0 * 3, u1 * 3, 3); }
    }); });
    /* the inside of a tunnel: cut into strips at every corner of the outline, so that it ends just where the walls do */
    for (const T of P.tun) {
      const among = (L, t) => { const o = []; for (let e = 0; e + 1 < L.length; e += 2) { const m = (L[e](t) + L[e + 1](t)) / 2; if (m > T.a && m < T.b) o.push(L[e], L[e + 1]); } return o; }, E = P.edges.map(([x0, z0, x1, z1]) => [side(T, [x0, z0]), x0 * T.u[0] + z0 * T.u[1], side(T, [x1, z1]), x1 * T.u[0] + z1 * T.u[1]]), line = (t, lo, hi) => E.filter(e => Math.min(e[0], e[2]) <= lo + 1e-9 && Math.max(e[0], e[2]) >= hi - 1e-9 && e[0] !== e[2]).map(e => s1 => mix(e[1], e[3], (s1 - e[0]) / (e[2] - e[0]))).sort((a, c) => a(t) - c(t)), V = (s1, y, t, n, u, v, z) => b.vert([T.u[0] * s1 + T.v[0] * (T.t + t), y, T.u[1] * s1 + T.v[1] * (T.t + t)], n, u, v, z), zc = O(24 + i * 5), zs = O(25 + i * 5 + Math.floor(T.t * 7) % 5);
      const H = HW * T.k, high = SPRING * T.k, cuts = [...ARCS.map(v => v * T.k), ...E.map(e => e[0]).filter(t => Math.abs(t) < H)].sort((a, c) => a - c).filter((t, j, L) => !j || t - L[j - 1] > 1e-7); let girth = 0; for (let j = 0; j + 1 < cuts.length; j++) { const ta = cuts[j], tb = cuts[j + 1], ya = arch(ta, T.k), yb = arch(tb, T.k), L = among(line((ta + tb) / 2, ta, tb), (ta + tb) / 2), g = Math.hypot(tb - ta, yb - ya), m = [(yb - ya) / g, -(tb - ta) / g], n = [T.v[0] * m[0], m[1], T.v[1] * m[0]]; for (let e = 0; e + 1 < L.length; e += 2) { const a = V(L[e](ta), ya, ta, n, L[e](ta) * 2, girth * 2, zc), c = V(L[e + 1](ta), ya, ta, n, L[e + 1](ta) * 2, girth * 2, zc), d = V(L[e + 1](tb), yb, tb, n, L[e + 1](tb) * 2, (girth + g) * 2, zc), f = V(L[e](tb), yb, tb, n, L[e](tb) * 2, (girth + g) * 2, zc); b.tri(a, c, d); b.tri(a, d, f); } girth += g; }
      for (const k of [-1, 1]) { const t = k * H, L = among(line(t, t - 1e-6, t + 1e-6), t), n = [-k * T.v[0], 0, -k * T.v[1]]; for (let e = 0; e + 1 < L.length; e += 2) { const s0 = L[e](t), s1 = L[e + 1](t), q = [[s0, 0], [s1, 0], [s1, high], [s0, high]].map(([x, y]) => V(x, y, t, n, x * 2, y * 2, zs)); b.tri(q[0], q[1], q[2]); b.tri(q[0], q[2], q[3]); } }
    }
    this.front(b, P, i);
  }
  /* windows, wherever a wall is long enough for them */
  front(b, P, i) {
    const wide = .10, tall = .17, every = .24, floor = .36, dark = zone(Z.DARK, 3), fr = M(60 + i % 7); if (P.h < .42) return; for (const [x0, z0, x1, z1] of P.edges) { const l = Math.hypot(x1 - x0, z1 - z0), n = Math.floor((l - .05) / every); if (n < 1) continue; const t = [(x1 - x0) / l, (z1 - z0) / l]; let m = [-(t[1]), t[0]]; { const mx = (x0 + x1) / 2 + m[0] * .01, mz = (z0 + z1) / 2 + m[1] * .01; if (this.within(P.edges, mx, mz)) m = [-m[0], -m[1]]; } const N = [m[0], 0, m[1]];
      const pane = (c, y, w, h, o, z) => { const a = [[-w, -h], [w, -h], [w, h], [-w, h]].map(([u, v]) => b.vert([x0 + t[0] * (c + u) + m[0] * o, y + v, z0 + t[1] * (c + u) + m[1] * o], N, .5 + u / w * .5, .5 + v / h * .5, z)); b.tri(a[0], a[1], a[2]); b.tri(a[0], a[2], a[3]); };
      const rows = Math.min(SMALL ? 4 : 9, Math.floor((P.h - .24) / floor)), cols = Math.min(SMALL ? 12 : 60, n); for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const at = (c + .5) / cols * l, y = .26 + r * floor; if (y < CROWN + .2 && P.tun && P.tun.some(T => y < CROWN * T.k + .2 && Math.abs((x0 + t[0] * at) * T.v[0] + (z0 + t[1] * at) * T.v[1] - T.t) < HW * T.k + .13 && (x0 + t[0] * at) * T.u[0] + (z0 + t[1] * at) * T.u[1] > T.a - .1 && (x0 + t[0] * at) * T.u[0] + (z0 + t[1] * at) * T.u[1] < T.b + .1)) continue; pane(at, y, wide / 2 + .016, tall / 2 + .016, .004, fr); pane(at, y, wide / 2, tall / 2, .009, dark); } }
  }
  within(E, x, z) { let c = false; for (const [a, b, d, e] of E) if (b > z !== e > z && x < (d - a) * (z - b) / (e - b) + a) c = !c; return c; }

  /* ── where things are: edges in boxes for the walls near by, edges in rows for what one is inside of, and a rough chart of heights ── */
  index() {
    const { list: parts } = this; this.boxes = new Map(); this.rows = new Map(); let far = 0; parts.forEach((p, k) => { for (const e of p.edges) { const E = [...e, k]; far = Math.max(far, Math.hypot(e[0], e[1])); for (let i = Math.floor(Math.min(e[0], e[2]) / CELL); i <= Math.floor(Math.max(e[0], e[2]) / CELL); i++) for (let j = Math.floor(Math.min(e[1], e[3]) / CELL); j <= Math.floor(Math.max(e[1], e[3]) / CELL); j++) { const q = i * 4096 + j; (this.boxes.get(q) || this.boxes.set(q, []).get(q)).push(E); } for (let j = Math.floor(Math.min(e[1], e[3]) / .25); j <= Math.floor(Math.max(e[1], e[3]) / .25); j++) (this.rows.get(j) || this.rows.set(j, []).get(j)).push(E); } }); this.round = far + .2;
  }
  chart() {
    const { list: parts } = this; this.stand = []; [this.ew, this.ed] = this.o.tip ? [this.w, this.d] : this.cells();
    /* the roomiest spot on each roof gets a building of its own */
    const R = rng(91); for (const p of parts) { if (p.area < 1) continue; let best = [0]; const E = p.edges, x0 = Math.min(...E.map(e => e[0])), x1 = Math.max(...E.map(e => e[0])), z0 = Math.min(...E.map(e => e[1])), z1 = Math.max(...E.map(e => e[1])), gap = (x, z) => { let m = 1e9; for (const e of E) { m = Math.min(m, this.off(e, x, z)); if (m <= best[0]) break; } return m; }; for (let i = 0; i < 150; i++) { const x = R.f(x0, x1), z = R.f(z0, z1); if (this.within(E, x, z)) { const r = gap(x, z); if (r > best[0]) best = [r, x, z]; } } for (let i = 0, s = best[0] * .5; i < 60 && best[0]; i++, s *= .95) { const x = best[1] + R.f(-s, s), z = best[2] + R.f(-s, s); if (this.within(E, x, z)) { const r = gap(x, z); if (r > best[0]) best = [r, x, z]; } } if (best[0] > .62) this.stand.push({ x: best[1], z: best[2], y: p.h, s: Math.min(.52, best[0] / 2.25) }); }
    const doors = this.doors = this.tunnels.flatMap(T => [T.a - .2, T.b + .2].map(s => [T.u[0] * s + T.v[0] * T.t, T.u[1] * s + T.v[1] * T.t]));
    /* and so do the squares, where the land leaves room: the largest gap first */
    const { ew, ed } = this, free = [], all = parts.flatMap(p => p.edges), step = Math.max(.5, Math.max(ew, ed) / 44); for (let x = -ew / 2 + 1.2; x < ew / 2 - 1.1; x += step) for (let z = -ed / 2 + 1.2; z < ed / 2 - 1.1; z += step) { let r = this.way === 'spin' && !this.o.tip ? this.round - Math.hypot(x, z) : Math.min(ew / 2 - Math.abs(x), ed / 2 - Math.abs(z)); for (const q of doors) r = Math.min(r, Math.hypot(q[0] - x, q[1] - z) - .3); if (r < 1.2 || this.roofAt(x, z)) continue; for (const e of all) { r = Math.min(r, this.off(e, x, z)); if (r < 1.2) break; } if (r >= 1.2) free.push([r, x, z]); }
    for (let n = 0; n < (SMALL ? 7 : 22) && free.length; n++) { let b = free[0]; for (const f of free) if (f[0] > b[0]) b = f; if (b[0] < 1.2) break; const s = Math.min(.95, b[0] / 2.3); this.stand.push({ x: b[1], z: b[2], y: 0, s }); for (const f of free) f[0] = Math.min(f[0], Math.hypot(f[1] - b[1], f[2] - b[2]) - 2.3 * s - .25); }
    if (this.o.tip) { this.tilt(); return; }
    const nx = this.nx = Math.ceil(ew / .25) + 1, nz = this.nz = Math.ceil(ed / .25) + 1, H = this.H = new Float32Array(nx * nz); for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) H[j * nx + i] = this.roofAt(i * .25 - ew / 2, j * .25 - ed / 2);
    for (const q of this.stand) for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) if (Math.hypot(i * .25 - ew / 2 - q.x, j * .25 - ed / 2 - q.z) < 2.7 * q.s) H[j * nx + i] = Math.max(H[j * nx + i], q.y + 5.4 * q.s);
  }
  off([a, b, c, d], x, z) { const u = c - a, v = d - b, t = clamp(((x - a) * u + (z - b) * v) / (u * u + v * v || 1), 0, 1); return Math.hypot(x - a - u * t, z - b - v * t); }
  /* the blocks that one is inside of, by counting walls to one side */
  over1(x, z, f) { const L = this.rows.get(Math.floor(z / .25)); if (!L) return; const c = new Map(); for (const [a, b, d, e, k] of L) if (b > z !== e > z && x < (d - a) * (z - b) / (e - b) + a) c.set(k, !c.get(k)); for (const [k, on] of c) if (on) f(k); }
  roofAt(x, z) { let h = 0; this.over1(x, z, k => { h = Math.max(h, this.list[k].h); }); return h; }
  /* how far from the nearest wall of anything higher than y, along the ground, below 0 inside. At most LIM */
  gap(x, y, z) {
    const inn = new Set(); this.over1(x, z, k => inn.add(k)); const D = new Map(), i = Math.floor(x / CELL), j = Math.floor(z / CELL); for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) for (const e of this.boxes.get(a * 4096 + b) || []) { const r = this.off(e, x, z), k = e[4]; if (!(D.get(k) <= r)) D.set(k, r); }
    let d = LIM; for (const k of new Set([...inn, ...D.keys()])) { const r = Math.min(LIM, D.get(k) ?? LIM), v = y - this.list[k].h - .045, T = this.list[k].tun; let g = inn.has(k) ? v > 0 ? v : Math.max(v, -r) : v > 0 ? Math.hypot(v, r) : r;
      if (T && T.length && y < CROWN + LIM) for (const q of T) { const s = x * q.u[0] + z * q.u[1]; if (s < q.a - LIM || s > q.b + LIM) continue; const t = Math.abs(x * q.v[0] + z * q.v[1] - q.t), H = HW * q.k, a = arch(Math.min(t, H), q.k), e = inn.has(k) ? Math.max(0, q.a - s, s - q.b) : 0; g = Math.max(g, t < H && y < a && !e ? Math.min(H - t, (a - y) * .7) : -Math.hypot(e, Math.max(0, t - H), Math.max(0, y - a))); } d = Math.min(d, g); } return Math.min(LIM, d);
  }

  /* ── one copy of it after another ── */
  cell(seed, a, b) {
    const [pw, pd] = this.cells(), way = this.way, t = way === 'turn' || way === 'both' ? Math.floor(this.hash(seed + 11, a, b) * 4) * TAU / 4 : way === 'spin' ? this.hash(seed + 12, a, b) * TAU : 0, m = way === 'mirror' || way === 'both', fx = m && a & 1 ? -1 : 1, fz = m && b & 1 ? -1 : 1, c = Math.cos(t), s = Math.sin(t);
    return { x: a * pw, z: b * pd, A: [[c * fx, 0, -s * fx], UP, [s * fz, 0, c * fz]] };
  }
  at(seed, x, z) { const [pw, pd] = this.cells(), a = Math.round(x / pw), b = Math.round(z / pd), C = this.cell(seed, a, b), u = x - C.x, v = z - C.z; return { a, b, C, x: u * C.A[0][0] + v * C.A[0][2], z: u * C.A[2][0] + v * C.A[2][2] }; }
  house(seed, a, b, i) { const L = this.city && this.city.b ? this.city.b.filter(q => q.field) : null, h = this.hash(seed + 40 + i * 3, a, b); return { b: L ? L[Math.floor(h * L.length)] : null, turn: Math.floor(this.hash(seed + 41 + i * 3, a, b) * 4), tint: 1 + Math.floor(h * 6e4) }; }

  /* ── what is drawn ── */
  extra() { return {}; }
  parts(kit) { const land = this.land, life = this.o.quick ? 0 : this.o.life; return { land: { parts: [], pose: () => [], actors: 0, cast: [], baked: land, rings: [], keep: true }, floor: this.floorPiece(kit, this.cells(), 2701), ...(this.o.tip ? { plate: this.floorPiece(kit, [this.w, this.d], 2702, true), curb: life > 0 ? [this.curb(kit, life)] : [] } : {}), life: life > 0 ? [this.people(kit, life)] : [] }; }
  /* the ground under one copy: squares of paving, each with a pattern of its own, and metal between them */
  floorPiece(kit, [w, d], id, plate) {
    const q = kit(id), b = q.B, R = rng(id - 2684), n = Math.max(2, Math.round(w / 2.7)), m = Math.max(2, Math.round(d / 2.7)), e = .035, a = w / n, c = d / m;
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const x = -w / 2 + i * a, z = -d / 2 + j * c, T = R.pick([1.5, 2.2, 3]), zn = R.ok(.75) ? O(200 + i * 31 + j) : B(200 + i * 31 + j); b.grid(3, 3, (u, v) => ({ p: [x + mix(e, a - e, u), 0, z + mix(e, c - e, v)], n: UP, uv: [u * Math.round(a * T), v * Math.round(c * T)] }), zn); }
    for (let i = 0; i <= n; i++) b.grid(m * 2, 1, (u, v) => ({ p: [-w / 2 + i * a + clamp(mix(-e, e, v), i ? -e : 0, i < n ? e : 0), 0, mix(-d / 2, d / 2, u)], n: UP, uv: [v, u * m * 9] }), M(190)); for (let j = 0; j <= m; j++) for (let i = 0; i < n; i++) b.grid(1, 2, (u, v) => ({ p: [-w / 2 + i * a + mix(e, a - e, v), 0, -d / 2 + j * c + clamp(mix(-e, e, u), j ? -e : 0, j < m ? e : 0)], n: UP, uv: [u, v * 9] }), M(190));
    if (plate) { const dn = [0, -1, 0], nn = n * 2, mm = m * 2, A = w / nn, C = d / mm, pane = (x, z, hw, hd, y, zn) => { b.grid(1, 1, (u, v) => ({ p: [x + mix(-hw, hw, u), -PLATE - y, z + mix(-hd, hd, v)], n: dn, uv: [u, v] }), zn); };      // its back: panels, each with its pattern and its windows
      b.grid(nn, mm, (u, v) => ({ p: [mix(-w / 2, w / 2, u), -PLATE, mix(-d / 2, d / 2, v)], n: dn, uv: [u * nn * 3, v * mm * 3] }), M(190)); for (let i = 0; i < nn; i++) for (let j = 0; j < mm; j++) { const x = -w / 2 + (i + .5) * A, z = -d / 2 + (j + .5) * C, T = R.pick([2, 3, 4]); b.grid(2, 2, (u, v) => ({ p: [x + mix(-A / 2 + .03, A / 2 - .03, u), -PLATE - .004, z + mix(-C / 2 + .03, C / 2 - .03, v)], n: dn, uv: [u * T, v * T] }), (R.ok(.7) ? O : B)(400 + i * 37 + j)); if (R.ok(.18)) continue; for (let a1 = 0; a1 < 3; a1++) for (let c1 = 0; c1 < 3; c1++) { const X1 = x + (a1 - 1) * A * .29, Z1 = z + (c1 - 1) * C * .29; pane(X1, Z1, .066, .101, .008, M(61)); pane(X1, Z1, .05, .085, .013, zone(Z.DARK, 3)); } } for (const k of [-1, 1]) { b.grid(n * 2, 1, (u, v) => ({ p: [mix(-w / 2, w / 2, u), mix(-PLATE, 0, v), k * d / 2], n: [0, 0, k], uv: [u * Math.round(w * 6), v] }), B(198)); b.grid(m * 2, 1, (u, v) => ({ p: [k * w / 2, mix(-PLATE, 0, v), mix(-d / 2, d / 2, u)], n: [k, 0, 0], uv: [u * Math.round(d * 6), v] }), B(198)); } }
    return q.done(true);
  }
  /* in front of a wall of land there is a street with people the right way up */
  curb(kit, life) {
    const q = kit(2731), { R, put, who, pet } = q, [w, d] = this.cells(), n = life * clamp(w / 18, .4, 2) * (SMALL ? .5 : 1), z = () => R.pick([-1, 1]) * (d / 2 - R.f(.12, STREET - .3));
    for (let i = 0; i < Math.round(34 * n); i++) { const P = [], k = R.pick([-1, 1]), z0 = z(); let x = R.f(-w / 2, w / 2); while (Math.abs(x) <= w / 2 && P.length < 90) { P.push([x, 0, z0]); x += k * RUN; } if (P.length < 7) continue; const o = { path: P, at: 2, dir: 1 }; if (i % 6 === 5) pet(R.pick(WALKERS), P[2], [k, 0, 0], o, null, 1); else who('stand', P[2], [k, 0, 0], o); }
    for (let i = 0, m = Math.max(2, Math.round(w / 3)); i < m; i++) for (const k of [-1, 1]) { const p = [(i + .5) / m * w - w / 2, 0, k * (d / 2 - STREET + .16)]; put('column', p, X, UP, ZZ, [.026, .6 / 3.96, .026], { tile: 1 }); put('ball', [p[0], .65, p[2]], X, UP, ZZ, .06, { house: 3 }); }
    return q.done(true);
  }
  /* people and animals in the streets, lamps, and small things on the roofs */
  people(kit, life) {
    const q = kit(2711), { R, put, who, pet } = q, { ew: w, ed: d } = this, k = life * clamp(w * d / 280, .2, 2.4) * (SMALL ? .4 : 1), times = n => Math.round(n * k), T = this.doors.map(q => [...q, .28]), turned = a => { const f = [Math.sin(a), 0, Math.cos(a)]; return [cross(UP, f), UP, f]; }, far = (x, z, r) => T.every(t => Math.hypot(t[0] - x, t[1] - z) > t[2] + r), inside = (x, z, r) => Math.abs(x) < w / 2 - r && Math.abs(z) < d / 2 - r && (this.way !== 'spin' || this.o.tip || Math.hypot(x, z) < this.round - r), built = (x, z, r, y) => this.stand.some(t => (t.y > 0) === y && Math.hypot(t.x - x, t.z - z) < 2.35 * t.s + r);
    const spot = (r, roof) => { for (let i = 0; i < 90; i++) { const x = R.f(-w / 2 + r, w / 2 - r), z = R.f(-d / 2 + r, d / 2 - r), h = this.roofAt(x, z); if ((roof ? !h : h) || !inside(x, z, r) || built(x, z, r, !!roof)) continue; if (roof ? this.edge(x, z) < r + .06 : this.gap(x, .1, z) < r + .03) continue; if (!far(x, z, r)) continue; T.push([x, z, r]); return [x, h, z]; } return null; };
    /* ways through the streets: always on, and round the corners */
    const walk = pet1 => { const p = spot(.07); if (!p) return; let [x, , z] = p, a = R() * TAU; const P = []; for (let n = 0; n < 90; n++) { P.push([x, 0, z]); let best = null; for (const t of [0, .15, -.15, .4, -.4, .8, -.8]) { const u = x + Math.sin(a + t) * RUN, v = z + Math.cos(a + t) * RUN; if (!inside(u, v, .1) || built(u, v, .05, false)) continue; const g = this.gap(u, .1, v), c = Math.abs(t) * .05 + Math.max(0, .14 - g); if (g > .075 && (!best || c < best.c)) best = { u, v, c, a: a + t }; } if (!best) break; x = best.u; z = best.v; a = best.a; } if (P.length < 7) return; const f = norm([P[3][0] - P[2][0], 0, P[3][2] - P[2][2]]), o = { path: P, at: 2, dir: 1 }; if (pet1) pet(R.pick(WALKERS), P[2], f, o, null, 1); else who('stand', P[2], f, o); };
    for (let i = 0; i < times(90); i++) walk(false); for (let i = 0; i < times(14); i++) walk(true);
    for (let i = 0; i < times(46); i++) { const p = spot(.05), s = R.f(.40, .55); if (!p) continue; put('column', p, X, UP, ZZ, [.022, s / 3.96, .022], { tile: 1 }); put('ball', [p[0], s + .045, p[2]], X, UP, ZZ, .05, { house: 3 }); }
    for (let i = 0; i < times(40); i++) { const r = R.f(.06, .15), p = spot(r), A = turned(R() * TAU); if (p) put(R.pick(['tree', 'shroom', 'parasol', 'agave', 'thistle', ...ODDITIES]), p, A[0], A[1], A[2], r, { tile: 1 }); }
    /* up on the roofs */
    for (let i = 0; i < times(230); i++) { const r = R.f(.07, .24), p = spot(r, true), A = turned(Math.floor(R() * 4) * TAU / 4); if (p) put(R.pick(['turret', 'dome', 'drum', 'gauge', 'block', 'piston', 'finial', 'horn', 'tree', 'helix', 'shroom', ...ODDITIES]), [p[0], p[1] - .004, p[2]], A[0], A[1], A[2], r, { tile: 1 }); }
    for (let i = 0; i < times(90); i++) { const p = spot(.05, true), a = R() * TAU, f = [Math.sin(a), 0, Math.cos(a)], k = R.pick(['stand', 'point', 'rest', 'stand']); if (p) who(k, p, f, k === 'point' ? { wave: 1 } : k === 'stand' ? { idle: 1 } : null); }
    return q.done(true);
  }
  edge(x, z) { let m = LIM; const i = Math.floor(x / CELL), j = Math.floor(z / CELL); for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) for (const e of this.boxes.get(a * 4096 + b) || []) m = Math.min(m, this.off(e, x, z)); return m; }
  scene(o) {
    const { seed, at, eye, sea, t, view } = o, g = gather(o, 9), [pw, pd] = this.cells(), { w, d } = this, far = o.lean ? 21 : FAR, L = this.o.tip ? this.lean : null, r = Math.hypot(w, d) / 2 + (L ? L.H : 1), W = this.W, na = Math.ceil((far + pw / 2) / pw), nb = Math.ceil((far + pd / 2) / pd), a0 = Math.round(at[0] / pw), b0 = Math.round(at[2] / pd);
    for (let a = a0 - na; a <= a0 + na; a++) for (let b = b0 - nb; b <= b0 + nb; b++) {
      const C = this.cell(seed, a, b), x = C.x - at[0], z = C.z - at[2], D = Math.hypot(Math.max(0, Math.abs(x) - pw / 2), Math.max(0, Math.abs(z) - pd / 2), Math.max(0, eye[1] - (L ? L.tall : 6))); if (D > far) continue; const q0 = [x, 0, z], A = L ? [C.A[0], [0, 1, 2].map(n => UP[n] * L.c - C.A[2][n] * L.s), [0, 1, 2].map(n => UP[n] * L.s + C.A[2][n] * L.c)] : C.A, N = A[1], p = L ? [0, 1, 2].map(n => q0[n] + UP[n] * L.O[1] + C.A[2][n] * L.O[2]) : q0, c = add(p, N), dist = Math.max(.03, D), tint = Math.floor(this.hash(seed + 5, a, b) * 900), inv = unseat(A, p);
      if (L) { g.put(W.plate, seat(A, p), p, Math.hypot(w, d) / 2 + .2, { dist, tint, sun: sunny(D) }); if (W.curb.length && D < far * .6) g.put(W.curb[0], seat([X, UP, ZZ], q0), q0, Math.hypot(pw, pd) / 2 + .5, { dist, tint: tint + 2, inv: unseat([X, UP, ZZ], q0), sun: sunny(D) }); }
      g.put(W.floor, seat([X, UP, ZZ], q0), [x, 0, z], Math.hypot(pw, pd) / 2, { dist: Math.max(.03, D), tint: 3, sun: sunny(D) }); g.put(W.land, seat(A, p), c, r, { dist, tint, sun: sunny(D) }); if (W.life.length && D < far * (o.lean ? .45 : .7)) g.put(W.life[0], seat(A, p), c, r, { dist, tint: tint + 1, inv, sun: sunny(D) });
      this.stand.forEach((q, i) => { const h = this.house(seed, a, b, i); if (!h.b) return; const s = q.s, [ca, sa] = [[1, 0], [0, 1], [-1, 0], [0, -1]][h.turn], m = add(p, add(mul(A[0], q.x), mul(A[2], q.z))), e = Math.hypot(m[0], m[2]); if (e > far || o.lean && e > 13) return; const E = [[0, 1, 2].map(n => A[0][n] * ca - A[2][n] * sa), N, [0, 1, 2].map(n => A[0][n] * sa + A[2][n] * ca)], f = add(m, mul(N, q.y + BASE * s)); g.put(h.b.W, seat(E, f, s), add(m, mul(N, q.y + 2 * s)), 3.1 * s, { scale: s, tint: h.tint, even: false, close: undefined, inv: unseat(E, f, s) }); });
      if (sea && D < 16) sea.jelly((w1, Q, c1, r1, s, n) => { const v = [x + pw * .22, this.high + 1.1, L ? z - pd / 2 : z]; for (let i = 0; i < 3; i++) Q[12 + i] += v[i]; g.put(w1, Q, add(c1, v), r1, { scale: s, tint: n }); }, [0, 0, 0], .5, t, tint & 31);
    }
    const f = view.f; return { items: g.list(), bend: [0, 0], at: [at[0], at[2]], near: .035, far: far + 2 * r, fog: [far * .30, far * .86, .92, far], shadow: L ? [f[0] * 5, Math.max(1, eye[1] - 1), f[2] * 5, 13] : [f[0] * 5, 1, f[2] * 5, 10 + clamp(eye[1] - 2, 0, 6) * .8] };
    function sunny(D) { return D < 13 ? undefined : false; }
  }
  get high() { return this.tops ??= Math.max(...this.list.map(p => p.h)); }

  /* ── for whoever travels ── */
  mode(T, how, soft) {
    this.how = how; const seed = this.o.seed; if (this.o.tip && how !== 'glide') { const pd = this.cells()[1], low = how === 'walk'; if (low) T.p[1] = .19; if (!soft || this.clear(seed, T.p) < .2) { const k = this.way === 'mirror' ? 2 : 1; T.p[2] = (Math.round((T.p[2] / pd + .5) / k) * k - .5) * pd; if (!low) T.p[1] = clamp(T.p[1], .8, this.lean.tall * .6); } return; }
    if (how === 'fly') { const h = this.topAt(seed, T.p[0], T.p[2], .6); if (T.p[1] < h + .15 && this.clear(seed, T.p) < .12) T.p[1] = h + .5; return; } if (how !== 'walk') return;
    const ok = (x, z) => this.clear(seed, [x, .19, z]) > .13; if (ok(T.p[0], T.p[2])) return; for (let i = 1; i < 900; i++) { const a = i * 2.4, r = .09 * Math.sqrt(i) * 3, x = T.p[0] + Math.cos(a) * r, z = T.p[2] + Math.sin(a) * r; if (ok(x, z)) { T.p[0] = x; T.p[1] = .19; T.p[2] = z; return; } }
  }
  clear(seed, p) {
    const q = this.at(seed, p[0], p[2]); let y0 = p[1], d = this.how === 'walk' ? 9 : p[1];
    if (this.o.tip) { const v = this.onto(q.x, p[1], q.z), a = Math.abs(v[0]) - this.w / 2, b = Math.abs(v[2]) - this.d / 2, e = Math.abs(v[1] + PLATE / 2) - PLATE / 2; q.z = v[2]; y0 = v[1]; d = Math.min(d, Math.hypot(Math.max(0, a), Math.max(0, b), Math.max(0, e)) + Math.min(0, Math.max(a, b, e))); if (y0 > 0) d = Math.min(d, this.gap(q.x, y0, q.z)); else if (a > 0 || b > 0) d = Math.min(d, Math.hypot(Math.max(0, this.gap(q.x, 0, q.z)), y0)); } else d = Math.min(d, this.gap(q.x, y0, q.z)); this.stand.forEach((t, i) => { const x = q.x - t.x, z = q.z - t.z, s = t.s, y = y0 - t.y, r = Math.hypot(x, z); if (r > 3.6 * s || y < -.1 || y > 5.6 * s) return; const h = this.house(seed, q.a, q.b, i); if (!h.b) { d = Math.min(d, Math.max(r - 2.2 * s, y - 5.4 * s)); return; } const u = x / s, v = z / s, [ca, sa] = [[1, 0], [0, 1], [-1, 0], [0, -1]][h.turn]; if (Math.max(Math.abs(u), Math.abs(v)) < 2.6) d = Math.min(d, h.b.field.sd([ca * u - sa * v, y / s - BASE, sa * u + ca * v]) * s); }); return d;
  }
  floor() { return 0; } top() { return (this.o.tip ? this.lean.tall : this.high) + 11; } pace(p) { return this.how === 'walk' ? 1 : clamp(.8 + (p[1] - 2) * .12, .8, 2); } get tight() { return 4; }
  /* the highest thing near a place */
  topAt(seed, x, z, r) { let m = 0; for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { const q = this.at(seed, x + i * r / 2, z + j * r / 2), a = Math.round((q.x + this.ew / 2) / .25), b = Math.round((q.z + this.ed / 2) / .25); if (a >= 0 && b >= 0 && a < this.nx && b < this.nz) m = Math.max(m, this.H[b * this.nx + a]); } return m; }
  road(z, seed) { return .30 * this.o.size * Math.sin(z * .085 + seed % 7); }
  /* how high the roofs are along the way, for every stretch of it, and over that a smooth line that never dips below them */
  knot(k, seed) { const id = k + '|' + seed; let v = this.over.get(id); if (v === undefined) { v = 0; for (let t = -.62; t <= .62; t += .05) { const z = (k + t) * KNOT; v = Math.max(v, this.topAt(seed, this.road(z, seed), z, .7)); } if (this.over.size > 3000) this.over.clear(); this.over.set(id, v); } return v; }
  above(z, seed) { const u = z / KNOT, k = Math.floor(u), f = u - k, D = i => Math.max(this.knot(i - 1, seed), this.knot(i, seed), this.knot(i + 1, seed)), g = 1 - f; return (D(k - 1) * g * g * g + D(k) * (3 * f * f * f - 6 * f * f + 4) + D(k + 1) * (3 * g * g * g - 6 * g * g + 4) + D(k + 2) * f * f * f) / 6; }
  tour(s, seed) {
    if (this.o.tip) { /* along the street between two walls, slowly up and down, with a look at one and then the other */
      const pd = this.cells()[1], { tall } = this.lean, up = v => .5 - .5 * Math.cos(v * .05 + .6), at = v => ({ p: [v * .92 + .5, mix(.7, Math.max(1.6, tall * .92), up(v)), -pd / 2 + .35 * Math.sin(v * .21)] }), e = heading(at, s, .8, 2.4), k = up(s), look = Math.sin(s * .11); return { p: at(s).p, yaw: e.yaw + .85 * look, pitch: e.pitch * .5 + mix(.30, -.34, k), bank: .05 * look, pace: 1 + .3 * k }; }
    const up = v => smooth(.2, .95, .5 - .5 * Math.cos(v * .10 + .8)), at = v => { const z = v * .92 + .5; return { p: [this.road(z, seed), this.above(z, seed) + .40 + 2.6 * up(v), z] }; }, e = heading(at, s, .8, 2.4), a = heading(at, s + 2, .8, 2.4), k = up(s);
    return { p: at(s).p, yaw: e.yaw, pitch: e.pitch * .6 - .26 - .22 * k, bank: .4 * (a.yaw - e.yaw), pace: 1 + .4 * k };
  }
}
