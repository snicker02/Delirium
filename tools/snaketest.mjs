/* snaketest — snakes keep to their floor, move smoothly, and come round again; animals are where they should be.
   node tools/snaketest.mjs */
import { register } from 'node:module';
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s,c,n){return n(s.replace(/\\?v=.*$/,''),c)}
export async function load(u,c,n){return n(u,{...c,format:u.startsWith('file:')?'module':c.format})}`));
const { trail, snakeSkin } = await import('../engine/snakes.js'), { grow } = await import('../engine/accrete.js'), { libraryHost } = await import('../engine/host.js'), { CRITTERS } = await import('../engine/critters.js');
let bad = 0; const ok = (v, t) => { console.log((v ? 'ok    ' : 'FAIL  ') + t); if (!v) bad++; };
const r = .044, S = snakeSkin([Object.assign(trail([[[.36, -.26], [-.36, .24], .15, 1.5]], r), { len: 1.25, speed: .16, start: .98, rest: .12 })]); let last = null, nan = 0, jump = 0, high = 0, wide = 0, seen = 0, hid = 0;
for (let t = 0; t < 40; t += 1 / 30) { const v = S.update(t); let vis = 0; for (let i = 0; i < v.length; i += 9) { for (let k = 0; k < 9; k++) if (!Number.isFinite(v[i + k])) nan++; high = Math.max(high, v[i + 1]); wide = Math.max(wide, Math.abs(v[i]), Math.abs(v[i + 2])); if (v[i + 1] > .02) vis++; if (last && last[i + 1] > .03 && v[i + 1] > .03) jump = Math.max(jump, Math.hypot(v[i] - last[i], v[i + 1] - last[i + 1], v[i + 2] - last[i + 2])); } last = v.slice(); vis ? seen++ : hid++; }
ok(!nan, 'every number is a number'); ok(high < .27 && wide < .5, `it stays low and inside the hall (${high.toFixed(2)} high, ${wide.toFixed(2)} wide)`); ok(jump < .07, 'it never jumps (' + jump.toFixed(3) + ')'); ok(seen > hid * 4, `mostly in sight (${Math.round(seen / (seen + hid) * 100)}% of the time)`);
const h = libraryHost('gateway'), base = { seed: 7, density: .6, depth: .5, size: 1, bare: 1, gears: 1, pipes: 1, greeble: .3, ribs: 1, stairs: 2, stairW: 1, chains: 1, rings: 1, ringR: 1, spheres: 1, skulls: 0, people: 1, plinth: true, coils: 2, coilSize: 1, curl: 1, escher: .6, eyes: 4, base: 'auto' }, count = g => g.cast.filter(a => CRITTERS[a.part]).length;
const g0 = grow(h, { ...base, critters: 0, gizmos: 0 }), g1 = grow(h, { ...base, critters: 1, gizmos: 1 }), g3 = grow(h, { ...base, critters: 3, gizmos: 1 }); ok(!count(g0) && count(g1) > 8 && count(g3) > count(g1), `critters come and go with their slider (0, ${count(g1)}, ${count(g3)})`);
ok(!g0.parts.some(p => ['clock', 'telly', 'teapot', 'fan'].includes(p.name)) && g1.parts.some(p => ['clock', 'telly', 'teapot', 'fan'].includes(p.name)), 'and so do the gizmos');
console.log(bad ? 'FAILED ' + bad : 'ok'); process.exit(bad ? 1 : 0);
