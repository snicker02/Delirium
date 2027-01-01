/* host.js — the form everything grows on.
   Library forms are distance functions; imported meshes are triangles. Both end
   up as the same two things: a triangle mesh to draw, and a FIELD, a grid of
   signed distances that parts query. The field is also what makes growth
   accrete: every placed part is stamped into it, so the next part finds the
   surface of the machinery, not only the surface of the host. */
import { surfaceNets, dress, zone, Z } from './build.js?v=2.63.3';
import { sub, dot, cross, norm, mad, len, clamp } from './vec.js?v=2.63.3';

/* ── distance functions ── */
const H = Math.hypot, abs = Math.abs, max = Math.max, min = Math.min;
const sm = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * .25; };   // smooth union
const sx = (a, b, k) => -sm(-a, b, k);                                                                   // smooth subtract b from a
const sph = (p, x, y, z, r) => H(p[0] - x, p[1] - y, p[2] - z) - r;
const ell = (p, x, y, z, a, b, c) => {
  const X = p[0] - x, Y = p[1] - y, W = p[2] - z, k0 = H(X / a, Y / b, W / c), k1 = H(X / (a * a), Y / (b * b), W / (c * c));
  return k1 < 1e-9 ? -min(a, b, c) : k0 * (k0 - 1) / k1;
};
const cap = (p, x0, y0, z0, x1, y1, z1, r0, r1) => {
  const bx = x1 - x0, by = y1 - y0, bz = z1 - z0, ax = p[0] - x0, ay = p[1] - y0, az = p[2] - z0;
  const t = clamp((ax * bx + ay * by + az * bz) / (bx * bx + by * by + bz * bz), 0, 1);
  return H(ax - bx * t, ay - by * t, az - bz * t) - (r1 == null ? r0 : r0 + (r1 - r0) * t);
};
const rbox = (p, x, y, z, a, b, c, r) => {
  const X = abs(p[0] - x) - a + r, Y = abs(p[1] - y) - b + r, W = abs(p[2] - z) - c + r;
  return H(max(X, 0), max(Y, 0), max(W, 0)) + min(max(X, Y, W), 0) - r;
};
/* mirrored in x, so a face needs describing only once */
const mir = p => [abs(p[0]), p[1], p[2]];

/* lids: a shell round the eyeball with an almond cut through it */
function lids(p, cx, cy, cz, r, wide, high, thick) {
  const X = p[0] - cx, Y = p[1] - cy, W = p[2] - cz, d = H(X, Y, W);
  const R = (wide * wide + high * high) / (2 * high), o = R - high;
  const alm = max(H(X, Y + o) - R, H(X, Y - o) - R);
  return max(max(d - r - thick, r * .97 - d), W > 0 ? -alm : -1);
}

function head(p0) {
  const p = mir(p0);
  let d = ell(p, 0, .85, -.12, .70, .72, .86);
  d = sm(d, ell(p, 0, .35, .12, .56, .80, .60), .22);
  d = sm(d, ell(p, 0, -.10, .20, .43, .40, .42), .2);
  d = sm(d, sph(p, 0, -.36, .52, .15), .16);
  d = sm(d, sph(p, .37, .25, .43, .17), .16);
  d = sm(d, cap(p, 0, .70, .66, .40, .72, .50, .085, .06), .13);
  d = sx(d, sph(p, .27, .50, .84, .20), .12);
  d = sm(d, lids(p, .27, .50, .50, .165, .165, .078, .035), .025);
  d = sm(d, cap(p, 0, .60, .68, 0, .19, .90, .055, .095), .10);
  d = sm(d, sph(p, .085, .16, .79, .068), .05);
  d = sx(d, sph(p, .05, .105, .85, .028), .03);
  d = sm(d, cap(p, 0, -.055, .765, .17, -.09, .66, .048, .018), .035);
  d = sm(d, cap(p, 0, -.145, .755, .15, -.105, .66, .055, .018), .035);
  d = sx(d, cap(p, 0, -.10, .83, .19, -.10, .70, .012), .03);
  d = sm(d, ell(p, .70, .42, -.08, .075, .21, .13), .05);
  d = sx(d, ell(p, .78, .43, -.05, .05, .13, .075), .04);
  d = sm(d, cap(p, 0, -.15, -.16, 0, -1.0, -.24, .37, .40), .16);
  d = sm(d, cap(p, 0, -1.30, -.22, .80, -1.34, -.22, .36, .33), .25);
  return max(d, -1.5 - p[1]);
}

function skullRaw(p0) {
  const p = mir(p0);
  let d = ell(p, 0, .62, -.18, .78, .76, .95);
  d = sm(d, ell(p, 0, .10, .36, .50, .60, .42), .2);
  d = sx(d, ell(p, .92, .22, .42, .24, .42, .40), .15);
  d = sm(d, cap(p, 0, .42, .72, .46, .40, .52, .075, .07), .1);
  d = sm(d, cap(p, .34, -.06, .66, .66, .02, .10, .085, .06), .07);
  d = sx(d, ell(p, .285, .19, .76, .205, .195, .56), .06);
  d = sx(d, cap(p, .02, .06, .76, .075, -.13, .74, .05, .085), .04);
  d = sm(d, rbox(p, 0, -.32, .50, .27, .15, .24, .12), .08);
  /* teeth on an arc */
  const a = Math.atan2(p[0], p[2] - .40), n = .165, k = clamp(Math.floor(a / n) + .5, .5, 6.5) * n;
  const tx = Math.sin(k) * .315, tz = .42 + Math.cos(k) * .345;
  d = sm(d, cap(p, tx, -.40, tz, tx * .97, -.545, tz * .99, .042, .036), .012);
  let j = cap(p, .60, .0, .02, .53, -.62, .12, .10, .12);
  j = sm(j, cap(p, .53, -.62, .12, .17, -.86, .60, .12, .13), .06);
  j = sm(j, cap(p, .17, -.86, .60, 0, -.86, .64, .13), .06);
  j = sm(j, cap(p, tx * .96, -.70, tz * .985, tx * .94, -.585, tz * .98, .044, .036), .015);
  return min(d, j);
}
const skull = p => { const s = 1.27; return s * skullRaw([p[0] / s, (p[1] + .27) / s, p[2] / s]); };

function eye(p0) {
  const p = p0, f = .30;
  let d = ell(p, 0, .08, -.12, 1.16, 1.62, .74);
  d = sm(d, ell(p, 0, .08, .0, 1.0, 1.35, .60), .3);
  d = sx(d, ell(p, 0, .20, .86, .86, .50, .42), .22);
  let b = min(cap(p, -.86, .62, .22, -.35, .90, .50, .10, .16), cap(p, -.35, .90, .50, .40, .94, .50, .16, .15));
  d = sm(d, sm(b, cap(p, .40, .94, .50, .95, .60, .16, .15, .08), .08), .14);
  d = sm(d, lids(p, 0, .15, f - .08, .64, .66, .335, .085), .05);
  let g = min(cap(p, -.62, -.18, .46, -.25, -.42, .60, .04, .06), cap(p, -.25, -.42, .60, .28, -.42, .60, .06));
  d = sm(d, min(g, cap(p, .28, -.42, .60, .66, -.14, .46, .06, .04)), .09);
  g = min(cap(p, -.5, -.50, .42, 0, -.66, .54, .03, .05), cap(p, 0, -.66, .54, .5, -.50, .42, .05, .03));
  d = sm(d, g, .1);
  return max(d, -1.5 - p[1]);
}

