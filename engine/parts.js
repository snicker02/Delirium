/* parts.js — the machine vocabulary. Every part stands on y = 0 and grows
   along +Y, so placing it on a surface is only a matter of pointing Y along the
   normal. Unit footprint: radius 1 (gears: pitch radius 1). */
import { Builder, Z, zone, BOXUV, surfaceNets, dress } from './build.js?v=2.10.0';
import { add, mul, mad, norm, sub, cross } from './vec.js?v=2.10.0';
import { fractalParts } from './fractals.js?v=2.10.0';
import { critterParts } from './critters.js?v=2.10.0';
import { skullRaw, cap, sm, ell, sph } from './host.js?v=2.10.0';

const TAU = Math.PI * 2, X = [1, 0, 0], Y = [0, 1, 0], W = [0, 0, 1];
const O = k => zone(Z.ORN, k), P = k => zone(Z.PLAIN, k), M = k => zone(Z.METAL, k), D = k => zone(Z.MEDAL, k), B = k => zone(Z.BAND, k), K = k => zone(Z.DARK, k);
const ring = a => [Math.cos(a), 0, Math.sin(a)];
const make = fn => { const b = new Builder(); fn(b); return b.done(); };
const bolts = (b, n, r, y, s, z) => { for (let i = 0; i < n; i++) { const c = mul(ring((i + .5) / n * TAU), r); b.lathe([[s, y], [s, y + s * .7], [s * .55, y + s * 1.15], [0, y + s * 1.15]], 6, z, { c }); } };
const domeProf = (r, h, y0) => u => [r * Math.cos(u * Math.PI / 2), y0 + h * Math.sin(u * Math.PI / 2)];

/* extrude a closed outline (in xz) from y0 to y1, with a central hole */
function gear(b, teeth, spokes, th) {
  const m = 2 / teeth, ro = 1 + m * .95, rr = 1 - m * 1.15, ri = rr * .80, N = teeth * 6, pts = [];
  const shape = [rr, rr, ro * .985, ro, ro * .985, rr];     // one tooth
  for (let i = 0; i < N; i++) { const k = i % 6, w = [0, .22, .34, .5, .66, .78][k]; pts.push(mul(ring((Math.floor(i / 6) + w) / teeth * TAU), shape[k])); }
  const y0 = 0, y1 = th, fz = B(1), sz = M(2);
  for (let i = 0; i < N; i++) {
    const a = pts[i], c = pts[(i + 1) % N], ia = mul(norm(a), ri), ic = mul(norm(c), ri), u0 = i / N * 12, u1 = (i + 1) / N * 12, mid = (p, y) => [p[0], y, p[2]];
    const ma = mul(norm(a), rr * .985), mc = mul(norm(c), rr * .985);
    b.quad(mid(ia, y1), mid(ic, y1), mid(mc, y1), mid(ma, y1), fz, [[u0, 0], [u1, 0], [u1, 1], [u0, 1]]);
    b.quad(mid(ma, y1), mid(mc, y1), mid(c, y1), mid(a, y1), sz, [[.5, .5], [.5, .5], [.5, .5], [.5, .5]]);
    b.quad(mid(ic, y0), mid(ia, y0), mid(a, y0), mid(c, y0), sz, [[.5, .5], [.5, .5], [.5, .5], [.5, .5]]);
    b.quad(mid(c, y0), mid(a, y0), mid(a, y1), mid(c, y1), sz, [[.5, .5], [.5, .5], [.5, .5], [.5, .5]]);
    b.quad(mid(ia, y0), mid(ic, y0), mid(ic, y1), mid(ia, y1), P(3), null);
  }
  for (let i = 0; i < spokes; i++) { const d = ring(i / spokes * TAU), t = cross(Y, d), c = mul(d, ri * .58); b.box([c[0], th * .5, c[2]], mul(d, ri * .47), mul(Y, th * .34), mul(t, .075 + .16 / spokes), O(4), .02); }
  b.lathe([[.27, -.02], [.27, th * 1.25], [.22, th * 1.5], [.22, th * 1.5, D(5)], [0, th * 1.5]], 24, P(6), { tu: 4 });
  b.lathe([[.29, th * 1.02], [.29, th * 1.3], [.27, th * 1.3]], 24, M(7));
  b.lathe([[.07, th * 1.5], [.07, th * 1.8], [0, th * 1.9]], 8, M(8));
}

