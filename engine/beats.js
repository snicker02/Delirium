/* beats.js — where the beats of a song are, and a camera that moves in time with them.
   The whole song is read once, in this browser: how suddenly it gets louder, in the bass and above it, then the tempo, then the
   row of beats that fits both best. So every move can begin in good time and arrive exactly on the beat, slowly and softly, and a saved
   video moves as the screen did. For the microphone there is no looking ahead: there a move begins with the beat. */
export const BEATCAM = { none: 'Off', side: 'Turns from side to side', near: 'Glides closer and back', round: 'A step further every time', mix: 'A bit of everything' };
export const EVERY = { auto: 'As it suits the song', 1: 'Every beat', 2: 'Every 2 beats', 4: 'Every 4 beats', 8: 'Every 8 beats' };
const HOP = 128, ease = x => x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x), mod = (a, n) => ((a % n) + n) % n;
/* x: the sound, one channel, rate samples a second. Out: { beats in seconds, period, force of each } */
export function findBeats(x, rate) {
  const n = Math.floor(x.length / HOP), dt = HOP / rate, E = new Float32Array(n); if (n < 200) return { beats: [], period: .5, force: [] };
  const a = 1 - Math.exp(-2 * Math.PI * 150 / rate); let lp = 0, l0 = 0, h0 = 0; for (let i = 0; i < n; i++) { let l = 0, h = 0; for (let k = i * HOP; k < (i + 1) * HOP; k++) { lp += a * (x[k] - lp); const r = x[k] - lp; l += lp * lp; h += r * r; } l = Math.log(1e-6 + l / HOP); h = Math.log(1e-5 + h / HOP); E[i] = i ? 1.3 * Math.max(0, l - l0) + Math.max(0, h - h0) : 0; l0 = l; h0 = h; }
  /* smooth, and measured against what is usual around it */
  const S = new Float32Array(n); for (let i = 0; i < n; i++) { let s = 0, w = 0; for (let k = -3; k <= 3; k++) if (E[i + k] !== undefined) { const g = Math.exp(-k * k / 4); s += g * E[i + k]; w += g; } S[i] = s / w; }
  const W = Math.round(1.5 / dt), sum = new Float64Array(n + 1); for (let i = 0; i < n; i++) sum[i + 1] = sum[i] + S[i]; for (let i = 0; i < n; i++) { const p = Math.max(0, i - W), q = Math.min(n, i + W); E[i] = Math.max(0, S[i] - (sum[q] - sum[p]) / (q - p)); }
  let sd = 0; for (const v of E) sd += v * v; sd = Math.sqrt(sd / n) || 1; for (let i = 0; i < n; i++) E[i] /= sd;
  /* the tempo: which distance fits itself best, those near 115 a minute first */
  let best = 0, per = Math.round(.52 / dt); const from = Math.round(.32 / dt), to = Math.round(1.05 / dt), ac = new Float64Array(to * 2 + 2); for (let L = from; L < ac.length; L++) { let s = 0; for (let i = L; i < n; i++) s += E[i] * E[i - L]; ac[L] = s / (n - L); }
  for (let L = from; L <= to; L++) { const two = Math.max(ac[2 * L - 1] || 0, ac[2 * L] || 0, ac[2 * L + 1] || 0), v = (ac[L] + .5 * two) * Math.exp(-.5 * (Math.log2(L * dt / .52) / .9) ** 2); if (v > best) { best = v; per = L; } }
  /* the best row of beats: each strong by itself and about one period after the one before */
  const D = new Float64Array(n), P = new Int32Array(n).fill(-1); for (let i = 0; i < n; i++) { let b = 0, w = -1; for (let k = Math.max(0, i - 2 * per); k <= i - Math.round(per / 2); k++) { const g = Math.log((i - k) / per), v = D[k] - 90 * g * g; if (v > b) { b = v; w = k; } } D[i] = E[i] + b; P[i] = w; }
  let e = n - 1; for (let i = Math.max(0, n - 2 * per); i < n; i++) if (D[i] > D[e]) e = i; const beats = [], force = []; for (; e >= 0; e = P[e]) { beats.push((e + .5) * dt); force.push(E[e]); } beats.reverse(); force.reverse();
  /* the quiet before the first and after the last: the same pace goes on */
  const p = per * dt; while (beats.length && beats[0] > p) { beats.unshift(beats[0] - p); force.unshift(0); } while (beats.length && beats.at(-1) < x.length / rate - p) { beats.push(beats.at(-1) + p); force.push(0); } return { beats, period: p, force };
}
export async function readBeats(file) { const bytes = await file.arrayBuffer(); let b = null; for (const r of [11025, 22050, 44100]) try { b = await new OfflineAudioContext(1, 1, r).decodeAudioData(bytes.slice(0)); break; } catch { /* the next */ } if (!b) throw new Error('not to be read'); const c = b.getChannelData(0), o = b.numberOfChannels > 1 ? b.getChannelData(1) : null, x = o ? c.map((v, i) => (v + o[i]) * .5) : c; await new Promise(r => setTimeout(r)); return findBeats(x, b.sampleRate); }

