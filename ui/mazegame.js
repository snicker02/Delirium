// The game in the Maze: its menu, a small bar while playing, and a map that fills in. Wears the clothes of the key hunt (hunt.js).
// MIT License, Copyright (c) 2026 Brad Stefanov (snicker02)
import { h } from './simple.js?v=2.59.0';
import { HuntUI } from './hunt.js?v=2.59.0';

/** app: as for HuntUI, and mapped() / setMapped(on), draw(canvas) */
export class MazeUI extends HuntUI {
  constructor(stage, app) {
    super(stage, app); for (const el of [this.bar, this.root]) el.setAttribute('aria-label', 'Find the way out');
    this.mapC = h('canvas', { width: 320, height: 352 }); this.mapB = h('button', { type: 'button', class: 'hu-map', hidden: true, 'aria-label': 'Map of where you have been. Press to make it bigger or smaller', onclick: () => { this.mapB.classList.toggle('big'); this.mapB.blur(); } }, this.mapC); stage.append(this.mapB);
    for (const t of ['pointerdown', 'mousedown', 'touchstart', 'touchmove', 'wheel', 'dblclick']) this.mapB.addEventListener(t, (x) => x.stopPropagation(), { passive: true });
  }
  check(text, get, set) { const t = h('input', { type: 'checkbox' }); t.checked = get(); t.addEventListener('change', () => set(t.checked)); return h('label', { class: 'hu-check' }, t, text); }
  menu() {
    this.card(h('h2', { text: 'Find the way out' }), this.games(), h('p', { text: 'Walk through the maze to the tall tower on the far side. Your footprints glow, and go dark where you have walked twice. A hint is always there.' }), this.levels(),
      this.check('Show a map that fills in as you explore', this.app.mapped, this.app.setMapped), this.check('Show a timer', this.app.timed, this.app.setTimed),
      h('div', { class: 'hu-row' }, this.b('Start', () => { this.close(); this.app.start(); }, 'go'), this.b('Not now', () => this.no())));
  }
  invite(level, time, go) { this.card(h('h2', { text: 'You have been challenged' }), h('p', { text: 'Find the way out of the very same maze your friend was in. Level: ' + level + '.' + (time ? ' The time to beat is ' + time + '.' : '') }), h('div', { class: 'hu-row' }, this.b('Start', () => { this.close(); go(); }, 'go'), this.b('Not now', () => this.no()))); }
  done(title, lines) { this.over = true; this.mapB.hidden = true; this.card(h('h2', { text: title }), lines.map((t) => h('p', { text: t })), h('div', { class: 'hu-row' }, this.b('Challenge a friend', () => this.app.share(), 'go'), this.b('A new maze', () => { this.close(); this.app.start(true); }), this.b('Another game', () => this.menu()), this.b('Back to my picture', () => this.app.quit()))); }
  play(on) { super.play(on); this.mapB.hidden = !on || !this.app.mapped(); this.mapB.classList.toggle('cube', !!on && !!this.app.cube()); this.mapB.classList.remove('big'); }
  show(text, time) { if (this.count.textContent !== text) this.count.textContent = text; this.clock.hidden = time == null; if (time != null && this.clock.textContent !== time) this.clock.textContent = time; }
}
