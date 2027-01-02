/* people.js — who the figures are, and where they put their feet.
   Everybody has the same joints (hips at .50, knees at .27, shoulders at .80 of their height), so one
   piece of code walks them all. Men, women in a dress or in trousers, boys and girls; each a size of their own. */
import { Builder, Z, zone, surfaceNets, dress } from './build.js?v=2.66.1';
import { cap, sm, ell } from './host.js?v=2.66.1';
import { dot, sub, norm, lerp3 } from './vec.js?v=2.66.1';

const soft = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); }, TAU = Math.PI * 2, P = k => zone(Z.PLAIN, k), O = k => zone(Z.ORN, k), M = k => zone(Z.METAL, k);
/* sit: on an edge, with the shins hanging down. rest: on a stool of their own, for where the ground is flat; floor: right on it, knees up */
/* fever: one arm up, a hand on the hip. cheer: both arms up. groove: fists in front. How they dance is in render.js, dance */
export const PEOPLE = ['stand', 'walk', 'climb', 'sit', 'point', 'rest', 'floor', 'fever', 'cheer', 'groove', 'float', 'reach', 'ride'], DANCERS = { stand: 1, point: 2, fever: 3, cheer: 4, groove: 5 };
export const SKIRT = 40;                                   // the piece of a dress that follows both legs (render.js, limbs)
const KINDS = ['', 'dress', 'lady', 'boy', 'girl'], SHARE = [.32, .53, .71, .86, 1];
const POSE = {
  stand: { l: [[.055, .50, 0], [.07, .27, .015], [.075, .03, -.01]], r: [[-.055, .50, 0], [-.065, .27, .02], [-.075, .03, .01]], la: [[.115, .80, 0], [.172, .64, 0], [.176, .485, .012]], ra: [[-.115, .80, 0], [-.172, .64, 0], [-.176, .485, .012]], lean: 0 },
  walk: { l: [[.05, .50, 0], [.055, .30, .11], [.06, .04, .07]], r: [[-.05, .50, 0], [-.055, .28, -.03], [-.06, .09, -.19]], la: [[.11, .80, .02], [.16, .65, -.09], [.15, .52, -.04]], ra: [[-.11, .80, .02], [-.15, .66, .10], [-.13, .60, .22]], lean: .03 },
  climb: { l: [[.05, .50, 0], [.09, .42, .17], [.08, .20, .15]], r: [[-.05, .50, 0], [-.07, .27, .05], [-.07, .04, .02]], la: [[.11, .80, .02], [.17, .92, .10], [.12, 1.07, .16]], ra: [[-.11, .80, .02], [-.17, .72, .11], [-.13, .86, .20]], lean: .05 },
  sit: { l: [[.05, .10, 0], [.07, .13, .20], [.07, -.10, .21]], r: [[-.05, .10, 0], [-.08, .13, .20], [-.08, -.09, .24]], la: [[.11, .40, .02], [.16, .25, .06], [.09, .16, .15]], ra: [[-.11, .40, .02], [-.17, .24, -.05], [-.16, .08, -.10]], lean: .03, drop: .40, by: -.045 },
  point: { l: [[.055, .50, 0], [.08, .27, .02], [.09, .03, 0]], r: [[-.055, .50, 0], [-.07, .27, -.01], [-.08, .03, -.03]], la: [[.115, .80, 0], [.22, .90, .10], [.30, 1.00, .20]], ra: [[-.115, .80, 0], [-.18, .66, -.03], [-.09, .56, .04]], lean: 0 }
};
POSE.fever = { ...POSE.stand, la: [[.115, .80, 0], [.215, .925, .03], [.295, 1.06, .05]], ra: [[-.115, .80, 0], [-.225, .68, -.035], [-.108, .575, .045]] };
POSE.cheer = { ...POSE.stand, la: [[.115, .80, 0], [.208, .925, .015], [.225, 1.08, .03]], ra: [[-.115, .80, 0], [-.208, .925, .015], [-.225, 1.08, .03]] };
POSE.groove = { ...POSE.stand, la: [[.115, .80, 0], [.186, .665, -.03], [.150, .700, .115]], ra: [[-.115, .80, 0], [-.186, .665, -.03], [-.150, .700, .115]] };
POSE.rest = { ...POSE.sit, by: .13, ra: [[-.11, .40, .02], [-.165, .25, .05], [-.09, .17, .15]], stool: true };
POSE.floor = { ...POSE.sit, by: -.035, l: [[.05, .10, 0], [.07, .205, .17], [.07, .072, .30]], r: [[-.05, .10, 0], [-.08, .165, .19], [-.08, .070, .35]], la: [[.11, .40, .01], [.165, .24, -.06], [.15, .07, -.15]], ra: [[-.11, .40, .02], [-.165, .27, .09], [-.10, .235, .19]], lean: -.01 };