function torso(p0) {
  const p = mir(p0);
  let d = ell(p, 0, .52, -.02, .80, .78, .50);
  d = sm(d, ell(p, 0, -.35, 0, .55, .75, .38), .25);
  d = sm(d, ell(p, 0, -1.02, -.02, .68, .46, .46), .25);
  d = sm(d, ell(p, .34, .62, .30, .33, .25, .20), .12);
  d = sm(d, sph(p, .86, .92, -.02, .29), .2);
  d = sm(d, cap(p, .90, .90, -.02, 1.16, .42, .02, .25, .21), .1);
  d = sm(d, cap(p, 0, 1.0, -.06, 0, 1.55, .02, .30, .22), .16);
  d = sm(d, cap(p, .10, 1.10, .30, .62, 1.16, .10, .045, .05), .09);
  d = sm(d, cap(p, .33, -1.1, 0, .38, -1.62, .02, .36, .33), .12);
  for (let i = 0; i < 3; i++) d = sm(d, ell(p, .14, .10 - i * .26, .33 - i * .01, .13, .115, .09), .06);
  d = sx(d, cap(p, 0, .75, .58, 0, -.7, .48, .035), .08);
  return max(max(d, -1.5 - p[1]), p[1] - 1.5);
}
/* a snail's spiral lying in the xy plane: round section, shrinking by a constant
   ratio, its middle pushed towards the viewer. Only the few nearest turns matter. */
function whorl(p, cx, cy, cz, R, a0, dir, turns, thick, lift) {
  const x = p[0] - cx, y = p[1] - cy, z = p[2] - cz, rho = H(x, y), b = .158, end = turns * Math.PI * 2; let f = dir * (Math.atan2(y, x) - a0) % (Math.PI * 2); if (f < 0) f += Math.PI * 2;
  let d = 9; const pt = q => { const r = R * Math.exp(-b * q), a = a0 + dir * q; return H(x - r * Math.cos(a), y - r * Math.sin(a), z - lift * (1 - r / R)) - thick * r; };
  for (; f < end; f += Math.PI * 2) { const r = R * Math.exp(-b * f); d = min(d, H((rho - r) * .988, z - lift * (1 - r / R)) - thick * r); }
  return min(d, pt(0), pt(end));
}
const WHORLS = [[-.28, .42, -.10, .86, -1.05, 1, 2.1, .37, .42], [.62, -.66, -.05, .60, 1.75, 1, 1.9, .40, .34], [.86, .72, -.22, .40, 3.5, -1, 1.7, .40, .26], [-.72, -.88, .02, .42, .75, -1, 1.7, .40, .28]];
function scroll(p) {
  let d = whorl(p, ...WHORLS[0]); for (let i = 1; i < 4; i++) d = sm(d, whorl(p, ...WHORLS[i]), .14);
  d = sm(d, ell(p, 0, -.25, -.48, .95, 1.25, .34), .22);
  /* round openings that go right in */
  for (const [x, y, z, r] of [[.36, .06, .30, .15], [-1.0, -.30, .15, .13], [.30, 1.24, .15, .12], [.05, -1.12, .30, .13]]) { d = sm(d, H(H(p[0] - x, p[1] - y) - r, (p[2] - z)) - .055, .07); d = max(d, -cap(p, x, y, z - .55, x, y, z + .5, r - .02)); }
  return max(d, -1.5 - p[1]);
}
/* ── forms that are not round ── */
/* a tower of square storeys, each turned a little on the one below */
function tower(p) {
  let d = 9; const W = [.98, .80, .64, .50, .37, .25], T = [.72, .68, .64, .58, .52, .42]; let y = -1.5;
  for (let i = 0; i < 6; i++) {
    const a = i * .20, c = Math.cos(a), s = Math.sin(a), x = c * p[0] + s * p[2], z = c * p[2] - s * p[0], w = W[i], h = T[i], m = y + h / 2;
    if (abs(p[1] - m) < h + .4) {
      let e = rbox([x, p[1], z], 0, m, 0, w, h / 2, w, .02); const X = abs(x), Z = abs(z), u = min(X, Z), v = max(X, Z), n = i < 4 ? 2 : 1, q = n === 2 ? abs(u - w * .42) : u, r = n === 2 ? w * .22 : w * .42;   // arcades on all four sides
      e = max(e, -max(max(H(q, max(p[1] - (m - h * .02), 0)) - r, (m - h * .34) - p[1]), w * .72 - v));
      d = min(d, min(e, rbox([x, p[1], z], 0, y + h - .035, 0, w + .055, .035, w + .055, .012)));
    } else d = min(d, rbox([x, p[1], z], 0, m, 0, w, h / 2, w, .02)); y += h;
  }
  return max(min(d, cap(p, 0, 2.0, 0, 0, 2.32, 0, .17, .03)), -1.5 - p[1]);
}
/* two piers and a bridge, with a smaller gate standing crosswise on top */
function gate1(x, y, z, W, T, D, y0, top) {
  const e = rbox([x, y, z], 0, (y0 + top) / 2, 0, W, (top - y0) / 2, D, .03), r = W - T, spring = top - r - T * .75;
  const d = max(e, -max(H(x, max(y - spring, 0)) - r, -9)); return min(min(d, rbox([abs(x), y, z], W - T / 2, spring, 0, T / 2 + .06, .045, D + .06, .015)), rbox([x, y, z], 0, top, 0, W + .08, .05, D + .08, .015));
}
const gateway = p => max(min(gate1(p[0], p[1], p[2], 1.25, .50, .46, -1.5, .92), gate1(p[2], p[1], p[0], .62, .20, .36, .92, 1.95)), -1.5 - p[1]);
/* a cube in a cube, corner tied to corner */
const frame3 = (x, y, z, b, e) => { x = abs(x) - b; y = abs(y) - b; z = abs(z) - b; const u = abs(x + e) - e, v = abs(y + e) - e, w = abs(z + e) - e, f = (a, c, d) => H(max(a, 0), max(c, 0), max(d, 0)) + min(max(a, c, d), 0); return min(f(x, v, w), f(u, y, w), f(u, v, z)); };
function tesseract(p) {
  const x = p[0], y = p[1] + .22, z = p[2], X = abs(x), Y = abs(y), W = abs(z);
  return max(min(frame3(x, y, z, 1.24, .135) - .01, frame3(x, y, z, .55, .10) - .01, cap([X, Y, W], .47, .47, .47, 1.08, 1.08, 1.08, .075, .095)), -1.5 - p[1]);
}
/* a triangle of one square beam that makes a quarter turn along every side */
const TRI = [[-1.42, -1.13], [1.42, -1.13], [0, 1.33]];
function triangle(p) {
  let best = 9, sg = 1, at = 0; for (let i = 0; i < 3; i++) { const a = TRI[i], b = TRI[(i + 1) % 3], ex = b[0] - a[0], ey = b[1] - a[1], wx = p[0] - a[0], wy = p[1] - a[1], t = clamp((wx * ex + wy * ey) / (ex * ex + ey * ey), 0, 1), q = H(wx - ex * t, wy - ey * t); if (q < best) { best = q; at = t; } if (ex * wy - ey * wx < 0) sg = 0; }
  const n = sg ? -best : best, k = clamp((at - .12) / .76, 0, 1), a = k * k * (3 - 2 * k) * Math.PI / 2, c = Math.cos(a), s = Math.sin(a), u = abs(c * n + s * p[2]) - .25, v = abs(c * p[2] - s * n) - .25;
  return max((H(max(u, 0), max(v, 0)) + min(max(u, v), 0) - .015) * .85, -1.5 - p[1]);
}
const KN = 260, KP = new Float32Array(KN * 3); for (let i = 0; i < KN; i++) { const t = i / KN * Math.PI * 2; KP[i * 3] = .47 * (Math.sin(t) + 2 * Math.sin(2 * t)); KP[i * 3 + 1] = .47 * (Math.cos(t) - 2 * Math.cos(2 * t)) + .10; KP[i * 3 + 2] = -.50 * Math.sin(3 * t); }
function knot(p) { let m = 99; for (let i = 0; i < KN * 3; i += 3) { const x = p[0] - KP[i], y = p[1] - KP[i + 1], z = p[2] - KP[i + 2], q = x * x + y * y + z * z; if (q < m) m = q; } return max(Math.sqrt(m) - .27, -1.5 - p[1]); }
/* an open hand with an eye in the palm */
const FINGER = [[-.42, .30, -.60, .82, -.66, 1.22, .135, .105], [-.14, .38, -.20, 1.05, -.21, 1.55, .145, .11], [.14, .36, .22, .98, .25, 1.44, .14, .105], [.41, .24, .60, .70, .70, 1.08, .12, .09]];
function hand(p) {
  let d = cap(p, 0, -1.7, -.06, 0, -.70, -.02, .40, .33); d = sm(d, rbox(p, 0, -.16, 0, .56, .58, .23, .20), .22);
  for (const [a, b, c, e, f, g, r, r2] of FINGER) { let q = cap(p, a, b, 0, c, e, .04, r, r * .95); q = sm(q, cap(p, c, e, .04, f, g, .20, r * .95, r2), .05); d = sm(d, q, .07); }
  let t = cap(p, -.42, -.46, .06, -.98, -.08, .20, .19, .155); t = sm(t, cap(p, -.98, -.08, .20, -1.14, .36, .32, .15, .11), .06); d = sm(d, t, .16);
  d = sm(d, lids(p, 0, -.12, .13, .225, .25, .125, .045), .05); d = sm(d, cap(p, 0, -1.30, -.06, 0, -1.42, -.06, .47, .47), .04);
  return max(d, -1.5 - p[1]);
}
const orb = p => sph(p, 0, .02, 0, 1.22);

