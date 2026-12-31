/* disco.js — a disco with no end, and with two floors: the ceiling is a dance floor as well, and between
   the two hangs a mirror ball. Rooms lie ROOM apart along z. Half a room is built, and stands in the
   picture twice: once upright, and once turned over, HIGH up. The light is worked out in the drawing
   (render.js, party): it only ever wanders and changes slowly, nothing flashes. */
import { add, mul, clamp, smooth } from './vec.js?v=2.47.0';
import { Z, zone } from './build.js?v=2.47.0';
import { FIG } from './accrete.js?v=2.47.0';
import { ODDITIES } from './critters.js?v=2.47.0';
import { UP, X, ZZ, TAU, seat, unseat, gather, heading } from './place.js?v=2.47.0';
export const ROOM = 7, HIGH = 3.3; const MID = HIGH / 2, WALL = 2.8, H = ROOM / 2, DISC = 2.05, STEP = .08, BALL = .42, SHELF = { x: 2.36, y: 1.12 }, BOX = { x: 2.52, z: 3.06, a: .27, up: 1.06 };
const TALL1 = FIG * 1.65;      // everybody is taller in here, so that the dancing is seen
const LIT = zone(13, 0), NEON = k => zone(14, k), DOWN = [0, -1, 0], BACK = [0, 0, -1];
/* the way from room to room: half as wide as this at height y, the same from both floors */
const gate = y => .62 + .62 * Math.sin(clamp(y / HIGH, 0, 1) * Math.PI);
const ring = a => [Math.sin(a), 0, Math.cos(a)];
/* dancers in circles, some alone, some turned to a partner */
function crowd(q, circles, y, o) { const { R, put } = q; for (const [r, n, some] of circles) { const a0 = R() * TAU, turn = R.ok(.5); for (let i = 0; i < n; i++) { if (!R.ok(some)) continue; const a = a0 + (i + R.f(-.16, .16)) / n * TAU, d = ring(a), p = mul(d, r + R.f(-.04, .04)), pair = i % 2 ? 1 : -1, f = R.ok(.45) ? [d[2] * pair, 0, -d[0] * pair] : R.ok(turn ? .8 : .5) ? mul(d, -1) : d; put(R.pick(['fever', 'cheer', 'groove', 'stand', 'cheer', 'groove']), [p[0], y, p[2]], [f[2], 0, -f[0]], UP, f, TALL1 * R.f(.92, 1.06), o); } } }
function shell(kit, seed) {
  const q = kit(seed), { B, put, zk } = q, flat = (x0, x1, z0, z1, m, T) => B.quad(...[[x0, z0], [x0, z1], [x1, z1], [x1, z0]].map(p => [p[0], 0, p[1]]), m, [[x0, z0], [x0, z1], [x1, z1], [x1, z0]].map(p => [p[0] * T + .5, p[1] * T + .5]));
  flat(-1.9, 1.9, -H, H, zone(Z.ORN, zk()), 1); for (const s of [1, -1]) { flat(...[s * 1.9, s * 2.1].sort((a, b) => a - b), -H, H, zone(Z.BAND, 60), 4); flat(...[s * 2.1, s * WALL].sort((a, b) => a - b), -H, H, zone(Z.ORN, 61), 1.6); }
  for (const s of [1, -1]) {
    const pan = (y0, y1, m, T) => { const v = [[-H, y0], [H, y0], [H, y1], [-H, y1]]; if (s < 0) v.reverse(); B.quad(...v.map(p => [s * WALL, p[1], p[0]]), m, v.map(p => [p[0] * T + .5, p[1] * T])); };
    pan(0, .16, zone(Z.BAND, zk()), 5); pan(.16, .98, zone(Z.ORN, zk()), 1.6); pan(.98, SHELF.y, zone(Z.BAND, 63), 6); pan(SHELF.y, MID, zone(Z.ORN, zk()), 1.9);
    /* a balcony, with a rail */
    const w = (WALL - SHELF.x) / 2; put('cube', [s * (WALL - w), SHELF.y - .035, 0], X, UP, ZZ, [w, .035, 2.62], { tile: 2 }); put('cube', [s * SHELF.x, SHELF.y - .035, 0], X, UP, ZZ, [.022, .05, 2.64], { tile: 1 }); B.tube([[s * SHELF.x, SHELF.y + .19, -2.62], [s * SHELF.x, SHELF.y + .19, 2.62]], .012, 6, zone(Z.METAL, 4)); for (let i = 0; i <= 14; i++) put('rodm', [s * SHELF.x, SHELF.y + .095, -2.62 + i * .3743], X, UP, ZZ, [.008, .095, .008], { seed: 41 });
    B.tube([[s * (SHELF.x - .026), SHELF.y - .035, -2.62], [s * (SHELF.x - .026), SHELF.y - .035, 2.62]], .016, 7, NEON(3));
    /* neon on the wall under it */
    const sign = (z, r, k) => { for (let j = 0; j < 3; j++) B.tube(Array.from({ length: 30 }, (_, i) => { const a = i / 30 * TAU, u = r * (1 - j * .27), n = seed % 3, c = n === 0 ? 1 : n === 1 ? .82 + .20 * Math.cos(a * 5) : 1 - .13 * Math.cos(a * 4); return [s * (WALL - .035), .55 + Math.cos(a) * u * c, z + Math.sin(a) * u * c]; }), .014, 6, NEON(k + j), { closed: true }); }; for (const [z, k] of [[-1.8, 0], [0, 1], [1.8, 2]]) sign(z, .33, k); for (const z of [-.9, .9]) put(seed % 2 ? 'skull' : 'sun', [s * (WALL - .05), .55, z], seed % 2 ? [0, 0, s] : ZZ, seed % 2 ? UP : [-s, 0, 0], seed % 2 ? [-s, 0, 0] : [0, s, 0], seed % 2 ? .20 : .22, { tile: 1 });
    /* loudspeakers, whose tweeters look round the room */
    for (const e of [1, -1]) { const { a, up } = BOX, p = [s * BOX.x, 0, e * BOX.z]; put('cube', add(p, [0, up / 2, 0]), X, UP, ZZ, [a, up / 2, a], { tile: 1 }); put('port', [s * (BOX.x - a), .30, e * BOX.z], ZZ, [-s, 0, 0], [0, s, 0], .19); put('port', [s * (BOX.x - a), .70, e * BOX.z], ZZ, [-s, 0, 0], [0, s, 0], .13); put('eyeball', [s * (BOX.x - a + .02), .94, e * BOX.z], ZZ, [-s, 0, 0], [0, s, 0], .085, { tile: 1 }); put('finial', add(p, [0, up, 0]), X, UP, ZZ, .10, { tile: 1 }); }
  }
  /* the wall at the end, with the way through */
  const n = 9; for (const f of [1, -1]) { const z = -H + f * .10, m = zone(Z.ORN, zk()); for (let i = 0; i < n; i++) { const y0 = i / n * MID, y1 = (i + 1) / n * MID; for (const s of [1, -1]) { const v = [[s * gate(y0), y0], [s * WALL, y0], [s * WALL, y1], [s * gate(y1), y1]]; if (s * f < 0) v.reverse(); B.quad(...v.map(p => [p[0], p[1], z]), m, v.map(p => [p[0] * 1.6 + .5, p[1] * 1.6])); if (f > 0) { const e = [[s * gate(y0), y0, -H - .10], [s * gate(y0), y0, -H + .10], [s * gate(y1), y1, -H + .10], [s * gate(y1), y1, -H - .10]]; if (s > 0) e.reverse(); B.quad(...e, zone(Z.BAND, 66), [[y0 * 3, 0], [y0 * 3, .5], [y1 * 3, .5], [y1 * 3, 0]]); } } }
    for (const s of [1, -1]) for (const [k, d] of [[0, .05], [1, .13]]) B.tube(Array.from({ length: 10 }, (_, i) => { const y = i / 9 * MID; return [s * (gate(y) + d), y, z + f * .012]; }), .017, 6, NEON(k * 2 + 1)); }
  /* the lit floor */
  B.lathe([[DISC + .10, 0], [DISC + .10, STEP], [DISC, STEP + .012]], 72, zone(Z.METAL, 5), { tu: 24, tv: 5 }); B.lathe([[DISC, STEP], [0, STEP]], 72, LIT); B.tube(Array.from({ length: 72 }, (_, i) => add(mul(ring(i / 72 * TAU), DISC + .115), [0, STEP * .5, 0])), .016, 6, NEON(4), { closed: true });
  return q.done(true);
}
/* what goes on in there: 0 a full floor, 1 a record that turns with everybody on it, 2 a dance on drums */
function party(kit, seed, kind) {
  const q = kit(seed), { R, put } = q, rings = [];
  if (kind === 0) crowd(q, [[.40, 5, .8], [.84, 10, .8], [1.30, 15, .75], [1.76, 20, .72]], STEP);
  if (kind === 1) { const B = new q.B.constructor(), y = STEP + .05; B.lathe([[1.34, STEP + .004], [1.36, y - .01], [1.34, y]], 64, zone(Z.METAL, 2)); for (let i = 0; i < 6; i++) B.lathe([[1.34 - i * .15, y], [1.21 - i * .15, y + .0001], [1.21 - i * .15, y - .008], [1.19 - i * .15, y - .008], [1.19 - i * .15, y]], 64, zone(i % 2 ? Z.PLAIN : Z.BAND, 3 + i), { tu: 60 - i * 8, tv: 8 }); B.lathe([[.45, y], [.45, y + .006], [0, y + .006]], 48, zone(Z.MEDAL, 9)); rings.push({ mesh: B.done(), rate: .16, axis: UP, c: [0, 0, 0] }); crowd(q, [[.66, 8, .8], [1.12, 13, .75]], y, { group: 1 }); crowd(q, [[1.74, 20, .75]], STEP);
    put('column', [0, y, 0], X, UP, ZZ, [.05, .12 / 3.96, .05], { group: 1 }); }
  if (kind === 2) { crowd(q, [[.72, 8, .75], [1.82, 21, .7]], STEP); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU, d = i < 6 ? ring(i / 6 * TAU + .3) : [0, 0, 0], h = i < 6 ? i % 2 ? .34 : .20 : .48, p = add(mul(d, 1.28), [0, STEP, 0]); q.B.lathe([[.21, 0], [.21, .03], [.17, .05], [.17, h - .04], [.20, h - .02], [.20, h]], 28, zone(Z.ORN, 20 + i), { c: p, tu: 6, tv: 2 }); q.B.lathe([[.20, h], [0, h]], 28, zone(13, 0), { c: p }); q.B.tube(Array.from({ length: 28 }, (_, k) => add(p, add(mul(ring(k / 28 * TAU), .205), [0, h - .008, 0]))), .011, 6, NEON(i), { closed: true }); const f = i < 6 ? d : ZZ; put(R.pick(['fever', 'cheer', 'groove']), add(p, [0, h, 0]), [f[2], 0, -f[0]], UP, f, TALL1); } }
  for (const s of [1, -1]) {
    /* up on the balcony, and beside the floor */
    for (let i = 0; i < 8; i++) if (R.ok(.85)) put(R.pick(['cheer', 'groove', 'stand', 'fever', 'point']), [s * 2.57, SHELF.y, -2.3 + i * .65 + R.f(-.1, .1)], [0, 0, s], UP, [-s, 0, 0], TALL1 * R.f(.92, 1.06)); for (let i = 0; i < 6; i++) if (R.ok(.6)) { const a = R() * TAU, f = ring(a); put(R.pick(['groove', 'stand', 'point', 'fever']), [s * R.f(2.32, 2.6), 0, -2.0 + i * .8 + R.f(-.15, .15)], [f[2], 0, -f[0]], UP, f, TALL1 * R.f(.92, 1.06)); }
  }
  /* the one who chooses the music, on the way from one room to the next */
  for (const s of [1, -1]) { const p = [s * 1.72, 0, -s * 2.72], f = [-s * .5, 0, s * .866], x = [f[2], 0, -f[0]], at = (a, y, z) => add(add(p, mul(x, a)), add(mul(f, z), [0, y, 0])); put('cube', at(0, .13, .15), x, UP, f, [.36, .13, .10], { tile: 1 }); put('cube', at(0, .268, .15), x, UP, f, [.39, .012, .125], { tile: 1 }); for (const e of [1, -1]) put('gear32', at(e * .20, .282, .15), x, UP, f, .105, { spin: .9 * e }); put('ball', at(0, .302, .15), X, UP, ZZ, .024, { house: 3 }); put('groove', at(0, 0, -.09), x, UP, f, TALL1); const id = R.pick(ODDITIES); put(id, at(-.60, 0, .02), x, UP, f, .16); }
  const g = q.done(true); g.rings = rings; return g;
}
export class Disco {
  constructor(hash) { this.hash = hash; }
  parts(kit) {
    const b = kit(870); b.B.sphere([0, 0, 0], BALL, 40, 64, zone(12, 0)); b.B.lathe([[.10, BALL - .01], [.10, BALL + .05], [.04, BALL + .08], [0, BALL + .08]], 20, zone(Z.METAL, 1)); b.put('rodm', [0, (MID + BALL) / 2, 0], X, UP, ZZ, [.008, (MID - BALL) / 2, .008]); const g = b.done(true);
    return { shell: [0, 1, 2].map(i => shell(kit, 860 + i)), party: [0, 1, 2, 0].map((k, i) => party(kit, 880 + i, k)), ball: g };
  }
  /* which of them is where. half 1 is the one on the ceiling */
  pick(seed, m, half) { const h = Math.floor(this.hash(seed + 31, 0, 0) * 4); return (((m + h + half * 2) % 4) + 4) % 4; }
  scene(o) {
    const { seed, at, eye, sea, t } = o, g = gather(o, 6), m0 = Math.round(at[2] / ROOM), n = o.lean ? 2 : 3;
    for (let m = m0 - n; m <= m0 + n; m++) {
      const z = m * ROOM - at[2], tint = 5 + Math.floor(this.hash(seed + 32, m, 0) * 990), dz = Math.max(.03, Math.abs(z) - H); if (Math.abs(z) - H > 15) continue;
      for (const half of [0, 1]) { const I = half ? [X, DOWN, BACK] : [X, UP, ZZ], p = [-at[0], half ? HIGH : 0, z], c = add(p, [0, half ? -.8 : .8, 0]), k = this.pick(seed, m, half), x = { dist: dz, tint: tint + half * 7, inv: unseat(I, p), sun: false }; g.put(this.W.shell[(k + half) % 3], seat(I, p), c, 4.6, x); g.put(this.W.party[k], seat(I, p), c, 4.3, { ...x, dist: Math.max(dz, .5 * Math.abs(eye[1] - p[1])), sun: !half }); }
      const p = [-at[0], MID, z]; g.put(this.W.ball, seat([X, UP, ZZ], p), p, 1.7, { tint: 3, sun: false });
      if (sea) for (const u of [-1, 1]) sea.jelly((W, M, v, r, s, c) => { M[12] += p[0]; M[14] += p[2]; g.put(W, M, add(v, p), r, { scale: s, tint: c, sun: false }); }, [u * 1.7, .5 * u, u * 2.2], .4, t, tint + u);
    }
    return { items: g.list(), bend: [0, 0], at: [at[0], at[2]], near: .035, far: 40, fog: [8, 19, .85, 0], shadow: [0, .8, 0, 4.6], light: [.10, .97, .16], disco: [MID, ROOM, BALL, 1] };
  }
  clear(seed, p) {
    const x = Math.abs(p[0]), z = p[2], m = Math.round(z / ROOM), w = z - m * ROOM, half = p[1] > MID ? 1 : 0, y = half ? HIGH - p[1] : p[1], box = (a, b, c) => Math.hypot(Math.max(a, 0), Math.max(b, 0), Math.max(c, 0)) + Math.min(Math.max(a, b, c), 0);
    let d = Math.min(WALL - .06 - x, Math.hypot(p[0], p[1] - MID, w) - BALL - .02); d = Math.min(d, box(SHELF.x - .03 - x, Math.abs(y - SHELF.y - .06) - .15, Math.abs(w) - 2.64), box(Math.abs(x - BOX.x) - BOX.a - .04, y - BOX.up - .1, Math.abs(Math.abs(w) - BOX.z) - BOX.a));
    d = Math.min(d, Math.max(gate(y) - x, H - .12 - Math.abs(w)));
    { const s = Math.sign(p[0]) || 1, u = half ? -w : w; if (s * u < 0) d = Math.min(d, Math.max(Math.hypot(x - 1.68, Math.abs(w) - 2.65) - .42, y - .36)); }
    if (this.pick(seed, m, half) === 2) for (let i = 0; i < 7; i++) { const e = i < 6 ? ring(i / 6 * TAU + .3) : [0, 0, 0], h = (i < 6 ? i % 2 ? .34 : .20 : .48) + STEP; d = Math.min(d, Math.max(Math.hypot(p[0] - e[0] * 1.28, (half ? -w : w) - e[2] * 1.28) - .22, y - h - .36)); }
    return d;
  }
  floor(p) { const w = p[2] - Math.round(p[2] / ROOM) * ROOM; return Math.hypot(p[0], w) < DISC + .08 ? STEP : 0; }
  top() { return HIGH - .1; } get eye() { return .36; } pace() { return .8; }
  /* past the ball on one side, past the next on the other; now over the heads of one crowd, now under those of the other */
  spot(s) { return [1.12 * Math.cos(Math.PI * s / ROOM), MID + .64 * Math.sin(TAU * s / (3 * ROOM) - .9), s]; }
  tour(s) { const at = u => ({ p: this.spot(u) }), p = this.spot(s), e = heading(at, s, .3, 1.4), w = s / ROOM, side = Math.cos(Math.PI * w); return { p, yaw: e.yaw - .34 * side * smooth(-1, 1, Math.cos(TAU * w + .9)), pitch: e.pitch * .5 - .26 * (p[1] - MID), bank: .10 * Math.sin(Math.PI * w), pace: 1.35 }; }
}
