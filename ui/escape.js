// Escape the dream: its menu, its bar and its cards. Wears the clothes of the key hunt (hunt.js).
// MIT License, Copyright (c) 2026 Brad Stefanov (snicker02)
import { h } from './simple.js?v=2.61.0';
import { HuntUI } from './hunt.js?v=2.61.0';

/** app: as for HuntUI */
export class EscapeUI extends HuntUI {
  constructor(stage, app) { super(stage, app); for (const el of [this.bar, this.root]) el.setAttribute('aria-label', 'Escape the dream'); }
  menu() {
    const t = h('input', { type: 'checkbox' }); t.checked = this.app.timed(); t.addEventListener('change', () => this.app.setTimed(t.checked));
    this.card(h('h2', { text: 'Escape the dream' }), this.games(), h('p', { text: 'You are dreaming. Somewhere in this world stands a door, and behind it is a stranger one. Go from door to door until you wake up. Rings of light rise over every door, and a hint is always there.' }), this.levels(), h('label', { class: 'hu-check' }, t, 'Show a timer'),
      h('div', { class: 'hu-row' }, this.b('Fall asleep', () => { this.close(); this.app.start(); }, 'go'), this.b('Not now', () => this.no())));
  }
  invite(level, n, time, go) { this.card(h('h2', { text: 'You have been challenged' }), h('p', { text: 'Find your way out of the very same dream your friend was in. ' + level + ': ' + n + ' worlds, each stranger than the last.' + (time ? ' The time to beat is ' + time + '.' : '') }), h('div', { class: 'hu-row' }, this.b('Fall asleep', () => { this.close(); go(); }, 'go'), this.b('Not now', () => this.no()))); }
  done(title, lines) { this.over = true; this.card(h('h2', { text: title }), lines.map((x) => h('p', { text: x })), h('div', { class: 'hu-row' }, this.b('Challenge a friend', () => this.app.share(), 'go'), this.b('Dream again', () => { this.close(); this.app.again(); }), this.b('Another game', () => this.menu()), this.b('Back to my picture', () => this.app.quit()))); }
  show(text, time) { if (this.count.textContent !== text) this.count.textContent = text; this.clock.hidden = time == null; if (time != null && this.clock.textContent !== time) this.clock.textContent = time; }
}