/* bare: where the host stays visible. eyes: [x, y, z, radius, lookx, looky] */
/* an ape: a heavy brow, a long muzzle, a crest and big round ears */
function ape(p0) {
  const p = mir(p0), [x, y, z] = p; let d = ell(p, 0, .52, -.16, .74, .78, .80);
  d = sm(d, ell(p, 0, 1.12, -.30, .36, .42, .56), .30); d = sm(d, ell(p, 0, -.12, .06, .74, .62, .66), .28);
  d = sm(d, cap(p, 0, .60, .58, .50, .50, .42, .17, .14), .12); d = sx(d, ell(p, .27, .36, .74, .21, .17, .26), .10);
  d = sm(d, ell(p, 0, -.14, .56, .50, .42, .44), .20); d = sm(d, cap(p, 0, .34, .66, 0, .10, .84, .12, .15), .10); d = sm(d, ell(p, .12, .06, .90, .115, .085, .10), .05); d = sx(d, sph(p, .10, .03, 1.00, .056), .03);
  d = sm(d, cap(p, .06, -.235, .98, .36, -.30, .74, .075, .06), .06); d = sx(d, cap(p, 0, -.335, 1.04, .44, -.37, .72, .034, .022), .02); d = sm(d, cap(p, .06, -.43, .94, .32, -.44, .74, .080, .06), .06); d = sm(d, ell(p, 0, -.62, .52, .34, .20, .32), .16);
  d = min(d, lids(p, .27, .35, .575, .13, .95, .60, .030)); d = sm(d, cap(p, .48, .16, .42, .40, -.10, .62, .16, .12), .16);
  d = sm(d, ell(p, .84, .42, -.08, .12, .27, .22), .05); d = sx(d, ell(p, .93, .42, -.02, .09, .18, .14), .05);
  d = sm(d, cap(p, 0, -.55, -.14, .1, -1.1, -.18, .56, .66), .26); d = sm(d, cap(p, .2, -1.32, -.1, .92, -1.36, -.1, .34, .24), .26); return max(d, -1.5 - p0[1]);
}
/* a mask with wings: a calm face, a crown of plumes and two great wings */
function mask(p0) {
  const p = mir(p0), [x, y, z] = p; let d = sx(ell(p, 0, .10, 0, .72, .98, .50), ell(p, 0, .06, -.36, .64, .92, .50), .06);
  d = sm(d, cap(p, .10, .34, .44, .46, .40, .30, .075, .05), .07); d = sx(d, ell(p, .27, .16, .52, .20, .115, .30), .05); d = min(d, max(ell(p, .27, .16, .30, .22, .15, .17), -ell(p, .27, .16, .44, .155, .075, .14)));
  d = sm(d, cap(p, 0, .32, .46, 0, -.10, .62, .055, .095), .07); d = sm(d, ell(p, .085, -.14, .58, .07, .055, .07), .04); d = sm(d, ell(p, .38, -.12, .34, .17, .16, .14), .10); d = sm(d, cap(p, .02, -.36, .50, .17, -.35, .43, .055, .03), .04); d = sx(d, cap(p, 0, -.405, .55, .18, -.385, .47, .016, .010), .012); d = sm(d, cap(p, 0, -.465, .485, .11, -.45, .44, .055, .035), .04); d = sm(d, ell(p, 0, -.72, .34, .17, .14, .13), .08);
  for (let i = 0; i < 6; i++) { const a = 1.18 - i * .30, L = [1.36, 1.44, 1.36, 1.16, .90, .66][i], bx = .58 - .02 * i, by = .42 - i * .17, ex = bx + Math.cos(a) * L, ey = by + Math.sin(a) * L, mx = bx + Math.cos(a - .22) * L * .55, my = by + Math.sin(a - .22) * L * .55, zb = -.02 - i * .045; const q = [x, y, (z - zb) * 1.0]; let f = sm(cap(q, bx, by, 0, mx, my, .05, .085, .135), cap(q, mx, my, .05, ex, ey, -.10, .135, .035), .05); d = sm(d, f, .045); }
  for (let i = 0; i < 4; i++) { const a = i * .24, L = .56 - .07 * i; d = sm(d, cap(p, Math.sin(a) * .74, .98 * Math.cos(a) * .92 + .02, -.02, Math.sin(a) * (.80 + L), .18 + Math.cos(a) * (.78 + L), -.06 + .10 * (i % 2), .11, .045), .05); }
  d = sm(d, ell(p, 0, .72, .37, .13, .16, .08), .04); d = sm(d, cap(p, 0, -.70, -.02, 0, -1.4, -.04, .16, .20), .12); d = min(d, max(H(x, z + .04) - .56 + (y + 1.5) * .8, abs(y + 1.30) - .24)); return max(d, -1.5 - p0[1]);
}
/* a dragon's head on its neck, looking to the side and forward: horns, a frill, teeth */
const DRA = Math.PI * .20;
function dragon(p0) {
  const q0 = tuck2(p0, -DRA), p = mir(q0), [x, y, z] = p; let d = ell(p, 0, .58, -.18, .50, .46, .56); d = sm(d, ell(p, 0, .46, .42, .36, .26, .50), .16); d = sm(d, ell(p, 0, .40, .90, .29, .215, .30), .14);
  d = sm(d, cap(p, .22, .80, .10, .34, .84, -.26, .11, .13), .10); d = sx(d, ell(p, .40, .66, .22, .13, .11, .16), .06); d = min(d, lids(p, .33, .655, .15, .125, .55, 1.0, .026)); d = sm(d, ell(p, .15, .55, 1.08, .085, .075, .10), .05); d = sx(d, sph(p, .17, .57, 1.17, .042), .025);
  /* the mouth: open, the lower jaw hangs */
  d = sx(d, max(cap(p, 0, .235, 1.4, 0, .06, .20, .13, .06), x - .5), .04); let j = sm(cap(p, .20, .10, .02, .13, -.17, .80, .115, .085), ell(p, 0, -.17, .80, .20, .085, .22), .09); j = sm(j, cap(p, 0, -.05, .1, 0, -.19, .7, .13, .10), .08); d = sm(d, j, .07);
  for (let i = 0; i < 5; i++) { const t = i / 4, zz = .56 + t * .54, xx = .235 - .10 * t * t; d = min(d, cap(p, xx, .28, zz, xx - .01, .28 - (i === 4 ? .20 : .12), zz + .01, .036, .006)); if (i < 4) d = min(d, cap(p, .165 - .06 * t * t, -.14, .50 + t * .42, .16 - .06 * t * t, .0 - (i === 3 ? -.06 : 0), .51 + t * .42, .030, .005)); }
  /* horns, swept back, and the frill */
  let h = cap(p, .24, .90, -.28, .42, 1.24, -.58, .125, .095); h = sm(h, cap(p, .42, 1.24, -.58, .58, 1.46, -1.02, .095, .055), .05); h = sm(h, cap(p, .58, 1.46, -1.02, .64, 1.84, -1.22, .055, .012), .04); d = sm(d, h, .05); d = sm(d, cap(p, .10, .66, 1.0, .12, .84, .92, .05, .012), .04);
  for (let i = 0; i < 4; i++) { const a = .9 - i * .62, zz = -.30 - i * .02; d = sm(d, cap(p, .36, .46 - i * .06, zz, .46 + Math.cos(a) * .52, .42 + Math.sin(a) * .52, zz - .34, .085, .018), .06); d = sm(d, cap(p, .36, .32 - i * .08, zz, .40 + Math.cos(a - .3) * .34, .38 + Math.sin(a - .3) * .34, zz - .22, .075, .05), .09); }
  /* the neck: an S, thick at the foot */
  let n = cap(p, 0, .46, -.42, 0, -.06, -.62, .36, .39); n = sm(n, cap(p, 0, -.06, -.62, 0, -.72, -.30, .39, .52), .20); n = sm(n, cap(p, 0, -.72, -.30, 0, -1.5, -.06, .52, .78), .24); d = sm(d, n, .16); for (const [yy, zz, l] of [[.98, -.52, .26], [.52, -.96, .28], [.0, -1.10, .26], [-.5, -1.0, .24], [-1.0, -.92, .2]]) d = sm(d, cap(q0, 0, yy, zz + .10, 0, yy + l * .55, zz - l, .075, .012), .05); return max(d, -1.5 - p0[1]);
}
const tuck2 = (p, a) => { const c = Math.cos(a), s = Math.sin(a); return [c * p[0] + s * p[2], p[1], c * p[2] - s * p[0]]; };
/* a tower that winds upward like a shell: a ramp goes round it five times, with arches along the way */
function helter(p) {
  const r = H(p[0], p[2]), a = Math.atan2(p[0], p[2]) / (Math.PI * 2), y = p[1] + 1.5, tall = 3.0, k = clamp(y / tall, 0, 1), core = mix2(1.02, .13, Math.pow(k, .82)), pitch = .62; let d = max((r - core * .86) * .93, y - tall);
  const u = y / pitch - a, f = u - Math.floor(u), yy = (Math.floor(u) + a) * pitch, w = mix2(1.18, .24, Math.pow(clamp((yy) / tall, 0, 1), .82)), lip = f * pitch;
  d = sm(d, max((r - w) * .8, max((lip - .13) * .9, y - tall)), .035); d = min(d, max(max(abs(r - w + .035) - .03, (lip - .21) * .9), y - tall + .05)); const n = Math.max(5, Math.round(core * 13)), q = ((a * n % 1) + 1) % 1 - .5, side = q / n * Math.PI * 2 * r; d = max(d, -max(max(H(side, max(0, lip - .36)) - .066 * (.35 + core), .20 - lip), max(core * .62 - r, y - tall * .86)));
  d = sm(d, sph(p, 0, 1.58, 0, .19), .05); d = sm(d, cap(p, 0, 1.6, 0, 0, 2.05, 0, .06, .012), .04); return max(d, -1.5 - p[1]);
}
const mix2 = (a, b, t) => a + (b - a) * t;
/* a bottle: a round belly, shoulders, a neck with a lip, a ball for a stopper, and two bands that wind up it */
function bottle(p) {
  const r = H(p[0], p[2]), y = p[1], k = clamp((y - .22) / .78, 0, 1), w = mix2(y < -1.2 ? .80 - .09 * ((-1.2 - y) / .3) ** 2 : .80, .275, k * k * (3 - 2 * k)); let d = max((r - w) * (k > 0 && k < 1 ? .72 : .97), y - 1.50);
  if (y < 1.35 && y > -1.5) { const c = Math.max(0, Math.cos(Math.atan2(p[0], p[2]) * 2 - y * 3.4)); d -= .055 * c ** 5 * mix2(1, .5, k); }
  d = min(d, max(abs(r - .33) - .055, abs(y - 1.36) - .075) - .012); d = min(d, max(r - .37, abs(y - .99) - .035)); d = sm(d, sph(p, 0, 1.76, 0, .27), .04); return max(d, -1.5 - y);
}
/* a great shell with a whirlpool in it: arms that wind in toward an eye */
function swirl(p) {
  const x = p[0], y = p[1] - .22, z = p[2], R = H(x / 1.20, y / 1.28), a = Math.atan2(y, x), out = ell(p, 0, .22, -.10, 1.46, 1.54, .66), bowl = ell(p, 0, .22, 1.02, 1.24, 1.32, 1.06);
  const c = .5 + .5 * Math.cos(5 * a - 7.5 * Math.log(max(R, .05))), arm = .17 * c * Math.sqrt(c) * clamp((R - .16) / .22, 0, 1) * clamp((1.08 - R) / .16, 0, 1); let d = max(out, -(bowl + arm) * .74);
  d = min(d, lids(p, 0, .22, .10, .235, .30, .285, .045)); d = sm(d, cap(p, 0, -1.02, -.14, 0, -1.9, -.10, .42, .78), .28); return max(d, -1.5 - p[1]);
}