const rnd = (a, b) => { let x = Math.imul(a + 7 | 0, 374761393) + Math.imul(b | 0, 668265263) | 0; x = Math.imul(x ^ x >>> 13, 1274126177); return ((x ^ x >>> 16) >>> 0) / 4294967296; };
/* where move j of each kind goes: turned, tipped, closer, leaning, and how far round */
const GOALS = {
  side: j => ({ yaw: (j & 1 ? 1 : -1) * (.30 + .20 * rnd(j, 1)), pitch: .05 * (rnd(j, 2) - .5), near: 0, lean: 0, turn: 0 }), near: j => ({ yaw: .10 * (rnd(j, 1) - .5), pitch: 0, near: j & 1 ? .34 + .16 * rnd(j, 3) : -.06, lean: 0, turn: 0 }),
  round: j => ({ yaw: 0, pitch: .05 * (j & 1 ? 1 : -1), near: 0, lean: 0, turn: j }), mix: j => ({ yaw: (j & 1 ? 1 : -1) * (.08 + .44 * rnd(j, 1)), pitch: .22 * (rnd(j, 2) - .45), near: [0, .36, -.08, .2][mod(j, 4)] * (.6 + .6 * rnd(j, 3)), lean: .09 * (rnd(j, 4) - .5) * 2, turn: 0 }) };
