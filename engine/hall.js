/* hall.js — apartments: one hallway without an end, packed with rooms on both sides.
   The hall is straight here, a square tube along z with its floor at y = 0. The drawing
   turns it like a corkscrew and bends it, so the floor climbs the wall ahead, and people
   on the ceiling have it for a floor. A bay is one length of it: a floor, a ceiling, two
   walls of rooms and an arch. Which rooms stand where comes from the seed and the bay's
   number, and the numbers never run out, so nothing repeats. */
import { add, mul, norm, cross, dot, mix, clamp } from './vec.js?v=2.62.0';
import { Z, zone } from './build.js?v=2.62.0';
import { FIG } from './accrete.js?v=2.62.0';
import { ODDITIES, WALKERS, CRITTERS } from './critters.js?v=2.62.0';
import { face } from './faces.js?v=2.62.0';
import { trail, snakeSkin } from './snakes.js?v=2.62.0';
import { DOOR, PORTAL, surround, axes, leafAt } from './doors.js?v=2.62.0';

const UP = [0, 1, 0], I3 = [[1, 0, 0], UP, [0, 0, 1]], IN = [-1, 0, 0];
export const BAY = 1.6, WIDE = 1.1, HIGH = 1.1;
const w2 = WIDE / 2, p2 = BAY / 2, EDGE = .11;
const KX = .23, KY = .17;                                         // how fast it wanders sideways, and up and down
/* rooms, as openings in the wall: z from, to, floor, ceiling, how deep */
const ROOMS = {
  big: [[-.56, .56, .035, .93, 1.08]], duplex: [[-.56, .56, .035, .49, .62], [-.56, .56, .58, 1.035, .62]], stairs: [[-.54, .54, .035, .98, 1.12]],
  cubby: [0, 1, 2].flatMap(i => [0, 1].map(j => [-.66 + i * .46, -.26 + i * .46, .07 + j * .5, .47 + j * .5, .34])), door: [], den: [], masks: [[-.335, .335, .145, .985], [-.75, -.47, .36, .74], [.47, .75, .36, .74]], gate: [[-DOOR.w, DOOR.w, 0, DOOR.h, .30]], doll: [[-.62, .62, .09, .60, .46]]
};
const TINY = .27;                                                 // the doll's house: how big the hall in it is
const KINDS = [['big', .30], ['duplex', .25], ['cubby', .22], ['door', .12], ['stairs', .11]];