export const HOSTS = {
  eye:   { label: 'Eye',   f: eye,   lo: [-1.35, -1.6, -1.05], hi: [1.35, 1.9, 1.15], cell: .026, bare: [[0, .14, .62, .92]], eyes: [[0, .15, .22, .63, .06, .02]], floor: -1.5 },
  head:  { label: 'Head',  f: head,  lo: [-1.3, -1.6, -1.15], hi: [1.3, 1.75, 1.15], cell: .026, bare: [[0, .27, .72, .64]], eyes: [[.27, .50, .50, .16, 0, 0], [-.27, .50, .50, .16, 0, 0]], floor: -1.5 },
  skull: { label: 'Skull', f: skull, lo: [-1.15, -1.62, -1.55], hi: [1.15, 1.6, 1.2], cell: .028, bare: [[0, -.35, .85, .90]], eyes: [], floor: -1.5 },
  torso: { label: 'Torso', f: torso, lo: [-1.5, -1.6, -.75], hi: [1.5, 1.6, .75], cell: .028, bare: [[0, .42, .42, .86]], eyes: [], floor: -1.5 },
  scroll: { label: 'Scroll', f: scroll, whorls: WHORLS, lo: [-1.6, -1.6, -1.05], hi: [1.6, 1.7, 1.05], cell: .028, bare: [[-.25, .35, .45, .95], [.55, -.62, .45, .60]], eyes: [], floor: -1.5 },
  orb:   { label: 'Orb',   f: orb,   lo: [-1.35, -1.3, -1.35], hi: [1.35, 1.35, 1.35], cell: .034, bare: [[0, .1, 1.2, .55]], eyes: [], floor: -1.5 },
  /* sides: the base and the wheel behind take the same outline. calm: no great hoop round it, so its corners show */
  tower: { label: 'Tower', f: p => .87 * tower([p[0] / .87, (p[1] + 1.5) / .87 - 1.5, p[2] / .87]), lo: [-1.35, -1.6, -1.35], hi: [1.35, 1.95, 1.35], cell: .027, bare: [[.1, -.62, .85, .50], [.1, .50, .45, .40]], eyes: [], floor: -1.5, top: 1.4, sides: 4, calm: 1 },
  gateway: { label: 'Gateway', f: p => .87 * gateway([p[0] / .87, (p[1] + 1.5) / .87 - 1.5, p[2] / .87]), lo: [-1.3, -1.6, -.75], hi: [1.3, 1.72, .75], cell: .026, bare: [[0, -.55, .2, .66], [0, .72, .45, .32]], eyes: [], floor: -1.5, top: 1.2, sides: 4, calm: 1 },
  tesseract: { label: 'Tesseract', f: tesseract, lo: [-1.45, -1.6, -1.45], hi: [1.45, 1.2, 1.45], cell: .028, bare: [[0, -.15, .9, .78]], eyes: [], floor: -1.5, top: 1.0, sides: 4, calm: 1 },
  triangle: { label: 'Triangle', f: triangle, lo: [-2.05, -1.6, -.5], hi: [2.05, 2.0, .5], cell: .026, bare: [[0, -.30, .1, .74], [.80, .1, .25, .40], [-.1, 1.15, .25, .30]], eyes: [], floor: -1.5, top: 1.2, sides: 3, calm: 1 },
  knot: { label: 'Knot', f: knot, lo: [-1.75, -1.6, -.95], hi: [1.75, 1.95, .95], cell: .030, bare: [[0, .1, .3, .62]], eyes: [], floor: -1.5, top: 1.3, sides: 6, calm: 1 },
  hand: { label: 'Hand', f: hand, lo: [-1.45, -1.6, -.75], hi: [1.05, 1.8, .75], cell: .026, bare: [[0, -.12, .3, .52], [-.18, 1.0, .1, .62]], eyes: [[0, -.12, .13, .215, 0, .05]], floor: -1.5, top: .75, sides: 6, calm: 1 },
  ape: { label: 'Ape', f: ape, lo: [-1.35, -1.6, -1.1], hi: [1.35, 1.7, 1.2], cell: .027, bare: [[0, .18, .72, .62]], eyes: [[.27, .35, .575, .13, 0, 0], [-.27, .35, .575, .13, 0, 0]], floor: -1.5 },
  mask: { label: 'Winged mask', f: mask, lo: [-1.75, -1.6, -.75], hi: [1.75, 1.95, .8], cell: .026, bare: [[0, .02, .45, .66], [1.15, .80, -.05, .46], [-1.15, .80, -.05, .46]], eyes: [[.27, .16, .335, .125, 0, 0], [-.27, .16, .335, .125, 0, 0]], floor: -1.5, top: 1.1, calm: 1 },
  dragon: { label: 'Dragon', f: dragon, lo: [-1.5, -1.6, -1.6], hi: [1.65, 2.0, 1.45], cell: .027, bare: [[.42, .44, .62, .74], [.0, 1.35, -.6, .42], [-.75, 1.05, -.5, .40]], eyes: [[.352, .655, -.073, .12, 1.0, .1], [-.182, .655, .315, .12, -.2, .1]], floor: -1.5 },
  helter: { label: 'Winding tower', f: helter, lo: [-1.3, -1.6, -1.3], hi: [1.3, 2.15, 1.3], cell: .027, bare: [[0, -.75, .95, .48], [0, .10, .8, .42], [0, .85, .6, .34]], eyes: [], floor: -1.5, top: 1.2, sides: 8, calm: 1 },
  /* late: came after the first links were sent. Forms that turn into each other, and the zoom from eye to eye, pass these by unless one begins with them */
  bottle: { label: 'Bottle', f: bottle, lo: [-1.15, -1.6, -1.15], hi: [1.15, 2.1, 1.15], cell: .027, bare: [[0, -.52, .70, .56], [0, 1.30, 0, .84]], eyes: [], floor: -1.5, top: .5, sides: 0, calm: 1, slim: 1, late: 1 },
  swirl: { label: 'Whirlpool', f: swirl, lo: [-1.55, -1.6, -.95], hi: [1.55, 1.85, .85], cell: .026, bare: [[0, .22, .45, 1.08]], eyes: [[0, .22, .10, .225, 0, .02]], floor: -1.5, slim: 1, whirl: 1, late: 1 }
};
export const formsFrom = (id, ok = () => true) => Object.keys(HOSTS).filter(k => ok(HOSTS[k]) && (!HOSTS[k].late || HOSTS[id] && HOSTS[id].late));
/* only in the city: taller, plainer houses that fill the streets between the landmarks */
const tuck = (p, a) => { const c = Math.cos(a), s = Math.sin(a); return [c * p[0] + s * p[2], p[1], c * p[2] - s * p[0]]; };
const holes = (p, n, r, y0, pitch, w, h, rows) => { const a = Math.atan2(p[0], p[2]), k = Math.PI * 2 / n, q = ((a + k / 2) % k + k) % k - k / 2, R = H(p[0], p[2]), u = Math.sin(q) * R, j = clamp(Math.round((p[1] - y0) / pitch), 0, rows - 1), v = p[1] - y0 - j * pitch; return max(max(H(u, max(v, 0)) - w, -h - v), r - R); };
function spire(p) {
  let d = 9; for (const [y0, y1, w0, w1, t] of [[-1.5, -.1, 1.05, .92, 0], [-.1, 1.1, .78, .68, .39], [1.1, 1.95, .54, .44, 0], [1.95, 2.75, .34, .05, .39]]) { const q = tuck(p, t), k = clamp((p[1] - y0) / (y1 - y0), 0, 1), w = w0 + (w1 - w0) * k, X = abs(q[0]), W = abs(q[2]), o = max(max(X, W), (X + W) * .7071); d = min(d, max((o - w) * .92, max(y0 - p[1], p[1] - y1))); if (p[1] < 2) d = min(d, max((o - w0 - .07) * .92, abs(p[1] - y0 - .05) - .05)); }
  return max(max(d, -holes(p, 8, .60, -.85, 9, .15, .35, 1)), -holes(tuck(p, .39), 8, .42, .62, 9, .11, .34, 1));
}
function domed(p) {
  const r = H(p[0], p[2]); let d = max(r - 1.22, abs(p[1] + .82) - .68); d = min(d, max(r - 1.34, abs(p[1] + .16) - .06)); d = min(d, max(sph(p, 0, -.12, 0, 1.12), -.12 - p[1])); d = min(d, max(r - .34, abs(p[1] - 1.18) - .28)); d = min(d, max(sph(p, 0, 1.42, 0, .36), 1.42 - p[1])); d = min(d, cap(p, 0, 1.7, 0, 0, 2.25, 0, .07, .015));
  const a = Math.atan2(p[0], p[2]), k = Math.PI / 6, q = ((a % k) + k) % k - k / 2; d = min(d, max(H(r * Math.sin(q), r * Math.cos(q) - 1.26) - .075, abs(p[1] + .85) - .65)); return max(d, -holes(p, 12, .95, -.75, 9, .13, .55, 1));
}
function terraces(p) {
  let d = 9; for (const [x, z, w, y1] of [[-.42, -.42, .72, 1.55], [.55, -.40, .58, .75], [-.45, .58, .56, .25], [.55, .55, .58, -.35]]) { d = min(d, rbox(p, x, (y1 - 1.5) / 2, z, w, (y1 + 1.5) / 2, w, .02)); d = min(d, rbox(p, x, y1, z, w + .06, .05, w + .06, .012)); }
  const f = (u, v, w) => max(max(H(((u + .02) / .38 - Math.round((u + .02) / .38)) * .38, max(((v + 1.12) / .62 - Math.round((v + 1.12) / .62)) * .62, 0)) - .10, -(((v + 1.12) / .62 - Math.round((v + 1.12) / .62)) * .62) - .22), w);
  return max(d, -max(min(f(p[0], p[1], abs(abs(p[2]) - 1.14) - .13), f(p[2], p[1], abs(abs(p[0]) - 1.14) - .13)), p[1] - 1.3));
}
export const HOUSES = {
  spire: { label: 'Spire', f: spire, lo: [-1.25, -1.6, -1.25], hi: [1.25, 2.85, 1.25], cell: .030, bare: [[0, .3, .8, .5]], eyes: [], floor: -1.5, top: 1.7, sides: 4, calm: 1 },
  domed: { label: 'Dome', f: domed, lo: [-1.45, -1.6, -1.45], hi: [1.45, 2.4, 1.45], cell: .032, bare: [[0, .4, .9, .6]], eyes: [], floor: -1.5, top: .9, sides: 4, calm: 1 },
  terraces: { label: 'Terraces', f: terraces, lo: [-1.3, -1.6, -1.3], hi: [1.3, 1.75, 1.3], cell: .032, bare: [[0, -.3, 1, .5]], eyes: [], floor: -1.5, top: 1.2, sides: 4, calm: 1 }
};
export { skullRaw, cap, sm, ell, sph };