/* ride: in a seat, both arms up */
POSE.ride = { ...POSE.sit, la: [[.11, .40, 0], [.195, .525, .02], [.210, .675, .045]], ra: [[-.11, .40, 0], [-.195, .525, .02], [-.210, .675, .045]], lean: 0 };
/* how much lower than on their feet somebody is who sits */
export const lowered = pose => (POSE[pose].drop || 0) - (POSE[pose].by || 0);

/* without weight, on a tether: knees bent, arms out */
POSE.float = { l: [[.05, .50, 0], [.085, .31, .11], [.10, .10, .01]], r: [[-.05, .50, 0], [-.085, .29, .04], [-.11, .10, -.11]], la: [[.115, .80, 0], [.215, .77, .07], [.295, .87, .13]], ra: [[-.115, .80, 0], [-.215, .70, .05], [-.275, .57, .13]], lean: .03 };
POSE.reach = { l: [[.05, .50, 0], [.065, .29, -.05], [.075, .13, -.18]], r: [[-.05, .50, 0], [-.075, .32, .10], [-.085, .11, .06]], la: [[.115, .80, 0], [.175, .81, .13], [.135, .87, .26]], ra: [[-.115, .80, 0], [-.205, .73, -.05], [-.265, .62, -.12]], lean: .04 };

/* one body for each pose, bald, in shirt and trousers. The others are this one reshaped, which takes no time at all */
const once = (memo, k, f) => memo[k] ||= f(), bodies = {}, laps = {}, hairs = {}, HEAD = .955;
const body = pose => once(bodies, pose, () => {
  const c = (p, a, b, r0, r1) => cap(p, ...a, ...b, r0, r1), J = POSE[pose], dr = J.drop || 0, L = J.lean;
  const f = p => {
    let d = ell(p, 0, .69 - dr, L * .5, .105, .17, .068);
    d = sm(d, ell(p, 0, .52 - dr, 0, .088, .075, .068), .05);
    d = sm(d, c(p, [0, .82 - dr, L], [0, .90 - dr, L * 1.3], .034, .034), .03);
    for (const [q, r0, r1, r2] of [[J.l, .056, .042, .026], [J.r, .056, .042, .026], [J.la, .034, .028, .021], [J.ra, .034, .028, .021]]) d = sm(d, Math.min(c(p, q[0], q[1], r0, r1), c(p, q[1], q[2], r1, r2)), .025);
    for (const q of [J.l, J.r]) d = sm(d, c(p, q[2], [q[2][0], q[2][1] - .012, q[2][2] + .06], .021, .021), .02);
    return Math.min(d, ell(p, 0, HEAD - dr, L * 1.6 + .008, .052, .068, .060));
  };
  return dress(surfaceNets(f, [-.36, -.16, -.32], [.36, 1.14, pose === 'floor' ? .46 : .36], .021), p => { const y = p[1] + dr; return y > .885 && Math.abs(p[0]) < .07 ? P(1) : (pose === 'climb' ? y > .93 && p[2] > .08 || p[0] < -.05 && y > .76 && y < .9 && p[2] > .14 : pose === 'point' && y > .92 && p[0] > .22) ? P(1) : pose !== 'point' && pose !== 'climb' && J.la.concat(J.ra).some((q, i) => i % 3 === 2 && Math.hypot(p[0] - q[0], y - dr - q[1], p[2] - q[2]) < .048) ? P(1) : y > .545 ? P(2) : P(3); });
});
/* sitting, climbing or striding, a skirt lies over both thighs */
const lap = pose => once(laps, pose, () => {
  const J = POSE[pose], c = (p, q) => cap(p, ...q[0], ...lerp3(q[0], q[1], .98), .070, .067), top = .560 - (J.drop || 0), ys = [J.l[1][1], J.r[1][1], top], zs = [J.l[1][2], J.r[1][2], 0];
  return dress(surfaceNets(p => Math.max(sm(c(p, J.l), c(p, J.r), .09), p[1] - top), [-.18, Math.min(...ys) - .11, Math.min(...zs) - .11], [.18, top + .04, Math.max(...zs) + .11], .024), () => O(SKIRT));
});
/* hair: a cap that leaves the face free, and what hangs from it. Round the middle of the head, for a head of ordinary size */
const hair = kind => once(hairs, kind, () => {
  const top = p => Math.max(ell(p, 0, .006, -.006, .064, .077, .071), p[2] * .88 - p[1] * .48 - .010);
  const more = { dress: p => ell(p, 0, -.066, -.046, .058, .098, .026), lady: p => ell(p, 0, .054, -.052, .031, .031, .031), girl: p => Math.min(...[1, -1].map(s => Math.min(ell(p, s * .074, .022, -.016, .026, .026, .026), cap(p, s * .078, .012, -.016, s * .092, -.066, -.022, .020, .008)))), boy: p => cap(p, 0, -.014, -.044, 0, -.034, -.036, .026, .018) }[kind];
  return dress(surfaceNets(p => sm(top(p), more(p), .012), [-.13, -.19, -.11], [.13, .11, .09], .0165), () => P(6));
});
const bump = (x, w) => Math.exp(-x * x / (w * w));

