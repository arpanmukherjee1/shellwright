// Battle HUD. Built once, then diffed: update() only touches a node when its value changed.
import { FAMILIES, weapon, family } from './catalog.js';
import { shellIcon, familyIcon, famStyle, ico } from './icons.js';
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const el = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; };
const ST = [['burn', 'Burning'], ['wet', 'Soaked'], ['chill', 'Chilled'], ['oil', 'Oiled'], ['stuck', 'Stuck']];
const SAY = { wet: ['Soaked', 'wet'], frost: ['Chilled', 'chill'], chill: ['Chilled', 'chill'], oil: ['Oiled', 'oil'], burn: ['Burning', 'burn'], fire: ['Burning', 'burn'], stuck: ['Stuck', 'stuck'], blackout: ['Shields down', 'volt'] };
const cnt = (n) => (n === Infinity || n == null || n > 98 ? '\u221e' : String(n));
const P = (r, d) => { const a = (d * Math.PI) / 180; return `${(80 + Math.cos(a) * r).toFixed(1)} ${(80 - Math.sin(a) * r).toFixed(1)}`; };

const angDial = () => `<svg class="face" viewBox="0 0 160 92" aria-hidden="true"><path class="pl" d="M4 88A76 76 0 0 1 156 88Z"/><path class="rm" d="M4 88A76 76 0 0 1 156 88"/>${Array.from({ length: 37 }, (_, i) => { const d = i * 5, m = d % 30 === 0; return `<path d="M${P(70, d)}L${P(m ? 58 : d % 10 ? 66 : 63, d)}"${m ? ' class="mj"' : ''}/>`; }).join('')}<g class="nd"><path d="M80 78.600L146 80 80 81.400Z"/></g></svg>`;
const powDial = () => `<svg class="face" viewBox="0 0 160 92" aria-hidden="true"><path class="pl" d="M4 88A76 76 0 0 1 156 88Z"/><path class="rm" d="M4 88A76 76 0 0 1 156 88"/><path class="hot" d="M${P(64, 36)}A64 64 0 0 1 ${P(64, 0)}"/>${Array.from({ length: 41 }, (_, i) => { const d = 180 - i * 4.5, m = i % 10 === 0; return `<path d="M${P(70, d)}L${P(m ? 58 : i % 2 ? 66 : 63, d)}"${m ? ' class="mj"' : ''}/>`; }).join('')}<g class="nd"><path d="M80 78.600L146 80 80 81.400Z"/></g></svg>`;
const dial = (k, label, face) => `<div class="dial ${k}" role="group" aria-label="${label}"><button class="nb" data-n="${k}-" aria-label="Lower ${label.toLowerCase()}">${ico('minus')}</button><div class="read">${face}<span class="lb1">${label}</span><output class="num">0</output></div><button class="nb" data-n="${k}+" aria-label="Raise ${label.toLowerCase()}">${ico('plus')}</button></div>`;

