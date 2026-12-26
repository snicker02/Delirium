/* critters.js — odd animals and odd gizmos.
   Like every part they stand on y = 0 and grow along +Y. An animal is about one unit
   long, looks along +Z, and is bent by the drawing: its GAIT says how (render.js, limbs). */
import { Builder, Z, zone, BOXUV, surfaceNets, dress } from './build.js?v=2.10.0';
import { add, mul, mad, cross } from './vec.js?v=2.10.0';
import { cap, sm, ell, sph } from './host.js?v=2.10.0';

import { FRACTALS, SPIRALS, ALLFRACTALS, ALLSPIRALS, TURNS } from './fractals.js?v=2.10.0';

const TAU = Math.PI * 2, X = [1, 0, 0], Y = [0, 1, 0], W = [0, 0, 1];
const O = k => zone(Z.ORN, k), P = k => zone(Z.PLAIN, k), M = k => zone(Z.METAL, k), D = k => zone(Z.MEDAL, k), B = k => zone(Z.BAND, k), K = k => zone(Z.DARK, k), BONE = k => zone(Z.BONE, k);
const ring = a => [Math.cos(a), 0, Math.sin(a)], make = fn => { const b = new Builder(); fn(b); return b.done(); };
const disc = (b, c, axis, r, z, h = .02) => b.lathe([[r, 0], [r, h], [r, h, z], [0, h]], 24, M(9), { c, Y: axis, X: Math.abs(axis[1]) > .9 ? X : cross(Y, axis) });

/* kind: how it moves. climbs: walks on anything; pace and stride in steps of a walk; size next to a person of .205 */
export const CRITTERS = {
  beetle: { gait: 5, climbs: 1, pace: .9, stride: 1.6, size: .210 }, snail: { gait: 8, climbs: 1, pace: .22, stride: 2.5, size: .231 }, spider: { gait: 6, climbs: 1, pace: 1.25, stride: 1.5, size: .210 },
  bird: { gait: 4, pace: 1, stride: 1, size: .280 }, fish: { gait: 4, pace: .8, stride: 1.2, size: .280 }, cat: { gait: 4, pace: 1.15, stride: 1, size: .266 }, frog: { gait: 9, pace: .8, stride: 1, size: .238 }
};
export const WALKERS = ['bird', 'fish', 'cat', 'frog'], CLIMBERS = ['beetle', 'snail', 'spider'];

/* gizmos that may stand where another part of the same build would: flat, middling and tall */
const STAND_IN = { sun: 0, medal: 0, gauge: 0, port: 0, drum: 1, housing: 1, block: 1, flange: 1, horn: 1, turret: 2, finial: 2, piston: 2, spring: 2, column: 2 };
export const GIZMOS = [['clock', 'fan'], ['telly', 'teapot', 'gramophone', 'bell'], ['hourglass', 'governor', 'scope', 'cuckoo']], ALLGIZMOS = GIZMOS.flat(), SPINS = { fan: 1.6, governor: 1.1, ...TURNS };
/* all of them, for shelves and streets, and those that are more than two high */
export const ODDITIES = [...ALLGIZMOS, ...ALLFRACTALS, ...ALLSPIRALS], TALL = [GIZMOS, FRACTALS, SPIRALS].flatMap(L => L[2]);
const KINDS = { gizmos: GIZMOS, fractals: FRACTALS, spirals: SPIRALS };
export const instead = (part, R, kind = 'gizmos') => { const L = KINDS[kind][STAND_IN[part]]; return L ? L[Math.floor(R() * L.length)] : part; };

const meld = (net, fn) => { const b = new Builder(); fn(b); const e = b.done(), n = net.v.length / 9, v = new Float32Array(net.v.length + e.v.length), ix = new Uint32Array(net.i.length + e.i.length); v.set(net.v); v.set(e.v, net.v.length); ix.set(net.i); ix.set(e.i.map(k => k + n), net.i.length); return { v, i: ix }; };
const C = (p, a, b, r0, r1) => cap(p, ...a, ...b, r0, r1 == null ? r0 : r1), mir = p => [Math.abs(p[0]), p[1], p[2]];
/* a small eye: bone, a gold ring and a pupil. d: where it looks */
const eye = (b, c, d, r) => { b.sphere(c, r, 8, 12, BONE(11)); const o = { c, Y: d, X: cross(Math.abs(d[1]) > .9 ? X : Y, d).map((v, _, a) => v / Math.hypot(...a)) }; b.lathe([[r * .72, r * .74], [r * .52, r * .92]], 12, M(12), o); b.lathe([[r * .54, r * .90], [r * .3, r * 1.02], [0, r * 1.08]], 12, K(13), o); };
const N3 = v => { const l = Math.hypot(...v); return v.map(x => x / l); };

