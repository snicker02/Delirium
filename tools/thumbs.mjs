/* thumbs — draws the picture of every preset for the Looks gallery: thumbs/<name>.jpg */
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { open } from './shot.mjs';
const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '../thumbs'), b = await open();
try {
  /* names on the command line: only those */
  const only = process.argv.slice(2), names = (await b.js('delirium.looks.map(l=>l[0])')).filter(n => !only.length || only.includes(n));
  for (const n of names) { const d = await b.js(`(async()=>{const i=delirium.looks.findIndex(l=>l[0]===${JSON.stringify(n)});await delirium.pic.app.pick(delirium.looks[i][0]);const o=delirium.looks[i][2]||{},v=delirium.looks[i][1];if(v.place){while(!delirium.city.b)await new Promise(r=>setTimeout(r,50));delirium.travel(0);delirium.trip.s=o.at;delirium.travel(0)}if(o.t)delirium.time=o.t;Object.assign(delirium.cam,o.t?{zoom:1.05,py:0}:{zoom:1.3,py:.12});return (await delirium.shot(480,300,40)).toDataURL('image/jpeg',.86).slice(23)})()`); fs.writeFileSync(path.join(DIR, n.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '.jpg'), Buffer.from(d, 'base64')); }
  console.log(names.length + ' pictures', b.errors.join('\n'));
} finally { await b.close(); }