/* the same joints in a space suit: thick arms and legs, a round helmet with a golden visor, and a pack on the back */
const suits = {}, suited = pose => once(suits, pose, () => {
  const c = (p, a, b, r0, r1) => cap(p, ...a, ...b, r0, r1), J = POSE[pose], dr = J.drop || 0, L = J.lean, by = J.by || 0, hz = L * 1.6 + .008, WHITE = P(254), near = (p, q, r) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) < r;
  const f = p => {
    let d = ell(p, 0, .69 - dr, L * .5, .122, .180, .092); d = sm(d, ell(p, 0, .52 - dr, 0, .100, .085, .086), .05); d = sm(d, c(p, [0, .80 - dr, L], [0, .88 - dr, L * 1.3], .070, .060), .03);
    for (const [q, r0, r1, r2] of [[J.l, .062, .053, .046], [J.r, .062, .053, .046], [J.la, .046, .041, .035], [J.ra, .046, .041, .035]]) d = sm(d, Math.min(c(p, q[0], q[1], r0, r1), c(p, q[1], q[2], r1, r2)), .018);
    for (const q of [J.l, J.r]) d = sm(d, c(p, [q[2][0], q[2][1] + .012, q[2][2] - .01], [q[2][0], q[2][1] + .006, q[2][2] + .062], .037, .034), .014); for (const q of [J.la, J.ra]) d = sm(d, ell(p, ...q[2], .036, .038, .036), .012); return d;
  };
  const m = dress(surfaceNets(f, [-.38, -.26, -.36], [.38, 1.14, .46], .019), p => [J.l, J.r].some(q => near(p, [q[2][0], q[2][1] - .012, q[2][2] + .025], .076)) || [J.la, J.ra].some(q => near(p, q[2], .046)) ? P(255) : [J.l, J.r, J.la, J.ra].some((q, i) => near(p, q[1], i < 2 ? .060 : .047)) ? P(2) : Math.abs(p[1] + dr - .565) < .016 && Math.abs(p[0]) < .125 ? P(255) : WHITE);
  const b = new Builder(), y = .955 - dr, z = hz, X = [1, 0, 0]; b.sphere([0, y, z], .101, 14, 22, WHITE); b.turn(u => [.088 * Math.sin(u * 1.62 + .001), .088 * Math.cos(u * 1.62)], 9, 22, M(1), { c: [0, y - .004, z + .026], X, Y: norm([0, -.05, 1]) }); b.tube(Array.from({ length: 24 }, (_, i) => { const a = i / 24 * TAU; return [Math.cos(a) * .086, y + Math.sin(a) * .086 - .004, z + .034]; }), .010, 6, P(255), { closed: true, tu: 1 });
  b.lathe([[.066, .862 - dr], [.082, .868 - dr], [.082, .886 - dr], [.060, .892 - dr]], 22, M(4), { c: [0, 0, L * 1.25] }); for (const s of [1, -1]) b.lathe([[.022, 0], [.022, .014], [.012, .020], [0, .020]], 12, P(255), { c: [s * .097, y, z], X: [0, 1, 0], Y: [s, 0, 0] });
  /* the pack, with two tanks, and the box on the chest */
  b.box([0, .715 - dr, L * .5 - .125], [.092, 0, 0], [0, .135, 0], [0, 0, .048], WHITE, .014); for (const s of [1, -1]) b.lathe([[0, -.115], [.024, -.105], [.028, -.09], [.028, .075], [.014, .10], [0, .10]], 12, O(8), { c: [s * .044, .715 - dr, L * .5 - .183], tu: 3, tv: 8 }); b.box([0, .862 - dr, L * .5 - .125], [.05, 0, 0], [0, .014, 0], [0, 0, .03], P(255), 0);
  b.box([0, .715 - dr, L * .5 + .094], [.052, 0, 0], [0, .034, 0], [0, 0, .014], M(9), .005); for (const [x, k] of [[-.030, 10], [0, 11], [.030, 12]]) b.sphere([x, .725 - dr, L * .5 + .108], .009, 5, 7, P(k)); for (const s of [1, -1]) b.tube([[s * .035, .690 - dr, L * .5 + .10], [s * .085, .655 - dr, L * .5 + .095], [s * .118, .69 - dr, L * .5 + .01], [s * .085, .72 - dr, L * .5 - .095]], .007, 5, P(255), { tu: 1 });
  if (J.stool) b.lathe([[.115, -.13], [.115, -.10], [.07, -.08, P(9)], [.06, -.02, P(9)], [.12, .015, M(10)], [.12, .036, O(8)], [0, .040]], 20, O(7), { tu: 4 });
  const e = b.done(), n = m.v.length, v = new Float32Array(n + e.v.length), i = new Uint32Array(m.i.length + e.i.length); v.set(m.v); v.set(e.v, n); i.set(m.i); for (let k = 0; k < e.i.length; k++) i[m.i.length + k] = e.i[k] + n / 9; if (by) for (let k = 1; k < v.length; k += 9) v[k] += by; return { v, i };
});
export function person(pose, kind = '') {
  if (kind === 'suit') { const m = suited(pose); return { v: m.v.slice(), i: m.i }; }
  const Q = POSE[pose], dr = Q.drop || 0, L = Q.lean, by = Q.by || 0, hz = L * 1.6 + .008, she = kind === 'dress' || kind === 'lady', kid = kind === 'boy' || kind === 'girl', skirt = kind === 'dress' || kind === 'girl', hang = skirt && !!DANCERS[pose];
  const m = body(pose), V = m.v.slice(), out = [{ v: V, i: m.i }], b = new Builder(), big = kid ? 1.42 : she ? .96 : 1, NECK = .895;
  const heady = (x, y, z) => [x * big, NECK - dr + (y - NECK + dr) * big, hz + (z - hz) * big];
  if (kind) for (let i = 0; i < V.length; i += 9) {
    let x = V[i], y = V[i + 1] + dr, z = V[i + 2]; const ax = Math.abs(x);
    /* the head, bigger on a child */
    if (y > .87 && ax < .10 && V[i + 8] === P(1)) { [V[i], V[i + 1], V[i + 2]] = heady(x, y - dr, z); continue; }
    /* the trunk, not the arms in front of it or beside it */
    const mid = z - L * .5, w = (1 - soft(.100, .135, ax)) * (1 - soft(.072, .105, Math.abs(mid))) * soft(.40, .46, y);
    if (she) {
      const k = 1 + w * (.12 * bump(y - .50, .06) - .17 * bump(y - .635, .065)); V[i] = x * k; V[i + 2] = L * .5 + mid * (1 + (k - 1) * .8); if (y > .60) V[i] -= Math.sign(x) * .009 * soft(.05, .11, ax);
      if (z > L * .5) for (const s of [1, -1]) { const dx = V[i] - s * .038, dy = y - .738, g = .030 * bump(Math.hypot(dx, dy), .036) * w; V[i + 2] += g; V[i + 3] += g * dx * 700; V[i + 4] += g * dy * 700; }
      const n = norm([V[i + 3], V[i + 4], V[i + 5]]); V[i + 3] = n[0]; V[i + 4] = n[1]; V[i + 5] = n[2];
    } else { const k = 1 + w * .10 * bump(y - .60, .08); V[i] = x * k; V[i + 2] = L * .5 + mid * (1 + (k - 1) * 1.6); }
    if (skirt && V[i + 8] === P(3)) V[i + 8] = P(1);
  }
  /* a belt over the line where shirt meets trousers */
  const w = she ? [.094, .072] : kid ? [.098, .080] : [.092, .071]; b.tube(Array.from({ length: 20 }, (_, i) => [Math.cos(i / 20 * TAU) * w[0], .548 - dr, Math.sin(i / 20 * TAU) * w[1] + L * .2]), .015, 6, M(4), { closed: true, tu: 1 });
  /* standing, it hangs: a cone, a little flat, shut below the hem */
  if (hang) { const n = 28, R = [[.548, .088, .070], [.50, .112, .090], [.40, .140, .118], [.285, .166, .146], [.270, .160, .140], [.285, .02, .02]], at = (i, k) => { const a = k / n * TAU, u = 1 + .035 * Math.cos(a * 7) * Math.min(1, i / 3); return [Math.cos(a) * R[i][1] * u, R[i][0], Math.sin(a) * R[i][2] * u]; };
    b.grid(R.length - 1, n, (u, v) => { const i = Math.round(u * (R.length - 1)), k = Math.round(v * n), a = k / n * TAU; return { p: at(i, k), n: i === R.length - 1 ? [0, -1, 0] : i === 4 ? norm([Math.cos(a) * .3, -1, Math.sin(a) * .3]) : norm([Math.cos(a), .28, Math.sin(a) * 1.15]), uv: [v * 6, (R[0][0] - R[i][0]) * 6] }; }, O(SKIRT)); }
  else if (skirt) out.push(lap(pose));
  if (Q.stool) b.lathe([[.115, -.13], [.115, -.10], [.07, -.08, P(9)], [.06, -.02, P(9)], [.12, .015, M(10)], [.12, .036, O(8)], [0, .040]], 20, O(7), { tu: 4 });
  if (kind === 'girl') for (const s of [1, -1]) b.sphere(heady(s * .072, HEAD - dr + .004, hz - .016), .020, 6, 8, M(12));
  out.push(b.done());
  if (kind) { const h = hair(kind), v = h.v.slice(); for (let i = 0; i < v.length; i += 9) [v[i], v[i + 1], v[i + 2]] = heady(v[i], v[i + 1] + HEAD - dr, v[i + 2] + hz); out.push({ v, i: h.i }); }
  /* all of it one mesh, at the height it sits */
  const nv = out.reduce((s, m) => s + m.v.length, 0), ni = out.reduce((s, m) => s + m.i.length, 0), v = new Float32Array(nv), i = new Uint32Array(ni); let o = 0, q = 0;
  for (const m of out) { v.set(m.v, o); for (let k = 0; k < m.i.length; k++) i[q + k] = m.i[k] + o / 9; o += m.v.length; q += m.i.length; }
  if (by) for (let k = 1; k < v.length; k += 9) v[k] += by; return { v, i };
}
/* each is made when somebody first needs it */
export function peopleParts(T) { for (const pose of PEOPLE) for (const kind of [...KINDS, 'suit']) { const name = kind ? pose + '.' + kind : pose; let m; Object.defineProperty(T, name, { get: () => m ||= person(pose, kind), enumerable: false, configurable: true }); } known.lib = T; return T; }

