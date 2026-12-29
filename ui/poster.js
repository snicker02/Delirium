/* poster.js — the Poster window: a title, a border, a size of paper, and what it will look like. MIT, Brad Stefanov */
import { h } from './simple.js?v=2.37.0';
import { SHEETS, FRAMES } from '../engine/poster.js?v=2.37.0';
/* app: { draw(choice) a canvas to show, save(choice), size(choice) in words, first() the choices to begin with, closed() } */
export class Poster {
  constructor(stage, app) {
    this.app = app; const pick = (name, L, key) => { const s = h('select', { 'aria-label': name }); for (const [v, t] of L) { const o = document.createElement('option'); o.value = v; o.textContent = t; s.append(o); } s.onchange = () => { this.v[key] = s.value; this.show(); }; return s; };
    this.title = h('input', { type: 'text', maxlength: '60', 'aria-label': 'Title', placeholder: 'No title' }); this.title.oninput = () => { this.v.title = this.title.value; clearTimeout(this.w); this.w = setTimeout(() => this.show(), 250); };
    this.frame = pick('Border', Object.entries(FRAMES), 'frame'); this.sheet = pick('Paper', Object.entries(SHEETS).map(([k, v]) => [k, v[0]]), 'sheet'); this.way = pick('Direction', [['tall', 'Upright'], ['wide', 'Sideways']], 'way');
    const row = (t, e) => h('label', {}, h('span', { text: t }), e); this.note = h('p', { class: 'po-note' }); this.go = h('button', { type: 'button', class: 'po-go', text: 'Save poster' }); this.go.onclick = async () => { if (this.busy) return; this.busy = true; this.go.disabled = true; this.go.textContent = 'Saving…'; try { if (await this.app.save({ ...this.v })) { this.busy = false; this.close(); } } finally { this.busy = false; this.go.disabled = false; this.go.textContent = 'Save poster'; } };
    const no = h('button', { type: 'button', text: 'Close' }); no.onclick = () => this.close(); this.pic = h('div', { class: 'po-pic' });
    this.el = h('div', { class: 'po', role: 'dialog', 'aria-label': 'Make a poster', hidden: true }, this.pic, h('div', { class: 'po-side' }, h('h2', { text: 'Poster' }), row('Title', this.title), row('Border', this.frame), row('Paper', this.sheet), row('Direction', this.way), this.note, h('div', { class: 'po-end' }, no, this.go)));
    this.el.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape') this.close(); }); stage.append(this.el);
  }
  get isOpen() { return !this.el.hidden; }
  open() { this.v = this.app.first(); this.title.value = this.v.title; this.frame.value = this.v.frame; this.sheet.value = this.v.sheet; this.way.value = this.v.way; this.pic.replaceChildren(); this.el.hidden = false; this.show(); this.title.focus({ preventScroll: true }); }
  close() { if (this.busy || this.el.hidden) return; this.turn = {}; this.el.hidden = true; this.app.closed(); }
  async show() { const me = this.turn = {}; this.way.closest('label').hidden = this.v.sheet === 'square'; this.note.textContent = this.app.size(this.v); try { const c = await this.app.draw({ ...this.v }); if (me === this.turn && c) this.pic.replaceChildren(c); } catch (e) { console.error(e); this.note.textContent = e.message; } }
}
