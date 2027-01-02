/* landgeo.js — outlines of land: reading them, and insetting and triangulating them. From Landitory (engine/geo.js). MIT, Brad Stefanov */
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const DEC = new Int8Array(128).fill(-1); for (let i = 0; i < 64; i++) DEC[B64.charCodeAt(i)] = i;

/* 'ring,hole,hole;ring' -> [[Int32Array x y x y …, hole …], …]. Outer rings run counter-clockwise (y is north), holes clockwise */
export function decode(str) {
  return str.split(';').map(part => part.split(',').map(s => {
    const o = []; let x = 0, y = 0, z = 0, sh = 0, odd = false;
    for (let i = 0; i < s.length; i++) {
      const d = DEC[s.charCodeAt(i)]; z += (d & 31) * 2 ** sh;
      if (d & 32) { sh += 5; continue; }
      const v = z % 2 ? -(z + 1) / 2 : z / 2; if (odd) { y += v; o.push(x, y); } else x += v;
      odd = !odd; z = 0; sh = 0;
    }
    return Int32Array.from(o);
  }));
}
export function ringArea(X, Y, r) { let a = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += X[r[j]] * Y[r[i]] - X[r[i]] * Y[r[j]]; return a / 2; }

/* ── triangles ──
   Ear clipping that uses every vertex, flat ones too: a wall standing on a border then meets the cap at every point.
   Returns vertex numbers, or null when the rings cross. */
