/* player.js — everything for the music in one box: play, pause, stop, where in the song, how loud, again and again or once.
   Simple has one in its Music tab and Full one in its Music section; both show the same song.
   app: { ear, busy(), play(), pick(), mic(), forget(), loud(v), again(on) }. extra: with the buttons that Full has as settings */
import { h } from './simple.js?v=2.63.1';
const svg = d => `<svg viewBox="0 0 20 20" aria-hidden="true">${d}</svg>`, PLAY = svg('<path d="M6 3.500l10.500 6.500L6 16.500z" fill="currentColor"/>'), PAUSE = svg('<path d="M7 4v12M13 4v12" stroke-width="3"/>'), STOP = svg('<rect x="4.500" y="4.500" width="11" height="11" rx="1.500" fill="currentColor"/>'), LOUD = svg('<path d="M3 7.500v5h3l4 3.500V4L6 7.500zM13 7a4 4 0 010 6M15.500 4.500a7.500 7.500 0 010 11"/>'), MUTE = svg('<path d="M3 7.500v5h3l4 3.500V4L6 7.500zM13 7.500l5 5M18 7.500l-5 5"/>'), AGAIN = svg('<path d="M4 9.500V8a2.500 2.500 0 012.500-2.500h9M13 3l2.500 2.500L13 8M16 10.500V12a2.500 2.500 0 01-2.500 2.500h-9M7 17l-2.500-2.500L7 12"/>');
const clock = s => Number.isFinite(s) ? Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0') : '–:––';
export class Player {
  constructor(app, extra) {
    this.app = app; const E = app.ear, b = (cls, tip, pic, fn) => { const x = h('button', { type: 'button', class: 'pl-b ' + cls, title: tip, 'aria-label': tip, onclick: () => { if (!app.busy()) fn(); this.sync(); } }); x.innerHTML = pic; return x; }, r = (tip, max, step, fn) => { const x = h('input', { type: 'range', min: 0, max, step, 'aria-label': tip, title: tip }); x.addEventListener('input', () => { if (!app.busy()) fn(+x.value); this.sync(); }); return x; };
    this.name = h('b', { class: 'pl-name' }); this.state = h('span', { class: 'pl-state' });
    this.go = b('pl-go', 'Play', PLAY, () => { E.kind === 'file' && !E.audio.paused ? E.pause() : app.play(); }); this.halt = b('', 'Stop, back to the beginning. The song stays', STOP, () => E.stop());
    this.less = b('pl-t', 'Back 10 seconds', '−10', () => E.seek(E.now - 10)); this.more = b('pl-t', 'Forward 10 seconds', '+10', () => E.seek(E.now + 10)); this.round = b('', 'Play it again and again', AGAIN, () => app.again(!E.loop));
    this.at = r('Where in the song', 1, .1, v => E.seek(v)); this.t0 = h('span'); this.t1 = h('span'); this.quiet = b('pl-s', 'Sound on or off', LOUD, () => app.loud(E.loud > 0 ? 0 : this.was || 1)); this.vol = r('Volume', 1, .01, v => app.loud(v));
    this.deck = h('div', { class: 'pl-deck' }, h('div', { class: 'pl-row' }, this.less, this.go, this.more, this.halt, this.round), h('div', { class: 'pl-line' }, this.t0, this.at, this.t1), h('div', { class: 'pl-line' }, this.quiet, this.vol));
    const c = (text, fn) => h('button', { type: 'button', class: 'sb-c', text, onclick: () => { if (!app.busy()) fn(); this.sync(); } });
    this.pick = c('Choose a song', app.pick); this.mic = c('Listen to the room', () => E.kind === 'mic' ? E.stop() : app.mic()); this.drop = c('Forget this song', app.forget);
    this.el = h('div', { class: 'pl' }, h('div', { class: 'pl-head' }, this.name, this.state), this.deck, extra ? h('div', { class: 'sb-chips' }, this.pick, this.mic, this.drop) : null); this.sync();
    setInterval(() => { if (this.el.isConnected && this.el.offsetParent) this.sync(); }, 250);
  }
  sync() {
    const E = this.app.ear, has = !!E.song, on = E.kind === 'file' && !E.audio.paused, text = (e, t) => { if (e.textContent !== t) e.textContent = t; };
    text(this.name, has ? E.songName : 'No song yet'); text(this.state, E.kind === 'mic' ? 'Listening to the room' : !has ? 'Pick one, or drop it on the picture. It stays on this device' : on ? 'Playing' : E.kind ? 'Paused' : 'Ready to play');
    this.deck.hidden = !has; this.drop.hidden = !has; text(this.pick, has ? 'Choose another song' : 'Choose a song'); text(this.mic, E.kind === 'mic' ? 'Stop listening' : 'Listen to the room'); this.mic.classList.toggle('cur', E.kind === 'mic'); if (!has) return;
    if (this.on !== on) { this.on = on; this.go.innerHTML = on ? PAUSE : PLAY; this.go.title = on ? 'Pause' : 'Play'; this.go.setAttribute('aria-label', this.go.title); } this.halt.disabled = !E.kind || E.kind === 'mic'; this.round.classList.toggle('on', E.loop); this.round.setAttribute('aria-pressed', E.loop);
    const L = E.length, t = E.now; this.at.max = L || 1; this.at.disabled = !L; this.at.value = t; text(this.t0, clock(t)); text(this.t1, clock(L || NaN)); this.vol.value = E.loud; if (E.loud > 0) this.was = E.loud; if (this.low !== !(E.loud > 0)) { this.low = !(E.loud > 0); this.quiet.innerHTML = this.low ? MUTE : LOUD; }
  }
}
