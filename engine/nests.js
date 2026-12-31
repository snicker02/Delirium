/* nests.js — other shapes for the rooms of the fractal world (deep.js). Every one of them fits the
   same cube, with its doorways in the same places, so all that is known about the way from room to
   room stays true. What differs is what a room is inside: a cave, a sponge, a crystal.
   A wall is told in its own axes: x and z along it, y away from it, and y = -HALF is the wall. */
import { add, mul, sub, norm, cross, dot, mix } from './vec.js?v=2.54.1';
import { Z, zone } from './build.js?v=2.54.1';
import { to } from './accrete.js?v=2.54.1';
import { WALKERS } from './critters.js?v=2.54.1';

const UP = [0, 1, 0], TAU = Math.PI * 2;
export const HALF = 1.7, Q = .36, MOUTH = HALF * Q;
export const NESTS = { cubes: 'Cubes', round: 'Round caves', sponge: 'Menger sponge', pyramids: 'Pyramids', flakes: 'Snowflakes', spiral: 'Corkscrew', mixed: 'Every room different' };
export const FORMS = ['cubes', 'round', 'sponge', 'pyramids', 'flakes'], TWIST = TAU / 12;
const INN = .10, CUT = { sponge: 3.02, pyramids: 2.62 }, NEAR = 3.22;      // how far the far corners are filled, and those at the front of the pyramids

/* how far a spot is from the sides of a doorway that is h wide to either side */
export const gate = (form, [a, b], h) => form === 'round' || form === 'spiral' ? h - Math.hypot(a, b) : form === 'pyramids' ? (h * .89 - Math.abs(a) - Math.abs(b)) * Math.SQRT1_2 : form === 'flakes' ? h * .57 - Math.hypot(a, b) : (form === 'sponge' ? h * (1 - INN / HALF) : h) - Math.max(Math.abs(a), Math.abs(b));
/* and how far from the walls of a room */
export const body = (form, p) => {
  if (form === 'round' || form === 'spiral') return HALF - .06 - (p[2] > 0 ? Math.hypot(...p) : Math.hypot(p[0], p[1])); const box = HALF - (form === 'sponge' ? INN : 0) - Math.max(Math.abs(p[0]), Math.abs(p[1]), p[2]);
  if (!CUT[form]) return box; const wide = Math.abs(p[0]) + Math.abs(p[1]); return Math.min(box, (CUT[form] - wide - p[2]) / Math.sqrt(3), form === 'pyramids' ? (NEAR - wide + p[2]) / Math.sqrt(3) : 9);
};
/* and how much room there is there, doorways and all. ways: which way they lie, others: the shapes of the rooms behind them */
export const open = (form, p, ways, others) => { let d = body(form, p); ways.forEach(({ n, R }, i) => { if (dot(n, p) > HALF - .4) { const l = R.map(a => dot(a, p)); d = Math.max(d, Math.min(gate(form, l, MOUTH), others ? gate(others(i), l, MOUTH) : 9)); } }); return d; };
/* a point in a doorway brought far enough in for a path. Where all shapes are mixed, one that suits them all */
export const fit = (form, a, b) => { const top = HALF * .72, n = form === 'pyramids' ? Math.abs(a) + Math.abs(b) : Math.hypot(a, b), m = form === 'flakes' || form === 'mixed' ? HALF * .40 : top; return n > m ? [a * m / n, b * m / n] : [a, b]; };

