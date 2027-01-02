/* lands — picks the counties for the Landitory city out of Landitory's data, and keeps them small.
   node tools/lands.mjs <folder of a Landitory checkout>      writes lands/*.json and engine/land0.js (the first one, which is always there) */
import fs from 'node:fs'; import { pathToFileURL } from 'node:url';
const from = process.argv[2], root = new URL('..', import.meta.url), use = f => import(pathToFileURL(from + '/engine/' + f));
const { decode } = await use('geo.js'), { outline } = await use('solid.js');
const B = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_', enc = L => { let o = '', x = 0, y = 0; for (const [a, b] of L) { for (const d of [a - x, b - y]) { let z = d >= 0 ? d * 2 : -d * 2 - 1; while (z >= 32) { o += B[(z & 31) | 32]; z >>= 5; } o += B[z]; } x = a; y = b; } return o; };
const PICKS = [['columbus', 'OH', 'Franklin County', 'Columbus, Ohio'], ['cincinnati', 'OH', 'Hamilton County', 'Cincinnati, Ohio'], ['cleveland', 'OH', 'Cuyahoga County', 'Cleveland, Ohio'], ['pittsburgh', 'PA', 'Allegheny County', 'Pittsburgh, Pennsylvania'], ['chicago', 'IL', 'Cook County', 'Chicago, Illinois'], ['houston', 'TX', 'Harris County', 'Houston, Texas'], ['losangeles', 'CA', 'Los Angeles County', 'Los Angeles, California'], ['stlouis', 'MO', 'St. Louis County', 'St. Louis suburbs, Missouri'], ['atlanta', 'GA', 'Fulton County', 'Atlanta, Georgia'], ['rhodeisland', 'RI', null, 'Rhode Island, the whole state']];
fs.mkdirSync(new URL('lands/', root), { recursive: true }); const names = {};
for (const [id, st, county, name] of PICKS) {
  const d = JSON.parse(fs.readFileSync(from + '/data/' + st + '.json', 'utf8')), L = d.shapes.filter(s => !county || d.counties[s[2]] === county), P = L.map(s => decode(s[5])); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const ps of P) for (const p of ps) for (let i = 0; i < p[0].length; i += 2) { x0 = Math.min(x0, p[0][i]); x1 = Math.max(x1, p[0][i]); y0 = Math.min(y0, p[0][i + 1]); y1 = Math.max(y1, p[0][i + 1]); }
  const size = Math.max(x1 - x0, y1 - y0), O = outline(P, { tol: size * .0022 }), pieces = O.P.map((ps, i) => [L[i][0], /city|village|town$|borough/.test(d.kinds[L[i][1]]) ? 1 : 0, ps.map(p => p.map(r => enc(r.map(v => [O.X[v] - x0, O.Y[v] - y0]))).join(',')).join(';')]).filter(p => p[2]);
  const out = { name, w: x1 - x0, d: y1 - y0, pieces }, text = JSON.stringify(out); names[id] = name; if (id !== 'columbus') fs.writeFileSync(new URL('lands/' + id + '.json', root), text); console.log(id, pieces.length, 'areas', text.length, 'bytes', out.w, out.d, O.broken);
  if (id === 'columbus') fs.writeFileSync(new URL('engine/land0.js', root), '/* land0.js — the land that is always there, and the names of the others (lands/*.json). Written by tools/lands.mjs.\n   Borders: US Census Bureau 2022, public domain, by way of Landitory */\nexport const LAND0 = ' + text + ';\n');
}
fs.appendFileSync(new URL('engine/land0.js', root), 'export const LANDS = ' + JSON.stringify(names) + ';\n');
