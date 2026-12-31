/* tape.js — the piece of a song that goes into a video.
   A video is drawn frame by frame, slower or faster than it plays, so nothing can listen along. The piece is read from the
   file instead: levels() hears it as the browser's own AnalyserNode would at any moment, and sound() hands it over to be saved. */
export const RATE = 48000; const N = 1024, PRE = 1.2;
const W = Float32Array.from({ length: N }, (_, i) => (.42 - .5 * Math.cos(2 * Math.PI * i / N) + .08 * Math.cos(4 * Math.PI * i / N)) / N), COS = Float32Array.from({ length: N / 2 }, (_, i) => Math.cos(2 * Math.PI * i / N)), SIN = Float32Array.from({ length: N / 2 }, (_, i) => -Math.sin(2 * Math.PI * i / N));
const REV = Uint16Array.from({ length: N }, (_, i) => { let r = 0; for (let b = 1, k = N >> 1; k; b <<= 1, k >>= 1) if (i & b) r |= k; return r; });
function fft(a, b) { for (let s = 2; s <= N; s *= 2) { const h = s / 2, k = N / s; for (let i = 0; i < N; i += s) for (let j = 0; j < h; j++) { const c = COS[j * k], d = SIN[j * k], p = i + j, q = p + h, x = a[q] * c - b[q] * d, y = a[q] * d + b[q] * c; a[q] = a[p] - x; b[q] = b[p] - y; a[p] += x; b[p] += y; } } }
export class Tape {
  /* ch: left and right, beginning PRE seconds before the video does */
  constructor(ch, secs) { this.ch = ch; this.secs = secs; this.at = 0; this.rate = RATE; this.size = N; this.re = new Float32Array(N); this.im = new Float32Array(N); this.was = new Float32Array(N / 2); }
  rewind() { this.at = -PRE + .1; this.was.fill(0); }
  /* the loudness of every pitch just before now, as bytes: the same window, smoothing and range as an AnalyserNode */
  levels(bins) { const [L, R] = this.ch, e = Math.round((this.at + PRE) * RATE) - N; for (let i = 0; i < N; i++) { const k = e + i; this.re[REV[i]] = k >= 0 && k < L.length ? (L[k] + R[k]) * .5 * W[i] : 0; } this.im.fill(0); fft(this.re, this.im); for (let i = 0; i < bins.length; i++) { const v = this.was[i] = this.was[i] * .6 + .4 * Math.hypot(this.re[i], this.im[i]); bins[i] = Math.max(0, Math.min(255, 255 / 70 * (20 * Math.log10(v || 1e-9) + 100))); } }
  /* the sound of the video. In a perfect loop what comes after the end fades out under the beginning, as the picture does */
  sound(secs, fade = 0) { const n = Math.round(secs * RATE), a = Math.round(PRE * RATE), f = Math.round(fade * RATE), out = Math.min(n, Math.round(Math.min(.8, secs * .1) * RATE)), soft = Math.round(.01 * RATE); return this.ch.map(c => { const o = new Float32Array(n); for (let i = 0; i < n; i++) { let v = c[a + i] || 0; if (i < f) { const u = i / f * Math.PI / 2; v = v * Math.sin(u) + (c[a + n + i] || 0) * Math.cos(u); } else if (!f) v *= Math.min(1, i / soft, (n - i) / out); o[i] = Math.max(-1, Math.min(1, v)); } return o; }); }
}
/* reads `secs` seconds of the file from where the song is now, going round at its end. A whole song has to be unpacked for that, so of
   a very long one only the bytes in question are taken, where the format allows it */
export async function tapeOf(file, from, whole, secs, most = 720, loop = true) {
  let bytes = file, start = from; if (whole > most) { if (!/mpeg|mp3/i.test(file.type + file.name)) throw new Error('This song is too long for a video. Use one under ' + most / 60 + ' minutes'); const per = file.size / whole, a = Math.max(0, from - PRE - 2); bytes = file.slice(Math.floor(a * per), Math.ceil((from + secs + 8) * per)); start = from - a; }
  let b; try { b = await new OfflineAudioContext(2, 1, RATE).decodeAudioData(await bytes.arrayBuffer()); } catch { throw new Error('This browser cannot put that song into a video'); }
  const n = Math.ceil((secs + PRE) * RATE), m = b.length, at = Math.round((start - PRE) * RATE), first = from < PRE;
  return new Tape([0, 1].map(k => { const c = b.getChannelData(Math.min(k, b.numberOfChannels - 1)), o = new Float32Array(n); for (let i = 0; i < n; i++) { const j = at + i; o[i] = j < 0 && first || !loop && j >= m ? 0 : c[((j % m) + m) % m]; } return o; }), secs);
}
/* AAC plays everywhere; where the browser cannot make it, Opus */
export async function encodeSound(ch) {
  if (typeof AudioEncoder === 'undefined') throw new Error('no sound encoder'); let config = null; for (const codec of ['mp4a.40.2', 'opus']) { const c = { codec, sampleRate: RATE, numberOfChannels: 2, bitrate: 192000 }; try { if ((await AudioEncoder.isConfigSupported(c)).supported) { config = c; break; } } catch { /* the next */ } } if (!config) throw new Error('no sound encoder');
  const aac = config.codec !== 'opus', packets = []; let desc = null, bad = null; const enc = new AudioEncoder({ output(c, m) { if (!desc && m && m.decoderConfig && m.decoderConfig.description) { const d = m.decoderConfig.description; desc = new Uint8Array(d.buffer ? d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength) : d.slice(0)); } const b = new Uint8Array(c.byteLength); c.copyTo(b); packets.push(b); }, error(e) { bad = e; } });
  try { enc.configure(config); const n = ch[0].length, S = RATE / 2, pad = 4096;      // a little silence behind it, so that the last of it is let out
    for (let i = 0; i < n + pad; i += S) { const k = Math.min(S, n + pad - i), d = new Float32Array(k * 2); ch.forEach((c, j) => { if (i < n) d.set(c.subarray(i, Math.min(n, i + k)), j * k); }); const a = new AudioData({ format: 'f32-planar', sampleRate: RATE, numberOfFrames: k, numberOfChannels: 2, timestamp: Math.round(i / RATE * 1e6), data: d }); enc.encode(a); a.close(); while (enc.encodeQueueSize > 6 && !bad) await new Promise(r => setTimeout(r, 0)); }
    await enc.flush(); } finally { try { enc.close(); } catch { /* closed itself */ } }
  if (bad) throw bad; if (!packets.length) throw new Error('no sound came out'); if (!desc) desc = aac ? new Uint8Array([0x11, 0x90]) : null;
  return { aac, packets, desc, rate: RATE, per: aac ? 1024 : 960, skip: aac ? 0 : desc && desc.length > 11 ? desc[10] | desc[11] << 8 : 312, length: ch[0].length };
}