/* the outline of a doorway: points round a middle, as wide as 1 */
const N = 48, angles = Array.from({ length: N }, (_, i) => i / N * TAU), round1 = angles.map(a => [Math.cos(a), Math.sin(a)]);
const square1 = ([x, z]) => { const m = Math.max(Math.abs(x), Math.abs(z)); return [x / m, z / m]; }, tilted = ([x, z]) => { const m = Math.abs(x) + Math.abs(z); return [x / m, z / m]; };
const star = (() => { const go = (a, c, d) => { if (!d) return [a]; const e = [c[0] - a[0], c[1] - a[1]], at = t => [a[0] + e[0] * t, a[1] + e[1] * t], m = at(.5), k = Math.sqrt(3) / 6, t = [m[0] + e[1] * k, m[1] - e[0] * k]; return [...go(a, at(1 / 3), d - 1), ...go(at(1 / 3), t, d - 1), ...go(t, at(2 / 3), d - 1), ...go(at(2 / 3), c, d - 1)]; }, V = [0, 1, 2].map(i => [Math.cos(TAU / 4 + i * TAU / 3), Math.sin(TAU / 4 + i * TAU / 3)]); return V.flatMap((v, i) => go(v, V[(i + 1) % 3], 3)); })();
const OUT = { round: round1, spiral: round1, pyramids: round1.map(tilted), flakes: star }, unitOf = ([x, z]) => { const r = Math.hypot(x, z) || 1; return [x / r, z / r]; };

