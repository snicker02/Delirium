/* zoo — the animals and gizmos side by side, for looking them over. node tools/zoo.mjs out.png [time] */
import fs from 'node:fs'; import { open } from './shot.mjs';
const [out, time = '0.35'] = process.argv.slice(2), b = await open();
try {
  const url = await b.js(`(async()=>{const e=delirium,{CRITTERS,ALLGIZMOS}=await import('./engine/critters.js?v='+e.version),ids=[...Object.keys(CRITTERS),...ALLGIZMOS],R=e.render;const parts=ids.map((n,i)=>{const g=CRITTERS[n],s=g?.38:.17,x=(i%6-2.5)*.66,y=1.05-Math.floor(i/6)*.78,a=g?.9:.35,c=Math.cos(a)*s,q=Math.sin(a)*s;return {name:n,n:1,data:new Float32Array([c,0,q,x, 0,s,0,y+(n==='moth'?.15:0), -q,0,c,0, 100+i*37,0,1,0, 0,0,g?${time}*6:0,g?g.gait:0])}});
    e.render.setWorld(null,{parts,baked:{v:new Float32Array(0),i:new Uint32Array(0)},rings:[],actors:0},1);Object.assign(e.cam,{yaw:0,pitch:.22,zoom:1.05,px:0,py:0});const c=await e.shot(1500,1100,24);return c.toDataURL('image/png').slice(22)})()`);
  fs.writeFileSync(out, Buffer.from(url, 'base64'));
} catch (e) { console.log('FAILED', e.message); process.exitCode = 1; } finally { if (b.errors.length) console.log(b.errors.join('\n').slice(0, 1500)); await b.close(); }