/* who it is that stands here: always the same person in the same place. walks: takes steps, so not too small for them */
export const known = { lib: null };                         // what every part looks like, for settle.js
export function somebody(part, p, walks, suit) {
  if (!PEOPLE.includes(part)) return null; let h = Math.imul(Math.round(p[0] * 997) + 71, 374761393) ^ Math.imul(Math.round(p[1] * 991) + 29, 668265263) ^ Math.imul(Math.round(p[2] * 983) + 5, 1274126177); const next = () => { h = Math.imul(h ^ (h >>> 15), 1103515245) + 12345 | 0; h ^= h >>> 13; return (h >>> 0) / 4294967296; }; next();
  const t = next(), k = SHARE.findIndex(s => t < s), u = next(), kind = KINDS[k]; if (part === 'rest' && next() < .45) part = 'floor';
  if (suit) return { name: part + '.suit', k: .94 + .12 * u };
  return { name: kind ? part + '.' + kind : part, k: k === 0 ? .96 + .10 * u : k < 3 ? .86 + .12 * u : walks ? .70 + .08 * u : .56 + .20 * u };
}

/* ── where the feet go ──
   A step is one point of the way. A foot stays on its point from half a step before the body passes until half a step
   after, then swings over the next one to the one behind that: up first, then on, then down, so that no edge of a stair is in its way */
