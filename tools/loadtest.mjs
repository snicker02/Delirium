/* loadtest — index.html asks for every module of the app at once. Is its list the one main.js needs?
   node tools/loadtest.mjs        checks it
   node tools/loadtest.mjs list   writes the right one */
import fs from 'node:fs'; import path from 'node:path';
const root = new URL('..', import.meta.url), read = f => fs.readFileSync(new URL(f, root), 'utf8'), seen = new Set();
(function walk(f) { if (seen.has(f)) return; seen.add(f); for (const m of read(f).matchAll(/(?:^|;|\})\s*(?:import|export)\s[^;()]*?from\s*'([^']+)'/gm)) walk(path.posix.join(path.posix.dirname(f), m[1].split('?')[0])); })('main.js');
const need = [...seen].map(f => f.replace(/\.js$/, ''));
if (process.argv[2] === 'list') console.log(need.join(' '));
else {
  const page = read('index.html'), has = /MODULES = '([^']+)'/.exec(page)[1].split(' '), v = /VERSION = '([^']+)'/.exec(read('main.js'))[1]; let bad = 0; const is = (ok, t) => { console.log((ok ? 'ok   ' : 'FAIL ') + t); if (!ok) bad++; };
  const lack = need.filter(f => !has.includes(f)), extra = has.filter(f => !need.includes(f));
  is(!lack.length, 'none is missing ' + lack.join(' ')); is(!extra.length, 'none is there for nothing ' + extra.join(' ')); is(page.split('.js?v=' + v).length - 1 >= 3 && !/\?v=(?!1\.0\.1)\d/.test(page.replaceAll('?v=' + v, '')), 'all of them in version ' + v); process.exit(bad ? 1 : 0);
}
