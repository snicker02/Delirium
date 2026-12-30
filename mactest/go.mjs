import { webkit, devices } from 'playwright';
const [url, dev, out, wait = '30'] = process.argv.slice(2);
const b = await webkit.launch(); const c = await b.newContext(dev === 'mac' ? { viewport: { width: 1280, height: 800 } } : devices[dev]); const p = await c.newPage();
p.on('console', m => { if (['error', 'warning'].includes(m.type())) console.log('[' + m.type() + ']', m.text().slice(0, 600)); }); p.on('pageerror', e => console.log('[pageerror]', String(e.stack || e).slice(0, 900))); p.on('requestfailed', r => console.log('[failed]', r.url(), r.failure()?.errorText)); p.on('crash', () => console.log('[CRASH]'));
await p.goto(url, { waitUntil: 'load' }).catch(e => console.log('goto', e.message));
console.log(await p.evaluate(() => { const g = document.createElement('canvas').getContext('webgl2'); return navigator.userAgent + ' | webgl2 ' + !!g + (g ? ' ' + g.getParameter(g.VERSION) : ''); }));
const t = Date.now(); while (Date.now() - t < wait * 1000) { const s = await p.evaluate(() => { const l = document.getElementById('load'); return l && l.className !== 'off' ? l.innerText.replace(/\s+/g, ' ') : 'STARTED'; }).catch(e => e.message); if (/STARTED|Try again/.test(s)) { console.log(((Date.now() - t) / 1000).toFixed(1) + 's', s); break; } if (Date.now() - t > wait * 1000 - 600) console.log('still:', s); await p.waitForTimeout(500); }
await p.waitForTimeout(2500); await p.screenshot({ path: out }).catch(e => console.log(e.message)); await b.close();