const LIFTED = .065;
/* two numbers in one that a graphics card keeps whole */
export const packed = (y, z) => { const n = v => Math.max(0, Math.min(4095, Math.round((v + 2) * 1024))); return n(y) * 4096 + n(z); };
/* at(j): point j of the way. s: how far along, in points. turn: 0..1 while turning round on the spot. up, f: the walker's own axes.
   Gives both feet, as heights and lengths in the walker's own size, and how much the hips come down */
export function feet(at, s, turn, p, up, f, size, odd = 0) {
  const i = Math.floor(s), a = at(i), b = at(i + 1), d = sub(b, a), rise = dot(d, up) / size, run = Math.sqrt(Math.max(0, dot(d, d) - (rise * size) ** 2)) / size;
  const low = turn > 0 ? 0 : -(.29 * run * run + .30 * Math.abs(rise)) * Math.sin(s * Math.PI) ** 2;
  const near = Math.round(s), o = [0, 0], rel = j => {
    /* on a stair, a little towards the open side: the plate of the step above, .0432 either way, reaches over this one, most on the inside of a bend */
    const d = sub(at(j), p), e = sub(at(j + 1), at(j - 1)), r = dot(e, up), l = Math.sqrt(Math.max(1e-9, dot(e, e) - r * r)), k = Math.abs(r) > .03 ? -Math.sign(r) * Math.max(0, .0432 - l / 4) / l : 0; return [dot(d, up) / size, (dot(d, f) + dot(e, f) * k) / size]; };
  for (const j of [near, near - 1]) {
    let y, z; if (j === near) [y, z] = rel(j); else { const q = Math.max(0, Math.min(1, s - j - .5)), a = rel(j), b = rel(j + 1), c = rel(j + 2), top = Math.max(a[0], b[0], c[0]) + LIFTED; y = q < .5 ? a[0] + (top - a[0]) * soft(0, .34, q) : c[0] + (top - c[0]) * soft(.66, 1, q); z = a[1] + (c[1] - a[1]) * soft(.05, .95, q); }
    if (turn > 0) { const w = Math.cos(turn * TAU); y = Math.max(0, j === near ? -w : w) * LIFTED; z = 0; }
    o[(((j + odd) % 2) + 2) % 2] = packed(y - low, z);
  }
  return [o[0], o[1], low];
}
