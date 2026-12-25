/* shot — render pictures in headless Chrome.
   node tools/shot.mjs out.png '{"host":"skull"}' '{"yaw":0.3,"zoom":1}' WxH [samples]
   Any number of [out settings camera size] groups may follow one another with --. */
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { spawn } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), CH = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
export async function open(o = {}) {
  const srv = http.createServer((q, r) => { const f = path.join(ROOT, q.url.split('?')[0].replace(/\/$/, '/index.html')); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f)); });
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ep-')), port = srv.address().port;
  const ch = spawn(CH, ['--headless=new', '--remote-debugging-port=0', '--user-data-dir=' + dir, '--no-first-run', '--autoplay-policy=no-user-gesture-required', '--mute-audio', '--host-resolver-rules=MAP gc.zgo.at 0.0.0.0', `--window-size=${o.w || 1440},${o.h || 900}`, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  const url = await new Promise((ok, no) => { let s = ''; ch.stderr.on('data', d => { s += d; const m = s.match(/ws:\/\/\S+/); if (m) ok(m[0]); }); setTimeout(() => no(new Error('chrome did not start')), 20000); });
  const base = 'http://' + new URL(url).host, tab = (await (await fetch(base + '/json')).json()).find(t => t.type === 'page'), ws = new WebSocket(tab.webSocketDebuggerUrl); await new Promise(r => { ws.onopen = r; });
  let id = 0; const wait = new Map(), errors = []; ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id) { const w = wait.get(d.id); wait.delete(d.id); d.error ? w[1](new Error(d.error.message)) : w[0](d.result); } else if (d.method === 'Runtime.exceptionThrown') errors.push(d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text); else if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') errors.push(d.params.args.map(a => a.value || a.description).join(' ')); };
  const send = (method, params = {}) => new Promise((a, b) => { wait.set(++id, [a, b]); ws.send(JSON.stringify({ id, method, params })); });
  const js = async e => { const r = await send('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
  await send('Runtime.enable'); await send('Page.enable'); await send('Emulation.setDeviceMetricsOverride', { width: o.w || 1440, height: o.h || 900, deviceScaleFactor: 1, mobile: !!o.mobile }); if (o.mobile) await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  if (o.init) await send('Page.addScriptToEvaluateOnNewDocument', { source: o.init });
  await send('Page.navigate', { url: `http://127.0.0.1:${port}/` });
  for (let i = 0; i < 150; i++) { if (await js('!!(window.delirium && delirium.stats.parts)')) break; if (errors.length) break; await new Promise(r => setTimeout(r, 100)); }
  const sleep = t => new Promise(r => setTimeout(r, t));
  return { js, send, errors, sleep, async png(f) { const r = await send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(f, Buffer.from(r.data, 'base64')); }, async close() { try { await send('Browser.close'); } catch (e) { ch.kill(); } srv.close(); await sleep(300); try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) {} } };
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const groups = [[]]; process.argv.slice(2).forEach(a => a === '--' ? groups.push([]) : groups.at(-1).push(a));
  const b = await open();
  try {
    if (b.errors.length) throw new Error(b.errors.join('\n'));
    for (const [out, set = '{}', cam = '{}', size = '1100x1100', smp = '24'] of groups) {
      const [w, h] = size.split('x').map(Number);
      const r = await b.js(`(async()=>{const e=delirium;const miss=Object.keys(${set}).filter(k=>e.kit.get(k)===undefined);e.kit.setAll(${set});Object.assign(e.cam,{yaw:.34,pitch:.1,zoom:1,px:0,py:0},${cam});const t=performance.now();const c=await e.shot(${w},${h},${smp});return [c.toDataURL('image/png').slice(22),JSON.stringify(e.stats),Math.round(performance.now()-t),miss.join()]})()`);
      fs.writeFileSync(out, Buffer.from(r[0], 'base64')); console.log(out, r[1], r[2] + ' ms', r[3] ? '*** NO SUCH SETTING ' + r[3] : '');
    }
  } catch (e) { console.log('FAILED', e.message, b.errors.join('\n')); process.exitCode = 1; } finally { await b.close(); }
}