export function triangulate(X, Y, rings) {
  const px = [], py = [], id = [], nx = [], pv = [];
  const node = v => { px.push(X[v]); py.push(Y[v]); id.push(v); nx.push(-1); pv.push(-1); return px.length - 1; };
  const join = (a, b) => { nx[a] = b; pv[b] = a; };
  const loop = r => { const s = px.length; for (const v of r) node(v); for (let i = 0; i < r.length; i++) join(s + i, s + (i + 1) % r.length); return s; };
  const cr = (a, b, c) => (px[b] - px[a]) * (py[c] - py[a]) - (py[b] - py[a]) * (px[c] - px[a]);
  const same = (a, b) => px[a] === px[b] && py[a] === py[b];
  /* is c strictly inside the corner at a (between its next and previous edge)? */
  const cone = (a, c) => { const p = pv[a], n = nx[a]; return cr(p, a, n) > 0 ? cr(a, n, c) > 0 && cr(p, a, c) > 0 : !(cr(a, n, c) <= 0 && cr(p, a, c) <= 0) && !(cr(p, a, n) === 0 && cr(p, a, c) <= 0); };
  const start = loop(rings[0]), holes = rings.slice(1).map(loop); let want = 0;
  for (const r of rings) want += 2 * ringArea(X, Y, r);
  if (holes.length) {
    const right = h => { let m = h, p = h; do { if (px[p] > px[m] || (px[p] === px[m] && py[p] < py[m])) m = p; p = nx[p]; } while (p !== h); return m; };
    const list = holes.map(right).sort((a, b) => px[b] - px[a]), open = new Set(list);
    const blocked = (a, b) => {
      const x0 = Math.min(px[a], px[b]), x1 = Math.max(px[a], px[b]), y0 = Math.min(py[a], py[b]), y1 = Math.max(py[a], py[b]);
      const hit = s => { let p = s; do { const q = nx[p];
        if (!((px[p] < x0 && px[q] < x0) || (px[p] > x1 && px[q] > x1) || (py[p] < y0 && py[q] < y0) || (py[p] > y1 && py[q] > y1))) {
          const c1 = cr(a, b, p), c2 = cr(a, b, q);
          if (!same(p, a) && !same(p, b) && c1 === 0 && px[p] >= x0 && px[p] <= x1 && py[p] >= y0 && py[p] <= y1) return true;
          if (c1 * c2 < 0) { const d1 = cr(p, q, a), d2 = cr(p, q, b); if (d1 * d2 < 0) return true; }
        } p = q; } while (p !== s); return false; };
      if (hit(start)) return true; for (const h of open) if (hit(h)) return true; return false;
    };
    /* holes that touch the outline at a point are spliced in there; the others get a bridge */
    const at = new Map(), ck = q => px[q] * 4294967296 + py[q], add = s => { let p = s; do { const k = ck(p); (at.get(k) || at.set(k, []).get(k)).push(p); p = nx[p]; } while (p !== s); };
    add(start);
    const splice = h => { let p = h; do { for (const q of at.get(ck(p)) || []) if (cone(q, nx[p])) { add(h); const n = nx[q], f = nx[p]; join(q, f); join(p, n); open.delete(h); return true; } p = nx[p]; } while (p !== h); return false; };
    const touching = () => { for (let more = true; more;) { more = false; for (const h of [...open]) if (splice(h)) more = true; } };
    touching();
    for (const h of list) {
      if (!open.has(h)) continue;
      const c = []; let p = start; do { c.push(p); p = nx[p]; } while (p !== start);
      const d = new Map(c.map(q => [q, (px[q] - px[h]) ** 2 + (py[q] - py[h]) ** 2])); c.sort((a, b) => d.get(a) - d.get(b));
      let ok = false;
      for (const q of c) {
        if (same(q, h) || !cone(q, h) || !cone(h, q) || blocked(q, h)) continue;
        add(h); const n = nx[q], f = pv[h], h2 = node(id[h]), q2 = node(id[q]); join(q, h); join(f, h2); join(h2, q2); join(q2, n); at.get(ck(h)).push(h2); at.get(ck(q)).push(q2); ok = true; break;
      }
      if (!ok) return null; open.delete(h); touching();
    }
  }
  let count = 0, p = start; do { count++; p = nx[p]; } while (p !== start);
  /* a grid of the corners, for large outlines */
  const grid = count > 90 ? new Map() : null; let gs = 1, gx = 0, gy = 0; const alive = new Uint8Array(px.length);
  { let x1 = -1e99, y1 = -1e99; gx = gy = 1e99; p = start; do { alive[p] = 1; gx = Math.min(gx, px[p]); gy = Math.min(gy, py[p]); x1 = Math.max(x1, px[p]); y1 = Math.max(y1, py[p]); p = nx[p]; } while (p !== start);
    if (grid) { gs = Math.max(x1 - gx, y1 - gy, 1) / Math.ceil(Math.sqrt(count)); do { const k = Math.floor((px[p] - gx) / gs) * 4096 + Math.floor((py[p] - gy) / gs); (grid.get(k) || grid.set(k, []).get(k)).push(p); p = nx[p]; } while (p !== start); } }
  function ear(b) {
    const a = pv[b], c = nx[b]; if (!(cr(a, b, c) > 0)) return false;
    const x0 = Math.min(px[a], px[b], px[c]), x1 = Math.max(px[a], px[b], px[c]), y0 = Math.min(py[a], py[b], py[c]), y1 = Math.max(py[a], py[b], py[c]);
    const bad = q => {
      if (q === a || q === b || q === c || px[q] < x0 || px[q] > x1 || py[q] < y0 || py[q] > y1) return false;
      if (same(q, b)) { const g = w => cr(a, b, w) > 0 && cr(b, c, w) > 0; return g(nx[q]) || g(pv[q]); }
      if (same(q, a) || same(q, c)) return false;
      return cr(a, b, q) >= 0 && cr(b, c, q) >= 0 && cr(c, a, q) >= 0;
    };
    if (grid) {
      const i0 = Math.floor((x0 - gx) / gs), i1 = Math.floor((x1 - gx) / gs), j0 = Math.floor((y0 - gy) / gs), j1 = Math.floor((y1 - gy) / gs);
      for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const l = grid.get(i * 4096 + j); if (l) for (const q of l) if (alive[q] && bad(q)) return false; }
      return true;
    }
    for (let q = nx[c]; q !== a; q = nx[q]) if (bad(q)) return false;
    return true;
  }
  const out = []; let got = 0, left = count, miss = 0; p = start;
  while (left > 3) {
    if (ear(p)) { const a = pv[p], c = nx[p]; out.push(id[a], id[p], id[c]); got += cr(a, p, c); join(a, c); alive[p] = 0; left--; miss = 0; p = nx[c]; }
    else { p = nx[p]; if (++miss > left) return null; }
  }
  { const a = pv[p], c = nx[p], k = cr(a, p, c); if (!(k > 0)) return null; out.push(id[a], id[p], id[c]); got += k; }
  return got === want ? out : null;
}

