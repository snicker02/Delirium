// What the game shows: a list of worlds to play in, a small bar while playing, and a card at the start of a challenge and at the end.
// MIT License, Copyright (c) 2026 Brad Stefanov (snicker02)
import { h } from './simple.js?v=2.62.0';

/** app: { version, levels { id: { name, says } }, level() / setLevel(id), worlds() [[id, name]], timed() / setTimed(on), start(id), hint(), quit(), walk(on), touch, again(), share(), pause() } */
export class HuntUI {
  constructor(stage, app) {
    Object.assign(this, { app, stage }); this.isOpen = false;
    const b = (text, fn, cls) => h('button', { type: 'button', class: cls || '', text, onclick: fn });
    this.count = h('span', { class: 'hu-n', role: 'status' }); this.clock = h('span', { class: 'hu-t' }); this.walkB = h('button', { type: 'button', class: 'hu-walk', text: 'Hold to walk', hidden: !app.touch });
    for (const [e, on] of [['pointerdown', true], ['pointerup', false], ['pointercancel', false], ['lostpointercapture', false]]) this.walkB.addEventListener(e, (x) => { if (on) { x.preventDefault(); this.walkB.setPointerCapture(x.pointerId); } this.walkB.classList.toggle('on', on); app.walk(on); });
    this.walkB.addEventListener('contextmenu', (e) => e.preventDefault());
    this.bar = h('div', { class: 'hu-bar', hidden: true, role: 'group', 'aria-label': 'Find the keys' }, this.count, this.clock, this.walkB, b('Hint', () => app.hint()), b('Leave', () => app.quit()));
    this.root = h('div', { class: 'hu-over', hidden: true, role: 'dialog', 'aria-label': 'Find the keys' }); stage.append(this.bar, this.root);
    for (const el of [this.bar, this.root]) for (const t of ['pointerdown', 'mousedown', 'touchstart', 'touchmove', 'wheel', 'dblclick']) el.addEventListener(t, (x) => x.stopPropagation(), { passive: true });
    addEventListener('keydown', (e) => { if (this.isOpen && e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); this.no(); } }, true); this.b = b;
  }
  card(...kids) { this.root.textContent = ''; this.root.append(h('div', { class: 'hu-card' }, kids.flat(2))); this.root.hidden = false; this.isOpen = true; const f = this.root.querySelector('.go') || this.root.querySelector('button'); if (f) f.focus({ preventScroll: true }); }
  close() { this.isOpen = false; this.root.hidden = true; }
  /* closed without choosing anything. When the game is over there is nothing to go back to but the picture */
  no() { this.close(); if (this.over) this.app.quit(); }
  /* which game, when there is more than one */
  games() { const G = this.app.games ? this.app.games() : []; return G.length < 2 ? [] : h('div', { class: 'hu-row hu-levels hu-games', role: 'group', 'aria-label': 'Which game' }, G.map((g) => { const b = this.b(g.name, () => { if (!g.on) g.open(); }, g.on ? 'on' : ''); b.setAttribute('aria-pressed', !!g.on); return b; })); }
  levels() { const L = this.app.levels, says = h('p', { class: 'hu-says', role: 'status' }), row = h('div', { class: 'hu-row hu-levels', role: 'group', 'aria-label': 'How hard' }), pick = (k) => { this.app.setLevel(k); says.textContent = L[k].says; for (const b of row.children) { b.setAttribute('aria-pressed', b.level === k); b.classList.toggle('on', b.level === k); } }; for (const [k, l] of Object.entries(L)) { const b = this.b(l.name, () => pick(k)); b.level = k; row.append(b); } pick(this.app.level()); return [row, says]; }
  menu() {
    const t = h('input', { type: 'checkbox' }); t.checked = this.app.timed(); t.addEventListener('change', () => this.app.setTimed(t.checked));
    this.card(h('h2', { text: 'Find the keys' }), this.games(), h('p', { text: 'Golden keys are hidden around a world. Walk about and ' + (this.app.touch ? 'tap' : 'click') + ' each one you spot. They are all on the floor you start on, and a hint is always there.' }), this.levels(), h('label', { class: 'hu-check' }, t, 'Show a timer'),
      h('div', { class: 'hu-worlds' }, this.app.worlds().map(([id, name]) => h('button', { type: 'button', onclick: () => { this.close(); this.app.start(id); } }, h('img', { alt: '', width: 240, height: 150, src: `thumbs/world-${id}.jpg?v=${this.app.version}` }), h('span', { text: name })))), h('div', { class: 'hu-row' }, this.b('Not now', () => this.no())));
  }
  invite(name, n, time, go) { this.card(h('h2', { text: 'You have been challenged' }), h('p', { text: name + ' has ' + n + ' golden keys in it, in the same places as in your friend\u2019s game.' + (time ? ' The time to beat is ' + time + '.' : '') }), h('div', { class: 'hu-row' }, this.b('Start', () => { this.close(); go(); }, 'go'), this.b('Not now', () => this.no()))); }
  done(title, lines) { this.over = true; this.card(h('h2', { text: title }), lines.map((t) => h('p', { text: t })), h('div', { class: 'hu-row' }, this.b('Challenge a friend', () => this.app.share(), 'go'), this.b('Play again', () => { this.close(); this.app.again(); }), this.b(this.app.games ? 'Another world or game' : 'Another world', () => this.menu()), this.b('Back to my picture', () => this.app.quit()))); }
  play(on) { this.over = false; this.bar.hidden = !on; document.body.classList.toggle('ep-hunt', on); if (!on) this.app.walk(false); }
  show(found, all, time) { const a = found + ' of ' + all + ' keys'; if (this.count.textContent !== a) this.count.textContent = a; this.clock.hidden = time == null; if (time != null && this.clock.textContent !== time) this.clock.textContent = time; }
}