/* how far out a regular outline reaches at an angle, as a share of the round one. One side faces the viewer */
export const outline = (sides, a) => { if (!sides) return 1; const w = Math.PI * 2 / sides, d = ((a + w / 2) % w + w) % w - w / 2; return (sides === 3 ? .60 : sides === 4 ? .81 : .92) / Math.cos(d); };

/* ── the field ── */
const FC = 0.05, FLO = [-2.7, -1.85, -2.7], FN = [109, 97, 109];
export class Field {
  constructor() { this.d = new Float32Array(FN[0] * FN[1] * FN[2]).fill(9); this.n = FN; this.lo = FLO; this.c = FC; }
  at(x, y, z) { return x + FN[0] * (y + FN[1] * z); }
  copy() { const f = new Field(); f.d.set(this.d); return f; }
  fill(f) {  // exact near the surface, interpolated far away
    const S = 4, [nx, ny, nz] = FN, C = [Math.ceil((nx - 1) / S) + 1, Math.ceil((ny - 1) / S) + 1, Math.ceil((nz - 1) / S) + 1];
    const co = new Float32Array(C[0] * C[1] * C[2]), ci = (x, y, z) => x + C[0] * (y + C[1] * z);
    for (let z = 0; z < C[2]; z++) for (let y = 0; y < C[1]; y++) for (let x = 0; x < C[0]; x++) co[ci(x, y, z)] = f([FLO[0] + x * S * FC, FLO[1] + y * S * FC, FLO[2] + z * S * FC]);
    for (let z = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
      const X = Math.min(C[0] - 2, x >> 2), Y = Math.min(C[1] - 2, y >> 2), W = Math.min(C[2] - 2, z >> 2), u = x / S - X, v = y / S - Y, w = z / S - W;
      let s = 0, m = 9;
      for (let k = 0; k < 8; k++) { const q = co[ci(X + (k & 1), Y + (k >> 1 & 1), W + (k >> 2))]; m = min(m, abs(q)); s += q * (k & 1 ? u : 1 - u) * (k & 2 ? v : 1 - v) * (k & 4 ? w : 1 - w); }
      this.d[this.at(x, y, z)] = m > .4 ? s : f([FLO[0] + x * FC, FLO[1] + y * FC, FLO[2] + z * FC]);
    }
    return this;
  }
  sd(p) {
    let e = 0; const g = [0, 0, 0], t = [0, 0, 0];
    for (let i = 0; i < 3; i++) { let q = (p[i] - FLO[i]) / FC; const m = FN[i] - 1.001; if (q < 0) { e += q * q; q = 0; } else if (q > m) { e += (q - m) * (q - m); q = m; } g[i] = Math.floor(q); t[i] = q - g[i]; }
    const o = this.at(g[0], g[1], g[2]), X = 1, Y = FN[0], W = FN[0] * FN[1], d = this.d, [u, v, w] = t;
    const a = d[o] + (d[o + X] - d[o]) * u, b = d[o + Y] + (d[o + X + Y] - d[o + Y]) * u;
    const c = d[o + W] + (d[o + X + W] - d[o + W]) * u, h = d[o + Y + W] + (d[o + X + Y + W] - d[o + Y + W]) * u;
    const r = a + (b - a) * v, s = c + (h - c) * v;
    return r + (s - r) * w + Math.sqrt(e) * FC;
  }
  grad(p, e) {
    e = e || FC * 1.2;
    return norm([this.sd([p[0] + e, p[1], p[2]]) - this.sd([p[0] - e, p[1], p[2]]), this.sd([p[0], p[1] + e, p[2]]) - this.sd([p[0], p[1] - e, p[2]]), this.sd([p[0], p[1], p[2] + e]) - this.sd([p[0], p[1], p[2] - e])]);
  }
  /* first hit along a ray, or null. level > 0 stops short of the surface */
  march(p, d, far, level) {
    let t = 0; level = level || 0;
    for (let i = 0; i < 90; i++) { const s = this.sd(mad(p, d, t)) - level; if (s < .004) return t; t += Math.max(.008, s * .85); if (t > far) return null; }
    return t;
  }
  /* slide a point onto the surface at height h above it */
  settle(p, h) { for (let i = 0; i < 4; i++) p = mad(p, this.grad(p), -(this.sd(p) - h) * .9); return p; }
  stampFn(lo, hi, f) {
    const a = [], b = []; for (let i = 0; i < 3; i++) { a[i] = max(0, Math.floor((lo[i] - FLO[i]) / FC) - 5); b[i] = min(FN[i] - 1, Math.ceil((hi[i] - FLO[i]) / FC) + 5); }
    for (let z = a[2]; z <= b[2]; z++) for (let y = a[1]; y <= b[1]; y++) for (let x = a[0]; x <= b[0]; x++) {
      const k = this.at(x, y, z), d = f([FLO[0] + x * FC, FLO[1] + y * FC, FLO[2] + z * FC]); if (d < this.d[k]) this.d[k] = d;
    }
  }
  /* oriented box: centre, unit axes, half sizes */
  stampBox(c, X, Y, W, h) {
    const e = [0, 1, 2].map(i => abs(X[i]) * h[0] + abs(Y[i]) * h[1] + abs(W[i]) * h[2]);
    this.stampFn(sub(c, e), [c[0] + e[0], c[1] + e[1], c[2] + e[2]], p => {
      const q = sub(p, c), a = abs(dot(q, X)) - h[0], b = abs(dot(q, Y)) - h[1], g = abs(dot(q, W)) - h[2];
      return H(max(a, 0), max(b, 0), max(g, 0)) + min(max(a, b, g), 0);
    });
  }
  stampCap(a, b, r) {
    this.stampFn([0, 1, 2].map(i => min(a[i], b[i]) - r), [0, 1, 2].map(i => max(a[i], b[i]) + r), p => cap(p, ...a, ...b, r));
  }
}