function person(pose) {
  const c = (p, a, b, r0, r1) => cap(p, ...a, ...b, r0, r1);
  const J = {
    stand: { hip: .50, l: [[.055, .50, 0], [.07, .27, .015], [.075, .03, -.01]], r: [[-.055, .50, 0], [-.065, .27, .02], [-.075, .03, .01]], la: [[.115, .80, 0], [.172, .64, 0], [.176, .485, .012]], ra: [[-.115, .80, 0], [-.172, .64, 0], [-.176, .485, .012]], lean: 0 },
    walk: { l: [[.05, .50, 0], [.055, .30, .11], [.06, .04, .07]], r: [[-.05, .50, 0], [-.055, .28, -.03], [-.06, .09, -.19]], la: [[.11, .80, .02], [.16, .65, -.09], [.15, .52, -.04]], ra: [[-.11, .80, .02], [-.15, .66, .10], [-.13, .60, .22]], lean: .03 },
    climb: { l: [[.05, .50, 0], [.09, .42, .17], [.08, .20, .15]], r: [[-.05, .50, 0], [-.07, .27, .05], [-.07, .04, .02]], la: [[.11, .80, .02], [.17, .92, .10], [.12, 1.07, .16]], ra: [[-.11, .80, .02], [-.17, .72, .11], [-.13, .86, .20]], lean: .05 },
    sit: { l: [[.05, .10, 0], [.07, .13, .20], [.07, -.10, .21]], r: [[-.05, .10, 0], [-.08, .13, .20], [-.08, -.09, .24]], la: [[.11, .40, .02], [.16, .25, .06], [.09, .16, .15]], ra: [[-.11, .40, .02], [-.17, .24, -.05], [-.16, .08, -.10]], lean: .03, drop: .40 },
    point: { l: [[.055, .50, 0], [.08, .27, .02], [.09, .03, 0]], r: [[-.055, .50, 0], [-.07, .27, -.01], [-.08, .03, -.03]], la: [[.115, .80, 0], [.22, .90, .10], [.30, 1.00, .20]], ra: [[-.115, .80, 0], [-.18, .66, -.03], [-.09, .56, .04]], lean: 0 }
  }[pose], dr = J.drop || 0, L = J.lean;
  const f = p => {
    let d = ell(p, 0, .69 - dr, L * .5, .105, .17, .068);
    d = sm(d, ell(p, 0, .52 - dr, 0, .088, .075, .068), .05);
    d = sm(d, c(p, [0, .82 - dr, L], [0, .90 - dr, L * 1.3], .034), .03);
    for (const [q, r0, r1, r2] of [[J.l, .056, .042, .026], [J.r, .056, .042, .026], [J.la, .034, .028, .021], [J.ra, .034, .028, .021]]) d = sm(d, Math.min(c(p, q[0], q[1], r0, r1), c(p, q[1], q[2], r1, r2)), .025);
    for (const q of [J.l, J.r]) d = sm(d, c(p, q[2], [q[2][0], q[2][1] - .012, q[2][2] + .06], .021), .02);
    return Math.min(d, ell(p, 0, .955 - dr, L * 1.6 + .008, .052, .068, .060));
  };
  const zf = p => { const y = p[1] + dr; return y > .885 && Math.abs(p[0]) < .07 ? P(1) : y > .80 && Math.abs(p[0]) > .125 ? P(1) : y > .545 ? P(2) : P(3); };
  const m = dress(surfaceNets(f, [-.36, -.16, -.32], [.36, 1.14, .36], .021), zf);
  /* a belt over the line where shirt meets trousers */
  const b = new Builder(); b.tube(Array.from({ length: 20 }, (_, i) => [Math.cos(i / 20 * TAU) * .092, .548 - dr, Math.sin(i / 20 * TAU) * .071 + L * .2]), .015, 6, M(4), { closed: true, tu: 1 });
  const e = b.done(), n = m.v.length / 9, v = new Float32Array(m.v.length + e.v.length), ix = new Uint32Array(m.i.length + e.i.length);
  v.set(m.v); v.set(e.v, m.v.length); ix.set(m.i); ix.set(e.i.map(k => k + n), m.i.length); return { v, i: ix };
}

