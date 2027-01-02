/* link.js — a picture as an address: every setting that is not as it usually is, the camera and the moment.
   What comes out of an address was written by somebody else, so only known settings with fitting values get in. */
import { isIris } from './iris.js?v=2.65.0';
const b64 = s => btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), un64 = s => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)));
const short = v => typeof v === 'number' ? +v.toPrecision(12) : v;
/* params: the list the panels are made of. skip: settings that belong to the person, not to the picture */
export const usable = (params, skip) => params.filter(p => p.id && !p.run && !skip.has(p.id));
export function pack(params, S, view) { const v = {}; for (const p of params) if (S[p.id] !== p.value) v[p.id] = short(S[p.id]); return b64(JSON.stringify({ v, c: view })); }
const num = (v, n = 1e7) => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= n;
export function fits(p, v) {
  if (p.type === 'gradient') return isIris(v); if (p.type === 'text') return typeof v === 'string' && v.length <= 200 && p.clean(v) === v;
  if (typeof p.value === 'boolean') return typeof v === 'boolean'; if (p.options) return p.options.some(o => (o.value ?? o) === v); if (typeof p.value === 'number') return num(v) && (p.min == null || v >= p.min - 1e-9) && (p.max == null || v <= p.max + 1e-9); return typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);
}
/* null when it is not one of ours */
export function unpack(params, text) {
  try {
    if (text.length > 6000) return null; const o = JSON.parse(un64(text)); if (!o || typeof o.v !== 'object' || typeof o.c !== 'object' || !o.v || !o.c) return null; const v = {}; for (const p of params) v[p.id] = Object.hasOwn(o.v, p.id) && fits(p, o.v[p.id]) ? o.v[p.id] : p.value;
    const c = {}; for (const [k, n] of Object.entries({ t: 0, s: 0, y: 0, q: 0, ly: 0, lp: 0, b: 0, l: 0, w: 0, i: 0, f: 0 })) if (num(o.c[k])) c[k] = o.c[k]; for (const [k, n] of [['p', 3], ['m', 5], ['g', 9], ['h', 12]]) if (Array.isArray(o.c[k]) && o.c[k].length === n && o.c[k].every(x => num(x))) c[k] = o.c[k]; if (Array.isArray(o.c.d)) c.d = o.c.d; return { v, c };
  } catch { return null; }
}