/* area-weighted sampling of a triangle mesh */
export function sampler(pos, idx) {
  const n = idx.length / 3, cum = new Float32Array(n); let s = 0;
  const P = i => [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]];
  for (let t = 0; t < n; t++) { const a = P(idx[t * 3]), b = P(idx[t * 3 + 1]), c = P(idx[t * 3 + 2]); s += len(cross(sub(b, a), sub(c, a))) / 2; cum[t] = s; }
  return {
    area: s, sample(R) {
      const x = R() * s; let lo = 0, hi = n - 1; while (lo < hi) { const m = (lo + hi) >> 1; cum[m] < x ? lo = m + 1 : hi = m; }
      let u = R(), v = R(); if (u + v > 1) { u = 1 - u; v = 1 - v; }
      const a = P(idx[lo * 3]), b = P(idx[lo * 3 + 1]), c = P(idx[lo * 3 + 2]);
      return [0, 1, 2].map(i => a[i] + (b[i] - a[i]) * u + (c[i] - a[i]) * v);
    }
  };
}

/* how open each vertex is to the air, kept in the unused uv: 1 on a brow, 0 deep in a socket */
export function hollows(m, F) {
  for (let i = 0; i < m.v.length; i += 9) {
    const p = [m.v[i], m.v[i + 1], m.v[i + 2]], n = [m.v[i + 3], m.v[i + 4], m.v[i + 5]];
    m.v[i + 7] = clamp(Math.min((F.sd(mad(p, n, .12)) / .12 + F.sd(mad(p, n, .30)) / .30) / 2, .1 + F.sd(mad(p, n, .45)) / .40), 0, 1);
  }
  return m;
}
/* a body stands on its plinth with a flat underside, at just the height of the plinth's top. From inside, which a cut or a wall one flies
   through lays open, both would fight for every pixel: so the underside, with corners of its own, goes a little way down into the plinth */
