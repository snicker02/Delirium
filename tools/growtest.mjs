/* growtest — grows on every host and reports time, counts and bad numbers.
   node tools/growtest.mjs [host ...] */
import { register } from 'node:module';
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s,c,n){return n(s.replace(/\\?v=.*$/,''),c)}
export async function load(u,c,n){return n(u,{...c,format:u.startsWith('file:')?'module':c.format})}`));
const { buildParts } = await import('../engine/parts.js');
const { HOSTS, libraryHost } = await import('../engine/host.js');
const { grow } = await import('../engine/accrete.js');
const P = buildParts(), S = { seed: 7, density: 1, depth: .5, size: 1, bare: 1, gears: 1, pipes: 1, greeble: 1, ribs: 3, stairs: 2, stairW: 1, chains: 1, rings: 2, ringR: 1, spheres: 1, skulls: 3, people: 1, gizmos: 1, fractals: 2, spirals: 2, critters: 1, plinth: true, coils: 5, coilSize: 1, curl: 1, escher: .6, base: 'auto', eyes: 10 };
let bad = 0;
for (const k of process.argv.length > 2 ? process.argv.slice(2) : Object.keys(HOSTS)) for (const seed of [7, 8]) {
  const h = libraryHost(k), t = performance.now(), g = grow(h, { ...S, seed }); let nan = 0, tris = g.baked.i.length / 3 + h.mesh.i.length / 3;
  for (const p of g.parts) { for (const v of p.data) if (!isFinite(v)) nan++; tris += p.n * P[p.name].i.length / 3; }
  for (const v of g.baked.v) if (!isFinite(v)) nan++; bad += nan;
  const before = g.pose(0, 1).map(k => g.parts.find(p => p.name === k).data.slice()); let far = 0, jump = 0, sunk = 0, last = null;
  for (let t = 0; t < 40; t += 1 / 30) { const names = g.pose(t, 1), now = []; for (const k of names) { const d = g.parts.find(p => p.name === k).data; for (let i = 0; i < d.length; i += 20) { if (!isFinite(d[i + 3] + d[i + 18] + d[i])) nan++; now.push([d[i + 3], d[i + 7], d[i + 11]]); } } if (last) now.forEach((p, i) => { jump = Math.max(jump, Math.hypot(p[0] - last[i][0], p[1] - last[i][1], p[2] - last[i][2])); }); last = now; }
  /* nobody's stroll may pass through somebody who stays put */
  const routes = g.cast.filter(a => a.path && !a.side), still = []; g.pose(0, 1); for (const k of ['stand', 'point', 'sit', 'walk']) { const q = g.parts.find(p => p.name === k); if (q) for (let i = 0; i < q.n; i++) if (!q.data[i * 20 + 15] && !g.cast.some(a => a.part === k && a.i === i && a.path)) still.push([q.data[i * 20 + 3], q.data[i * 20 + 7], q.data[i * 20 + 11]]); }
  let hits = 0; for (const r of routes) for (const p of r.path) for (const s of still) if (Math.hypot(p[0] - s[0], p[1] - s[1], p[2] - s[2]) < .08) hits++; if (hits) { bad++; console.log('A STROLL HITS SOMEBODY', hits); }
  if (g.coils) for (let t = 0; t < 20; t += .5) for (const v of g.coils.update(t, 1)) if (!isFinite(v)) nan++;
  bad += nan; if (jump > .02) { bad++; console.log('A FIGURE JUMPS', jump.toFixed(3)); }
  const again = grow(h, { ...S, seed }); if (again.count !== g.count) { bad++; console.log('NOT REPEATABLE'); }
  console.log(k, seed, Math.round((performance.now() - t) / 2) + ' ms', g.count + ' parts', (tris / 1e6).toFixed(2) + 'M tris', g.folk + ' figures, ' + g.nCoils + ' scrolls, ' + g.actors + ' can move (' + routes.length + ' strolling), longest move per frame ' + jump.toFixed(4), nan ? 'NaN ' + nan : '');
  if (seed === 7 && k === 'head') console.log(g.parts.map(p => p.name + ':' + p.n).join(' '));
}
process.exit(bad ? 1 : 0);