/* ── inset ──
   Moves every border point inward by d, but never further than 45% of the way to the nearest other border.
   No point can reach an edge that way, so the outline cannot cross itself. Same order of points as the rings given */
export function inset(parts, d) {     // parts: [[ [x,y,x,y…], hole…], …] plain arrays; returns the same shape
  const V = [], E = [];               // V: x, y, move x, move y, limit
  const R = parts.map(part => part.map(r => { const s = V.length, n = r.length / 2; for (let i = 0; i < n; i++) V.push([r[i * 2], r[i * 2 + 1], 0, 0, 1e99]); for (let i = 0; i < n; i++) E.push([s + i, s + (i + 1) % n]); return [s, n]; }));
  for (const part of R) for (const [s, n] of part) for (let i = 0; i < n; i++) {
    const v = V[s + i], a = V[s + (i + n - 1) % n], b = V[s + (i + 1) % n];
    let ax = v[0] - a[0], ay = v[1] - a[1], bx = b[0] - v[0], by = b[1] - v[1], l = Math.hypot(ax, ay) || 1, m = Math.hypot(bx, by) || 1; ax /= l; ay /= l; bx /= m; by /= m;
    const mx = -ay - by, my = ax + bx, k = 1 + ax * bx + ay * by, q = k > .25 ? 1 / k : 0;
    if (q) { v[2] = mx * q * d; v[3] = my * q * d; } else { const s2 = ax * by - ay * bx > 0 ? 1 : -1; v[2] = (bx - ax) * s2 * d * .9; v[3] = (by - ay) * s2 * d * .9; }
  }
  const reach = d * 6.5, cell = Math.max(reach, 1), G = new Map(), put = (i, j, e) => { const k = i * 1048576 + j; (G.get(k) || G.set(k, []).get(k)).push(e); };
  for (const e of E) { const a = V[e[0]], b = V[e[1]], i0 = Math.floor(Math.min(a[0], b[0]) / cell), i1 = Math.floor(Math.max(a[0], b[0]) / cell), j0 = Math.floor(Math.min(a[1], b[1]) / cell), j1 = Math.floor(Math.max(a[1], b[1]) / cell); for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) put(i, j, e); }
  V.forEach((v, vi) => {
    const i = Math.floor(v[0] / cell), j = Math.floor(v[1] / cell);
    for (let u = i - 1; u <= i + 1; u++) for (let w = j - 1; w <= j + 1; w++) { const L = G.get(u * 1048576 + w); if (L) for (const e of L) {
      if (e[0] === vi || e[1] === vi) continue; const a = V[e[0]], b = V[e[1]], dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((v[0] - a[0]) * dx + (v[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)));
      const D = .45 * Math.hypot(v[0] - a[0] - t * dx, v[1] - a[1] - t * dy); if (D < v[4]) v[4] = D; if (D < a[4]) a[4] = D; if (D < b[4]) b[4] = D;
    } }
  });
  return R.map(part => part.map(([s, n]) => { const o = []; for (let i = 0; i < n; i++) { const v = V[s + i], l = Math.hypot(v[2], v[3]), k = l > v[4] ? v[4] / l : 1; o.push(v[0] + v[2] * k, v[1] + v[3] * k); } return o; }));
}
