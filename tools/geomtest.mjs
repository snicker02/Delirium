/* geomtest — every part and host builds, with finite vertices and unit normals.
   node tools/geomtest.mjs */
import { register } from 'node:module';
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s,c,n){return n(s.replace(/\\?v=.*$/,''),c)}
export async function load(u,c,n){return n(u,{...c,format:u.startsWith('file:')?'module':c.format})}`));
const { buildParts } = await import('../engine/parts.js');
const { HOSTS, libraryHost, meshHost } = await import('../engine/host.js');
let bad = 0;
const check = (name, m) => {
  let nan = 0, nn = 0, hi = 0; const n = m.v.length / 9;
  for (let i = 0; i < n; i++) { for (let k = 0; k < 9; k++) if (!isFinite(m.v[i * 9 + k])) nan++; const l = Math.hypot(m.v[i * 9 + 3], m.v[i * 9 + 4], m.v[i * 9 + 5]); if (Math.abs(l - 1) > .02) nn++; }
  for (const i of m.i) if (i >= n) hi++;
  if (nan || hi || nn > n * .01) bad++;
  console.log(name.padEnd(10), String(n).padStart(7), 'verts', String(m.i.length / 3).padStart(7), 'tris', nan ? 'NaN ' + nan : '', nn ? 'bad normals ' + nn : '', hi ? 'index overflow ' + hi : '');
};
const P = buildParts(); for (const k in P) check(k, P[k]);
for (const k in HOSTS) { const t = performance.now(), h = libraryHost(k); check(k, h.mesh); console.log('   area', h.sampler.area.toFixed(1), Math.round(performance.now() - t) + ' ms'); }
/* an imported cube: distances must come out signed and right */
const c = { pos: new Float32Array([0,0,0, 1,0,0, 1,1,0, 0,1,0, 0,0,1, 1,0,1, 1,1,1, 0,1,1]), idx: new Uint32Array([0,2,1,0,3,2, 4,5,6,4,6,7, 0,1,5,0,5,4, 3,7,6,3,6,2, 0,4,7,0,7,3, 1,2,6,1,6,5]) };
const m = meshHost(c, 'cube'); check('import', m.mesh);
const half = 1.45, a = m.field.sd([half + .3, -.1, 0]), b = m.field.sd([half - .3, -.1, 0]);
console.log('import field', a.toFixed(3), b.toFixed(3)); if (Math.abs(a - .3) > .03 || Math.abs(b + .3) > .03) bad++;
console.log(bad ? 'FAILED ' + bad : 'ok'); process.exit(bad ? 1 : 0);