export function critterParts() {
  const T = {};
  /* ── animals ── */
  T.beetle = meld(dress(surfaceNets(p0 => {
    const p = mir(p0); let d = ell(p, 0, .27, -.08, .25, .20, .33); d = Math.max(d, .13 - p[1]); d = sm(d, ell(p, 0, .24, .26, .17, .13, .13), .03); d = sm(d, ell(p, 0, .22, .39, .10, .08, .09), .03);
    d = sm(d, C(p, [0, .26, .44], [0, .42, .60], .032, .022), .03); d = Math.min(d, C(p, [0, .42, .60], [.07, .54, .60], .020, .008));
    for (const z of [-.22, 0, .22]) d = Math.min(d, C(p, [.16, .20, z * .8], [.36, .30, z * 1.15], .026, .022), C(p, [.36, .30, z * 1.15], [.45, .02, z * 1.3], .022, .012)); return d;
  }, [-.5, -.02, -.46], [.5, .58, .68], .024), p => Math.abs(p[0]) > .27 || p[1] < .13 ? M(1) : p[2] > .33 ? M(2) : p[2] > .14 ? O(3) : Math.abs(p[0]) < .014 && p[1] > .3 ? K(4) : O(5)), b => { for (const s of [1, -1]) eye(b, [s * .085, .25, .43], N3([s, .3, .8]), .035); });

  T.snail = meld(dress(surfaceNets(p0 => {
    const p = mir(p0); let d = ell([p[0], p[1], p[2]], 0, .05, -.06, .11, .075, .46); d = Math.max(d, .004 - p[1]); d = sm(d, C(p, [0, .08, .26], [0, .33, .42], .085, .065), .06); return sm(d, C(p, [.03, .36, .43], [.10, .60, .50], .020, .014), .02);
  }, [-.2, -.03, -.56], [.2, .66, .6], .024), p => p[1] < .055 && p[2] < .3 ? B(1) : O(2)), b => {
    const q = [], n = 80; for (let i = 0; i <= n; i++) { const t = i / n, a = -1.1 - t * TAU * 2.15, r = .27 * Math.pow(1 - t, .95) + .02; q.push([(t - .5) * .10 * (1 - t), .40 + Math.sin(a) * r, -.10 + Math.cos(a) * r]); }
    b.tube(q, t => .012 + .135 * Math.pow(1 - t, 1.1), 14, B(3), { tu: 2, caps: true, stretch: 1.3 }); for (const s of [1, -1]) eye(b, [s * .10, .615, .505], N3([s * .3, .2, 1]), .045); });

  T.spider = meld(dress(surfaceNets(p0 => {
    const p = mir(p0); let d = ell(p, 0, .40, -.24, .17, .16, .22); for (const z of [-.3, -.1, .1, .3]) d = Math.min(d, C(p, [.08, .34, z * .35], [.34, .60, z * .95], .022, .018), C(p, [.34, .60, z * .95], [.50, .02, z * 1.25], .018, .009), sph(p, .34, .60, z * .95, .028)); return d;
  }, [-.56, -.02, -.52], [.56, .68, .46], .024), p => p[2] < -.09 && Math.abs(p[0]) < .19 && p[1] > .22 ? O(1) : M(2)), b => { b.sphere([0, .40, .06], .175, 24, 32, zone(Z.IRIS, 3)); b.turn(u => [.06 * Math.cos(u * 1.57), .56 + u * .12], 5, 12, P(4), { c: [0, 0, -.26] }); });

  T.bird = meld(dress(surfaceNets(p0 => {
    const p = mir(p0); let d = ell(p, 0, .66, -.02, .165, .18, .24); d = sm(d, C(p, [0, .74, .12], [0, 1.0, .20], .070, .050), .06); d = sm(d, sph(p, 0, 1.05, .22, .085), .03); d = sm(d, C(p, [0, 1.04, .28], [0, .99, .46], .042, .030), .02); d = sm(d, C(p, [0, .99, .46], [0, .84, .58], .030, .008), .02);
    d = Math.min(d, C(p, [.08, .55, .03], [.10, .28, .045], .030, .018), C(p, [.10, .28, .045], [.10, .03, .035], .016, .014), C(p, [.10, .018, .035], [.13, .014, .15], .016, .010), C(p, [.10, .018, .035], [.05, .014, .14], .016, .010)); return d;
  }, [-.2, -.02, -.3], [.2, 1.17, .62], .023), p => p[1] < .5 ? M(1) : p[2] > .29 ? M(2) : p[1] > .84 ? B(3) : O(4)), b => {
    for (let i = -1; i <= 1; i++) { b.tube([[i * .05, .72, -.20], [i * .11, .82, -.36], [i * .17, .84, -.50]], t => .028 - .012 * t, 7, P(5 + i), { tu: 1 }); disc(b, [i * .18, .845, -.53], N3([0, 1, -.35]), .072, D(8)); }
    const o = { c: [0, 1.105, .20], Y: N3([0, 1, -.18]), X }; b.lathe([[.13, 0], [.13, .018], [.082, .02], [.076, .17], [.088, .18], [.088, .195], [0, .195]], 20, P(9), o); b.lathe([[.085, .022], [.084, .055]], 20, M(10), o); for (const s of [1, -1]) eye(b, [s * .066, 1.07, .25], N3([s, .1, .5]), .032); });

  T.fish = meld(dress(surfaceNets(p0 => {
    const p = mir(p0); let d = ell(p, 0, .58, .04, .125, .20, .33); d = sm(d, ell(p, 0, .58, -.26, .05, .08, .16), .10); d = sm(d, C(p, [0, .60, -.36], [0, .80, -.52], .030, .014), .05); d = sm(d, C(p, [0, .58, -.36], [0, .38, -.50], .030, .014), .05); d = sm(d, ell(p, 0, .80, -.02, .018, .11, .17), .03);
    d = Math.max(d, -ell(p, 0, .52, .38, .055, .026, .10)); d = Math.min(d, C(p, [.065, .44, .05], [.08, .24, .085], .045, .030), C(p, [.08, .24, .085], [.08, .05, .045], .028, .022), C(p, [.08, .030, .04], [.09, .026, .15], .030, .026)); return d;
  }, [-.17, -.01, -.6], [.17, .95, .42], .022), p => p[1] < .06 ? P(1) : p[1] < .40 && p[2] > -.05 ? B(2) : p[2] < -.33 || p[1] > .77 ? M(3) : p[2] > .2 ? O(4) : B(5)), b => { for (const s of [1, -1]) eye(b, [s * .088, .65, .23], N3([s, .15, .35]), .052); });

  T.cat = meld(dress(surfaceNets(p0 => {
    const p = mir(p0); let d = C(p, [0, .45, -.22], [0, .47, .15], .108, .100); d = sm(d, C(p, [0, .50, .16], [0, .62, .24], .07, .06), .05); d = sm(d, C(p, [0, .50, -.30], [0, .74, -.46], .030, .026), .04); d = sm(d, C(p, [0, .74, -.46], [0, .96, -.40], .026, .024), .02); d = sm(d, C(p, [0, .96, -.40], [0, .98, -.30], .024, .020), .02);
    for (const z of [.15, -.24]) d = sm(d, Math.min(C(p, [.065, .42, z], [.075, .05, z], .038, .024), C(p, [.075, .024, z], [.075, .022, z + .05], .026, .024)), .03);
    return Math.min(d, C(p, [.10, .80, .22], [.155, .97, .20], .055, .006));
  }, [-.21, -.01, -.52], [.21, 1.0, .34], .022), p => p[1] > .78 && p[2] > 0 ? P(1) : p[1] < .07 ? P(2) : p[2] < -.33 ? B(3) : O(4)), b => { b.sphere([0, .73, .25], .172, 28, 36, zone(Z.IRIS, 5)); b.tube(Array.from({ length: 24 }, (_, i) => [Math.cos(i / 24 * TAU) * .078, .575 + Math.sin(i / 24 * TAU) * .02, .20 + Math.sin(i / 24 * TAU) * .078]), .018, 7, M(6), { closed: true, tu: 1 }); });

  T.frog = meld(dress(surfaceNets(p0 => {
    const p = mir(p0); let d = ell(p, 0, .27, .0, .22, .17, .27); d = sm(d, sph(p, .115, .42, .13, .075), .05); d = sm(d, ell(p, .20, .16, -.15, .085, .13, .17), .04); d = Math.min(d, C(p, [.24, .035, -.20], [.31, .028, .08], .032, .024)); d = sm(d, C(p, [.14, .22, .15], [.19, .035, .23], .040, .026), .03); return Math.min(d, C(p, [.19, .026, .23], [.22, .022, .31], .026, .018));
  }, [-.38, -.01, -.36], [.38, .53, .36], .023), p => p[1] < .06 ? P(1) : p[2] > .12 && Math.abs(p[1] - .29) < .011 ? K(2) : p[1] < .28 && p[2] > .05 && Math.abs(p[0]) < .17 ? B(3) : O(4)), b => {
    for (const s of [1, -1]) eye(b, [s * .125, .45, .165], N3([s * .5, .25, 1]), .062); b.lathe([[.095, .42], [.105, .50], [.088, .50], [.082, .44]], 20, M(5), { c: [0, 0, -.03] }); for (let i = 0; i < 6; i++) { const r = ring(i / 6 * TAU); b.lathe([[.026, .49], [0, .58]], 6, M(5), { c: [r[0] * .095, 0, r[2] * .095 - .03] }); b.sphere([r[0] * .095, .585, r[2] * .095 - .03], .017, 5, 7, P(6 + i % 2)); } });

  /* ── under water only: they swim, so they do not stand on anything ── */
  T.jelly = make(b => {
    b.turn(u => [.43 * Math.cos(u * 1.57) ** .8, .58 + .42 * Math.sin(u * 1.57)], 14, 32, O(1), { tu: 10, tv: 3 }); b.turn(u => [.40 * Math.sin(u * 1.57), .92 - .33 * u * u], 8, 24, B(2), { tu: 10, tv: 2 }); b.lathe([[.40, .60], [.47, .55], [.45, .52], [.39, .57]], 32, M(3));
    for (let i = 0; i < 12; i++) { const d = ring(i / 12 * TAU); b.sphere(add(mul(d, .455), [0, .545, 0]), .032, 5, 8, P(4 + i % 2)); b.tube(Array.from({ length: 16 }, (_, k) => add(mul(d, .40 - .10 * k / 15), [0, .55 - k * (i % 3 ? .066 : .088), 0])), t => .014 * (1 - t * .7), 5, i % 2 ? M(3) : P(6), { tu: 1 }); }
    for (let i = 0; i < 4; i++) { const d = ring(i / 4 * TAU + .4), t = cross(Y, d); b.tube(Array.from({ length: 20 }, (_, k) => add(add(mul(d, .12 - .003 * k), mul(t, .045 * Math.sin(k * 1.3 + i))), [0, .80 - k * .062, 0])), u => .052 * (1 - u * .75), 7, B(7 + i % 2), { tu: 2 }); } });
  T.octo = meld(dress(surfaceNets(p0 => {
    const p = mir(p0); let d = ell(p, 0, .72, -.12, .27, .34, .30); d = sm(d, ell(p, 0, .36, .02, .22, .18, .22), .10); return sm(d, sph(p, .15, .50, .17, .085), .05);
  }, [-.4, .1, -.55], [.4, 1.15, .36], .028), p => p[1] > .52 ? O(1) : B(2)), b => { for (const s of [1, -1]) { b.sphere([s * .175, .52, .215], .088, 18, 24, zone(Z.IRIS, 3)); }
    for (let i = 0; i < 8; i++) { const a0 = (i + .5) / 8 * TAU; b.tube(Array.from({ length: 30 }, (_, k) => { const u = k / 29, a = a0 + .55 * u * u * (i & 1 ? 1 : -1), r = .10 + .98 * Math.sin(u * 1.75) / Math.sin(1.57); return [Math.cos(a) * r, .24 - .20 * Math.sin(Math.min(1, u * 1.6) * 1.57) + .30 * Math.max(0, u - .62) * 2.2, Math.sin(a) * r]; }), u => .088 * (1 - u) ** .85 + .010, 12, zone(Z.SCROLL, 4 + i % 2), { tu: 1, stretch: TAU, up: [0, 1, 0], caps: true }); } });
  T.minnow = make(b => { b.turn(u => [.19 * Math.sin(Math.min(1, u * 1.02) * Math.PI) ** .8 * (1 - u * .35), u * .98 - .40], 14, 14, O(1), { Y: [0, 0, -1], X: [0, 1, 0], c: [0, .3, 0], tu: 4, tv: 3 }); for (const s of [1, -1]) { b.quad([.006, .3, -.50], [.006, .3 + s * .24, -.82], [.006, .3 + s * .06, -.70], [.006, .3, -.62], P(2)); b.sphere([s * .115, .34, .19], .05, 6, 10, K(4)); } b.quad([0, .46, .05], [0, .60, -.18], [0, .44, -.30], [0, .42, -.1], P(2)); });

  /* ── gizmos ── */
  T.clock = make(b => { b.lathe([[1, 0], [1, .22], [1.08, .26], [1.08, .36], [.96, .42], [.90, .32], [.90, .32, D(1)], [.52, .32], [.52, .32, D(12)], [0, .32]], 36, M(2)); for (let i = 0; i < 12; i++) { const d = ring(i / 12 * TAU), t = cross(Y, d); b.box(add(mul(d, .77), [0, .34, 0]), mul(d, i % 3 ? .06 : .11), [0, .03, 0], mul(t, i % 3 ? .025 : .045), K(3), 0); }
    for (const [a, l, w] of [[.7, .42, .06], [2.6, .66, .042]]) { const d = ring(a), t = cross(Y, d); b.box(add(mul(d, l * .42), [0, .41, 0]), mul(d, l * .58), [0, .02, 0], mul(t, w), K(4), 0); } b.lathe([[.1, .34], [.1, .47], [0, .50]], 12, M(5)); for (const s of [1, -1]) b.sphere([s * .55, .30, -.98], .24, 10, 14, M(6)); });
  T.fan = make(b => { b.lathe([[1.04, 0], [1.04, .34], [.95, .36], [.95, .10], [.95, .10, K(1)], [0, .08]], 32, M(2)); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU, d = ring(a), t = cross(Y, d), q = (r, s, y) => add(add(mul(d, r), mul(t, s)), [0, y, 0]); for (const f of [1, -1]) { const L = [q(.16, -.10, .16), q(.86, -.10, .13), q(.80, .40, .30), q(.18, .16, .27)].map(v => add(v, [0, f * .008, 0])); if (f > 0) L.reverse(); b.quad(...L, i % 2 ? O(3) : O(4), [[0, 0], [2, 0], [2, 1], [0, 1]]); } } b.lathe([[.22, .08], [.22, .34], [.14, .42], [0, .44]], 16, P(5)); });
  T.telly = make(b => { for (const [x, z] of [[.6, .4], [-.6, .4], [.6, -.4], [-.6, -.4]]) b.lathe([[.06, 0], [.10, .22]], 8, M(1), { c: [x, 0, z] }); b.box([0, .66, 0], [.86, 0, 0], [0, .46, 0], [0, 0, .58], O(2), .07); b.box([-.16, .68, .60], [.56, 0, 0], [0, .36, 0], [0, 0, .03], M(3), .02);
    b.lathe([[.335, .6], [.335, .66], [.31, .67], [.31, .67, D(4)], [0, .69]], 28, M(5), { c: [-.16, .68, 0], Y: W, X }); for (const y of [.86, .66]) b.lathe([[.085, .58], [.085, .66], [0, .68]], 10, M(6), { c: [.62, y, 0], Y: W, X }); for (let i = 0; i < 3; i++) b.box([.62, .46 - i * .06, .60], [.12, 0, 0], [0, .015, 0], [0, 0, .015], K(7), 0);
    for (const s of [1, -1]) { b.tube([[0, 1.10, 0], [s * .42, 1.40, -.05]], .02, 6, M(8), { tu: 1 }); b.sphere([s * .42, 1.40, -.05], .05, 6, 8, P(9)); } b.lathe([[.16, 1.10], [.12, 1.17], [0, 1.19]], 12, M(8)); });
  T.teapot = make(b => { b.lathe([[.42, 0], [.42, .07], [.34, .09]], 24, M(1)); b.turn(u => { const a = u * Math.PI; return [.10 + .62 * Math.sin(a * .92 + .12), .08 + .78 * (1 - Math.cos(a)) / 2]; }, 14, 32, O(2), { tu: 6, tv: 3 }); b.lathe([[.34, .82], [.36, .88], [.28, .92]], 24, M(3)); b.turn(u => [.29 * Math.cos(u * 1.57), .90 + .16 * Math.sin(u * 1.57)], 6, 24, B(4), { tu: 6, tv: 1 }); b.sphere([0, 1.11, 0], .075, 8, 12, P(5));
    b.tube(Array.from({ length: 12 }, (_, i) => { const t = i / 11; return [.55 + t * .52, .34 + .52 * t * t + .10 * Math.sin(t * 6), 0]; }), t => .15 - .085 * t, 12, B(6), { tu: 2, caps: true }); b.tube(Array.from({ length: 16 }, (_, i) => { const a = i / 15 * Math.PI + Math.PI / 2; return [-.60 + Math.cos(a) * .36, .52 + Math.sin(a) * .27, 0]; }), .05, 8, M(7), { tu: 1 }); });
  T.gramophone = make(b => { b.box([0, .17, 0], [.66, 0, 0], [0, .17, 0], [0, 0, .66], O(1), .05); b.lathe([[.55, .34], [.55, .39], [.55, .39, D(2)], [0, .40]], 32, K(3)); b.tube([[-.45, .34, -.45], [-.47, .62, -.45], [-.36, .80, -.36], [-.18, .88, -.18]], .05, 8, M(4), { tu: 1 });
    const o = { c: [-.18, .88, -.18], Y: N3([.62, .42, .66]), X: N3([.66, 0, -.62]) }, q = u => .05 + .10 * u + .50 * Math.pow(u, 3.2); b.turn(u => [q(u), u * .72], 12, 28, O(5), { ...o, tu: 8, tv: 2 }); b.turn(u => [q(1 - u) - .012, (1 - u) * .72 + .004], 12, 28, B(6), { ...o, tu: 10, tv: 3 }); b.tube(Array.from({ length: 28 }, (_, i) => { const a = i / 28 * TAU, zz = cross(o.X, o.Y); return add(mad(o.c, o.Y, .72), add(mul(o.X, Math.cos(a) * .65), mul(zz, Math.sin(a) * .65))); }), .03, 6, M(7), { closed: true, tu: 1 }); b.tube([[.66, .2, .1], [.84, .2, .1], [.84, .05, .1]], .03, 6, M(4), { tu: 1 }); });
  T.bell = make(b => { for (const s of [1, -1]) b.box([s * .82, .62, 0], [.08, 0, 0], [0, .62, 0], [0, 0, .16], O(1), .03); b.box([0, 1.22, 0], [.96, 0, 0], [0, .08, 0], [0, 0, .2], M(2), .02); b.box([0, .05, 0], [1, 0, 0], [0, .05, 0], [0, 0, .42], P(3), .02); b.turn(u => [.60 - .40 * Math.pow(u, .55) + .10 * Math.pow(1 - u, 6), .30 + .72 * u], 14, 32, B(4), { tu: 10, tv: 3 }); b.turn(u => [.2 * Math.cos(u * 1.57), 1.02 + .1 * Math.sin(u * 1.57)], 4, 20, M(5)); b.lathe([[.04, .2], [.04, .6]], 8, M(5)); b.sphere([0, .24, 0], .12, 8, 12, P(6)); });
  T.hourglass = make(b => { for (const y of [0, 2.02]) b.lathe([[.84, y], [.84, y + .16], [.62, y + .20], [0, y + .20]], 24, y ? M(1) : M(2)); b.turn(u => { const v = Math.abs(u * 2 - 1); return [.10 + .52 * Math.sqrt(Math.max(0, v)) * (1 - .25 * Math.pow(v, 6)), .18 + u * 1.86]; }, 24, 24, B(3), { tu: 8, tv: 7 }); b.lathe([[.15, 1.05], [.19, 1.11], [.15, 1.17]], 16, M(4)); for (let i = 0; i < 4; i++) { const d = ring((i + .5) / 4 * TAU); b.lathe([[.05, .15], [.08, .6], [.05, 1.1], [.08, 1.6], [.05, 2.04]], 8, P(5), { c: mul(d, .72) }); } b.lathe([[.24, 2.22], [.1, 2.3], [0, 2.32]], 12, M(6)); });
  T.governor = make(b => { b.lathe([[.62, 0], [.62, .14], [.4, .18], [.28, .5], [.12, .55]], 24, O(1), { tu: 5, tv: 2 }); b.lathe([[.07, .5], [.07, 2.05]], 10, M(2)); b.sphere([0, 2.12, 0], .13, 10, 14, P(3)); b.lathe([[.17, .84], [.21, .90], [.21, 1.02], [.17, 1.08]], 16, M(4)); for (let i = 0; i < 3; i++) { const d = ring(i / 3 * TAU), e = add(mul(d, .72), [0, 1.36, 0]); b.tube([[0, 1.94, 0], e], .032, 6, M(5), { tu: 1 }); b.tube([[0, .98, 0], add(mul(d, .44), [0, 1.56, 0])], .026, 6, M(5), { tu: 1 }); b.sphere(e, .24, 14, 20, O(6 + i), { tu: 5, tv: 2.5 }); } });
  T.scope = make(b => { for (let i = 0; i < 3; i++) { const d = ring(i / 3 * TAU + .5); b.tube([add(mul(d, .70), [0, .03, 0]), [0, 1.18, 0]], .05, 7, M(1), { tu: 1 }); b.lathe([[.1, 0], [.1, .06], [0, .08]], 10, P(2), { c: mul(d, .70) }); } b.sphere([0, 1.22, 0], .16, 10, 14, M(3));
    const o = { c: [0, 1.42, 0], Y: N3([0, .55, 1]), X }; b.lathe([[.0, -.86], [.13, -.86], [.13, -.70], [.17, -.70], [.17, -.20], [.21, -.19], [.21, -.08], [.18, -.07]], 20, B(4), { ...o, tu: 5, tv: 5 }); b.lathe([[.21, -.08], [.24, .56]], 20, O(5), { ...o, tu: 5, tv: 3 }); b.lathe([[.24, .54], [.30, .58], [.30, .72], [.25, .74], [.24, .66], [.24, .66, D(6)], [0, .66]], 24, M(7), o); });
  T.cuckoo = make(b => { b.box([0, .95, 0], [.52, 0, 0], [0, .55, 0], [0, 0, .32], O(1), .04); for (const s of [1, -1]) { const u = N3([1, -s * .85 * -1, 0]); b.box([s * .36, 1.72, 0], mul([s * .72, -.69, 0], .60), mul([s * .69, .72, 0], .06), [0, 0, .44], B(2), .02); b.tube([[s * .24, .42, .1], [s * .24, .06 + (s > 0 ? .12 : 0), .1]], .015, 5, M(3), { tu: 1 }); b.sphere([s * .24, .10 + (s > 0 ? .10 : 0), .1], .10, 8, 12, P(4)); }
    b.box([0, 1.62, 0], [.30, 0, 0], [0, .20, 0], [0, 0, .28], P(5), .02); b.lathe([[.36, .32], [.36, .40], [.30, .42], [.30, .40], [.30, .40, D(6)], [0, .40]], 28, M(7), { c: [0, .88, 0], Y: W, X }); for (const [a, l] of [[.5, .16], [2.1, .23]]) b.box([Math.cos(a) * l * .5, .88 + Math.sin(a) * l * .5, .425], [Math.cos(a) * l * .5, Math.sin(a) * l * .5, 0], [-Math.sin(a) * .022, Math.cos(a) * .022, 0], [0, 0, .012], K(8), 0);
    b.lathe([[.15, .27], [.15, .35], [.12, .36], [.12, .33, K(9)], [0, .33]], 16, M(7), { c: [0, 1.60, 0], Y: W, X }); b.sphere([0, 1.60, .46], .075, 8, 12, P(10)); b.lathe([[.03, .52], [0, .62]], 6, M(7), { c: [0, 1.60, 0], Y: W, X }); });
  return T;
}