export class HUD {
  constructor(root, act, ui) {
    this.act = act; this.ui = ui; this.v = {}; this.plates = new Map(); this.loadKey = [];
    const r = this.el = el(`<div class="hud" hidden>
      <div class="top"><div class="side l"></div>
        <div class="mid"><div class="wind" role="img"><svg viewBox="0 0 200 26" aria-hidden="true"><path class="tk" d="${Array.from({ length: 25 }, (_, i) => `M${4 + i * 8} 25v${i % 2 ? -4 : i % 12 === 0 ? -11 : -7}`).join('')}"/></svg><i class="wf"></i><i class="wp"></i><b class="wn"></b></div><div class="under"><div class="rd"><span class="rn"></span><span class="tw" hidden></span><span class="tm" hidden></span></div><p class="obj"></p><p class="rng" role="status"></p></div></div>
        <div class="side r"></div><button class="ps" type="button" aria-label="Pause">${ico('pause')}</button></div>
      <div class="ban" role="status"><span></span></div>
      <div class="aimro" aria-hidden="true"><span><small>Angle</small><b></b></span><span><small>Power</small><b></b></span></div>
      <div class="bot">
        <div class="dials">${dial('a', 'Angle', angDial())}${dial('p', 'Power', powDial())}</div>
        <button class="cur" type="button" aria-haspopup="dialog"><span class="ci"></span><span class="cx"><b></b><small></small></span><em></em><span class="ct">${ico('tray')}</span></button>
        <div class="strip"><p class="nx" role="status">Next shell <b></b></p><div class="rack" role="listbox" aria-label="Shells"></div><i class="sbar" aria-hidden="true"></i><button class="all" type="button" aria-haspopup="dialog" aria-label="All shells with descriptions">${ico('tray')}</button></div>
        <div class="move" role="group" aria-label="Move"><button data-m="-1" aria-label="Move left">${ico('left')}</button><span class="fu"><i><u></u></i><small>Fuel</small></span><button data-m="1" aria-label="Move right">${ico('right')}</button></div>
        <div class="trig"><button class="fire" type="button"><span>Fire</span></button><button class="ff" type="button" aria-pressed="false">${ico('ff')}<span>Faster</span></button></div>
      </div>
      <p class="lock" role="status"></p><div class="tip" role="tooltip" hidden></div>
      <div class="tray" role="dialog" aria-label="All shells" hidden><header><h2>Shell rack</h2><p class="td"></p><button class="tc" type="button" aria-label="Close shell rack">${ico('close')}</button></header><div class="tb"></div></div>
    </div>`);
    root.append(r); const q = (s) => r.querySelector(s); this.q = q;
    this.n = { L: q('.side.l'), R: q('.side.r'), wind: q('.wind'), wf: q('.wf'), wp: q('.wp'), wn: q('.wn'), rn: q('.rn'), tw: q('.tw'), tm: q('.tm'), obj: q('.obj'), rng: q('.rng'), top: q('.top'), sbar: q('.sbar'), ban: q('.ban'), bt: q('.ban span'), an: q('.a .nd'), pn: q('.p .nd'), av: q('.a .num'), pv: q('.p .num'), fu: q('.fu u'), fl: q('.fu small'), rack: q('.rack'), ci: q('.ci'), cn: q('.cx b'), cd: q('.cx small'), cc: q('.cur em'), cur: q('.cur'), fire: q('.fire'), ft: q('.fire span'), ff: q('.ff'), lock: q('.lock'), tip: q('.tip'), tray: q('.tray'), tb: q('.tb'), td: q('.td'), bot: q('.bot'), strip: q('.strip'), nx: q('.nx b'), all: q('.all'), ra: q('.aimro b'), rp: q('.aimro span:last-child b') };
    // Pointer presses must not steal focus: Space belongs to Fire.
    r.addEventListener('pointerdown', (e) => { if (e.target.closest('button')) e.preventDefault(); });
    r.addEventListener('contextmenu', (e) => e.preventDefault());
    r.addEventListener('keydown', (e) => { if ((e.key === ' ' || e.key === 'Enter') && e.target.closest('button')) e.stopPropagation(); });
    r.querySelectorAll('.nb').forEach((b) => { const k = b.dataset.n, d = k[1] === '+' ? 1 : -1, one = () => act('nudge', k[0] === 'a' ? { da: d } : { dp: d }); this.hold(b, one); });
    r.querySelectorAll('.move button').forEach((b) => {
      const dir = +b.dataset.m, off = () => { if (this.moving === dir) { this.moving = 0; b.classList.remove('dn'); act('move', { dir: 0 }); } }, on = () => { if (this.moving === dir) return; this.moving = dir; b.classList.add('dn'); act('move', { dir }); };
      b.addEventListener('pointerdown', (e) => { if (e.button) return; try { b.setPointerCapture(e.pointerId); } catch { /* synthetic */ } on(); }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture', 'blur']) b.addEventListener(n, off);
      b.addEventListener('keydown', (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); on(); } }); b.addEventListener('keyup', off);
    });
    this.n.fire.addEventListener('click', () => { if (!this.n.fire.disabled) act('fire'); });
    this.n.ff.addEventListener('click', () => act('ff', { on: !this.v.ff }));
    q('.ps').addEventListener('click', () => act('pause')); q('.tc').addEventListener('click', () => this.openTray(false)); this.n.cur.addEventListener('click', () => this.openTray(!this.trayOn));
    this.n.all.addEventListener('click', () => this.openTray(!this.trayOn)); new ResizeObserver(() => { const h = this.n.top.offsetHeight; if (h) root.style.setProperty('--bar', h + 'px'); }).observe(this.n.top); addEventListener('resize', () => { this.top = undefined; }); new ResizeObserver(() => this.fit()).observe(this.n.rack); this.n.rack.addEventListener('scroll', () => this.edge(), { passive: true });
    for (const box of [this.n.rack, this.n.tb]) this.shells(box);
    this.n.rack.addEventListener('wheel', (e) => { if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { e.preventDefault(); this.wh = (this.wh || 0) + e.deltaY; if (Math.abs(this.wh) > 30) { this.n.rack.scrollBy({ left: Math.sign(this.wh) * this.step, behavior: 'smooth' }); this.wh = 0; } } }, { passive: false });
    this.floats = []; this.pool = Array.from({ length: 28 }, () => { const e = el('<div class="fl"><span></span></div>'); root.append(e); return { e, s: e.firstChild, on: false }; }); this.loop = this.loop.bind(this);
  }
  hold(b, fn) {
    let t = 0, n = 0; const stop = () => { clearTimeout(t); t = 0; b.classList.remove('dn'); }, rep = () => { fn(); n++; t = setTimeout(rep, n > 14 ? 28 : 65); };
    b.addEventListener('pointerdown', (e) => { if (e.button || b.disabled) return; try { b.setPointerCapture(e.pointerId); } catch { /* synthetic */ } stop(); n = 0; b.classList.add('dn'); fn(); t = setTimeout(rep, 340); });
    for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(k, stop);
    b.addEventListener('click', (e) => { if (e.detail === 0) fn(); }); // keyboard and assistive tech
  }
  shells(box) {
    let t = 0, long = false; const tray = box === this.n.tb, at = (e) => e.target.closest('[data-w]'), show = (b) => this.describe(b, tray);
    box.addEventListener('click', (e) => { const b = at(e); if (!b) return; if (long) { long = false; return; } if (b.getAttribute('aria-disabled') === 'true') return; this.act('weapon', { id: b.dataset.w }); this.hideTip(); if (tray) this.openTray(false); });
    box.addEventListener('pointerdown', (e) => { const b = at(e); long = false; clearTimeout(t); if (b && e.pointerType !== 'mouse') t = setTimeout(() => { long = true; show(b); }, 420); });
    for (const n of ['pointerup', 'pointercancel', 'pointerleave', 'scroll']) box.addEventListener(n, (e) => { clearTimeout(t); if (!tray && (n !== 'pointerup' || e.pointerType !== 'mouse')) this.hideTip(); });
    box.addEventListener('pointerover', (e) => { const b = at(e); if (b && e.pointerType === 'mouse') show(b); }); box.addEventListener('focusin', (e) => { const b = at(e); if (b && b.matches(':focus-visible')) show(b); }); box.addEventListener('focusout', () => { if (!tray) this.hideTip(); });
  }
  describe(b, tray) {
    const w = weapon(b.dataset.w); if (tray) { this.n.td.textContent = `${w.name}. ${w.desc}`; return; }
    const t = this.n.tip, r = b.getBoundingClientRect(); t.innerHTML = `<b>${esc(w.name)}</b><i style="${famStyle(w.id)}">${esc(family(w.family).name)}</i><p>${esc(w.desc)}</p>`; t.hidden = false;
    const W = t.offsetWidth, x = Math.max(8, Math.min(innerWidth - W - 8, r.left + r.width / 2 - W / 2)); t.style.transform = `translate(${x}px,${r.top - t.offsetHeight - 10}px)`;
  }
  hideTip() { this.n.tip.hidden = true; }
  openTray(on) { const t = this.n.tray; if (!!this.trayOn === !!on) return; this.trayOn = !!on; clearTimeout(this.trT); t.inert = !on; t.classList.toggle('bye', !on); if (on) t.hidden = false; else this.trT = setTimeout(() => { t.hidden = true; }, 170); this.hideTip(); this.n.cur.setAttribute('aria-expanded', on); this.n.all.setAttribute('aria-expanded', on); if (on) { this.n.td.textContent = 'Point at a shell, or hold it, to read what it does.'; const s = t.querySelector('[aria-selected=true]'); s?.scrollIntoView({ block: 'nearest' }); if (this.ui.keyed) (s || t.querySelector('[data-w]'))?.focus(); } }
  get trayOpen() { return !!this.trayOn; }
  show(on, now) {
    const e = this.el; clearTimeout(this.shT); if (on) { if (e.hidden) { e.hidden = false; e.classList.add('gone'); void e.offsetWidth; } e.classList.remove('gone'); } else if (!e.hidden) { e.classList.add('gone'); if (now) e.hidden = true; else this.shT = setTimeout(() => { e.hidden = true; }, 230); }
    if (!on) { this.openTray(false); this.hideTip(); if (this.moving) { this.moving = 0; this.act('move', { dir: 0 }); } } }
  reset() { this.v = {}; this.plates.clear(); this.n.L.textContent = this.n.R.textContent = ''; this.loadKey = []; this.tideSaid = 0; this.top = undefined; this.el.classList.remove('next', 'drag'); this.clearFloats(); this.n.ban.classList.remove('go'); this.range(''); }

  // ---- per frame
  set(k, v, fn) { if (this.v[k] !== v) { this.v[k] = v; fn(v); } }
  update(s) {
    const n = this.n, T = s.tanks || [];
    let sig = ''; for (const t of T) sig += t.id + (t.team === 0 ? 'l' : 'r'); this.set('sig', sig, () => this.build(T)); for (const t of T) this.plate(t, s);
    const w = Math.round((s.wind || 0) * 10) / 10; this.set('wind', w, () => { const k = Math.max(-1, Math.min(1, w / 7)); n.wf.style.transform = `scaleX(${k})`; n.wp.style.transform = `translateX(${k * 96}px)`; n.wn.textContent = w === 0 ? 'Still' : Math.abs(w).toFixed(1); n.wind.dataset.d = w > 0 ? 'r' : w < 0 ? 'l' : ''; n.wind.setAttribute('aria-label', w === 0 ? 'No wind' : `Wind ${Math.abs(w).toFixed(1)} metres per second to the ${w > 0 ? 'right' : 'left'}`); });
    this.set('round', s.round ?? 1, (r) => (n.rn.textContent = `Round ${r}`)); this.set('twist', s.twist?.name || '', (x) => { n.tw.textContent = x; n.tw.hidden = !x; n.tw.title = s.twist?.desc || ''; }); const tm = s.timer > 0 ? Math.ceil(s.timer) : 0; this.set('timer', tm, () => { n.tm.hidden = !tm; n.tm.textContent = tm; n.tm.classList.toggle('low', tm <= 5); });
    const quiet = s.phase === 'intro' || !!this.ui.vs; if (!quiet) this.set('obj', s.objective || '', (o) => { n.obj.textContent = o; n.obj.hidden = !o; n.obj.classList.remove('go'); void n.obj.offsetWidth; n.obj.classList.add('go'); });
    const me = T.find((t) => t.id === s.me) || T[0]; const a = Math.round((s.angle || 0) * 10) / 10, p = Math.round(s.power || 0), deg = me && me.aim != null ? Math.round(me.aim * 573) / 10 : a;
    this.set('angle', Math.round(a), (x) => (n.av.textContent = n.ra.textContent = x + '\u00b0')); this.set('deg', deg, () => n.an.setAttribute('transform', `rotate(${-deg} 80 80)`));
    this.set('power', p, () => { n.pv.textContent = n.rp.textContent = p; n.pn.setAttribute('transform', `rotate(${-(180 - p * 1.8)} 80 80)`); });
    const f = s.maxFuel ? Math.round(Math.max(0, Math.min(1, (s.fuel || 0) / s.maxFuel)) * 100) / 100 : 0; this.set('fuel', f, () => { n.fu.style.transform = `scaleX(${f})`; }); this.set('fuelm', Math.round((s.fuel || 0) * 1), (m) => (n.fl.textContent = m > 0 ? `${m} m` : 'No fuel'));
    this.rack(s.loadout || []); this.set('wid', s.weapon?.id ?? 'ramrod', (id) => this.pickShell(id));
    this.set('cross', !!s.crossfire, (x) => { n.ft.textContent = x ? 'Lock in' : 'Fire'; this.el.classList.toggle('cross', x); });
    this.set('can', !!s.canFire, (x) => (n.fire.disabled = !x)); this.set('ff', !!s.ff, (x) => { n.ff.setAttribute('aria-pressed', x); });
    const ph = s.locked && !['flight', 'over', 'intro'].includes(s.phase) ? 'locked' : s.phase || 'aim';
    this.set('phase', ph, () => { this.el.dataset.phase = ph; n.bot.inert = false; for (const c of n.bot.children) if (c !== n.strip && !c.classList.contains('trig')) c.inert = ph !== 'aim'; n.bot.inert = ph === 'intro' || ph === 'over'; if (ph === 'flight' || ph === 'over') { this.snuff(n.obj); this.snuff(n.ban); } if (ph === 'over') this.snuff(n.rng); });
    const nx = (ph === 'flight' || ph === 'enemy' || ph === 'locked') && !!s.next; this.set('next', nx, () => { this.el.classList.toggle('next', nx); if (nx) this.keep(); });
    this.set('pick', nx || ph === 'aim', (x) => { n.strip.inert = !x; if (!x) { this.openTray(false); this.hideTip(); } }); this.set('drag', !!s.dragging && ph === 'aim', (x) => { this.el.classList.toggle('drag', x); if (x) { for (const q of [n.ban, n.obj, n.rng]) this.snuff(q); this.openTray(false); this.hideTip(); } });
    const foe = ph === 'enemy' ? T.find((t) => t.id === s.turn && t.team !== me?.team) || T.find((t) => !t.dead && t.team !== me?.team) : null;
    this.set('lock', ph === 'locked' ? 'Shot locked in. Waiting for the other gun.' : '', (x) => { n.lock.textContent = x; n.lock.classList.toggle('on', !!x); });
    this.set('active', ph === 'enemy' ? foe?.id : ph === 'aim' || ph === 'locked' ? me?.id : this.v.active, (id) => { for (const [k, q] of this.plates) q.e.classList.toggle('act', k === id); });
    const duo = s.mode === 'local'; if (!quiet) this.set('ban', ph === 'enemy' ? `e${foe?.id}.${s.round}` : ph === 'aim' ? `a${me?.id}.${s.round}` : this.v.ban, () => { const own = ph === 'aim'; this.banner(own ? (duo ? `${me?.name}, your shot` : s.crossfire ? 'Aim, then lock in' : 'Your shot') : `${foe?.name || 'The enemy'} is ranging`, own); });
  }
  /** Fall-of-shot call ("68 m short"): slim line under the wind gauge, clear of the turn banner. */
  range(t) { const r = this.n.rng; r.classList.remove('go'); r.textContent = t; if (t) { this.n.obj.classList.remove('go'); void r.offsetWidth; r.classList.add('go'); } }
  /** Fade out a one-shot label from wherever its animation stands. */
  snuff(e) { if (!e.classList.contains('go')) return; const o = +getComputedStyle(e).opacity; e.classList.remove('go'); if (o > 0.02) e.animate([{ opacity: o }, { opacity: 0 }], 160); }
  /** Pixels the controls take right now, for framing the camera. */
  cover() {
    const n = this.n, H = innerHeight, W = innerWidth, r = (e) => (e && e.offsetParent !== null ? e.getBoundingClientRect() : null), t = r(n.top), aim = this.v.phase === 'aim', s = r(this.v.next ? this.q('.nx') : n.strip), g = r(this.q('.trig')), a = aim ? r(this.q('.dial.a')) : null, p = aim ? r(this.q('.dial.p')) : null, h = (q) => (q ? Math.round(H - q.top) : 0); if (!t || !s) return null;
    if (this.v.phase === 'intro' || this.v.phase === 'over') return { top: Math.round(t.bottom), bottom: 0, left: [0, 0], right: [0, 0] };
    return { top: Math.round(t.bottom), bottom: h(s), left: a ? [Math.round(a.right), h(a)] : [0, 0], right: g ? [Math.round(W - Math.min(g.left, p && p.left > W / 2 ? p.left : W)), Math.max(h(g), p && p.left > W / 2 ? h(p) : 0)] : [0, 0] };
  }
  banner(t, own) { const b = this.n.ban; this.ui.tipRoom(); this.n.bt.textContent = t; b.classList.toggle('own', own); b.classList.remove('go'); void b.offsetWidth; b.classList.add('go'); }
  build(T) {
    this.n.L.textContent = this.n.R.textContent = ''; this.plates.clear(); const h = T.some((t) => t.team === 0) ? 0 : T[0]?.team; let r = 0; for (const t of T) if (t.team !== h) r++;
    for (const t of T) {
      const e = el(`<div class="plate"><div class="nm"><b></b><span class="sts"></span><output></output></div><div class="hb" role="meter" aria-valuemin="0" aria-label="Hull"><i class="lag"></i><i class="val"></i><svg viewBox="0 0 100 8" preserveAspectRatio="none" aria-hidden="true"><path d="M10 0v8M20 0v8M30 0v8M40 0v8M50 0v8M60 0v8M70 0v8M80 0v8M90 0v8"/></svg></div><div class="sb"><i></i></div></div>`); const q = (s) => e.querySelector(s);
      e.style.setProperty('--tc', t.color || '#d9ab62'); q('b').innerHTML = esc(t.name || (t.team === h ? 'You' : 'Enemy')).replace(/^The /, '<i>The </i>'); (t.team === h ? this.n.L : this.n.R).append(e); this.plates.set(t.id, { e, hp: q('.val'), lag: q('.lag'), sh: q('.sb i'), sb: q('.sb'), num: q('output'), st: q('.sts'), hb: q('.hb'), v: {} });
    }
    this.n.R.classList.toggle('many', r > 1); this.n.L.classList.toggle('many', T.length - r > 1);
  }
  plate(t) {
    const p = this.plates.get(t.id); if (!p) return; const v = p.v, hp = Math.max(0, Math.round(t.hp || 0)), mx = t.maxHp || 200, sh = Math.max(0, Math.round(t.shield || 0));
    if (v.hp !== hp || v.mx !== mx) { const k = Math.min(1, hp / mx); v.hp = hp; v.mx = mx; p.hp.style.transform = p.lag.style.transform = `scaleX(${k})`; p.e.classList.toggle('low', k <= 0.3 && k > 0); p.hb.setAttribute('aria-valuemax', mx); p.hb.setAttribute('aria-valuenow', hp); }
    if (v.sh !== sh || v.n !== hp || v.dead !== !!t.dead) { v.sh = sh; v.n = hp; p.num.textContent = t.dead ? 'Lost' : hp; if (sh && !t.dead) p.num.append(el(`<s>+${sh}</s>`)); p.sb.classList.toggle('on', sh > 0); p.sh.style.transform = `scaleX(${Math.min(1, sh / 60)})`; }
    if (v.dead !== !!t.dead) { v.dead = !!t.dead; p.e.classList.toggle('dead', v.dead); }
    const s = t.status || {}, k = (s.burn | 0) + (s.wet | 0) * 10 + (s.chill | 0) * 100 + (s.oil | 0) * 1e3 + (s.stuck | 0) * 1e4 + sh * 1e5;
    if (v.st !== k) { v.st = k; p.e.classList.toggle('crowd', (sh > 0) * 2 + ST.filter(([q]) => s[q] > 0).length > 3); p.st.innerHTML = (sh && !t.dead ? `<span class="st shd" title="Shield" role="img" aria-label="Shield ${sh}">${ico('shield')}<small>${sh}</small></span>` : '') + ST.filter(([q]) => s[q] > 0).map(([q, l]) => `<span class="st ${q}" title="${l}, ${s[q]} more" role="img" aria-label="${l}, ${s[q]} turns">${ico(q)}<small>${s[q]}</small></span>`).join(''); }
  }
  rack(L) {
    const K = this.loadKey; let same = K.length === L.length * 2; if (same) for (let i = 0; i < L.length; i++) if (K[i * 2] !== L[i].id) { same = false; break; }
    if (!same) {
      K.length = 0; for (const l of L) K.push(l.id, l.n);
      this.n.rack.innerHTML = L.map((l) => `<button class="sl" type="button" role="option" data-w="${esc(l.id)}" style="${famStyle(l.id)}" aria-label="${esc(weapon(l.id).name)}">${shellIcon(l.id)}<span>${esc(weapon(l.id).name)}</span><em></em></button>`).join('');
      const by = new Map(); for (const l of L) { const f = weapon(l.id).family; if (!by.has(f)) by.set(f, []); by.get(f).push(l); }
      this.n.tb.innerHTML = [...by].sort((a, b) => FAMILIES.findIndex((f) => f.id === a[0]) - FAMILIES.findIndex((f) => f.id === b[0])).map(([f, ls]) => `<section style="--fam:${family(f).color}"><h3>${familyIcon(f)}${esc(family(f).name)}</h3>${ls.map((l) => `<button class="tr" type="button" role="option" data-w="${esc(l.id)}">${shellIcon(l.id)}<span>${esc(weapon(l.id).name)}</span><em></em></button>`).join('')}</section>`).join('');
      this.btn = L.map((l) => [this.n.rack.querySelector(`[data-w="${l.id}"]`), this.n.tb.querySelector(`[data-w="${l.id}"]`)]); L.forEach((l, i) => this.count(i, l.n)); this.v.wid = undefined; this.v.cn = undefined; this.fit(); return;
    }
    for (let i = 0; i < L.length; i++) if (K[i * 2 + 1] !== L[i].n) { K[i * 2 + 1] = L[i].n; this.count(i, L[i].n); if (L[i].id === this.v.wid) this.n.cc.textContent = cnt(L[i].n); }
  }
  count(i, n) { for (const b of this.btn[i]) { if (!b) continue; b.querySelector('em').textContent = n === Infinity && b.className[0] === 't' ? '' : cnt(n); const o = n < 1; b.classList.toggle('out', o); b.setAttribute('aria-disabled', o); } }
  pickShell(id) {
    const w = weapon(id); this.n.ci.innerHTML = shellIcon(id); this.n.cur.style.cssText = famStyle(id); this.n.cn.textContent = this.n.nx.textContent = w.name; this.n.cd.textContent = w.desc; const i = this.loadKey.indexOf(id); this.n.cc.textContent = i < 0 ? '' : cnt(this.loadKey[i + 1]);
    this.el.querySelectorAll('[data-w]').forEach((b) => b.setAttribute('aria-selected', b.dataset.w === id)); this.keep();
  }
  /** Every card gets the same width, chosen so that a whole number of cards fills the strip: nothing is ever sliced. */
  fit() {
    const R = this.n.rack, B = [...R.children]; if (!R.clientWidth || !B.length) return; const at = R.scrollLeft; R.classList.add('nat'); let M = 0; for (const b of B) M = Math.max(M, b.offsetWidth); R.classList.remove('nat');
    R.style.setProperty('--cw', M + 'px'); const c = getComputedStyle(R), gap = parseFloat(c.columnGap) || 0, A = R.clientWidth - parseFloat(c.paddingLeft) - parseFloat(c.paddingRight), k = Math.max(1, Math.floor((A + gap + 1) / (M + gap))), W = k < B.length ? Math.floor(((A - (k - 1) * gap) / k) * 100) / 100 : M;
    R.style.setProperty('--cw', W + 'px'); this.step = W + gap; this.shown = Math.min(k, B.length); R.scrollLeft = at; this.keep(); this.edge();
  }
  edge() { const R = this.n.rack, m = R.scrollWidth - R.clientWidth, b = this.n.sbar, on = m > 2; b.classList.toggle('on', on); if (on) { b.style.width = `${((R.clientWidth / R.scrollWidth) * R.clientWidth).toFixed(1)}px`; b.style.transform = `translateX(${((R.scrollLeft / R.scrollWidth) * R.clientWidth).toFixed(1)}px)`; } }
  keep() { const R = this.n.rack, i = [...R.children].findIndex((b) => b.getAttribute('aria-selected') === 'true'), f = Math.round(R.scrollLeft / (this.step || 1)); if (i < 0 || !this.step || (i >= f && i < f + this.shown)) return; R.scrollLeft = Math.max(0, i - (this.shown >> 1)) * this.step; }

  // ---- world-anchored callouts, transforms only. Callouts for one tank share a column: first at the bottom, later ones above it.
  float(kind, text, x, y, key, amt = 0, tank = null) {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return; const now = performance.now();
    if (key) { const o = this.floats.find((f) => f.key === key && now - f.t0 < (kind === 'dm' ? f.life * 0.8 : 620)); if (o && kind !== 'dm') return; if (o) { o.amt += amt; o.s.textContent = o.amt; o.t0 = now; this.size(o); return; } }
    let f = this.pool.find((p) => !p.on); if (!f) { f = this.floats.shift(); if (!f) return; }
    let g = this.floats.find((o) => (tank != null && o.g.tank === tank) || Math.abs(o.g.x - x) < 14)?.g; if (!g) g = { tank, x, y, t0: now }; else if (g.tank == null) g.tank = tank;
    Object.assign(f, { on: true, key, amt, t0: now, kind, g, off: -1, life: kind === 'cb' ? 1700 : kind === 'dm' ? 1250 : 1400 });
    f.s.textContent = text; f.e.className = `fl on ${kind}`; this.floats.push(f); this.size(f); if (!this.raf) this.raf = requestAnimationFrame(this.loop);
  }
  size(f) { f.big = f.kind === 'dm' ? (f.amt >= 60 ? 1.7 : f.amt >= 30 ? 1.3 : 1) : 1; f.w = f.s.offsetWidth * f.big; f.h = f.s.offsetHeight * f.big + 8; }
  loop(ts) {
    this.raf = 0; const sc = this.scr, W = innerWidth, H = innerHeight, put = [], groups = new Map();
    for (let i = this.floats.length; i--;) { const f = this.floats[i]; if ((ts - f.t0) / f.life >= 1 || !sc) { this.drop(f); this.floats.splice(i, 1); } }
    for (const f of this.floats) { if (!groups.has(f.g)) groups.set(f.g, []); groups.get(f.g).push(f); }
    const top = this.top ??= this.n.L.getBoundingClientRect().bottom + 10, m = 12;
    for (const [g, L] of groups) {
      let p; try { p = sc(g.x, g.y); } catch { p = null; } const out = p && (p.x < 30 || p.x > W - 30 || p.y < 0 || p.y > H), pl = g.tank != null ? this.plates.get(g.tank) : null; if (out && !g.home && pl) { g.home = pl.e.getBoundingClientRect(); g.k = g.shown ? 0 : 1; } // out of sight, at once or later as the camera moves: say it on the tank's own plate
      if (!p || (out && !g.home)) { for (const f of L) f.e.style.opacity = 0; continue; }
      let hh = 0, w = 0; for (const f of L) { f.off = f.off < 0 || hh > f.off ? hh : f.off + (hh - f.off) * 0.2; hh = f.off + f.h; w = Math.max(w, f.w); }
      let x = Math.max(m + w / 2, Math.min(W - m - w / 2, p.x)), rise = 34 * (1 - (1 - Math.min(1, (ts - g.t0) / 900)) ** 3); let y = Math.max(top + hh, Math.min(H - m, p.y - rise)); g.shown = true; if (g.home) { const e = 1 - (1 - (g.k = Math.min(1, g.k + 0.09))) ** 3; x += (Math.max(m + w / 2, Math.min(W - m - w / 2, g.home.left + g.home.width / 2)) - x) * e; y += (g.home.bottom + (pl.st.firstChild && getComputedStyle(pl.st).position === 'absolute' && innerHeight > innerWidth ? 56 : 10) + hh - y) * e; }
      for (const q of put) if (Math.abs(q.x - x) < (q.w + w) / 2 + 6 && y > q.y - q.h && y - hh < q.y) y = q.y - q.h - hh >= top ? q.y - q.h : Math.min(H - m, q.y + hh); // two tanks side by side
      put.push({ x, y, w, h: hh });
      for (const f of L) { const u = Math.max(0, (ts - f.t0) / f.life), s = f.big * (u < 0.1 ? 0.6 + u * 4 : 1); f.e.style.transform = `translate(${x.toFixed(1)}px,${(y - f.off - f.h / 2).toFixed(1)}px) scale(${s.toFixed(3)})`; f.e.style.opacity = u > 0.72 ? ((1 - u) / 0.28).toFixed(2) : 1; }
    }
    if (this.floats.length) this.raf = requestAnimationFrame(this.loop); else this.top = undefined;
  }
  drop(f) { f.on = false; f.e.className = 'fl'; f.e.style.transform = 'translate(-999px,-999px)'; }
  clearFloats() { for (const f of this.floats) this.drop(f); this.floats.length = 0; }
  event(e, world, toScreen) {
    if (toScreen) this.scr = toScreen; const tk = e.tank != null ? world?.tanks?.find((t) => t.id === e.tank) : null;
    if (e.t === 'hit') this.float('dm', Math.round(e.dmg), e.x ?? tk?.x, (tk?.y ?? e.y ?? 0) + 7, 'd' + e.tank, Math.round(e.dmg), e.tank);
    else if (e.t === 'combo') this.float('cb', e.name, e.x, e.y + 3, 'c' + e.name + Math.round(e.x / 10), 0, e.tank);
    else if (e.t === 'status' && tk) { const s = SAY[e.kind]; if (s) this.float('sx ' + s[1], s[0], tk.x, tk.y + 5, 's' + e.tank + e.kind, 0, e.tank); }
    else if (e.t === 'heal' && tk && e.amount > 0) this.float('sx heal', `+${Math.round(e.amount)} hull`, tk.x, tk.y + 5, '', 0, e.tank);
    else if (e.t === 'shield' && tk) this.float('sx volt', 'Shield up', tk.x, tk.y + 5, '', 0, e.tank); else if (e.t === 'swap') { const a = world?.tanks?.find((t) => t.id === e.a); if (a) this.float('cb', 'Swapped', a.x, a.y + 6, '', 0, e.a); }
    else if (e.t === 'death') this.float('cb', `${tk?.name || 'Crawler'} is out`, e.x ?? tk?.x, (e.y ?? tk?.y ?? 0) + 4, '', 0, e.tank);
    else if (e.t === 'tide' && !this.tideSaid) { this.tideSaid = 1; this.ui.toast('The tide is rising. Keep to high ground.'); }
  }
}
export { cnt };

