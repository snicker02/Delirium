/* sheet — several moments on one contact sheet, for looking things over.
   node tools/sheet.mjs out.png WxH columns '<js>' '<js>' … — each piece of js runs in the page before its picture; s({…}) sets settings, t(sec) the time, at(dist) moves along the route */
import fs from 'node:fs'; import { open } from './shot.mjs';
const [out, size, cols, ...L] = process.argv.slice(2), [w, h] = size.split('x').map(Number), b = await open({ w: 900, h: 600 });
try {
  await b.js(`window.s=v=>delirium.kit.setAll({motion:false,...v});window.t=v=>{delirium.time=v};window.at=async(d,ly=0,lp=0)=>{const e=delirium;while(!e.city.b)await new Promise(r=>setTimeout(r,50));e.travel(0);e.trip.s=d;e.trip.ly=ly;e.trip.lp=lp;e.trip.idle=0;e.travel(0)};window.sheet=document.createElement('canvas');sheet.width=${w * cols};sheet.height=${h * Math.ceil(L.length / cols)};0`);
  for (let i = 0; i < L.length; i++) console.log(i + 1, await b.js(`(async()=>{${L[i]};const q=performance.now(),c=await delirium.shot(${w},${h},14);sheet.getContext('2d').drawImage(c,${(i % cols) * w},${Math.floor(i / cols) * h});return Math.round(performance.now()-q)+' ms '+JSON.stringify(delirium.drawn)})()`));
  fs.writeFileSync(out, Buffer.from((await b.js("sheet.toDataURL('image/png').slice(22)")), 'base64'));
} catch (e) { console.log('FAILED', e.message); process.exitCode = 1; } finally { if (b.errors.length) console.log(b.errors.join('\n').slice(0, 1500)); await b.close(); }