export function sunk(m, floor, by = .05) {
  const v = m.v, I = m.i, low = i => v[i * 9 + 1] < floor + .03, idx = new Uint32Array(I.length), own = new Map(), more = []; let n = v.length / 9;
  for (let t = 0; t < I.length; t += 3) {
    const a = I[t], b = I[t + 1], c = I[t + 2]; let flat = low(a) && low(b) && low(c); if (flat) { const P = [a, b, c].map(i => [v[i * 9], v[i * 9 + 1], v[i * 9 + 2]]), N = cross(sub(P[1], P[0]), sub(P[2], P[0])); flat = Math.abs(N[1]) > .8 * len(N); }
    for (let k = 0; k < 3; k++) { const i = I[t + k]; if (!flat) { idx[t + k] = i; continue; } if (!own.has(i)) { own.set(i, n++); const q = v.slice(i * 9, i * 9 + 9); q[1] = floor - by; more.push(...q); } idx[t + k] = own.get(i); }
  }
  const w = new Float32Array(v.length + more.length); w.set(v); w.set(more, v.length); return { ...m, v: w, i: idx };
}
const cache = {};
export function libraryHost(id, rough) {
  const key = id + (rough || ''); if (cache[key]) return cache[key];
  const h = HOSTS[id] || HOUSES[id], m = surfaceNets(h.f, h.lo, h.hi, h.cell * (rough || 1));
  const field = rough && cache[id] ? cache[id].field : new Field().fill(h.f);
  return cache[key] = { id, label: h.label, mesh: hollows(dress(m, () => zone(Z.ORN, 1)), field), field, sampler: sampler(m.pos, m.idx), bare: h.bare, whorls: h.whorls, eyes: h.eyes, floor: h.floor, top: h.top, sides: h.sides || 0, calm: h.calm, slim: h.slim, whirl: h.whirl };
}

