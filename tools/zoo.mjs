/* zoo — the animals and gizmos side by side, for looking them over. node tools/zoo.mjs out.png [time]
   node tools/zoo.mjs out.png new: only the fractals and spirals, larger and seen from above */
import fs from 'node:fs'; import { open } from './shot.mjs';
const [out, time = '0.35'] = process.argv.slice(2), b = await open();
try {
  const url = await b.js(`(async()=>{const e=delirium,{CRITTERS,ODDITIES,TALL}=await import('./engine/critters.js?v='+e.version),ids=[...Object.keys(CRITTERS),...ODDITIES],R=e.render;const parts=ids.map((n,i)=>{const g=CRITTERS[n],s=g?.32:TALL.includes(n)?.14:.18,x=(i%8-3.5)*.56,y=1.15-Math.floor(i/8)*.66,a=g?.9:.35,c=Math.cos(a)*s,q=Math.sin(a)*s;return {name:n,n:1,data:new Float32Array([c,0,q,x, 0,s,0,y, -q,0,c,0, 100+i*37,0,1,0, 0,0,g?${+time || .35}*6:0,g?g.gait:0])}});
    if(${time === 'new'}){const {ALLFRACTALS,ALLSPIRALS}=await import('./engine/fractals.js?v='+e.version);parts.length=0;[...ALLFRACTALS,...ALLSPIRALS].forEach((n,i)=>{const s=TALL.includes(n)?.24:.34,x=(i%5-2)*.82,y=.92-Math.floor(i/5)*.88,k=Math.cos(.5)*s,q=Math.sin(.5)*s;parts.push({name:n,n:1,data:new Float32Array([s,0,0,x, 0,k,-q,y, 0,q,k,.6, 100+i*37,0,1,0, 0,0,0,0])})})}
    e.render.setWorld(null,{parts,baked:{v:new Float32Array(0),i:new Uint32Array(0)},rings:[],actors:0},1);Object.assign(e.cam,{yaw:0,pitch:.22,zoom:1.05,px:0,py:0});const c=await e.shot(1500,1100,24);return c.toDataURL('image/png').slice(22)})()`);
  fs.writeFileSync(out, Buffer.from(url, 'base64'));
} catch (e) { console.log('FAILED', e.message); process.exitCode = 1; } finally { if (b.errors.length) console.log(b.errors.join('\n').slice(0, 1500)); await b.close(); }
