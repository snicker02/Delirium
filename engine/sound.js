/* sound.js — what the music is doing: low, middle and high, each 0..1, smoothed */
export class Ear {
  constructor() { this.low = this.mid = this.high = this.hit = 0; this.kind = ''; this.name = ''; }
  get on() { return this.kind === 'mic' || !!(this.audio && !this.audio.paused); }
  #start() { this.stop(); this.ctx = this.ctx || new (window.AudioContext || window.webkitAudioContext)(); this.ctx.resume(); this.an = this.ctx.createAnalyser(); this.an.fftSize = 1024; this.an.smoothingTimeConstant = .6; this.bins = new Uint8Array(this.an.frequencyBinCount); this.top = .25; this.avg = 0; }
  async file(f) { this.#start(); const a = this.audio = new Audio(URL.createObjectURL(f)); a.loop = true; this.node = this.ctx.createMediaElementSource(a); this.node.connect(this.an); this.an.connect(this.ctx.destination); try { await a.play(); } catch (e) { this.stop(); throw new Error(e.name === 'NotAllowedError' ? 'Click the picture once, then add the song again' : 'This browser cannot play that file'); } this.kind = 'file'; this.name = f.name; }
  async mic() { const s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }); this.#start(); this.stream = s; this.node = this.ctx.createMediaStreamSource(s); this.node.connect(this.an); this.kind = 'mic'; this.name = 'Microphone'; }
  stop() { if (this.audio) { this.audio.pause(); URL.revokeObjectURL(this.audio.src); this.audio = null; } if (this.stream) { this.stream.getTracks().forEach(t => t.stop()); this.stream = null; } if (this.node) { this.node.disconnect(); this.node = null; } this.kind = ''; this.low = this.mid = this.high = this.hit = 0; }
  hear(dt) {
    if (!this.on || !this.an) { for (const k of ['low', 'mid', 'high', 'hit']) this[k] *= Math.exp(-dt * 5); return; }
    this.an.getByteFrequencyData(this.bins); const hz = this.ctx.sampleRate / this.an.fftSize, band = (a, b) => { let s = 0, n = 0; for (let i = Math.max(1, Math.floor(a / hz)); i <= Math.min(this.bins.length - 1, Math.ceil(b / hz)); i++) { s += this.bins[i]; n++; } return n ? s / n / 255 : 0; };
    const v = [band(30, 160), band(250, 1800), band(3000, 9000)]; this.top = Math.max(.25, this.top * Math.exp(-dt * .15), ...v);       // quiet songs count as much as loud ones
    ['low', 'mid', 'high'].forEach((k, i) => { const x = Math.min(1, v[i] / this.top), up = x > this[k]; this[k] += (x - this[k]) * (1 - Math.exp(-dt * (up ? 22 : 6))); });
    this.avg += (v[0] - this.avg) * Math.min(1, dt * 1.6); this.hit = Math.max(this.hit * Math.exp(-dt * 6), v[0] > this.avg * 1.22 && v[0] > .2 ? 1 : 0);
  }
}