/* one kind of room: its walls, and all that stands on them. walls: every wall as a floor */
export function nestParts(kit, form, walls, seed) {
  const caved = form === 'round' || form === 'spiral';
  /* from the cube onto the cave: a tube at the front, half a ball behind it */
  const onto = p => { if (!caved) return p; const r = p[2] > 0 ? Math.hypot(...p) : Math.hypot(p[0], p[1]), k = HALF / r; return [p[0] * k, p[1] * k, p[2] > 0 ? p[2] * k : p[2]]; };
  const turned = (P, w) => form === 'flakes' && (w === 2 || w === 3) ? P.map(([x, z]) => [z, x]) : P;
  const shell = () => {
    const q = kit(seed), { B, zk } = q, O = m => zone(m, zk());
    /* a ring of the wall between two outlines. cells: how many fields it is divided into, turn: how far the inner ones lead the outer ones */
    const ring = (M, P0, P1, y0, y1, zs, k = 1.55, project = true) => { const n = P0.length; for (let i = 0; i < n; i++) { const j = (i + 1) % n, L = [[P0[i], y0], [P1[i], y1], [P1[j], y1], [P0[j], y0]].map(([p, y]) => to(M, [p[0], y, p[1]])), W = project ? L.map(onto) : L, uv = y0 === y1 ? [P0[i], P1[i], P1[j], P0[j]].map(p => [p[0] * k + .5, p[1] * k + .5]) : [[i / n * 24, 0], [i / n * 24, .4], [(i + 1) / n * 24, .4], [(i + 1) / n * 24, 0]]; B.quad(...W, zs[Math.floor(i / n * zs.length)], uv); } };
    const scaled = (P, s) => P.map(p => [p[0] * s, p[1] * s]);
    if (form === 'sponge') {
      const y = -HALF + INN, cuts = (a, b) => [a, mix(a, b, 1 / 3), mix(a, b, 2 / 3), b], face = (M, a, b, c, d, h, z, T = 1.55) => B.quad(...[[a, h, c], [a, h, d], [b, h, d], [b, h, c]].map(p => to(M, p)), z, [[a, c], [a, d], [b, d], [b, c]].map(e => e.map(v => v * T + .5)));
      const pit = (M, a, b, c, d, h, deep, z, side) => { face(M, a, b, c, d, h - deep, z, 1 / (b - a)); const E = [[a, c], [b, c], [b, d], [a, d]]; for (let e = 0; e < 4; e++) { const p = E[e], r = E[(e + 1) % 4]; B.quad(...[[p[0], h - deep, p[1]], [r[0], h - deep, r[1]], [r[0], h, r[1]], [p[0], h, p[1]]].map(v => to(M, v)), side, [[0, 0], [2, 0], [2, .5], [0, .5]]); } };
      const go = (M, a, b, c, d, n, zs, side) => { const X = cuts(a, b), Y = cuts(c, d); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { const l = [X[i], X[i + 1], Y[j], Y[j + 1]]; if (i === 1 && j === 1) pit(M, ...l, y, n ? .20 : .07, zs[n ? 0 : 1], side); else if (n) go(M, ...l, n - 1, zs, side); else face(M, ...l, y, zs[2 + ((i + j) & 1)]); } };
      const E = [-HALF, -MOUTH, MOUTH, HALF]; walls.forEach(M => {
        const side = O(Z.BAND); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) if (i !== 1 || j !== 1) go(M, E[i], E[i + 1], E[j], E[j + 1], 1, [O(Z.MEDAL), O(Z.DARK), O(Z.ORN), O(Z.PLAIN)], side);
        const S = round1.map(square1); ring(M, scaled(S, MOUTH), scaled(S, MOUTH), -HALF, y, [O(Z.METAL)]);
      });
      for (const M of walls.slice(0, 4)) B.quad(...[[-HALF, -HALF, -HALF], [HALF, -HALF, -HALF], [HALF, y, -HALF], [-HALF, y, -HALF]].map(v => to(M, v)), O(Z.BAND), [[0, 0], [24, 0], [24, .7], [0, .7]]);
      return q.done(true);
    }
    const P = OUT[form], edge = form === 'pyramids' ? P : P.map(unitOf).map(square1);
    walls.forEach((M, w) => {
      const at = f => turned(P.map((p, i) => f(p, edge[i], i)), w), y = -HALF, lead = form === 'spiral' ? 6 : 0;
      const mid = form === 'flakes' ? s => at(p => { const c = unitOf(p); return [mix(c[0] * .72, square1(c)[0] * HALF, s), mix(c[1] * .72, square1(c)[1] * HALF, s)]; }) : s => turned(P.map((_, i) => { const n = P.length; const g = i + lead * s * 2, k = Math.floor(g) % n, f = g - Math.floor(g), a = P[k], b = P[(k + 1) % n], ea = edge[k], eb = edge[(k + 1) % n], p = [mix(a[0], b[0], f), mix(a[1], b[1], f)], e = [mix(ea[0], eb[0], f), mix(ea[1], eb[1], f)]; return [mix(p[0] * MOUTH, e[0] * HALF, s), mix(p[1] * MOUTH, e[1] * HALF, s)]; }), w);
      const cells = (n, m = Z.ORN) => Array.from({ length: n }, () => O(m));
      if (form === 'flakes') {
        /* the doorway is a snowflake, and round it lie larger ones like steps */
        const H = [.13, .085, .04], R = [1, 1.16, 1.34, 1.52]; for (let i = 0; i < 3; i++) { const a = at(p => mul(p, MOUTH * R[i])), b = at(p => mul(p, MOUTH * R[i + 1])), h = y + H[i]; ring(M, a, b, h, h, [i === 1 ? O(Z.METAL) : O(Z.BAND)], 3); ring(M, b, b, h, y + (H[i + 1] || 0), [O(Z.PLAIN)]); } ring(M, at(p => mul(p, MOUTH)), at(p => mul(p, MOUTH)), y, y + H[0], [O(Z.METAL)]);
        ring(M, at(p => mul(p, MOUTH)), mid(0), y, y, [O(Z.ORN)]); const S = [0, .10, .5, .56, .93, 1]; for (let i = 0; i + 1 < S.length; i++) ring(M, mid(S[i]), mid(S[i + 1]), y, y, i & 1 ? cells(6) : [O(Z.BAND)]); return;
      }
      const S = form === 'pyramids' ? [0, .08, .30, .36, .66, .72, .95, 1] : [0, .07, .17, .27, .33, .50, .66, .73, .87, 1], arms = form === 'spiral' ? cells(12).map((z, i) => i % 4 === 3 ? O(Z.PLAIN) : z) : null; for (let i = 0; i + 1 < S.length; i++) { const wide = S[i + 1] - S[i] > .085; ring(M, mid(S[i]), mid(S[i + 1]), y, y, form === 'spiral' ? i === 0 || i === 6 ? [O(Z.METAL)] : arms : wide ? cells(form === 'pyramids' ? 4 : 8) : [O(Z.BAND)]); }
      if (caved) { const c = P.map(p => mul(p, MOUTH)), p0 = c.map(p => onto(to(M, [p[0], y, p[1]]))), p1 = c.map(p => to(M, [p[0], y, p[1]])), z = O(Z.METAL); for (let i = 0; i < N; i++) { const j = (i + 1) % N; B.quad(p0[i], p0[j], p1[j], p1[i], z, [[i / 2, 0], [(i + 1) / 2, 0], [(i + 1) / 2, .4], [i / 2, .4]]); } }
    });
    /* what lies between the front of the room and the doorway it stands behind */
    { const M = [[1, 0, 0], [0, 0, 1], [0, 1, 0]], y = -HALF + .012; ring(M, scaled(P, HALF), edge.map(e => mul(form === 'pyramids' ? square1(unitOf(e)) : e, HALF)), y, y, form === 'flakes' ? Array.from({ length: 6 }, () => O(Z.ORN)) : [O(Z.BAND)], 1.55, false); if (form === 'flakes') for (const [a, b, h, g] of [[.985, .985, 0, .07], [.92, .985, .07, .07]]) ring(M, scaled(P, HALF * a), scaled(P, HALF * b), y + h, y + g, [O(Z.METAL)], 1.55, false); }
    if (form === 'pyramids') {
      /* the corners are cut off, and on every cut grow pyramids that carry smaller ones */
      const tri = (a, b, c, z) => { const n = norm(cross(sub(b, a), sub(c, a))), k = [[a, 0, 0], [b, 1, 0], [c, .5, 1]].map(([p, u, v]) => B.vert(p, n, u, v, z)); B.tri(...k); };
      for (const x of [1, -1]) for (const v of [1, -1]) for (const z of [1, -1]) { const zs = [O(Z.ORN), O(Z.ORN), O(Z.PLAIN), O(Z.METAL)], inn = norm([-x, -v, -z]);
        const go = (a, b, c, d, k) => { if (!d) { tri(a, b, c, zs[k & 3]); return; } const n = norm(cross(sub(b, a), sub(c, a))), l = Math.hypot(...sub(b, a)) / 2, p = mul(add(a, b), .5), r = mul(add(b, c), .5), s = mul(add(c, a), .5), t = add(mul(add(add(p, r), s), 1 / 3), mul(n, l * (z > 0 ? .36 : .08))); go(a, p, s, d - 1, k); go(p, b, r, d - 1, k); go(s, r, c, d - 1, k); go(p, r, t, d - 1, k + 1); go(r, s, t, d - 1, k + 1); go(s, p, t, d - 1, k + 2); };
        const V = [[x * HALF, v * HALF, 0], [x * HALF, 0, z * HALF], [0, v * HALF, z * HALF]], n = cross(sub(V[1], V[0]), sub(V[2], V[0])); if (dot(n, inn) < 0) V.reverse(); go(...V, 3, 0); }
    }
    return q.done(true);
  };
  const things = () => {
    const q = kit(seed + 50), { R, put, who, pet, round, B, zk } = q, y = -HALF + (form === 'sponge' ? INN : 0);
    walls.forEach((M, w) => {
      const p = (...v) => to(M, v), ax = f => [to(M, cross(UP, f)), to(M, UP), to(M, f)], set = (part, x, h, z, f, s, o) => put(part, p(x, h, z), ...ax(f), s, o), on = (x, h, z) => { const a = onto(p(x, -HALF, z)), d = caved ? (v => norm([-v[0], -v[1], v[2] > 0 ? -v[2] : 0]))(a) : to(M, UP), f = norm(sub(M[2], mul(d, dot(M[2], d)))); return [add(a, mul(d, h)), cross(d, f), d, f]; };
      const walk = (L, h, n, animals) => { const P = []; let len = 0; for (let i = 0; i < L.length; i++) { const a = L[i], b = L[(i + 1) % L.length], d = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.max(1, Math.round(d / .072)); len += d; for (let j = 0; j < k; j++) P.push([mix(a[0], b[0], j / k), h, mix(a[1], b[1], j / k)]); } const l = { path: [P.at(-1), ...P, P[0], P[1]], n: P.length }; for (let i = 0; i < n; i++) round('stand', l, Math.floor((i + R.f(.1, .9)) / n * P.length), R.ok(.5) ? 1 : -1, M);
        for (let i = 0; i < animals; i++) { const half = P.slice(0, Math.floor(P.length / 4)), k = R.i(2, half.length - 3), f = norm([half[1][0] - half[0][0], 0, half[1][2] - half[0][2]]); pet(R.pick(WALKERS), half[k], f, { path: half, at: k, dir: 1 }, M, .8); } };
      const box = r => [[r, r], [-r, r], [-r, -r], [r, -r]], many = (n, f) => { for (let i = 0; i < n; i++) f((i + .5) / n * TAU, i); };
      if (caved) {
        /* a balcony round every doorway, with people on it */
        const h = -1.50, z = zone(Z.ORN, zk()), m = zone(Z.METAL, zk()), C = p(0, 0, 0), o = { c: [0, 0, 0], X: M[0], Y: M[1], Z: M[2], tu: 24, tv: 4 }; B.lathe([[.60, h - .05, m], [.60, h, z], [.88, h, m], [.88, h - .05, z], [.60, h - .05]], 48, z, o); B.tube(Array.from({ length: 48 }, (_, i) => p(Math.cos(i / 48 * TAU) * .87, h + .12, Math.sin(i / 48 * TAU) * .87)), .008, 6, m, { closed: true });
        many(24, a => put('rodm', p(Math.cos(a) * .87, h + .06, Math.sin(a) * .87), ...M, [.0055, .06, .0055])); many(4, a => set('lantern', Math.cos(a) * .82, h, Math.sin(a) * .82, [Math.cos(a), 0, Math.sin(a)], .05, { house: 3 })); walk(round1.map(v => mul(v, .73)), h, 7, 1); for (let i = 0; i < 3; i++) { const a = R.f(0, TAU); who(R.pick(['stand', 'point']), [Math.cos(a) * .81, h, Math.sin(a) * .81], [-Math.cos(a), 0, -Math.sin(a)], { idle: 1 }, M); }
        if (form === 'spiral') for (let k = 0; k < 6; k++) for (let i = 0; i < 15; i++) { const t = i / 14, a = (k / 6 + t * .34) * TAU, s = square1([Math.cos(a), Math.sin(a)]), l = mix(.12, .86, t), x = mix(Math.cos(a) * MOUTH, s[0] * HALF, l), v = mix(Math.sin(a) * MOUTH, s[1] * HALF, l), [c, X, Y, F] = on(x, .012 + .03 * t, v); put(i % 3 ? 'pearl' : 'ball', c, X, Y, F, .016 + .040 * t, { house: k & 1 ? 3 : 0, seed: 700 + k }); }
        else many(16, (a, i) => { const s = square1([Math.cos(a), Math.sin(a)]), [c, X, Y, F] = on(mix(Math.cos(a) * MOUTH, s[0] * HALF, .58), .01, mix(Math.sin(a) * MOUTH, s[1] * HALF, .58)); put(['port', 'medal', 'gauge', 'sun'][i & 3], c, X, Y, F, .085, { tile: 1 }); });
      } else {
        const r = form === 'pyramids' ? 1.02 : form === 'flakes' ? 1.22 : .72; walk(form === 'pyramids' ? [[r, 0], [0, r], [-r, 0], [0, -r]] : box(r), y, 8, 1); if (form === 'sponge') walk(box(1.02), y, 5, 1);
        if (form === 'sponge') { for (const s of [1, -1]) for (const t of [1, -1]) { set('gear20', s * (MOUTH + .03), y, t * (MOUTH + .03), [0, 0, 1], .07); if (w < 4 && t > 0) set(R.pick(['sponge', 'cubes']), s * .85, y, t * .85, [0, 0, 1], .10, { tile: 1 }); } many(4, a => { const x = Math.round(Math.cos(a - TAU / 8)), z = Math.round(Math.sin(a - TAU / 8)); set('eyeball', x * 1.156, y - .20, z * 1.156, [z, 0, x], .15, { tile: 1 }); }); for (const s of [1, -1]) for (const e of [1, -1]) set('lantern', s * (MOUTH + .05), y, e * .30, [s, 0, 0], .045, { house: 3 }); }
        if (form === 'pyramids') many(4, (a, i) => { const x = Math.round(Math.cos(a - TAU / 8)), z = Math.round(Math.sin(a - TAU / 8)); set(i + w & 1 ? 'gasket' : R.pick(['gasket', 'tree', 'turret']), x * 1.27, y, z * 1.27, [x, 0, z], .10, { tile: 1 }); set('lantern', x * .78, y, z * .78, [x, 0, z], .05, { house: 3 }); who('stand', [x * 1.10 + z * .1, y, z * 1.10 + x * .1], [-x, 0, -z], { idle: 1 }, M); });
        if (form === 'flakes') { for (const s of [1, -1]) for (const t of [1, -1]) { const big = w === 4 || t > 0, l = w === 4 ? 1.30 : 1.34; if (big) { set(s * t > 0 ? 'koch' : 'flake', s * l, y, t * l, [-s, 0, -t].map(v => v * Math.SQRT1_2), .27, { tile: 2 }); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; set('finial', s * l + Math.cos(a) * .30, y, t * l + Math.sin(a) * .30, [Math.cos(a), 0, Math.sin(a)], .035); } } else set('tree', s * l, y, t * l, [0, 0, 1], .20, { tile: 1 }); who('stand', [s * 1.02, y, t * 1.10], [-s, 0, 0], { idle: 1 }, M); } many(6, a => set('lantern', Math.cos(a) * 1.04, y, Math.sin(a) * 1.04, [Math.cos(a), 0, Math.sin(a)], .05, { house: 3 })); }
      }
    });
    /* smaller sponges in the four far corners of a sponge */
    if (form === 'sponge') for (const x of [1, -1]) for (const v of [1, -1]) { const h = .30, c = HALF - INN - h; put('sponge', [x * c, v * c + (v > 0 ? h : -h), c], v > 0 ? [-1, 0, 0] : [1, 0, 0], [0, -v, 0], [0, 0, 1], h / .9, { tile: 2 }); }
    /* where three walls of a cave meet: a ball that carries balls that carry balls, or things that wind */
    if (caved) for (const x of [1, -1]) for (const v of [1, -1]) for (const far of [true, false]) {
      const d = far ? norm([x, v, 1]) : norm([x, v, 0]), n = mul(d, -1), c = add(mul(d, HALF), [0, 0, far ? 0 : -.95]), f = norm(cross(n, [0, 0, 1])), X = cross(n, f);
      if (form === 'round') { const zs = [0, 1, 2].map(i => zone(i === 1 ? Z.BAND : Z.ORN, zk())), ball = (o, r, u, l) => { B.sphere(o, r, l > 1 ? 14 : 8, l > 1 ? 22 : 12, zs[2 - l], { X: norm(cross(u, Math.abs(u[1]) < .9 ? UP : X)), Y: u, tu: 5, tv: 3 }); if (!l) return; const a = norm(cross(u, Math.abs(u[0]) < .8 ? [1, 0, 0] : UP)), b = cross(u, a), k = r * .36; for (let i = 0; i < (l > 1 ? 9 : 5); i++) { const g = l > 1 ? i < 6 ? [i / 6 * TAU, .32] : [(i + .5) / 3 * TAU, .86] : i < 4 ? [i / 4 * TAU, .35] : [0, 1], e = Math.sqrt(1 - g[1] * g[1]), s = norm(add(add(mul(a, Math.cos(g[0]) * e), mul(b, Math.sin(g[0]) * e)), mul(u, g[1]))); ball(add(o, mul(s, r + k * .8)), k, s, l - 1); } }; ball(c, far ? .30 : .24, n, 2); }
      else put(R.pick(far ? ['vortex', 'sunflower', 'nautilus'] : ['helix', 'corkscrew', 'lollipop']), c, X, n, f, far ? .30 : .17, { tile: 2 });
    }
    return q.done(true);
  };
  return [shell(), things()];
}