const KEYS = ['yaw', 'pitch', 'near', 'lean', 'turn'], REST = { yaw: 0, pitch: 0, near: 0, lean: 0, turn: 0, flow: 1 };
export class Conductor {
  constructor() { this.t = 0; this.w = 0; this.grid = null; this.file = null; this.live = []; this.base = null; this.was = 0; this.quiet = false; this.slide = this.last = null; }
  /* read the beats of a song, once */
  learn(file) { if (file === this.file) return this.reading; this.file = file; this.grid = null; this.marks = null; this.reading = file ? readBeats(file).then(g => { if (this.file === file) { this.grid = g.beats.length > 3 ? g : null; this.marks = null; this.base = null; } }, () => {}) : Promise.resolve(); return this.reading; }
  /* on: should it move at all. at: where in the song that is, or null for the microphone. Gives true as long as something moves */
  step(dt, on, at, ear) {
    if (this.slide && (this.slide.k -= dt / 1.1) <= 0) this.slide = null; if (at != null && Math.abs(at - this.t) > .25 && this.w > 0 && this.last) this.slide = { from: this.last, k: 1 };      // another place in the song: over to it softly
    if (at != null) this.t = Math.abs(at - this.t) > .25 ? at : this.t + (on ? dt : 0) + (at - this.t - (on ? dt : 0)) * .12; else this.t += dt;
    if (on && (at == null || !this.grid)) { const hit = ear.hit > .6; if (hit && !this.was && (!this.live.length || this.t - this.live.at(-1) > 1.05 || this.t < this.live.at(-1))) { if (this.live.length && this.t < this.live.at(-1)) this.live = []; this.live.push(this.t); } this.was = hit; }
    const w = this.w; this.w = Math.max(0, Math.min(1, w + (on ? dt / 1.2 : -dt / 1.2))); if (!this.w) this.base = null; return this.w > 0 && (on || this.w !== w);
  }
  /* the arrivals, every so many beats, beginning with the strongest of them */
  #arrive(every) { if (this.marks && this.marks.every === every) return this.marks; const g = this.grid; let n = +every || [1, 2, 4, 8].find(k => k * g.period > 1.15) || 8, off = 0, most = -1; for (let o = 0; o < n; o++) { let s = 0, c = 0; for (let i = o; i < g.beats.length; i += n) { s += Math.min(4, g.force[i]); c++; } if (c && s / c > most) { most = s / c; off = o; } } const L = []; for (let i = off; i < g.beats.length; i += n) L.push(g.beats[i]); L.every = every; L.off = off; return this.marks = L; }
  /* between which moves it is, and how far. slow: a short time allows only a small move */
  #where(every) {
    if (this.grid) { const L = this.#arrive(every); let a = 0, b = L.length; while (a < b) { const m = a + b >> 1; L[m] <= this.t ? a = m + 1 : b = m; } const p = a ? L[a - 1] : Math.min(0, L[0] - 2), q = a < L.length ? L[a] : p + 2, d = Math.max(.1, q - p), u = (this.t - p) / d; return { j: a, u, d }; }
    const L = this.live; if (!L.length) return { j: 0, u: 0, d: 1 }; return { j: L.length, u: Math.min(1, Math.max(0, this.t - L.at(-1)) / .95), d: .95 };
  }
  /* how the camera stands off from where it would be */
  pose(mode, much, every) {
    if (!(this.w > 0) || this.quiet || !GOALS[mode]) return null; const { j, u, d } = this.#where(every), A = GOALS[mode](j), B = GOALS[mode](j + 1), k = ease(u), w = ease(this.w) * much * Math.min(1, .25 + .75 * d / 1.1), o = {}; for (const q of KEYS) o[q] = A[q] + (B[q] - A[q]) * k;
    this.base ??= o.turn; const turn = (o.turn - this.base) * .42; o.turn = (mod(turn + Math.PI, 2 * Math.PI) - Math.PI); for (const q of ['yaw', 'pitch', 'near', 'lean']) o[q] *= w; o.turn *= ease(this.w); if (this.slide) { const s = ease(this.slide.k), f = this.slide.from; for (const q of KEYS) { let e = f[q] - o[q]; if (q === 'turn') e = Math.atan2(Math.sin(e), Math.cos(e)); o[q] += e * s; } } this.last = o; o.flow = 1 + .8 * Math.min(1, much) * ease(this.w) * (6 * Math.min(1, u) * (1 - Math.min(1, u)) - 1) * (mode === 'round' || mode === 'mix' ? 1 : 0); return o;
  }
  get state() { return [this.t, this.w, this.base]; } set state(s) { [this.t, this.w, this.base] = s; }
  /* the beats between two moments of the song, in seconds from the first. Round its end if it starts again */
  between(from, secs, whole) { if (!this.grid) return []; const out = []; for (let lap = 0; lap < 20; lap++) { for (const b of this.grid.beats) { const t = b - from + lap * whole; if (t > 0 && t < secs) out.push(t); } if (!(whole > 0) || (lap + 1) * whole - from > secs) break; } return out; }
}
/* keyframes: every one between the first and the last comes to the beat nearest to it, in the same order */
export function onBeats(stops, beats) {
  const S = stops.slice(), n = S.length; if (beats.length < 2) return S; for (let i = 1; i < n - 1; i++) { const lo = S[i - 1] + .19, hi = stops[n - 1] - .2 * (n - 1 - i); let b = null; for (const t of beats) if (t >= lo && t <= hi && (b === null || Math.abs(t - stops[i]) < Math.abs(b - stops[i]))) b = t; S[i] = b === null ? Math.max(lo + .01, Math.min(hi, stops[i])) : b; } return S;
}
export const STILL = REST;