/* ── imported meshes ── */
export function parseOBJ(text) {
  const v = [], idx = [];
  for (const line of text.split('\n')) {
    if (line[0] === 'v' && line[1] === ' ') { const p = line.trim().split(/\s+/); v.push(+p[1], +p[2], +p[3]); }
    else if (line[0] === 'f' && line[1] === ' ') {
      const q = line.trim().split(/\s+/).slice(1).map(s => { const k = parseInt(s, 10); return k < 0 ? v.length / 3 + k : k - 1; });
      for (let i = 1; i + 1 < q.length; i++) idx.push(q[0], q[i], q[i + 1]);
    }
  }
  return { pos: new Float32Array(v), idx: new Uint32Array(idx) };
}
export function parseSTL(buf) {
  const dv = new DataView(buf), n = buf.byteLength >= 84 ? dv.getUint32(80, true) : -1, raw = [];
  if (84 + n * 50 === buf.byteLength) { for (let t = 0; t < n; t++) for (let k = 0; k < 9; k++) raw.push(dv.getFloat32(84 + t * 50 + 12 + k * 4, true)); }
  else { const re = /vertex\s+(\S+)\s+(\S+)\s+(\S+)/g, s = new TextDecoder().decode(buf); let m; while ((m = re.exec(s))) raw.push(+m[1], +m[2], +m[3]); }
  /* weld, so that smooth normals work */
  const map = new Map(), pos = [], idx = [];
  for (let i = 0; i < raw.length; i += 3) { const k = raw[i].toFixed(5) + ',' + raw[i + 1].toFixed(5) + ',' + raw[i + 2].toFixed(5); let j = map.get(k); if (j == null) { map.set(k, j = pos.length / 3); pos.push(raw[i], raw[i + 1], raw[i + 2]); } idx.push(j); }
  return { pos: new Float32Array(pos), idx: new Uint32Array(idx) };
}
function closest(p, a, b, c) {  // point on a triangle nearest p (Ericson)
  const ab = sub(b, a), ac = sub(c, a), ap = sub(p, a), d1 = dot(ab, ap), d2 = dot(ac, ap); if (d1 <= 0 && d2 <= 0) return a;
  const bp = sub(p, b), d3 = dot(ab, bp), d4 = dot(ac, bp); if (d3 >= 0 && d4 <= d3) return b;
  const vc = d1 * d4 - d3 * d2; if (vc <= 0 && d1 >= 0 && d3 <= 0) return mad(a, ab, d1 / (d1 - d3));
  const cp = sub(p, c), d5 = dot(ab, cp), d6 = dot(ac, cp); if (d6 >= 0 && d5 <= d6) return c;
  const vb = d5 * d2 - d1 * d6; if (vb <= 0 && d2 >= 0 && d6 <= 0) return mad(a, ac, d2 / (d2 - d6));
  const va = d3 * d6 - d5 * d4; if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) return mad(b, sub(c, b), (d4 - d3) / (d4 - d3 + d5 - d6));
  const q = 1 / (va + vb + vc); return mad(mad(a, ab, vb * q), ac, vc * q);
}
export function meshHost(raw, name, o) {
  o = o || {}; const { idx } = raw, n = raw.pos.length / 3;
  if (n < 3 || idx.length < 9) throw new Error('No triangles found in that file');
  for (let i = 0; i < idx.length; i++) if (!(idx[i] < n)) throw new Error('That mesh refers to points it does not have');
  /* STL and CAD files are usually Z-up */
  const src = raw.pos, pos = new Float32Array(n * 3), lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (let i = 0; i < n; i++) {
    let p = [src[i * 3], src[i * 3 + 1], src[i * 3 + 2]]; if (!p.every(isFinite)) throw new Error('That mesh has broken coordinates'); if (o.zUp) p = [p[0], p[2], -p[1]];
    const a = (o.turn || 0) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); p = [p[0] * c + p[2] * s, p[1], p[2] * c - p[0] * s];
    for (let j = 0; j < 3; j++) { pos[i * 3 + j] = p[j]; lo[j] = min(lo[j], p[j]); hi[j] = max(hi[j], p[j]); }
  }
  const s = min(3.05 / (hi[1] - lo[1] || 1e-6), 2.9 / (max(hi[0] - lo[0], hi[2] - lo[2]) || 1e-6));
  for (let i = 0; i < n; i++) { pos[i * 3] = (pos[i * 3] - (lo[0] + hi[0]) / 2) * s; pos[i * 3 + 1] = (pos[i * 3 + 1] - lo[1]) * s - 1.5; pos[i * 3 + 2] = (pos[i * 3 + 2] - (lo[2] + hi[2]) / 2) * s; }
  const P = i => [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]];
  let vol = 0; for (let t = 0; t < idx.length; t += 3) vol += dot(P(idx[t]), cross(P(idx[t + 1]), P(idx[t + 2])));
  if (vol < 0) for (let t = 0; t < idx.length; t += 3) { const k = idx[t]; idx[t] = idx[t + 1]; idx[t + 1] = k; }
  /* distances: exact near the triangles, then swept outward */
  const F = new Field(), D = F.d, [nx, ny, nz] = FN, near = new Float32Array(D.length * 3), side = new Int8Array(D.length); D.fill(1e3);
  for (let t = 0; t < idx.length; t += 3) {
    const a = P(idx[t]), b = P(idx[t + 1]), c = P(idx[t + 2]), N = norm(cross(sub(b, a), sub(c, a))), l = [], u = [];
    for (let j = 0; j < 3; j++) { l[j] = max(0, Math.floor((min(a[j], b[j], c[j]) - FLO[j]) / FC) - 1); u[j] = min(FN[j] - 1, Math.ceil((max(a[j], b[j], c[j]) - FLO[j]) / FC) + 1); }
    for (let z = l[2]; z <= u[2]; z++) for (let y = l[1]; y <= u[1]; y++) for (let x = l[0]; x <= u[0]; x++) {
      const p = [FLO[0] + x * FC, FLO[1] + y * FC, FLO[2] + z * FC], q = closest(p, a, b, c), d = len(sub(p, q)), k = F.at(x, y, z);
      if (d < D[k]) { D[k] = d; near.set(q, k * 3); side[k] = dot(sub(p, q), N) < 0 ? -1 : 1; }
    }
  }
  const NB = [1, nx, nx * ny];
  for (let pass = 0; pass < 4; pass++) {
    const f = pass % 2 ? -1 : 1;
    for (let q = 0; q < D.length; q++) {
      const k = f > 0 ? q : D.length - 1 - q, x = k % nx, y = Math.floor(k / nx) % ny, z = Math.floor(k / (nx * ny)), co = [x, y, z];
      for (let a = 0; a < 3; a++) {
        if (f > 0 ? co[a] === 0 : co[a] === FN[a] - 1) continue; const j = k - f * NB[a]; if (D[j] > 900) continue;
        const d = H(FLO[0] + x * FC - near[j * 3], FLO[1] + y * FC - near[j * 3 + 1], FLO[2] + z * FC - near[j * 3 + 2]);
        if (d < D[k]) { D[k] = d; near[k * 3] = near[j * 3]; near[k * 3 + 1] = near[j * 3 + 1]; near[k * 3 + 2] = near[j * 3 + 2]; }
      }
    }
  }
  /* inside = whatever the outside cannot reach. Works on meshes with sloppy normals. */
  const seen = new Uint8Array(D.length), st = [0]; seen[0] = 1;
  while (st.length) {
    const k = st.pop(), x = k % nx, y = Math.floor(k / nx) % ny, z = Math.floor(k / (nx * ny)), c = [x, y, z];
    for (let a = 0; a < 3; a++) for (let f = -1; f <= 1; f += 2) { if (c[a] + f < 0 || c[a] + f >= FN[a]) continue; const j = k + f * NB[a]; if (seen[j] || D[j] < FC * .75) continue; seen[j] = 1; st.push(j); }
  }
  for (let k = 0; k < D.length; k++) if (D[k] < FC * .75 ? side[k] < 0 : !seen[k]) D[k] = -D[k];
  /* smooth normals, creased where faces meet sharply */
  const fn = [], acc = new Float32Array(n * 3);
  for (let t = 0; t < idx.length; t += 3) { const a = P(idx[t]), q = cross(sub(P(idx[t + 1]), a), sub(P(idx[t + 2]), a)); fn.push(q); for (let k = 0; k < 3; k++) for (let j = 0; j < 3; j++) acc[idx[t + k] * 3 + j] += q[j]; }
  const V = new Float32Array(idx.length * 9), I = new Uint32Array(idx.length), zz = zone(Z.ORN, 1);
  for (let t = 0; t < idx.length; t++) {
    const i = idx[t], f = norm(fn[Math.floor(t / 3)]), a = norm([acc[i * 3], acc[i * 3 + 1], acc[i * 3 + 2]]), N = dot(f, a) > .6 ? a : f;
    V.set([pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2], N[0], N[1], N[2], BOX, 0, zz], t * 9); I[t] = t;
  }
  /* keep a window open on the front */
  const w = (max(hi[0] - lo[0], 1e-6)) * s, h = (hi[1] - lo[1]) * s, y = -1.5 + h * .56, t = F.march([0, y, 2.6], [0, 0, -1], 5);
  return { id: 'mesh', label: name, mesh: hollows({ v: V, i: I }, F), field: F, sampler: sampler(pos, idx), bare: [[0, y, t == null ? .5 : 2.6 - t, min(w, h) * .36]], eyes: [], floor: -1.5, tris: idx.length / 3 };
}
const BOX = -99;
