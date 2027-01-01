/* movies.js — the Movies window: make up to five in one go, then watch them and keep or delete each. MIT, Brad Stefanov */
import { h } from './simple.js?v=2.59.0';
import { MOST, VARY } from '../engine/movies.js?v=2.59.0';
/* app: { reel, first() the choices to begin with, plan(choice) in words, draw() a canvas of what is on the picture, make(choice), keep(movie), use(movie), hush() is a song playing, closed() } */
const LENGTHS = [5, 8, 15, 30, 60];
export class Movies {
  constructor(stage, app) {
    this.app = app; this.on = null; const b = (text, title, fn, cls) => h('button', { type: 'button', text, title, class: cls, onclick: fn }), pick = (name, key, num) => { const s = h('select', { 'aria-label': name }); s.onchange = () => { this.v[key] = num ? +s.value : s.value; this.plan(); }; return s; }, row = (t, e) => h('label', {}, h('span', { text: t }), e);
    this.many = pick('How many', 'n', true); this.how = pick('What changes', 'how'); this.long = pick('Length', 'secs', true); this.fill(this.how, Object.entries(VARY));
    this.note = h('p', { class: 'po-note', role: 'status' }); this.pic = h('div', { class: 'po-pic' }); this.row = h('div', { class: 'mo-list' }); const B = this.b = {
      go: b('', 'Film them one after another', () => { if (this.app.reel.room >= 1) this.app.make({ ...this.v }); }, 'po-go'), see: b('', 'Watch the movies that are waiting', () => this.show('see')),
      keep: b('Keep', 'Save this movie as a file', () => this.keep(this.on), 'po-go'), drop: b('Delete', 'Throw this movie away', () => this.drop()), use: b('Use this look', 'Put this look back on the picture', () => { const m = this.on; this.close(); this.app.use(m); }),
      back: b('Bring it back', 'Undo the last delete', () => { const m = this.app.reel.back(); if (m) this.watch(m); }), all: b('Keep all', 'Save every movie that is left', () => this.all()), more: b('Make more', 'Another batch', () => this.show('make'))
    };
    const shut = () => b('Close', 'Movies you have not decided on stay here', () => this.close());
    this.make = h('div', { class: 'mo-part' }, row('How many', this.many), row('Each time', this.how), row('Length', this.long)); this.seen = h('div', { class: 'mo-part' }, this.row, h('div', { class: 'po-end mo-acts' }, B.keep, B.drop, B.use, B.back));
    this.ends = { make: h('div', { class: 'po-end' }, shut(), B.see, B.go), see: h('div', { class: 'po-end' }, shut(), B.more, B.all) };
    this.el = h('div', { class: 'po mo', role: 'dialog', 'aria-label': 'Movies', hidden: true, 'data-sk': 'keep' }, this.pic, h('div', { class: 'po-side' }, h('h2', { text: 'Movies' }), this.make, this.seen, this.note, this.ends.make, this.ends.see));
    this.el.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape') this.close(); }); stage.append(this.el);
  }
  fill(s, L) { s.replaceChildren(...L.map(([v, t]) => h('option', { value: v, text: t }))); }
  get isOpen() { return !this.el.hidden; }
  open(mode) { this.v = this.app.first(); this.el.hidden = false; this.show(mode || (this.app.reel.list.length ? 'see' : 'make')); }
  close() { if (this.el.hidden) return; this.blank(); this.el.hidden = true; this.app.reel.tidy(); this.app.closed(); }
  /* nothing playing, and its file let go */
  blank() { this.turn = {}; this.on = null; if (this.film) { this.film.pause(); this.film.removeAttribute('src'); this.film.load(); this.film = null; } if (this.url) { URL.revokeObjectURL(this.url); this.url = null; } this.pic.replaceChildren(); }
  show(mode) {
    const see = mode === 'see', reel = this.app.reel; this.make.hidden = this.ends.make.hidden = see; this.seen.hidden = this.ends.see.hidden = !see; if (see) { this.watch(reel.list.find(m => !m.kept) || reel.list[0]); this.b.keep.focus({ preventScroll: true }); return; }
    this.blank(); const most = Math.max(1, reel.room), me = this.turn; this.fill(this.many, Array.from({ length: most }, (_, i) => [i + 1, String(i + 1)])); this.v.n = Math.min(this.v.n, most); this.many.value = this.v.n; this.how.value = this.v.how;
    this.fill(this.long, [...new Set([...LENGTHS, this.v.secs])].sort((a, b) => a - b).map(s => [s, s + ' seconds'])); this.long.value = this.v.secs; this.plan(); this.b.go.focus({ preventScroll: true });
    this.app.draw().then(c => { if (me === this.turn && c) this.pic.replaceChildren(c); }).catch(console.error);
  }
  plan() { const n = this.app.reel.waiting, full = this.app.reel.room < 1; this.b.see.hidden = !n; this.b.see.textContent = 'Watch ' + n; this.b.go.disabled = full; this.b.go.textContent = this.v.n > 1 ? 'Make ' + this.v.n + ' movies' : 'Make a movie'; this.note.textContent = full ? MOST + ' movies are waiting already. Keep or delete some first' : this.app.plan(this.v); }
  watch(m) {
    this.blank(); const reel = this.app.reel, B = this.b; this.on = m || null;
    if (m) { this.url = URL.createObjectURL(m.blob); const v = this.film = h('video', { controls: true, loop: true, playsinline: true, poster: m.thumb, 'aria-label': m.name }); v.loop = true; v.muted = this.app.hush(); v.src = this.url; this.pic.append(v); v.play().catch(() => { /* a press on Play starts it */ }); }
    else this.pic.append(h('p', { class: 'po-note', text: reel.bin ? 'That was the last one.' : 'No movies yet.' }));
    this.row.replaceChildren(...reel.list.map(x => h('button', { type: 'button', class: 'mo-c' + (x === m ? ' on' : '') + (x.kept ? ' kept' : ''), 'aria-pressed': String(x === m), title: 'Watch it', onclick: () => this.watch(x) }, h('img', { src: x.thumb, alt: '' }), h('span', {}, h('b', { text: x.name + (x.kept ? ' ✓' : '') }), h('small', { text: x.about })))));
    const on = this.row.querySelector('.on'); if (on) on.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    B.keep.hidden = B.drop.hidden = B.use.hidden = !m; B.keep.disabled = !!(m && m.kept); B.keep.textContent = m && m.kept ? 'Saved' : 'Keep'; B.drop.textContent = m && m.kept ? 'Remove' : 'Delete'; B.back.hidden = !reel.bin; B.all.hidden = reel.waiting < 2; B.all.textContent = 'Keep all ' + reel.waiting;
    this.note.textContent = reel.loose ? 'This browser has no room to hold these for later. Keep the ones you like before you close the page.' : reel.waiting ? 'Keep saves a movie as a file. The others wait here until you decide, even if you close the page.' : '';
  }
  keep(m) { if (!m || m.kept) return; this.app.keep(m); this.app.reel.kept(m); const L = this.app.reel.list, i = L.indexOf(m); this.watch([...L.slice(i + 1), ...L.slice(0, i)].find(x => !x.kept) || m); }
  drop() { const L = this.app.reel.list, i = L.indexOf(this.on); if (i < 0) return; this.app.reel.drop(this.on); this.watch(L[Math.min(i, L.length - 1)]); }
  /* a browser takes several files at once better with a moment between them */
  async all() { if (this.busy) return; this.busy = true; this.b.all.disabled = true; try { for (const m of this.app.reel.list.filter(x => !x.kept)) { this.app.keep(m); this.app.reel.kept(m); await new Promise(r => setTimeout(r, 500)); } } finally { this.busy = false; this.b.all.disabled = false; if (this.isOpen && !this.seen.hidden) this.watch(this.on && this.app.reel.list.includes(this.on) ? this.on : this.app.reel.list[0]); } }
}
