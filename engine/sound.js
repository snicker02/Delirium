/* sound.js — what the music is doing: low, middle and high, each 0..1, smoothed */
/* the last song is kept in this browser only, so that it is still there next time. Nothing is ever sent anywhere */
const BASE = 'DeliriumSong', SHELF = 'song', KEY = 'last', MOST = 200e6;
const base = () => new Promise((ok, no) => { const q = indexedDB.open(BASE, 1); q.onupgradeneeded = () => q.result.createObjectStore(SHELF); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); q.onblocked = () => no(new Error('busy')); });
const ask = async (how, fn) => { const db = await base(); try { return await new Promise((ok, no) => { const t = db.transaction(SHELF, how), q = fn(t.objectStore(SHELF)); t.oncomplete = () => ok(q.result); t.onerror = t.onabort = () => no(t.error || new Error('no room')); }); } finally { db.close(); } };
/* kind: 'file' while a song plays or is paused, 'mic' while it listens to the room, '' when all is quiet. The song itself stays until there is another */
export class Ear {
  constructor() { this.low = this.mid = this.high = this.hit = 0; this.kind = ''; this.song = this.audio = null; this.songName = ''; this.loud = 1; this.loop = true; this.gain = () => [1, 1, 1]; this.changed = () => {}; }
  get on() { return !!this.tape || this.kind === 'mic' || !!(this.audio && !this.audio.paused); }
  get name() { return this.kind === 'mic' ? 'Microphone' : this.songName; }
  get now() { return this.audio ? this.audio.currentTime : 0; }
  get length() { const d = this.audio ? this.audio.duration : 0; return Number.isFinite(d) ? d : 0; }
  #start() { this.ctx = this.ctx || new (window.AudioContext || window.webkitAudioContext)(); this.ctx.resume(); this.top = .25; this.avg = 0; }
  #ear() { const a = this.ctx.createAnalyser(); a.fftSize = 1024; a.smoothingTimeConstant = .6; this.bins = new Uint8Array(a.frequencyBinCount); return a; }
  #still() { this.low = this.mid = this.high = this.hit = 0; }
  #hush() { if (!this.stream) return; this.stream.getTracks().forEach(t => t.stop()); this.stream = null; this.micNode.disconnect(); this.micNode = null; }
  /* a song that is there, but silent */
  #hold(f, name) { const a = new Audio(); a.preload = 'metadata'; a.src = URL.createObjectURL(f); a.loop = this.loop; for (const e of ['play', 'pause', 'loadedmetadata', 'seeked']) a.addEventListener(e, () => { if (this.audio === a) this.changed(); }); a.addEventListener('ended', () => { if (this.audio === a) this.stop(); }); return { a, f, name, node: null }; }
  #lay(q) { this.#drop(); this.deck = q; this.audio = q.a; this.song = q.f; this.songName = q.name; }
  #drop() { const q = this.deck; if (!q) return; this.deck = this.audio = this.song = null; this.songName = ''; q.a.pause(); URL.revokeObjectURL(q.a.src); if (q.node) { q.node.disconnect(); q.an.disconnect(); q.vol.disconnect(); } }
  async #run(q) { this.#start(); if (!q.node) { q.node = this.ctx.createMediaElementSource(q.a); q.an = this.#ear(); q.vol = this.ctx.createGain(); q.node.connect(q.an); q.an.connect(q.vol); q.vol.connect(this.ctx.destination); } q.vol.gain.value = this.loud * this.loud; await q.a.play(); }
  /* another song. One that this browser cannot play leaves the last one where it was */
  async file(f) { const q = this.#hold(f, f.name), was = this.audio && !this.audio.paused; if (was) this.audio.pause(); let late = false; try { await this.#run(q); } catch (e) { if (e.name !== 'NotAllowedError') { q.a.src = ''; if (was) this.audio.play().catch(() => {}); throw new Error('This browser cannot play that file'); } late = true; } this.#hush(); this.#lay(q); this.an = q.an; this.kind = late ? '' : 'file'; this.changed(); this.kept = this.#keep(f); if (late) throw new Error('Your song is ready: press Play'); }
  async #keep(f) { try { if (f.size > MOST) { await ask('readwrite', s => s.delete(KEY)); return false; } await ask('readwrite', s => s.put({ blob: f, name: f.name }, KEY)); return true; } catch { return false; } }
  /* the one from last time, ready to play */
  async restore() { try { const q = await ask('readonly', s => s.get(KEY)); if (!q || !q.blob || this.song) return false; this.#lay(this.#hold(q.blob, q.name || 'Your song')); this.changed(); return true; } catch { return false; } }
  async play() { const q = this.deck; if (!q) return; try { await this.#run(q); } catch (e) { if (e.name === 'AbortError') return; throw new Error(e.name === 'NotAllowedError' ? 'Click the picture once, then press Play again' : 'This browser cannot play that file'); } if (this.deck !== q) return; this.#hush(); this.an = q.an; this.kind = 'file'; this.changed(); }
  pause() { if (this.kind === 'file') { this.audio.pause(); this.changed(); } }
  seek(t) { if (!this.audio || !this.length) return; if (!this.kind && t > 0) this.kind = 'file'; this.audio.currentTime = Math.max(0, Math.min(this.length - .05, t)); this.changed(); }
  /* put in place for a video without being played */
  cueUp() { if (this.song && this.kind !== 'file') { this.#hush(); this.kind = 'file'; this.changed(); } }
  volume(v) { this.loud = v; if (this.deck && this.deck.vol) this.deck.vol.gain.value = v * v; this.changed(); }
  again(on) { this.loop = on; if (this.audio) this.audio.loop = on; this.changed(); }
  async forget() { this.stop(); this.#drop(); this.changed(); try { await ask('readwrite', s => s.delete(KEY)); } catch { /* it was never kept */ } }
  /* from here on it hears a piece of the song off a tape (tape.js), in the time of a video. Without one: silence */
  cue(tape) { this.low = this.mid = this.high = this.hit = 0; this.tape = tape || null; if (!tape) return; this.bins = this.bins || new Uint8Array(512); this.avg = 0; this.top = .25; tape.rewind(); while (tape.at < -.001) this.hear(Math.min(1 / 60, -tape.at)); tape.at = 0; }
  async mic() { const s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }); this.#hush(); if (this.audio) this.audio.pause(); this.#start(); this.stream = s; this.micNode = this.ctx.createMediaStreamSource(s); this.an = this.#ear(); this.micNode.connect(this.an); this.kind = 'mic'; this.changed(); }
  /* quiet, and the song back at its beginning. It stays */
  stop() { this.#hush(); this.kind = ''; if (this.audio) { this.audio.pause(); if (this.audio.currentTime) this.audio.currentTime = 0; } this.#still(); this.changed(); }
  hear(dt) { if (this.tape) { const n = Math.max(1, Math.round(dt * 60)); for (let i = 0; i < n; i++) { this.tape.at += dt / n; this.#listen(dt / n); } } else this.#listen(dt); }
  #listen(dt) {
    const T = this.tape; if (!T && (!this.on || !this.an)) { for (const k of ['low', 'mid', 'high', 'hit']) this[k] *= Math.exp(-dt * 5); return; }
    if (T) T.levels(this.bins); else this.an.getByteFrequencyData(this.bins); const hz = T ? T.rate / T.size : this.ctx.sampleRate / this.an.fftSize, band = (a, b) => { let s = 0, n = 0; for (let i = Math.max(1, Math.floor(a / hz)); i <= Math.min(this.bins.length - 1, Math.ceil(b / hz)); i++) { s += this.bins[i]; n++; } return n ? s / n / 255 : 0; };
    const v = [band(30, 160), band(250, 1800), band(3000, 9000)]; this.top = Math.max(.25, this.top * Math.exp(-dt * .15), ...v);       // quiet songs count as much as loud ones
    const G = this.gain(); ['low', 'mid', 'high'].forEach((k, i) => { const x = Math.min(1, v[i] / this.top * G[i]), up = x > this[k]; this[k] += (x - this[k]) * (1 - Math.exp(-dt * (up ? 22 : 6))); });
    this.avg += (v[0] - this.avg) * Math.min(1, dt * 1.6); this.hit = Math.max(this.hit * Math.exp(-dt * 6), v[0] > this.avg * 1.22 && v[0] > .2 ? Math.min(1, G[0]) : 0);
  }
}