export function hallParts(kit, doubleStairs) {
  const cuts = (...v) => [...new Set(v.map(x => +x.toFixed(4)))].sort((a, b) => a - b);
  /* a flat piece, cut fine enough to turn with the hall. It faces U x V */
  const patch = (B, o, U, V, a, b, z, T) => { const n = Math.max(1, Math.ceil(a / EDGE)), m = Math.max(1, Math.ceil(b / EDGE)), at = (i, j) => add(add(o, mul(U, a * i / n)), mul(V, b * j / m)); for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) B.quad(at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1), z, [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(q => [q[0] * a / n * T, q[1] * b / m * T])); };
  const X = [1, 0, 0], ZZ = [0, 0, 1];
  const rail = (q, x, y, r) => q.B.tube(Array.from({ length: 13 }, (_, i) => [x, y, mix(-p2, p2, i / 12)]), r, 7, zone(Z.METAL, q.zk()), { tu: 1 });
  const line = (a, b) => { const m = Math.max(2, Math.round(Math.hypot(b[0] - a[0], b[2] - a[2]) / .072)); return Array.from({ length: m + 1 }, (_, i) => [mix(a[0], b[0], i / m), mix(a[1], b[1], i / m), mix(a[2], b[2], i / m)]); };
  const facing = f => [cross(UP, f), UP, f], finish = (q, ey) => { const g = q.done(true); if (ey) g.eyeWide = ey; if (q.nests) g.coils = snakeSkin(q.nests); return g; };

  /* what is underfoot, and overhead: a runner of carpet, people, small things along the walls */
  /* two openings in the floor, and what goes from one to the other. People turn back when they come to it */
  const nest = (q, L, r, o, place) => { q.nests ||= []; q.nests.push(Object.assign(trail(L, r, place), o)); };
  const floor = (seed, pit, crawl) => {
    const q = kit(seed), { R, put, who, pet, B, zk } = q, z = [zone(Z.ORN, zk()), zone(Z.METAL, zk()), zone(Z.BAND, zk()), zone(Z.ORN, zk())], h = pit ? [.37, .46] : null;
    const xs = h ? cuts(-w2, -h[0], h[0], w2) : cuts(-w2, -.31, -.285, .285, .31, w2), zs = h ? cuts(-p2, -h[1], h[1], p2) : [-p2, p2];
    for (let i = 0; i + 1 < xs.length; i++) for (let j = 0; j + 1 < zs.length; j++) { const c = Math.abs(xs[i] + xs[i + 1]) / 2; if (h && c < h[0] && Math.abs(zs[j] + zs[j + 1]) / 2 < h[1]) continue; patch(B, [xs[i], 0, zs[j]], ZZ, X, zs[j + 1] - zs[j], xs[i + 1] - xs[i], h ? z[3] : c < .28 ? z[0] : c < .3 ? z[1] : z[2], c < .28 ? 8.9 : 13); }
    if (h) { const d = .5, s = zone(Z.BAND, zk()), [a, b] = h; patch(B, [-a, -d, -b], ZZ, X, 2 * b, 2 * a, z[0], 5); patch(B, [a, -d, -b], ZZ, UP, 2 * b, d, s, 7); patch(B, [-a, -d, -b], UP, ZZ, d, 2 * b, s, 7); patch(B, [-a, -d, b], UP, X, d, 2 * a, s, 7); patch(B, [-a, -d, -b], X, UP, 2 * a, d, s, 7);
      for (const v of [1, -1]) { put('cube', [v * a, .005, 0], ...I3, [.018, .018, b + .018], { tile: 1 }); put('cube', [0, .005, v * b], ...I3, [a, .018, .018], { tile: 1 }); }
      for (let i = 0; i < 4; i++) { const s = i & 1 ? 1 : -1, t = R.f(-.4, .4); const w = R.pick(['sit', 'point', 'stand']); who(w, w === 'sit' ? [s * (a - .002), .023, t] : [s * (a + .07), 0, t], [-s, 0, 0], { idle: 1 }); } }
    for (const x of [w2 - .02, .02 - w2]) rail(q, x, .02, .022);
    if (crawl) {
      const s = crawl & 1 ? 1 : -1, L = crawl === 3 ? [[[.35, -.22], [-.35, -.20], .10, 1.5], [[-.35, .22], [.35, .20], -.10, 1.5]] : [[[s * .36, -.26 * s], [-s * .36, .24 * s], crawl === 1 ? .15 : .12, crawl === 1 ? 1.5 : 2]], r = [0, .044, .036, .038][crawl];
      nest(q, L, r, { len: [0, 1.25, .95, 1.75][crawl], speed: [0, .16, .20, .18][crawl], start: [0, .98, .80, 1.35][crawl], rest: [0, .12, .08, .05][crawl] });
      for (const l of L) for (const e of [l[0], l[1]]) { put('port', [e[0], -.006, e[1]], ...I3, r * 1.85, { tile: 1 }); }
      { const id = ['', 'cat', 'bird', 'frog'][crawl]; pet(id, [-.02, 0, crawl === 2 ? .52 : -.52], [0, 0, crawl === 2 ? -1 : 1]); } for (const x of [.13, -.17]) for (const e of [1, -1]) { const P = line([x, 0, e * .40], [x, 0, e * (p2 - .04)]); who('stand', P[1], [0, 0, e], { path: P, at: 1, dir: 1 }); } who('point', [-.27, 0, .45], norm([.4, 0, -1]), { wave: 1 }); who('stand', [.28, 0, -.46], norm([-.3, 0, 1]), { idle: 1 });
    }
    const lanes = h ? [.46, -.46] : crawl ? [] : [.14, -.16, .24]; for (const x of lanes) { const P = line([x, 0, -p2 + .04], [x, 0, p2 - .04]), k = R.i(1, P.length - 2), d = R.ok(.5) ? 1 : -1; who('stand', P[k], [0, 0, d], { path: P, at: k, dir: d }); }
    for (let i = 0; i < 14; i++) { const s = i & 1 ? 1 : -1, t = mix(-p2 + .1, p2 - .1, (i + R()) / 14), f = [-s, 0, 0]; put(R.pick(['turret', 'gauge', 'dome', 'drum', 'finial', 'piston', 'block', 'horn', ...ODDITIES]), [s * (w2 - .06), 0, t], ...facing(f), R.f(.020, .036)); }
    /* and animals: up and down the hall */
    if (!h && !crawl) { const L = [...WALKERS, 'snail', 'beetle']; [.375, -.375, .02, ...(seed & 1 ? [.30] : [-.28])].forEach((x, i) => { const P = line([x, 0, -p2 + .06], [x, 0, p2 - .06]), k = R.i(1, P.length - 2), d = R.ok(.5) ? 1 : -1; pet(L[(seed * 4 + i) % L.length], P[k], [0, 0, d], { path: P, at: k, dir: d }); }); }
    /* pipes and wheels in the corners */ for (const s of [1, -1]) { rail(q, s * (w2 - .055), .012, .010); for (let i = 0; i < 3; i++) put('flange', [s * (w2 - .02), .02, mix(-p2, p2, (i + R.f(.2, .8)) / 3)], [1, 0, 0], [0, 0, 1], [0, -1, 0], .032); }
    return finish(q);
  };
  /* a wall, seen as the one on the right: rooms go off towards +x */
  const wall = (seed, kind) => {
    const q = kit(seed), { R, put, who, pet, B, zk } = q, holes = ROOMS[kind], zW = [zone(Z.BAND, zk()), zone(Z.ORN, zk()), zone(Z.BAND, zk())], ey = [];
    const zs = cuts(-p2, p2, ...holes.flatMap(h => [h[0], h[1]])), ys = cuts(0, .15, HIGH - .07, HIGH, ...holes.flatMap(h => [h[2], h[3]]));
    for (let i = 0; i + 1 < zs.length; i++) for (let j = 0; j + 1 < ys.length; j++) { const c = (zs[i] + zs[i + 1]) / 2, y = (ys[j] + ys[j + 1]) / 2; if (holes.some(h => c > h[0] && c < h[1] && y > h[2] && y < h[3])) continue; patch(B, [0, ys[j], zs[i]], ZZ, UP, zs[i + 1] - zs[i], ys[j + 1] - ys[j], y < .15 ? zW[0] : y > HIGH - .07 ? zW[2] : zW[1], y > .15 && y < HIGH - .07 ? 8.75 : 13); }
    if (kind === 'gate') { surround(q); patch(B, [.012, 0, -DOOR.w], ZZ, UP, DOOR.w * 2, DOOR.h, zone(PORTAL, 1), 1); for (const s of [1, -1]) { put('eyeball', [-.012, .92, s * .44], ZZ, IN, [0, -1, 0], .062, { tile: 1 }); ey.unshift(.5); put('gear20', [-.006, .55, s * .47], ZZ, IN, [0, -1, 0], .085); put('port', [-.006, .28, s * .47], ZZ, IN, [0, -1, 0], .07); } ey.unshift(.5); }
    if (kind === 'doll') { put('cube', [.23, .095, 0], ...I3, [.21, .012, .60], { tile: 1 }); for (const s of [1, -1]) { put('column', [-.02, .08, s * .665], ...I3, [.024, .54 / 3.96, .024], { tile: 1 }); put('ball', [-.03, .655, s * .665], ...I3, .030, { house: 3 }); put('eyeball', [-.012, .82, s * .36], ZZ, IN, [0, -1, 0], .07, { tile: 1 }); ey.push(.5); } put('sun', [-.01, .82, 0], ZZ, IN, [0, -1, 0], .12); for (const s of [1, -1]) put('gear20', [-.006, .80, s * .17], ZZ, IN, [0, -1, 0], .055); }
    if (kind === 'masks') { face(q, [-.001, .565, 0], IN, UP, .435, ey, [.335 / .435, .42 / .435]); for (const s of [1, -1]) { face(q, [-.001, .55, s * .61], IN, UP, .19, ey, [.14 / .19, .19 / .19]); put('gear20', [-.006, .22, s * .61], ZZ, IN, [0, -1, 0], .09); put('port', [-.006, .90, s * .61], ZZ, IN, [0, -1, 0], .085); } }
    if (kind !== 'gate' && kind !== 'masks') holes.forEach(([z0, z1, y0, y1, d], k) => {
      const m = kind === 'cubby' ? 0 : .05, a = z0 - m, L = z1 - z0 + 2 * m, h = y1 - y0, paper = zone(Z.ORN, zk()), over = kind === 'duplex' && k ? 1 : 0, T = kind === 'cubby' ? 11 : 7.5;
      patch(B, [d, y0, a], ZZ, UP, L, h, paper, T); patch(B, [0, y0, a], ZZ, X, L, d, zone(over ? Z.BAND : Z.ORN, zk()), 9); patch(B, [0, y1, a], X, ZZ, d, L, zone(over ? Z.ORN : Z.BAND, zk()), 9); patch(B, [0, y0, a + L], UP, X, h, d, paper, T); patch(B, [0, y0, a], X, UP, d, h, paper, T);
      const t = kind === 'cubby' ? .012 : .02, c = (z0 + z1) / 2, e = (y0 + y1) / 2; for (const v of [y0, y1]) put('cube', [0, v, c], ...I3, [t * 1.3, t, (z1 - z0) / 2 + t], { tile: 1 }); for (const v of [z0, z1]) { put('cube', [0, e, v], ...I3, [t * 1.3, h / 2, t], { tile: 1 }); if (kind !== 'cubby') for (const u of [y0, y1]) put('medal', [-t * 1.3, u, v], ZZ, IN, UP, t * 1.7); }
      /* who lives there, besides the object */
      const flip = over ? [[1, 0, 0], [0, -1, 0], [0, 0, -1]] : null, floorAt = over ? -y1 : y0, side = v => over ? -v : v;
      if (kind === 'big' || kind === 'duplex') { const n = kind === 'big' ? 4 : 3, near = [.10, .13]; for (let i = 0; i < n; i++) { const s = i & 1 ? 1 : -1, zz = side(c) + s * R.f(.36, .50), p = [R.f(...near) + (i > 1 ? .12 : 0), floorAt, zz], f = R.ok(.6) ? [-1, 0, 0] : norm([R.f(.2, 1), 0, -s]); const w = R.pick(['rest', 'point', 'stand', 'stand']); who(w, p, f, w === 'point' ? { wave: 1 } : w === 'stand' ? { idle: 1 } : null, flip); }
        for (let i = 0; i < 6; i++) { const s = i & 1 ? 1 : -1, f = norm([-1, 0, -s * .4]), M = facing(f), g = v => over ? [v[0], -v[1], -v[2]] : v; put(R.pick(['turret', 'column', 'dome', 'drum', 'spring', 'finial', 'horn']), g([d - .07 - (i >> 1) * .13, floorAt, side(c) + s * ((z1 - z0) / 2 - .015)]), ...M.map(g), R.f(.028, .045) * (over || kind === 'duplex' ? .75 : 1)); } }
      /* shelves on the walls of the room, and everything that stands on them */
      if (kind === 'big' || kind === 'duplex') { const rows = kind === 'big' ? 3 : 2, tall = h / (rows + .35), size = tall * .40;
        for (let r = 1; r <= rows; r++) { const y = over ? y1 - r * tall : y0 + r * tall, up = over ? -1 : 1; for (const s of [1, -1]) { const zz = s > 0 ? a + L - .045 : a + .045; put('cube', [d / 2 + .05, y, zz], ...I3, [d / 2 - .06, .008, .045], { tile: .5 }); const m = Math.floor((d - .14) / (size * 1.25)); for (let i = 0; i < m; i++) { const id = R.pick(['skull', 'turret', 'drum', 'dome', 'horn', 'spring', 'eyeball', 'block', 'gauge', 'finial', 'lantern', 'piston', 'sit', ...ODDITIES, 'cat', 'bird', 'frog', 'snail', 'beetle']), x = .13 + (i + .5) * (d - .18) / m, f = [0, 0, -s], Y = [0, up, 0], M = [cross(Y, f), Y, f];
              if (id === 'eyeball') { put('eyeball', [x, y + up * (size * .46 + .008), zz], cross(f, [1, 0, 0]), f, [1, 0, 0], size * .46, { tile: 1 }); ey.push(.6); } else if (id === 'skull') put('skull', [x, y + up * (size * .46 + .008), zz], ...M, size * .40); else if (id === 'lantern') put('lantern', [x, y + up * size * .8, zz], ...M, size * .38, { house: 3 }); else if (CRITTERS[id]) pet(id, [x, y + up * .008, zz], f, null, null, .62 * size / .13, Y); else if (id === 'sit') put('sit', [x, y + up * .008, zz - s * .02], ...M, Math.min(FIG, tall * .95)); else put(id, [x, y + up * .008, zz], ...M, size * (id === 'turret' || id === 'piston' ? .25 : ['finial', 'spring', 'hourglass', 'governor', 'scope', 'cuckoo'].includes(id) ? .33 : .40)); } } }
        /* a frieze of wheels round the back wall */ for (let i = 0; i < 9; i++) put(R.pick(['gear20', 'gear12', 'sun', 'medal', 'port', 'gear32']), [d - .012, mix(y0 + .08, y1 - .08, R()), mix(a + .1, a + L - .1, (i + .5) / 9)], ZZ, IN, [0, -1, 0], R.f(.05, .11) * (kind === 'big' ? 1 : .7)); }
      if (kind === 'cubby') { const f = IN, fl = R.ok(.35), g = v => fl ? [v[0], -v[1], -v[2]] : v, b = [.17, fl ? y1 : y0, c], M = facing(f).map(g), id = R.pick(['skull', 'eyeball', 'eyeball', 'sit', 'gear', 'turret', 'horn', 'drum', 'point', 'sun', 'spring', ...ODDITIES, 'cat', 'bird', 'frog', 'fish', 'snail']);
        if (id === 'eyeball') { put('eyeball', [.17, e, c], ZZ, IN, [0, -1, 0], .155, { tile: 1 }); ey.push(.6); } else if (id === 'skull') put('skull', add(b, g([0, .155, 0])), ...M, .135); else if (id === 'sit' || id === 'point') { const F = facing(f); who(id === 'sit' ? 'rest' : id, fl ? [b[0], -b[1], -b[2]] : b, F[2], id === 'point' ? { wave: 1 } : null, fl ? [[1, 0, 0], [0, -1, 0], [0, 0, -1]] : null); put('dome', b.map((v, i) => i ? v : v + .1), ...M, .05); }
        else if (CRITTERS[id]) pet(id, b, f, null, null, id === 'bird' ? 1.05 : 1.25, M[1]); else if (id === 'clock' || id === 'fan') put(id, [.12, e, c], ZZ, IN, [0, -1, 0], .165); else if (id === 'gear' || id === 'sun') { put(id === 'sun' ? 'sun' : 'gear20', [.2, e, c], ZZ, IN, [0, -1, 0], id === 'sun' ? .13 : .15); } else put(id, b, ...M, id === 'turret' ? .085 : id === 'spring' || ODDITIES.includes(id) ? .135 : .14); }
      if (kind === 'stairs') { const P = []; for (let i = 0; i <= 200; i++) { const u = i / 200, r = u * Math.PI * 2 * 1.12 + 2.2; P.push([.55 + Math.sin(r) * .36, y0 + .05 + u * (h - .13), c + Math.cos(r) * .36]); } doubleStairs(q, P, .10, .16); put('column', [.55, y0, c], ...I3, [.07, h / 3.96, .07], { tile: 1 }); put('eyeball', [.55, y0 + .30, c], ZZ, IN, [0, -1, 0], .13, { tile: 1 }); ey.push(.6); }
    });
    /* the piers between the rooms: pipes, dials, and little ledges with someone on them */
    if (kind !== 'cubby' && kind !== 'den' && kind !== 'doll' && kind !== 'masks') for (const s of [1, -1]) { const c = s * .685; for (const o of [-.055, .055]) put('rodm', [-.012, HIGH / 2, c + o], ...I3, [.009, HIGH / 2, .009], { tile: 1 });
      for (let i = 0; i < 6; i++) { const y = .17 + i * .145, id = R.pick(['gauge', 'port', 'sun', 'gear20', 'housing', 'medal', 'ledge', 'ledge', 'eye']); if (id === 'eye') { put('eyeball', [-.008, y, c], ZZ, IN, [0, -1, 0], .045, { tile: 1 }); ey.push(.5); } else if (id === 'ledge') { const v = i > 2 ? -1 : 1, M = v < 0 ? [[1, 0, 0], [0, -1, 0], [0, 0, -1]] : null; put('dome', [-.03, y - v * .035, c], [1, 0, 0], [0, -v, 0], [0, 0, -v], .042); put('cube', [-.035, y - v * .03, c], ...I3, [.04, .006, .06], { tile: 1 }); who('sit', v < 0 ? [-.059, -(y + .024), -c] : [-.059, y - .024, c], IN, null, M); i += v > 0 ? 1 : 0; } else put(id, [-.004, y, c], ZZ, IN, [0, -1, 0], id === 'housing' ? .04 : .052); } }
    if (kind === 'door') {
      const panel = (z0, y0, a, b, t) => put('cube', [-.006, y0 + b, z0], ...I3, [t, b, a], { tile: 1 });
      for (const [c, flip] of [[-.42, 0], [.40, 1]]) { const g = y => flip ? HIGH - y : y, H = .33; panel(c, flip ? HIGH - 2 * H - .035 : .035, .185, H, .016); for (const s of [1, -1]) for (const [y, b] of [[.17, .10], [.47, .16]]) put('cube', [-.022, g(y), c + s * .085], ...I3, [.012, b, .065], { tile: 1 }); for (const s of [1, -1]) put('cube', [-.01, g(H + .03), c + s * .20], ...I3, [.025, H + .02, .017], { tile: 1 }); put('cube', [-.01, g(2 * H + .06), c], ...I3, [.03, .02, .235], { tile: 1 }); put('sun', [-.02, g(2 * H + .165), c], ZZ, IN, [0, -1, 0], .062); put('ball', [-.05, g(.32), c + .145], ...I3, .016, { house: 3 }); put('eyeball', [-.028, g(.655), c], ZZ, IN, [0, -1, 0], .03, { tile: 1 }); ey.push(.5);
        /* someone at the door */ const M = flip ? [[1, 0, 0], [0, -1, 0], [0, 0, -1]] : null; who('point', [-.13, flip ? -HIGH : 0, flip ? -c + .06 : c + .06], [1, 0, 0], { wave: 1 }, M); }
      put('port', [-.005, HIGH / 2, -.01], ZZ, IN, [0, -1, 0], .10); put('gear20', [-.01, HIGH / 2 + .30, -.01], ZZ, IN, [0, -1, 0], .085); put('gear20', [-.01, HIGH / 2 - .30, -.01], ZZ, IN, [0, -1, 0], .085);
      /* and two who take the wall for a floor */
      const M = [UP, IN, ZZ]; for (const x of [.93, .19]) { const P = line([x, 0, -p2 + .05], [x, 0, p2 - .05]), k = R.i(1, P.length - 2); who('stand', P[k], [0, 0, 1], { path: P, at: k, dir: 1 }, M); }
    }
    /* a wall full of holes, and two long ones threading through them */
    if (kind === 'den') {
      const Zs = [-.60, -.20, .20, .60], Ys = [.33, .79], at = (i, j) => [Zs[i], Ys[j]], wallAt = p => [-p[1], p[2], p[0]], r = .046;
      nest(q, [[at(0, 0), at(1, 1), .05, 1], [at(2, 0), at(3, 1), .05, 1]], r, { len: 1.9, speed: .14, start: 1.45, rest: .05 }, wallAt); nest(q, [[at(2, 1), at(1, 0), .05, 1], [at(0, 1), [-.60, .56], .02, .5]], .038, { len: 1.3, speed: .18, start: .95, rest: .08 }, wallAt);
      for (const i of [0, 1, 2, 3]) for (const j of [0, 1]) { if (i === 3 && !j) { put('eyeball', [.02, Ys[0], Zs[3]], ZZ, IN, [0, -1, 0], .095, { tile: 1 }); ey.push(.6); } put('port', [.004, Ys[j], Zs[i]], ZZ, IN, [0, -1, 0], i === 3 && !j ? .115 : .082, { tile: 1 }); } put('port', [.004, .56, -.60], ZZ, IN, [0, -1, 0], .070, { tile: 1 });
      for (const [id, y, z, s] of [['clock', .56, .40, .085], ['fan', .56, 0, .085], ['gear20', .93, 0, .07], ['gear20', .93, .40, .055], ['gear12', .93, -.40, .06], ['medal', .20, 0, .04], ['sun', .56, -.40, .055], ['medal', .20, -.40, .04], ['medal', .20, .40, .04], ['gauge', .56, .70, .05]]) put(id, [-.002, y, z], ZZ, IN, [0, -1, 0], s);
      for (const [z, d] of [[-.75, 1], [.76, -1]]) { const P = Array.from({ length: 11 }, (_, i) => [z, 0, .19 + i * .072]); pet(d > 0 ? 'beetle' : 'spider', P[4], [0, 0, 1], { path: P, at: 4, dir: d }, [ZZ, IN, UP].map((v, i) => i ? v : mul(v, -1)), .5); }
    }
    return finish(q, ey);
  };
  /* where one bay meets the next */
  const arch = seed => {
    const q = kit(seed), { put } = q, t = .035;
    for (const s of [1, -1]) { put('cube', [s * (w2 - t / 2), HIGH / 2, 0], ...I3, [t, HIGH / 2, .045], { tile: 1 }); put('cube', [0, HIGH / 2 + s * (HIGH / 2 - .008), 0], ...I3, [w2, .014, .045], { tile: 1 });
      for (const v of [1, -1]) for (const f of [1, -1]) { put('gear20', [s * (w2 - .05), HIGH / 2 + v * (HIGH / 2 - .05), f * .046], X, mul(ZZ, f), cross(X, mul(ZZ, f)), .075); }
      for (const f of [1, -1]) { put('medal', [s * (w2 - .035), HIGH / 2, f * .045], X, mul(ZZ, f), cross(X, mul(ZZ, f)), .042); }
      put('lantern', [s * (w2 - .13), HIGH - .035, 0], ...I3, .042, { house: 3 }); put('lantern', [s * (w2 - .13), .035, 0], [1, 0, 0], [0, -1, 0], [0, 0, -1], .042, { house: 3 }); }
    return q.done(true);
  };
  return { gate: [wall(291, 'gate')], doll: [wall(292, 'doll')], den: [wall(281, 'den')], masks: [wall(283, 'masks')], crawl: [floor(204, false, 1), floor(205, false, 2), floor(206, false, 3)], floor: [floor(201), floor(202), floor(203)], pit: [floor(211, true)], arch: [arch(221)], big: [wall(231, 'big'), wall(232, 'big')], duplex: [wall(241, 'duplex'), wall(242, 'duplex')], cubby: [wall(251, 'cubby'), wall(252, 'cubby'), wall(253, 'cubby')], door: [wall(261, 'door')], stairs: [wall(271, 'stairs')] };
}

