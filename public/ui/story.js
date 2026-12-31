// Dialogue scenes: letterbox, painted busts, typed text. Tap, Space or Enter to advance.
import { portrait, portraitURL, who, NAMES } from './portraits.js';
import { biome } from './catalog.js';
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const CPS = 46;

export class Story {
  constructor(root) { this.root = root; this.key = this.key.bind(this); this.tick = this.tick.bind(this); this.fit = this.fit.bind(this); }
  // The lower bar takes the height of the longest line, so it never changes size between lines.
  fit() { if (!this.el) return; const tx = this.q('.tx'), a = this.on.textContent, b = this.off.textContent; let h = 0; tx.style.minHeight = ''; this.on.textContent = ''; for (const l of this.lines) { this.off.textContent = l.text; h = Math.max(h, tx.offsetHeight); } this.on.textContent = a; this.off.textContent = b; tx.style.minHeight = h + 'px'; }
  get active() { return !!this.el; }
  play(scene, onDone) {
    this.close(); const lines = (scene?.lines || []).filter((l) => l && l.text); if (!lines.length) { onDone?.(); return; }
    this.lines = lines; this.i = -1; this.done = onDone; this.still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const cast = [...new Set(lines.map((l) => who(l.who)).filter(Boolean))]; this.left = cast.includes('wren') ? 'wren' : cast[0]; for (const c of cast) new Image().src = portraitURL(c, { bg: false });
    const el = this.el = document.createElement('section'); el.className = 'story'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', scene.title || 'Story'); el.tabIndex = -1;
    el.innerHTML = `<div class="lb lb-t">${scene.title ? `<p class="ch"><b>${esc(scene.title)}</b>${scene.biome ? `<span>${esc(biome(scene.biome).name)}</span>` : ''}</p>` : '<p class="ch"></p>'}<button class="skip" type="button">Skip scene</button></div>
      <div class="cast"><div class="who l"></div><div class="who r"></div></div>
      <div class="lb lb-b"><div class="say"><h2></h2><p class="tx" aria-live="polite"><span class="on"></span><span class="off" aria-hidden="true"></span></p></div><div class="pg" aria-hidden="true">${lines.map(() => '<i></i>').join('')}</div></div>`;
    this.q = (s) => el.querySelector(s); this.on = this.q('.on'); this.off = this.q('.off'); this.pips = [...el.querySelectorAll('.pg i')]; this.L = this.q('.who.l'); this.R = this.q('.who.r');
    el.addEventListener('click', (e) => { if (e.target.closest('.skip')) this.end(); else this.advance(); });
    addEventListener('keydown', this.key, true); addEventListener('resize', this.fit); this.root.append(el); this.fit(); el.focus({ preventScroll: true }); this.advance();
  }
  key(e) {
    if (!this.el) return; const k = e.key; if (k === 'Tab') return; e.stopImmediatePropagation();
    if (k === 'Escape') { e.preventDefault(); this.end(); } else if (k === ' ' || k === 'Enter' || k === 'ArrowRight') { e.preventDefault(); if (e.repeat) return; if (e.target.classList?.contains('skip')) this.end(); else this.advance(); }
  }
  advance() {
    if (!this.el || this.closing) return; if (this.n < this.full?.length) { this.n = this.full.length; this.paint(); return; }
    if (++this.i >= this.lines.length) return this.end();
    const l = this.lines[this.i], w = who(l.who), isL = w === this.left, slot = isL ? this.L : this.R;
    if (w && slot.dataset.w !== w) { slot.dataset.w = w; slot.innerHTML = portrait(w, { bg: false }); slot.classList.remove('in'); void slot.offsetWidth; slot.classList.add('in'); }
    this.L.classList.toggle('dim', !isL || !w); this.R.classList.toggle('dim', isL || !w); this.el.dataset.side = !w ? 'n' : isL ? 'l' : 'r';
    this.q('h2').textContent = w ? NAMES[w] : l.who || ''; this.pips.forEach((p, k) => (p.className = k < this.i ? 'd' : k === this.i ? 'c' : ''));
    this.full = l.text; this.n = this.still ? this.full.length : 0; this.t = 0; this.acc = 0; this.paint(); if (!this.still) { cancelAnimationFrame(this.raf); this.raf = requestAnimationFrame(this.tick); }
  }
  tick(ts) {
    if (!this.el) return; if (this.t) { this.acc = (this.acc || 0) + (Math.min(80, ts - this.t) * CPS) / 1000; const s = this.acc | 0; if (s > 0) { this.acc -= s; const c = this.full[this.n]; this.n = Math.min(this.full.length, this.n + s); if (/[.?!,]/.test(c) && this.n < this.full.length) this.acc -= c === ',' ? 4 : 9; this.paint(); } }
    this.t = ts; if (this.n < this.full.length) this.raf = requestAnimationFrame(this.tick);
  }
  paint() { this.on.textContent = this.full.slice(0, this.n); this.off.textContent = this.full.slice(this.n); this.el.classList.toggle('rdy', this.n >= this.full.length); }
  end() { if (!this.el || this.closing) return; this.closing = true; this.el.classList.add('out'); this.onOut?.(); const d = this.done; setTimeout(() => { this.close(); d?.(); }, this.still ? 0 : 320); }
  close() { this.closing = false; cancelAnimationFrame(this.raf); removeEventListener('keydown', this.key, true); removeEventListener('resize', this.fit); this.el?.remove(); this.el = null; this.full = null; this.n = 0; }
}
