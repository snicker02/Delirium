// The keyframe area along the bottom of the picture: every keyframe as a small picture, with the seconds between them.
// It only shows and asks; main.js keeps the keyframes.
// app: { list() [{ pic }], sel(), secs() seconds from each to the next, total(), at() 0..1 or null, playing(), auto(), world(i) the name of its world, or of its form, if there is more than one, melts(i) 'world' or 'form' if that is another one at the next, word(i) what is written there, or null where nothing can be, setWord(i, text), most letters, changed() the picture has moved off the chosen one,
//   canUndo(), stamp() changes whenever the list does, add(), pick(i), update(), remove(i), move(i, to), copy(), time(i, s), even(), play(), seek(t), undo(), clear(), save(), open(is) }
// MIT License, Copyright (c) 2026 Brad Stefanov (snicker02)
import { h } from './simple.js?v=2.65.0';

export class Keys {
  constructor(host, app) {
    this.app = app; this.isOpen = false; const b = (text, title, fn, cls = '') => h('button', { type: 'button', class: 'kf-b ' + cls, title, text, onclick: (e) => { if (e.detail) e.currentTarget.blur(); fn(); this.sync(); } });
    this.b = {
      play: b('Play', 'Play the camera move', () => app.play(), 'kf-play'), add: b('+ Add keyframe', 'Add what you see now, after the chosen keyframe (K)', () => app.add(), 'kf-go'),
      update: b('Update', 'Change the chosen keyframe to what you see now', () => app.update()), copy: b('Duplicate', 'A second one right after it. The camera pauses between two that are the same', () => app.copy()),
      left: b('◀', 'Move the chosen keyframe earlier', () => app.move(app.sel(), app.sel() - 1), 'kf-i'), right: b('▶', 'Move the chosen keyframe later', () => app.move(app.sel(), app.sel() + 1), 'kf-i'), del: b('Remove', 'Remove the chosen keyframe (Delete)', () => app.remove(app.sel())),
      beat: b('On the beat', 'Every keyframe comes to the beat of your song nearest to the time you set, and words change on a beat', () => app.setBeat()), undo: b('Undo', 'Take back the last change to the keyframes', () => app.undo()), even: b('Even speed', 'Forget the times you set and move at one speed all the way', () => app.even()), clear: b('Clear all', 'Remove every keyframe. Undo brings them back', () => app.clear()), save: b('Save video', 'Save this camera move as an MP4', () => app.save()),
      x: b('✕', 'Close the keyframes. They are kept', () => this.close(), 'kf-i')
    };
    this.b.x.setAttribute('aria-label', 'Close the keyframes'); this.b.left.setAttribute('aria-label', 'Move earlier'); this.b.right.setAttribute('aria-label', 'Move later'); const B = this.b; B.add.replaceChildren('+ Add', h('span', { text: ' keyframe' }));
    this.word = h('input', { type: 'text', maxlength: app.most, placeholder: 'none', 'aria-label': 'Words of the chosen keyframe', onchange: () => { const i = app.sel(); if (i >= 0) app.setWord(i, this.word.value); this.seen = null; this.sync(); }, onkeydown: (e) => { e.stopPropagation(); if (e.key === 'Enter') this.word.blur(); } }); this.words = h('label', { class: 'kf-w', title: 'The words of the chosen keyframe. They melt into those of the next one', hidden: true }, h('span', { text: 'Words' }), this.word);
    this.how = h('select', { 'aria-label': 'How it changes into the next', onchange: () => { const i = app.sel(); if (i >= 0) app.setHow(i, this.how.value); this.how.blur(); this.seen = null; this.sync(); } }, ...app.ways.map(([value, text]) => h('option', { value, text }))); this.hows = h('label', { class: 'kf-w kf-h', title: 'How the words or the form of the chosen keyframe change into the next', hidden: true }, h('span', { text: 'Then they' }), this.how);
    this.clock = h('span', { class: 'kf-clock' }); this.range = h('input', { type: 'range', min: 0, max: 1000, step: 1, value: 0, 'aria-label': 'Move through the camera path', oninput: () => { app.seek(this.range.value / 1000); this.sync(); }, onchange: () => this.range.blur() }); this.ticks = h('div', { class: 'kf-ticks', 'aria-hidden': 'true' });
    this.track = h('div', { class: 'kf-track' }); this.root = h('section', { class: 'kf', 'aria-label': 'Keyframes', hidden: true, 'data-sk': 'keep' },
      h('div', { class: 'kf-head' }, h('div', { class: 'kf-tools' }, B.play, B.add, this.words, this.hows, h('i'), B.update, B.del, B.left, B.right, B.copy, h('i'), B.beat, B.even, B.undo, B.clear, B.save), B.x), h('div', { class: 'kf-line' }, h('div', { class: 'kf-rail' }, this.ticks, this.range), this.clock), this.track);
    host.append(this.root); addEventListener('keydown', (e) => { if (!this.isOpen || /^(INPUT|TEXTAREA|SELECT)$/.test((e.target || {}).tagName)) return; if ((e.key === 'Delete' || e.key === 'Backspace') && app.sel() >= 0) { e.preventDefault(); app.remove(app.sel()); this.sync(); } });
    setInterval(() => this.sync(), 250);
  }
  open() { if (this.isOpen) return; this.isOpen = true; this.root.hidden = false; document.body.classList.add('kf-on'); this.app.open(true); this.seen = null; this.sync(); }
  close() { if (!this.isOpen) return; this.isOpen = false; this.root.hidden = true; document.body.classList.remove('kf-on'); this.app.open(false); }
  draw() {
    const a = this.app, L = a.list(), secs = a.secs(), total = a.total(), x = this.track.scrollLeft; this.track.textContent = ''; this.ticks.textContent = '';
    if (!L.length) { this.track.append(h('p', { class: 'kf-none', text: 'Find a view you like and press Add keyframe. Then move somewhere else, or to another world, and add another.' })); return; }
    let sum = 0; L.forEach((p, i) => {
      const c = h('button', { type: 'button', class: 'kf-c' + (i === a.sel() ? ' on' : ''), draggable: 'true', title: 'Go to keyframe ' + (i + 1) + '. Drag to change the order', 'aria-pressed': String(i === a.sel()), onclick: (e) => { if (e.detail) c.blur(); a.pick(i); this.sync(); },
        ondragstart: (e) => { this.drag = i; e.dataTransfer.setData('text/plain', String(i + 1)); e.dataTransfer.effectAllowed = 'move'; }, ondragend: () => { this.drag = null; }, ondragover: (e) => { if (this.drag != null) { e.preventDefault(); c.classList.add('drop'); } }, ondragleave: () => c.classList.remove('drop'),
        ondrop: (e) => { if (this.drag == null) return; e.preventDefault(); e.stopPropagation(); const f = this.drag; this.drag = null; c.classList.remove('drop'); if (f !== i) a.move(f, i); this.sync(); } }, p.pic ? h('img', { alt: '', src: p.pic, draggable: 'false' }) : null, h('span', { text: String(i + 1) }), a.world(i) ? h('small', { text: a.world(i) }) : null);
      this.track.append(c); this.ticks.append(h('i', { style: `left:${(total ? sum / total : 0) * 100}%` }));
      if (i < L.length - 1) { const s = secs[i], over = a.melts(i); sum += s; const n = h('input', { type: 'number', min: .2, max: 60, step: .5, value: s.toFixed(1), 'aria-label': `Seconds from keyframe ${i + 1} to ${i + 2}`, onchange: () => { const v = parseFloat(n.value); if (Number.isFinite(v)) a.time(i, v); this.seen = null; this.sync(); }, onkeydown: (e) => { e.stopPropagation(); if (e.key === 'Enter') n.blur(); } }); this.track.append(h('label', { class: 'kf-s' + (over ? ' over' : ''), title: over === 'form' ? 'Seconds to the next keyframe. On the way the words or the form melt into the next' : over ? 'Seconds in which one world melts into the next' : 'Seconds to the next keyframe' }, n, h('span', { text: 'sec' }))); }
    });
    this.track.scrollLeft = x; const on = this.track.querySelector('.on'); if (on) { const l = on.offsetLeft - this.track.offsetLeft, w = this.track.clientWidth; if (l < this.track.scrollLeft || l + on.offsetWidth > this.track.scrollLeft + w) this.track.scrollLeft = l - w / 2 + on.offsetWidth / 2; }
  }
  sync() {
    if (!this.isOpen) return; const a = this.app, B = this.b, n = a.list().length, s = a.sel(), st = a.stamp(); if (st !== this.seen && !(this.track.contains(document.activeElement) && document.activeElement.tagName === 'INPUT')) { this.seen = st; this.draw(); }
    const off = (b, v) => { b.disabled = v; }; off(B.play, n < 2); off(B.save, n < 2); off(B.clear, !n); off(B.undo, !a.canUndo()); off(B.update, s < 0); off(B.copy, s < 0); off(B.del, s < 0); off(B.left, s < 1); off(B.right, s < 0 || s > n - 2); B.even.hidden = a.auto(); B.beat.hidden = !a.song(); B.beat.classList.toggle('lit', a.beat()); B.beat.setAttribute('aria-pressed', String(a.beat())); this.range.disabled = n < 2;
    const w = s < 0 ? null : a.word(s); this.words.hidden = w === null; if (document.activeElement !== this.word && this.word.value !== (w || '')) this.word.value = w || '';
    this.hows.hidden = s < 0 || a.melts(s) !== 'form'; if (!this.hows.hidden && document.activeElement !== this.how && this.how.value !== a.how(s)) this.how.value = a.how(s);
    const run = a.playing(); if (B.play.textContent !== (run ? 'Stop' : 'Play')) B.play.textContent = run ? 'Stop' : 'Play'; B.update.classList.toggle('lit', s >= 0 && a.changed()); this.head();
  }
  /* where the move has got to */
  head() { if (!this.isOpen) return; const a = this.app, t = a.at(), T = a.total(), n = a.list().length; if (document.activeElement !== this.range) this.range.value = Math.round((t || 0) * 1000); const c = n > 1 ? `${((t || 0) * T).toFixed(1)} / ${T.toFixed(1)} s` : ''; if (this.clock.textContent !== c) this.clock.textContent = c; }
}