export function buildParts() {
  const T = {};
  T.gear12 = make(b => gear(b, 12, 3, .30)); T.gear20 = make(b => gear(b, 20, 5, .20)); T.gear32 = make(b => gear(b, 32, 6, .15));
  T.cube = make(b => b.box([0, 0, 0], X, Y, W, O(1), .05));             // axes scaled at placement
  T.rod = make(b => b.lathe([[1, -1], [1, 1]], 10, P(1), { tu: 2 }));
  T.rodm = make(b => b.lathe([[1, -1], [1, 1]], 10, M(1), { tu: 2 }));
  T.ball = make(b => b.sphere([0, 0, 0], 1, 20, 32, O(1), { tu: 6, tv: 3 }));
  T.eyeball = make(b => b.sphere([0, 0, 0], 1, 64, 72, zone(Z.IRIS, 1)));
  T.rivet = make(b => { b.lathe([[1, 0], [1, .15]], 10, M(1)); b.turn(domeProf(.85, .6, .15), 4, 10, M(1)); });
  T.pearl = make(b => { b.lathe([[1, 0], [1, .25]], 12, M(1)); b.sphere([0, .85, 0], .8, 8, 12, P(2)); });

  /* housings */
  T.housing = make(b => {
    b.box([0, .06, 0], [1.08, 0, 0], [0, .08, 0], [0, 0, 1.08], M(1), .03);
    b.box([0, .58, 0], [.95, 0, 0], [0, .48, 0], [0, 0, .95], O(2), .05);
    b.box([0, 1.10, 0], [1.02, 0, 0], [0, .06, 0], [0, 0, 1.02], P(3), .03);
    b.lathe([[.72, 1.16], [.72, 1.24], [.66, 1.27], [.62, 1.22], [.62, 1.22, D(4)], [0, 1.22]], 32, M(5));
    for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) b.lathe([[.09, 1.15], [.09, 1.21], [.05, 1.25], [0, 1.25]], 6, M(6), { c: [x * .85, 0, z * .85] });
    for (let i = 0; i < 4; i++) { const d = ring(i / 4 * TAU), t = cross(Y, d); b.lathe([[.30, 0], [.30, .08], [.25, .10], [.25, .10, D(7 + i)], [0, .10]], 20, M(5), { c: [d[0] * .93, .58, d[2] * .93], X: t, Y: d }); }
  });
  T.block = make(b => {     // a stepped, carved block
    b.box([0, .35, 0], [1, 0, 0], [0, .36, 0], [0, 0, 1], O(1), .05);
    b.box([.12, .92, -.1], [.74, 0, 0], [0, .24, 0], [0, 0, .74], O(2), .05);
    b.box([-.2, 1.32, .15], [.42, 0, 0], [0, .2, 0], [0, 0, .42], O(3), .04);
    b.lathe([[.22, 1.5], [.22, 1.7], [.3, 1.72], [.3, 1.8], [0, 1.8]], 16, M(4), { c: [-.2, 0, .15] });
    for (let i = -2; i <= 2; i++) b.box([i * .34, .35, 1.01], [.11, 0, 0], [0, .22, 0], [0, 0, .04], P(5), .02);
  });
  T.turret = make(b => {    // a small tower: windows give it scale
    b.lathe([[1.05, 0], [1.05, .14], [.86, .2], [.80, 1.5], [.98, 1.62], [.98, 1.78], [.84, 1.8]], 24, O(1), { tu: 6, tv: 1.2 });
    b.lathe([[1.04, 1.62], [1.04, 1.74]], 24, M(2));
    b.lathe([[.62, 1.78], [.60, 2.35], [.76, 2.42], [.76, 2.52], [.6, 2.54]], 20, O(3), { tu: 4, tv: 1.5 });
    b.turn(u => [.68 * Math.cos(u * 1.5) * (1 + .22 * Math.sin(u * 3.1)), 2.52 + .85 * u], 10, 24, B(4), { tu: 6, tv: 2 });
    b.sphere([0, 3.45, 0], .11, 8, 10, M(5)); b.lathe([[.05, 3.3], [.02, 3.95], [0, 3.96]], 6, M(5));
    for (let i = 0; i < 6; i++) { const d = ring(i / 6 * TAU), t = cross(Y, d); b.box(add(mul(d, .81), [0, .95, 0]), mul(t, .11), [0, .26, 0], mul(d, .05), K(6), 0); b.lathe([[.11, 0], [.11, .05], [0, .05]], 12, K(6), { c: add(mul(d, .81), [0, 1.2, 0]), X: t, Y: d }); b.box(add(mul(d, .84), [0, .64, 0]), mul(t, .17), [0, .04, 0], mul(d, .08), M(7), 0); }
    for (let i = 0; i < 5; i++) { const d = ring((i + .5) / 5 * TAU), t = cross(Y, d); b.box(add(mul(d, .6), [0, 2.08, 0]), mul(t, .08), [0, .15, 0], mul(d, .04), K(6), 0); }
  });
  T.drum = make(b => {
    b.lathe([[1.1, 0], [1.1, .12], [.92, .14], [.92, .30]], 32, M(1)); bolts(b, 10, 1.0, .12, .055, M(2));
    b.lathe([[.88, .28], [.88, 1.0]], 32, O(3), { tu: 6, tv: 1.4 });
    for (const y of [.30, .62, .98]) b.lathe([[.96, y], [.96, y + .07], [.88, y + .08]], 32, M(4));
    b.turn(domeProf(.88, .42, 1.05), 8, 32, B(5), { tu: 8, tv: 2 }); b.lathe([[.2, 1.42], [.2, 1.55], [.12, 1.6], [.12, 1.75], [0, 1.78]], 12, M(6));
  });
  T.dome = make(b => { b.lathe([[1.12, 0], [1.12, .1], [.95, .12]], 32, M(1)); bolts(b, 12, 1.03, .1, .045, P(2)); b.turn(domeProf(.94, .72, .1), 10, 32, O(3), { tu: 6, tv: 2 }); b.lathe([[.16, .80], [.16, .9], [0, .96]], 12, M(4)); });
  T.gauge = make(b => { b.lathe([[1, 0], [1, .34], [1.12, .36], [1.12, .50], [.98, .56], [.92, .46], [.92, .46, D(2)], [0, .46]], 32, M(1)); bolts(b, 8, 1.02, .53, .035, P(3)); b.box([.22, .52, .18], [.42, 0, .34], [0, .015, 0], [-.03, 0, .04], K(4), 0); b.lathe([[.09, .46], [.09, .58], [0, .6]], 10, M(5)); });
  T.medal = make(b => { b.lathe([[1, 0], [1, .12], [.93, .18], [.86, .12], [.86, .12, D(1)], [0, .12]], 36, M(2)); for (let i = 0; i < 16; i++) b.sphere(add(mul(ring(i / 16 * TAU), .93), [0, .17, 0]), .06, 5, 6, P(3)); });
  T.sun = make(b => {      // sunburst boss
    for (let i = 0; i < 20; i++) { const d = ring(i / 20 * TAU), t = cross(Y, d), L = i % 2 ? .98 : 1.3, w = .10; const a = mad(mul(d, .5), t, w), c = mad(mul(d, .5), t, -w), e = mul(d, L), h = [d[0] * .6, .20, d[2] * .6]; const z = i % 2 ? M(1) : P(2), f = [[.5, .5], [.5, .5], [.5, .5], [.5, .5]]; b.quad(a, h, e, e, z, f); b.quad(h, c, e, e, z, f); }
    b.lathe([[.62, 0], [.62, .24], [.55, .28], [.50, .24], [.50, .24, D(3)], [0, .24]], 28, M(4)); b.turn(domeProf(.2, .16, .24), 5, 14, P(5));
  });
  T.port = make(b => {     // a round opening: rayed collar, then ring within ring going down
    for (let i = 0; i < 24; i++) { const a = i / 24 * TAU, d = ring(a), t = cross(Y, d), f = [[.5, .5], [.5, .5], [.5, .5], [.5, .5]], c = mul(d, .92), e = mad(mul(d, 1.32), Y, .03), h = mad(mul(d, .98), Y, .17), z = i % 2 ? M(1) : P(2); b.quad(mad(c, t, .125), h, e, e, z, f); b.quad(h, mad(c, t, -.125), e, e, z, f); }
    b.lathe([[1, 0], [1, .20], [.95, .32], [.86, .36]], 36, M(3)); b.lathe([[.86, .36], [.73, .33]], 36, B(4), { tu: 16, tv: 7 }); b.lathe([[.73, .33], [.71, .26, P(5)], [.61, .25, P(5)], [.60, .20, K(6)], [.56, .20, B(7)], [.44, .18, M(8)], [.42, .13, K(6)], [.38, .13, O(9)], [.25, .11, M(8)], [.23, .06, K(6)], [0, .05]], 36, K(6), { tu: 12, tv: 8 });
    for (let i = 0; i < 18; i++) b.sphere(add(mul(ring(i / 18 * TAU), .905), [0, .36, 0]), .042, 5, 7, P(10)); b.sphere([0, .09, 0], .10, 8, 12, P(11));
  });
  T.wheel = make(b => {
    b.lathe([[.22, 0], [.22, .1], [.09, .12], [.09, .75], [.16, .77], [.16, .92], [0, .95]], 12, M(1));
    b.tube(Array.from({ length: 36 }, (_, i) => add(mul(ring(i / 36 * TAU), .95), [0, .84, 0])), .085, 8, B(2), { closed: true, tu: 1 });
    for (let i = 0; i < 6; i++) { const d = ring(i / 6 * TAU); b.tube([[0, .84, 0], add(mul(d, .92), [0, .84, 0])], .05, 6, P(3)); }
  });
  T.flange = make(b => { b.lathe([[1, 0], [1, .2], [.7, .22]], 24, M(1)); bolts(b, 8, .84, .2, .075, P(2)); b.lathe([[.62, .2], [.62, .9]], 20, O(3), { tu: 4 }); b.lathe([[.82, .9], [.82, 1.12], [.5, 1.12], [.5, .95, K(4)], [0, .95]], 24, M(5)); });
  T.column = make(b => {
    b.lathe([[1.1, 0], [1.1, .22], [.92, .3], [.98, .42], [.8, .5]], 24, M(1));
    b.lathe([[.68, .5], [.62, 3.3]], 24, O(2), { tu: 4, tv: 1 });
    for (const y of [1.2, 2.3]) b.lathe([[.78, y], [.82, y + .1], [.78, y + .2], [.6, y + .2]], 24, P(3));
    b.lathe([[.62, 3.3], [.75, 3.38], [.72, 3.48], [1.08, 3.78], [1.08, 3.96], [0, 3.96]], 24, M(4));
  });
  T.piston = make(b => { b.lathe([[.9, 0], [.9, .16], [.62, .18], [.62, 1.5], [.74, 1.52], [.74, 1.72], [.3, 1.74]], 20, O(1), { tu: 4 }); b.lathe([[.26, 1.7], [.26, 2.7]], 14, M(2)); b.lathe([[.42, 2.6], [.42, 2.86], [0, 2.92]], 14, P(3)); for (const y of [.5, .9, 1.3]) b.lathe([[.70, y], [.70, y + .1], [.6, y + .1]], 20, M(4)); });
  T.spring = make(b => { b.lathe([[.9, 0], [.9, .15], [0, .15]], 20, M(1)); const q = []; for (let i = 0; i <= 96; i++) { const a = i / 16 * TAU; q.push([Math.cos(a) * .62, .2 + i / 96 * 1.7, Math.sin(a) * .62]); } b.tube(q, .11, 7, P(2)); b.lathe([[.9, 1.9], [.9, 2.05], [.2, 2.1], [.2, 2.5], [0, 2.55]], 20, M(3)); });
  T.finial = make(b => { b.lathe([[.7, 0], [.7, .12], [.3, .2], [.2, .9], [.42, 1.0], [.2, 1.1], [.14, 1.7]], 14, M(1)); b.sphere([0, 2.05, 0], .42, 12, 18, O(2), { tu: 4, tv: 2 }); b.lathe([[.1, 2.42], [.16, 2.55], [.03, 3.3], [0, 3.3]], 8, M(3)); });
  T.horn = make(b => {      // an ammonite scroll standing on its edge
    b.box([0, .06, 0], [.62, 0, 0], [0, .07, 0], [0, 0, .34], M(1), .03); const q = [], n = 90; for (let i = 0; i <= n; i++) { const t = i / n, a = -1.4 + t * TAU * 2.1, r = .86 * Math.pow(1 - t, 1.0) + .07; q.push([Math.cos(a) * r, 1.0 + Math.sin(a) * r, 0]); }
    b.tube(q, t => .03 + .24 * Math.pow(1 - t, 1.15), 14, B(2), { tu: 2, caps: true, stretch: 1.4 });
  });
  T.link = make(b => b.tube(Array.from({ length: 16 }, (_, i) => { const a = i / 16 * TAU, c = Math.cos(a), s = Math.sin(a); return [s * .48, c * .5 + Math.sign(c) * .42, 0]; }), .17, 6, M(1), { closed: true, tu: 1 }));
  T.skull = dress(surfaceNets(p => skullRaw(p), [-.9, -1.1, -1.25], [.9, 1.5, 1.0], .062), () => zone(Z.BONE, 1));
  T.lantern = make(b => { b.lathe([[0, -2.0], [.5, -1.9], [.6, -1.75]], 12, M(1)); b.lathe([[.5, -1.75], [.62, -1.1], [.5, -.6]], 12, O(2), { tu: 4 }); b.lathe([[.66, -.6], [.6, -.45], [.2, -.2], [.12, 0], [0, 0]], 12, M(3)); });
  T.stand = person('stand'); T.walk = person('walk'); T.climb = person('climb'); T.sit = person('sit'); T.point = person('point');
  Object.assign(T, critterParts(), fractalParts());
  return T;
}
export const PEOPLE = ['stand', 'walk', 'climb', 'sit', 'point'];