/* an object standing in the hall: columns of its matrix, scaled. f: which way it looks, v: -1 hangs from above */
const stand = (s, f, v, p, base) => { const Y = [0, v, 0], Xa = cross(Y, f), c = [Xa, Y, f], t = [p[0], p[1] + v * base * s, p[2]]; return { M: new Float32Array([...mul(c[0], s), 0, ...mul(c[1], s), 0, ...mul(c[2], s), 0, ...t, 1]), inv: q => { const d = [q[0] - t[0], q[1] - t[1], q[2] - t[2]]; return c.map(a => dot(a, d) / s); } }; };

/* the plan of the building. h(k, j, side) gives the same number between 0 and 1 every time */
export class Hall {
  constructor(hash, houses, sum) { this.hash = hash; this.houses = houses.filter(b => b.id !== 'plaza'); this.sum = this.houses.reduce((s, x) => s + x.share, 0); }
  pick(t) { t *= this.sum; for (const x of this.houses) { t -= x.share; if (t <= 0) return x; } return this.houses[0]; }
  /* a wrong door in every fifth bay, and now and then a room with the whole hall in it, small.
     They stay upright when the building is turned over */
  gate(seed, j) { return j % 5 === 4 || j % 5 === -1 ? this.hash(seed + 611, j, 3) < .5 ? 1 : -1 : 0; }
  doll(seed, j) { return ((j % 10) + 10) % 10 === 7 ? this.hash(seed + 613, j, 5) < .5 ? 1 : -1 : 0; }
  gateDoor(seed, m) { const j = m * 5 + 4, s = this.gate(seed, j), T = ['city', 'hall', 'fair', 'mirrors', 'tunnel']; return { key: 'hall' + j, kind: 'hall', p: [s * w2, 0, j * BAY], R: axes(s > 0 ? 0 : Math.PI), to: T[((m % 5) + 5) % 5], s, j }; }
  /* side: 1 right, -1 left, 2 overhead */
  bay(seed, j, side) {
    const key = seed + '|' + j + '|' + side; this.memo ||= new Map(); let c = this.memo.get(key); if (c) return c; if (this.memo.size > 3000) this.memo.clear();
    const h = k => this.hash(seed + k * 101, j, side * 37 + 500), out = []; let kind = 'pit';
    const lives = (b, s, f, v, p, turn) => { const t = turn * Math.PI / 2, g = [f[0] * Math.cos(t) + f[2] * Math.sin(t), 0, f[2] * Math.cos(t) - f[0] * Math.sin(t)].map(Math.round); out.push({ b, s, v, p, ...stand(s, g, v, p, 1.8) }); };
    if (side === 2) { kind = h(1) < .36 ? 'pit' : 'floor'; if (kind === 'pit') lives(this.pick(h(2)), .17, [0, 0, -1], -1, [0, HIGH + .5, 0], Math.floor(h(3) * 4)); }
    else { let t = h(1); for (const [k, w] of KINDS) { t -= w; if (t <= 0) { kind = k; break; } if (k === 'stairs') kind = 'big'; } const f = [-side, 0, 0];
      if (kind === 'big') lives(this.pick(h(2)), .215, f, 1, [side * (w2 + .55), .035, 0], h(3) < .75 ? 0 : 3);
      if (kind === 'duplex') { lives(this.pick(h(2)), .112, f, 1, [side * (w2 + .33), .035, 0], 0); lives(this.pick(h(4)), .112, f, -1, [side * (w2 + .33), 1.035, 0], 0); } }
    c = { kind, out, v: h(7), snake: h(9), mask: h(10), tint: 1 + Math.floor(h(8) * 60000) }; this.memo.set(key, c); return c;
  }
  bend(z, twist, bend) { return { twist: twist * .5, mid: HIGH / 2, amp: bend * 1.5, px: z * KX % (Math.PI * 2) + 1, py: z * KY % (Math.PI * 2) }; }
  /* what the drawing does to a point, for finding out what can be seen */
  bent(b) { const cx = Math.cos(b.px), sx = Math.sin(b.px), cy = Math.cos(b.py), sy = Math.sin(b.py); return (x, y, z) => { const a = b.twist * z, c = Math.cos(a), s = Math.sin(a); y -= b.mid; return [c * x - s * y + b.amp * (Math.sin(b.px + KX * z) - sx - KX * z * cx), s * x + c * y + b.mid + b.amp * .8 * (Math.sin(b.py + KY * z) - sy - KY * z * cy), z]; }; }
  /* every piece of bay j, about [0, 0, zr]. over: the building upside down. put(W, matrix, middle, radius, options) */
  pieces(W, seed, j, zr, o, put) {
    const { faces = 0, snakes = .5, over = false, doors = true, dolls = true } = o, z = j * BAY - zr, one = (L, v) => L[Math.min(L.length - 1, Math.floor(v * L.length))], crawls = c => (c.kind === 'cubby' || c.kind === 'door') && c.mask < faces ? 'masks' : c.snake >= snakes ? c.kind : c.kind === 'cubby' ? 'den' : c.kind === 'floor' ? 'crawl' : c.kind;
    const mat = (c, t) => ({ M: new Float32Array([...c[0], 0, ...c[1], 0, ...c[2], 0, ...t, 1]), inv: q => { const d = [q[0] - t[0], q[1] - t[1], q[2] - t[2]]; return c.map(a => dot(a, d)); } }), R0 = I3, turned = v => [-v[0], HIGH - v[1], v[2]];
    /* turned over about the middle of the hall */
    const lay = over ? (w, m, p, r, q) => { const M = m.M.slice(); for (const k of [0, 1, 4, 5, 8, 9, 12, 13]) M[k] = -M[k]; M[13] += HIGH; put(w, { M, inv: m.inv && (v => m.inv(turned(v))) }, turned(p), r, q); } : put;
    const g = this.bay(seed, j, 0), up = this.bay(seed, j, 2), gs = doors ? this.gate(seed, j) : 0, ds = dolls ? this.doll(seed, j) : 0, taken = s => s && (over ? -s : s);
    lay(one(W[g.snake < snakes ? 'crawl' : 'floor'], g.v), mat(R0, [0, 0, z]), [0, .1, z], 1.05, { tint: g.tint, sun: true, part: 'floor' }); lay(one(W[crawls(up)], up.v), mat([[1, 0, 0], [0, -1, 0], [0, 0, -1]], [0, HIGH, z]), [0, HIGH, z], 1.15, { tint: up.tint, part: 'top' });
    lay(W.arch[0], mat(R0, [0, 0, z + p2]), [0, HIGH / 2, z + p2], .85, { tint: 11 }); const wallAt = s => mat(s > 0 ? R0 : [[-1, 0, 0], [0, 1, 0], [0, 0, -1]], [s * w2, 0, z]);
    for (const s of [1, -1]) { if (s === taken(gs) || s === taken(ds)) continue; const c = this.bay(seed, j, s); lay(one(W[crawls(c)], c.v), wallAt(s), [s * (w2 + .4), HIGH / 2, z], 1.2, { tint: c.tint, part: over ? -s : s }); }
    if (gs) put(W.gate[0], wallAt(gs), [gs * (w2 + .1), HIGH / 2, z], 1.05, { tint: 15, part: gs, door: gs }); if (ds) put(W.doll[0], wallAt(ds), [ds * (w2 + .3), HIGH / 2, z], 1.15, { tint: 21, part: ds, doll: ds });
    for (const s of [1, -1, 2]) { if (s === taken(gs) || s === taken(ds)) continue; for (const q of this.bay(seed, j, s).out) { const M = q.M.slice(); M[14] += z; lay(q.b.W, { M, inv: v => q.inv([v[0], v[1], v[2] - z]) }, [q.p[0], q.p[1] + q.v * 2 * q.s, z], 3.0 * q.s, { scale: q.s, tint: 1 + (Math.abs(j) * 131 + s * 977 + (q.v > 0 ? 0 : 53) & 32767), sun: s !== 2, part: s === 2 ? 'top' : over ? -s : s }); } }
  }
  scene(W, o) {
    const { seed, at, view, twist, bends, eye, doors: dl, openOf, leaf, sea, t, over } = o, B = this.bend(at[2], twist, bends), go = this.bent(B), items = [], { f, X, Y, fov, aspect } = view, tn = Math.tan(fov * Math.PI / 360), ty = Math.hypot(1, tn), tx = Math.hypot(1, tn * aspect), j0 = Math.round(at[2] / BAY);
    const eyes = [{ eye, f, X, Y }, ...(o.past || [])], see = (w, m, p, r, o) => { const e = go(...p), D = Math.hypot(e[0] - eye[0], e[1] - eye[1], e[2] - eye[2]), seen = D < r * 1.1 || eyes.some(v => { const d = [e[0] - v.eye[0], e[1] - v.eye[1], e[2] - v.eye[2]], q = dot(d, v.f); return !(q < -r || Math.abs(dot(d, v.X)) - q * tn * aspect > r * tx || Math.abs(dot(d, v.Y)) - q * tn > r * ty); }), sun = o.sun && Math.abs(p[2]) < 5; if (seen || sun) items.push({ W: w, dist: seen ? Math.max(.05, D - r) : Math.max(1, D - r), scale: 1, out: !seen, even: true, ...m, ...o, sun }); return seen ? D : 1e9; };
    const ways = { faces: o.faces, snakes: o.snakes, over, doors: dl.length > 0, dolls: o.dolls !== false }, x = -at[0], shift = (m, p, r, q, w) => { const M = m.M; M[12] += x; return see(w, { M, inv: m.inv && (v => m.inv([v[0] - x, v[1], v[2]])) }, [p[0] + x, p[1], p[2]], r, q); }, minis = [];
    for (let j = j0 - 11; j <= j0 + 11; j++) this.pieces(W, seed, j, at[2], ways, (w, m, p, r, q) => { const d = q.door ? dl.find(e => e.j === j) : null; const D = shift(m, p, r, d ? { ...q, gate: openOf(d) > 0 ? 1 : 0 } : q, w); if (q.doll && D < 7) minis.push([j, q.doll]); });
    for (const d of dl) if (Math.abs(d.j - j0) < 8) { const p = [d.p[0] + x, 0, d.p[2] - at[2]]; see(leaf[d.to.length & 1], { M: leafAt(d.R, p, openOf(d)) }, [p[0], .4, p[2]], .7, { tint: 20 + d.to.length }); }
    /* the hall in the hall: three bays of it, open towards us, with the traveller in it and the same room again */
    for (const [j, s] of minis) {
      const nest = (O, k, depth) => { const put = (w, m, p, r, q) => { const M = m.M.slice(); for (let i = 0; i < 15; i++) if (i % 4 < 3) M[i] *= k; for (let i = 0; i < 3; i++) M[12 + i] += O[i]; see(w, { M, inv: m.inv && (v => m.inv(v.map((a, i) => (a - O[i]) / k))) }, p.map((a, i) => a * k + O[i]), r * k, { tint: q.tint, scale: (q.scale || 1) * k, sun: depth < 2 }); };
        for (let b = j - 1; b <= j + 1; b++) this.pieces(W, seed, b, j * BAY, ways, (w, m, p, r, q) => { if (q.part !== -s) put(w, m, p, r, q); });
        const zz = at[2] - j * BAY; if (Math.abs(zz) < BAY * 1.45) { const a = o.yaw || 0, X1 = [Math.cos(a), 0, -Math.sin(a)], Z1 = [Math.sin(a), 0, Math.cos(a)], p = [clamp(at[0], -.42, .42), .005, zz], g = 1.8; put(W.you[0], { M: new Float32Array([...mul(X1, g), 0, 0, g, 0, 0, ...mul(Z1, g), 0, ...p, 1]) }, [p[0], .12, p[2]], .2, { tint: 5 }); }
        if (depth < 2) nest([O[0] + k * s * (w2 + .055 + TINY * w2), O[1] + k * .11, O[2]], k * TINY, depth + 1); };
      nest([x + s * (w2 + .055 + TINY * w2), .11, j * BAY - at[2]], TINY, 1);
    }
    if (sea) for (let j = j0 - 7; j <= j0 + 7; j++) { const h = k => this.hash(seed + 800 + k, j, 9), z = j * BAY - at[2], k = Math.floor(h(9) * 90), put = (w, M, p, r, s, tint) => { M[12] += x; M[14] += z; see(w, { M }, [p[0] + x, p[1], p[2] + z], r, { scale: s, tint }); }; if (h(1) < .6) sea.jelly(put, [h(2) < .5 ? .33 : -.33, .74, h(3) - .5], .13 + .07 * h(4), t, k); if (h(5) < .45) sea.school(put, [0, .62, 0], .34, .66, 9, .055, t, k); if (((j % 4) + 4) % 4 === 2) sea.octo(put, [0, over ? .01 : HIGH - .01, .3], .23, t, k, over ? 1 : -1); }
    items.sort((a, b) => a.W === b.W ? a.dist - b.dist : 0); const by = new Map(); for (const it of items) by.has(it.W) ? by.get(it.W).push(it) : by.set(it.W, [it]);
    return { items: [...by.values()].flat(), bend: [0, 0], hall: B, bent: go, at: [at[0], at[2]], lamps: [HIGH / 2, BAY, ((at[2] / BAY) % 1) * BAY, 1], shift: at[0], near: .02, far: 30, fog: [3.5, 11, .93, 0], shadow: [0, .4, f[2] * 1.9, 2.9] };
  }
  /* room to move at a point: the hall, and whatever room opens off it, less what stands there */
  clear(seed, p, over, doors) {
    const j = Math.round(p[2] / BAY), z = p[2] - j * BAY, room = (d, L, ax, y, zz) => { for (const h of L) d = Math.max(d, Math.min(zz - h[0] - .02, h[1] - .02 - zz, h[3] - .02 - y, y - h[2] + .2, h[4] - .03 - (ax - w2), ax)); return d; }, gs = doors ? this.gate(seed, j) : 0, ds = this.doll(seed, j), here = p[0] < 0 ? -1 : 1;
    const q = over ? [-p[0], HIGH - p[1], p[2]] : p, s = q[0] < 0 ? -1 : 1, ax = Math.abs(p[0]); let d = Math.min(w2 - .03 - ax, HIGH - .03 - p[1], p[1] + .2); const up = this.bay(seed, j, 2), odd = here === gs || here === ds, c = odd ? { out: [] } : this.bay(seed, j, s);
    if (here === gs) d = room(d, ROOMS.gate, ax, p[1], z * here); else if (!odd && c.kind !== 'cubby') d = room(d, ROOMS[c.kind], ax, q[1], z * s);
    for (const o of [...c.out, ...up.out]) if (o.b.field) { const u = o.inv([q[0], q[1], z]); if (Math.max(...u.map(Math.abs)) < 2.6) d = Math.min(d, o.b.field.sd(u) * o.s); }
    return d;
  }
  on(s) { return [.11 * Math.sin(s * .53), .40 + .13 * Math.sin(s * .31 + 1), s]; }
}
