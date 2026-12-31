/* Shellwright interface: screens, battle HUD, story scenes.

DATA PER SCREEN (every field optional)
  title     {save:{done:{[missionId]:stars}, unlocked, best, run}}
  campaign  {done:{[missionId]:stars}, unlocked:n, select:i}         missions come from sim/content.js
  duel      {last:{gunner,skill,biome}}        crossfire: same
  gauntlet  {best, run:{n,hp,maxHp,perks:[perkId]}|null}
  local     {last:{names:[a,b],cross,biome}}
  arsenal   {select:weaponId}
  settings  {fullscreen:bool (row shown on touch devices only), quality:'auto'|'low'|'medium'|'high', sfx:0..1, music:0..1, shake:bool, guide:'off'|'short'|'long', from:'title'|'pause'}
  draft     {title, who, hands:[[{id,n}],...]}  -> pick{id:index}
  reward    {n, hp, maxHp, options:[{kind:'perk',id,name,desc}|{kind:'crate',name,desc,items:[{id,n}]}]} -> pick{id:index}
  pass      {name, color, text}                 -> ready
  pause     {objective, mode}                   -> resume | retry | nav{to:'settings'} | quit
  result    {title, won, draw, mode, stars:0..3, stats:[{label,value,foe}], text, canRetry, next:label|null} -> next | retry | quit
  battle    {}  shows the HUD on the first hud(state) after it
HUD STATE  as in docs/04-TECH-SPEC.md, plus optional ff, mode ('local' names the banner), timer (seconds left),
      next (true while a shell flies or the enemy aims: the rack stays up as "Next shell" and act('weapon',{id}) works), dragging (controls fade, big readout).
      phase: intro (hull bars and versus card only) | aim | flight | enemy | over (hull bars only).
ALSO  versus({name,title,style,color,objective,twist}, ms) enemy card, never blocks input · aimHint(bool) gesture drawing, also leaves by itself when aiming ends.

ACTS  start{mode,opts}: duel/crossfire {gunner,skill:0..2,biome:id|'random'} · gauntlet {resume} · local {names,cross,biome} · range {weapon}
      mission{i} (0-based) nudge move weapon fire ff pause resume quit retry next pick ready setting, and nav{to} for menu moves.
      Taps that rebuild the battlefield reach the controller about 0.14 s late, once the curtain has closed over the old one.
COVER cover() -> {top, bottom, left:[w,h], right:[w,h]} pixels the controls take now: full-width bands, then corner boxes above the bottom band.
      tap (no payload) marks a selection inside a screen, for a click sound. If nav is not handled the UI moves by itself. */
import { WEAPONS, FAMILIES, GUNNERS, BIOMES, MISSIONS, weapon, biome } from './catalog.js';
import { shellIcon, familyIcon, famStyle, ico } from './icons.js';
import { portrait, preload } from './portraits.js';
import { wordmark, regionArt, seabed, station, MAPW, MAPH } from './art.js';
import { Diagram } from './diagrams.js';
import { HUD } from './hud.js';
import { Story } from './story.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const el = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const stars = (n, max = 3) => `<span class="stars" role="img" aria-label="${n} of ${max} stars">${Array.from({ length: max }, (_, i) => `<i class="${i < n ? 'on' : ''}">${ico('star')}</i>`).join('')}</span>`;
const pips = (n) => `<span class="pips" role="img" aria-label="Weight ${n}">${n ? '<i></i>'.repeat(n) : '<s>Free</s>'}</span>`;
const SKILL = [['Steady', 'Wide first guess, slow to correct.'], ['Sharp', 'Finds the range in a few shots.'], ['Merciless', 'Expect the second shell to land.']];
const REACT = {
  iron: 'Iron shatters a chilled tank for 1.6 times the damage.', scatter: 'Small shells still shatter the chilled. Many small hits add up.', fire: 'Fire on oil becomes an Inferno: triple damage. Water puts it out.', frost: 'Frost on a wet tank freezes it in place. Iron then shatters it.',
  volt: 'Volt on anything wet is Conduction: double damage, and it spreads.', earth: 'Ground you move stays moved. Bury a tank or drop it into the brine.', gravity: 'A well bends every shell that passes, including yours.', clock: 'Set it, then keep the enemy where you left it.',
};
const NUM = ['one', 'two', 'three', 'four'];
const seg = (key, label, opts, val, extra = '') => `<div class="seg" role="radiogroup" aria-label="${esc(label)}" data-seg="${key}" ${extra}>${opts.map(([v, t]) => `<button type="button" role="radio" data-v="${esc(v)}" aria-checked="${String(v) === String(val)}">${esc(t)}</button>`).join('')}</div>`;
const regions = (val) => `<div class="regions" role="radiogroup" aria-label="Region" data-seg="biome"><button type="button" role="radio" data-v="random" aria-checked="${!val || val === 'random'}"><span class="any">${ico('wind')}</span><b>Anywhere</b></button>${BIOMES.map((b) => `<button type="button" role="radio" data-v="${b.id}" aria-checked="${b.id === val}">${regionArt(b.id)}<b>${esc(b.name)}</b></button>`).join('')}</div>`;

export class UI {
  constructor(root, act) {
    this.root = root; this.raw = act || (() => {}); this.cache = {}; this.stamp = 0; this.keyed = false; this.name = null; root.classList.add('ui'); root.setAttribute('translate', 'no');
    this.curtain = el('<div class="curtain"></div>'); root.append(this.curtain); this.hudv = new HUD(root, (n, p) => this.act(n, p), this); this.layer = el('<div class="layer"></div>'); this.toasts = el('<div class="toasts" role="status" aria-live="polite"></div>'); root.append(this.layer, this.toasts); this.scene = new Story(root); this.scene.onOut = () => this.curtain.classList.add('up'); preload();
    addEventListener('pointerdown', () => { this.keyed = false; }, true); addEventListener('touchstart', (e) => { if (e.touches.length > 1) this.aimHint(false); }, { capture: true, passive: true }); addEventListener('keydown', (e) => this.key(e), true);
    root.addEventListener('click', (e) => { const b = e.target.closest('[data-nav],[data-do]'); if (!b || b.disabled) return; if (b.dataset.nav) this.nav(b.dataset.nav); else this.act(b.dataset.do, b.dataset.p ? JSON.parse(b.dataset.p) : {}); });
    root.addEventListener('dragstart', (e) => e.preventDefault());
  }
  act(n, p = {}) {
    if (this.busy) return; const o = p?.opts || {};
    if (['mission', 'quit', 'next', 'retry', 'pick'].includes(n) || (n === 'start' && (p.mode === 'range' || (p.mode === 'gauntlet' && o.resume)))) return this.cover_(() => this.raw(n, p));
    return this.raw(n, p);
  }
  nav(to) { if (this.busy) return; const go = () => { const s = this.stamp; this.raw('nav', { to }); if (this.stamp === s) this.screen(to, this.cache[to] || {}); }; if (this.fought && to !== 'settings' && to !== 'pause') this.cover_(go); else go(); }
  // ---- changing places: a dark curtain hangs between the battlefield and the interface. It closes, the world is swapped, and it opens once frames flow again.
  cover_(fn) { this.busy = true; this.raw('aim', {}); this.curtain.classList.add('up'); setTimeout(() => { this.busy = false; try { fn(); } finally { this.reveal(); } }, this.still ? 0 : 140); } // the empty 'aim' only wakes the sound inside the tap
  reveal() {
    const c = this.curtain; if (!c.classList.contains('up') || this.opening) return; this.opening = true; let good = 0, all = 0, last = 0;
    const step = (t) => { if (last) good = t - last < 90 ? good + 1 : 0; last = t; if (good < 3 && ++all < 40) return requestAnimationFrame(step); this.opening = false; if (!this.busy && !this.scene.closing) c.classList.remove('up', 'now'); }; requestAnimationFrame(step);
  }
  shut() { const c = this.curtain; if (!c.classList.contains('up')) { c.classList.add('now', 'up'); void c.offsetWidth; } }
  cover() { return this.hudv.cover(); }
  hud(state) { if (this.name !== 'battle' || this.scene.active) return; if (this.wait) { this.wait = false; this.hudv.show(true); } if (this.vs && this.ph === 'intro' && state.phase !== 'intro') this.vsCut(); this.ph = state.phase; this.hudv.update(state); if (this.hintOn && state.phase !== 'aim') this.aimHint(false); }
  event(e, world, toScreen) { if (e && this.name === 'battle' && !this.scene.active) this.hudv.event(e, world, toScreen); }
  story(scene, onDone) { this.hudv.show(false); this.hudv.clearFloats(); this.wait = true; this.toasts.textContent = ''; this.scene.play(scene, () => { onDone?.(); this.reveal(); }); }
  tipRoom() { const t = this.toasts.querySelector('p:not(.bye)'); this.root.style.setProperty('--tip', (t ? t.offsetHeight : 0) + 'px'); } // the turn banner sits below a tip that is up
  goalUp() { if (this.vs) return true; const o = this.hudv.n.obj; return this.name === 'battle' && !o.hidden && o.getAnimations().some((a) => a.playState === 'running' && a.animationName !== 'none'); }
  toast(text, held) {
    clearTimeout(this.tw); if (this.name === 'battle' && !/^\d+ m (short|long)$/.test(text) && (held || 0) < 20 && this.hudv.n.ban.getAnimations().some((a) => a.playState === 'running')) { this.tw = setTimeout(() => this.name === 'battle' && this.toast(text, (held || 0) + 1), 250); return; }
    if (String(text).length > 40 && (held || 0) < 20 && this.goalUp()) { this.tw = setTimeout(() => this.name === 'battle' && this.toast(text, (held || 0) + 1), 350); return; } // the objective is read first
    if (!text) return; if (/^\d+ m (short|long)$/.test(text) && this.name === 'battle') return this.hudv.range(text); const t = el(`<p>${esc(text)}</p>`); for (const o of this.toasts.children) { o.classList.add('bye'); setTimeout(() => o.remove(), 400); } this.toasts.append(t); this.hintNow(); setTimeout(() => { t.classList.add('bye'); this.hintNow(); }, 2200 + String(text).length * 45); setTimeout(() => t.remove(), 2700 + String(text).length * 45);
  }

  /** Enemy introduction at the edge of the field. Never blocks input, leaves after ms. */
  versus(v, ms = 1700) {
    this.vs?.remove(); this.root.classList.remove('vsing'); this.vs = null; if (!v) return; const tw = typeof v.twist === 'string' ? { name: v.twist } : v.twist;
    const e = this.vs = el(`<aside class="vs" role="status" style="--tc:${esc(v.color || '#d0a45e')}">${portrait(v.style || v.name)}<div><b>${esc(v.name || 'Enemy')}</b>${v.title ? `<i>${esc(v.title)}</i>` : ''}${v.objective && v.objective !== `Defeat ${v.name}` ? `<p>${esc(v.objective)}</p>` : ''}${tw?.name ? `<p class="vt">${esc(tw.name)}</p>` : ''}</div></aside>`);
    this.root.append(e); this.root.classList.add('vsing'); const end = () => { if (this.vs === e) { this.vs = null; this.root.classList.remove('vsing'); } e.remove(); }; let left = Math.max(400, ms - 300), last = 0; const full = left; this.vsCut = () => { left = Math.min(left, 900 - (full - left)); };  // counts drawn time, so a stall while the scene compiles does not eat the card
    const step = (t) => { if (this.vs !== e) return; if (last) left -= Math.min(50, t - last); last = t; if (left > 0) return requestAnimationFrame(step); e.classList.add('bye'); this.root.classList.remove('vsing'); setTimeout(end, 320); }; requestAnimationFrame(step);
  }
  /** Gesture hint for touch aiming: up raises the arc, sideways adds power. */
  aimHint(show) { this.hintOn = !!show; this.hintNow(); }
  hintNow() {
    clearTimeout(this.hw); if (this.hintOn && !this.ah && this.goalUp()) { this.hw = setTimeout(() => this.hintNow(), 350); return; }
    const show = this.hintOn && !this.toasts.querySelector('p:not(.bye)'); // one message at a time: a written tip goes first
    if (!show) { const h = this.ah; this.ah = null; if (h) { h.classList.add('bye'); setTimeout(() => h.remove(), 300); } return; } if (this.ah) return;
    this.ah = el(`<div class="ah" role="img" aria-label="Drag anywhere to aim. Up raises the arc, sideways adds power."><svg viewBox="8 28 296 122" aria-hidden="true"><path class="gr" d="M8 142H312"/><g class="gn"><path d="M22 142h30l5-8H17zM28 132h18l-4-8H32zM38 125l11-14 4 3-10 13z"/></g><g class="arc"><path d="M52 111Q112 34 172 142"/></g><path class="ax" d="M206 118V54M200 62l6-9 6 9M206 118h76M274 112l9 6-9 6"/><g class="th"><circle class="ri" cx="206" cy="118" r="17"/><path d="M197 119c-1-11 3-18 9-18s10 7 9 18c0 7 7 13 9 23 1 8 1 16 1 26h-37c0-8-2-13-1-23 1-10 9-18 10-26z"/><path class="na" d="M201 113c0-6 2-9 5-9s5 3 5 9c-3 3-7 3-10 0z"/></g></svg><p><span>Up raises the arc</span><span>Sideways adds power</span></p></div>`); this.root.append(this.ah);
  }

  screen(name, data = {}) {
    if (name !== 'pause' && name !== 'battle') { this.versus(null); this.aimHint(false); }
    data = data || {}; this.stamp++; const was = this.name; if (name === 'draft' && was !== 'draft') this.from = ['duel', 'crossfire', 'gauntlet', 'local'].includes(was) ? was : 'title'; this.name = name; this.cache[name] = data; this.still = matchMedia('(prefers-reduced-motion: reduce)').matches; this.diagram?.stop(); this.diagram = null; this.root.dataset.screen = name;
    if (name === 'battle') { const fresh = !['pause', 'pass', 'settings'].includes(was); this.layer.className = 'layer'; this.swap(null, ''); this.fought = true; if (fresh) { this.shut(); this.hudv.show(false, true); this.hudv.reset(); this.wait = true; } else if (!this.wait) this.hudv.show(true); document.activeElement?.blur?.(); this.reveal(); return; }
    if (this.fought && ['title', 'campaign', 'duel', 'crossfire', 'gauntlet', 'local', 'arsenal'].includes(name)) { this.fought = false; this.shut(); }
    const over = name === 'pause'; this.hudv.show(false); if (!over && name !== 'settings' && name !== 'pass') { this.scene.close(); this.hudv.clearFloats(); } this.hudv.n.ban.classList.remove('go');
    const s = (this[`_${name}`] || this._title).call(this, data); s.classList.add('scr', `s-${name}`); this.layer.className = 'layer on'; this.swap(s, name, was); this.ready?.(); this.ready = null; this.reveal();
    const f = s.querySelector('[data-first]') || s.querySelector('h1'); if (f) { if (f.tagName === 'H1') f.tabIndex = -1; if (this.keyed || f.tagName === 'H1') f.focus({ preventScroll: true }); }
  }
  /** Cross-fade to screen s (null: leave the interface). The old screen stays until the new one's pictures are decoded. */
  swap(s, name, was) {
    const L = this.layer, old = [...L.querySelectorAll('.scr:not(.out)')], key = !s ? '' : ['title', 'result', 'pause', 'pass'].includes(name) ? name : 'menu', token = this.token = {};
    for (const o of old) { o.inert = true; o.setAttribute('aria-hidden', 'true'); }
    const leave = () => { for (const o of old) { o.classList.add('out'); setTimeout(() => o.remove(), 240); }
      if (key !== this.scrim) { this.scrim = key; for (const q of L.querySelectorAll('.scrim:not(.out)')) { q.classList.add('out'); setTimeout(() => q.remove(), 440); } if (key) L.append(el(`<div class="scrim k-${key}"></div>`)); } };
    if (!s) return leave(); const D = { title: 0, draft: 2, reward: 2 }, a = D[was] ?? 1, b = D[name] ?? 1; s.style.setProperty('--dx', `${was && !['pause', 'pass', 'result'].includes(name) ? Math.sign(b - a) * 16 : 0}px`); s.classList.add('hold'); L.prepend(s);
    const open = () => { if (this.token !== token) return; s.classList.remove('hold'); s.classList.add('in'); leave(); };
    const pics = [...s.querySelectorAll('img')].filter((i) => !i.complete || !i.naturalWidth); if (!pics.length) return open();
    let done = false; const once = () => { if (!done) { done = true; open(); } }; Promise.all(pics.map((i) => i.decode().catch(() => {}))).then(once); setTimeout(once, 500);
  }
  bar(title, back = 'title', sub = '') { return `<header class="bar"><button class="back" type="button" ${back === 'resume' ? 'data-do="resume"' : `data-nav="${back}"`} aria-label="Back">${ico('back')}</button><h1>${esc(title)}</h1>${sub ? `<p>${sub}</p>` : ''}</header>`; }
  // Radio-style groups share one handler. cb(key, value)
  segs(s, cb) { s.addEventListener('click', (e) => { const b = e.target.closest('[role=radio]'), g = b?.closest('[data-seg]'); if (!g || b.getAttribute('aria-checked') === 'true') return; for (const q of g.querySelectorAll('[role=radio]')) q.setAttribute('aria-checked', q === b); this.act('tap'); cb(g.dataset.seg, b.dataset.v); }); }

  _title({ save = {} }) {
    const done = save.done || {}, k = clamp((save.unlocked || 1) - 1, 0, 11), m = MISSIONS[k], fresh = !Object.keys(done).length, all = Object.keys(done).length >= 12;
    const items = [
      ['campaign', 'Campaign', fresh ? 'Twelve missions down to the deep' : all ? 'All twelve missions finished' : `Mission ${k + 1}: ${m.name}`], ['duel', 'Duel', 'One gunner, one crate each'], ['crossfire', 'Crossfire', 'Both sides fire at the same moment'],
      ['gauntlet', 'Gauntlet', save.run ? `Fight ${save.run.n} is waiting` : save.best ? `Best run: ${save.best} ${save.best === 1 ? 'win' : 'wins'}` : 'Fight until your hull gives out'], ['local', 'Two players', 'Pass one device'], ['range', 'Proving ground', 'Every shell, no limits'],
    ];
    const s = el(`<main><div class="brand"><h1>${wordmark()}</h1><p>Artillery on the floor of a drained sea</p></div>
      <nav class="drum" aria-label="Main menu"><span class="tkx" aria-hidden="true"></span><i class="ptr" aria-hidden="true"></i>${items.map(([id, t, d], i) => `<button type="button" ${id === 'range' ? `data-do="start" data-p='{"mode":"range","opts":{}}'` : `data-nav="${id}"`} ${i ? '' : 'data-first'}><b>${t}</b><small>${esc(d)}</small></button>`).join('')}</nav>
      <div class="also"><button type="button" data-nav="arsenal">${ico('tray')}Arsenal</button><button type="button" data-nav="settings">${ico('wrench')}Settings</button></div></main>`);
    const ptr = s.querySelector('.ptr'), D = s.querySelector('.drum'), to = (b, still) => { ptr.style.transition = still ? 'none' : ''; ptr.style.transform = `translate(${b.offsetLeft}px,${b.offsetTop + b.offsetHeight / 2}px)`; D.querySelectorAll('button').forEach((q) => q.classList.toggle('at', q === b)); };
    const on = (e) => { const b = e.target.closest('.drum button'); if (b) to(b); }; s.addEventListener('pointerover', on); s.addEventListener('focusin', on); this.ready = () => to(D.querySelector('button'), true); return s;
  }

  _campaign({ done = {}, unlocked = 1, select }) {
    const star = (i) => done[MISSIONS[i].id ?? i + 1] ?? done[i] ?? 0, total = MISSIONS.reduce((a, _, i) => a + star(i), 0); let cur = clamp(select ?? unlocked - 1, 0, 11);
    const s = el(`<main>${this.bar('Campaign', 'title', `${total} of 36 stars`)}<div class="cbody"><div class="map" tabindex="-1"><div class="mapi">${seabed(unlocked - 1)}
      ${BIOMES.map((b, i) => `<h2 style="left:${([0, 240, 480, 720, 1080][i] / MAPW) * 100}%">${esc(b.name)}</h2>`).join('')}
      ${MISSIONS.map((m, i) => { const p = station(i), open = i < unlocked; return `<button type="button" class="pin${open ? '' : ' shut'}${star(i) ? ' won' : ''}${i === unlocked - 1 ? ' now' : ''}" data-i="${i}" ${i === cur ? 'data-first' : ''} style="left:${(p.x / MAPW) * 100}%;top:${((p.y - 40) / MAPH) * 100}%" aria-label="Mission ${i + 1}, ${esc(m.name)}${open ? `, ${star(i)} stars` : ', locked'}"><b>${open ? i + 1 : ico('lock')}</b>${star(i) ? `<span>${[0, 1, 2].map((q) => `<i class="${q < star(i) ? 'on' : ''}"></i>`).join('')}</span>` : ''}</button>`; }).join('')}
      </div></div><section class="brief" aria-live="polite"></section></div></main>`);
    const B = s.querySelector('.brief'), map = s.querySelector('.map');
    const pick = (i, scroll) => {
      cur = i; const m = MISSIONS[i], open = i < unlocked, foes = m.foes || [m.gunner]; s.querySelectorAll('.pin').forEach((p) => p.setAttribute('aria-current', +p.dataset.i === i));
      B.innerHTML = `<div class="foes${foes.length > 1 ? ' two' : ''}">${[...new Set(foes)].map((f) => portrait(f)).join('')}</div><div class="bt"><p class="wh">${esc(biome(m.biome).name)}, mission ${i + 1}</p><h3>${esc(m.name)}</h3><p>${esc(open ? m.beat : `Finish mission ${i} to open this one.`)}</p><p class="rl"><b>${esc(m.rule)}</b>${m.objective ? `<span>${esc(m.objective)}</span>` : ''}</p></div>
        <div class="bg">${open ? stars(star(i)) : ''}<button type="button" class="pri" ${open ? `data-do="mission" data-p='{"i":${i}}'` : 'disabled'}>${open ? (star(i) ? 'Play again' : `Begin mission ${i + 1}`) : 'Locked'}</button></div>`;
      const p = s.querySelector(`.pin[data-i="${i}"]`); if (scroll && p) map.scrollTo({ left: p.offsetLeft - map.clientWidth / 2, behavior: scroll === 2 ? 'smooth' : 'auto' });
    };
    s.addEventListener('click', (e) => { const p = e.target.closest('.pin'); if (p) { this.act('tap'); pick(+p.dataset.i, 2); } }); this.ready = () => pick(cur, 1); return s;
  }

  _duel(d, cross = false) {
    const L = d.last || {}, o = { gunner: GUNNERS.some((g) => g.id === L.gunner) ? L.gunner : GUNNERS[0].id, skill: clamp(+L.skill || 0, 0, 2), biome: L.biome || 'random' };
    const s = el(`<main>${this.bar(cross ? 'Crossfire' : 'Duel', 'title', cross ? 'Both guns lock in, then everything flies at once. Shells can meet in the air.' : 'Equal crates, one gun each. Pick who you face.')}
      <div class="body setup"><div class="lineup" role="radiogroup" aria-label="Opponent" data-seg="gunner">${GUNNERS.map((g) => `<button type="button" role="radio" data-v="${g.id}" aria-checked="${g.id === o.gunner}" aria-label="${esc(g.name)}, ${esc(g.role)}">${portrait(g.id)}<span><b>${esc(g.name)}</b><small>${esc(g.role)}</small></span></button>`).join('')}</div>
      <p class="about" aria-live="polite"></p><div class="opts"><div class="opt"><h2>Skill</h2>${seg('skill', 'Skill', SKILL.map((k, i) => [i, k[0]]), o.skill)}<p class="hint sk"></p></div><div class="opt rg"><h2>Region</h2>${regions(o.biome)}</div></div></div>
      <footer class="foot"><button type="button" class="pri go1" data-first>Choose shells</button></footer></main>`);
    const A = s.querySelector('.about'), K = s.querySelector('.sk'), up = () => { const g = GUNNERS.find((q) => q.id === o.gunner); A.innerHTML = `<b>${esc(g.name)}.</b> ${esc(g.desc)}`; K.textContent = SKILL[o.skill][1]; };
    this.segs(s, (k, v) => { o[k] = k === 'skill' ? +v : v; up(); }); s.querySelector('.go1').addEventListener('click', () => this.act('start', { mode: cross ? 'crossfire' : 'duel', opts: { ...o } })); up(); return s;
  }
  _crossfire(d) { return this._duel(d, true); }

  _gauntlet({ best = 0, run = null }) {
    return el(`<main>${this.bar('Gauntlet')}<div class="body long"><div class="rec"><output>${best || 0}</output><span>${best === 1 ? 'fight won' : 'fights won'}<br>best run</span></div>
      <ol class="rules"><li><b>One hull.</b> Damage follows you. You repair 25 after each win.</li><li><b>One prize.</b> Pick from three after every fight.</li><li><b>One twist.</b> From the second fight on, every field has its own rule.</li></ol>
      ${run ? `<div class="run"><h2>Fight ${run.n} is waiting</h2><div class="hull"><i style="transform:scaleX(${clamp(run.hp / (run.maxHp || 200), 0, 1)})"></i></div><p>${Math.round(run.hp)} of ${run.maxHp || 200} hull${run.perks?.length ? `, ${run.perks.length} ${run.perks.length === 1 ? 'upgrade' : 'upgrades'}` : ''}</p></div>` : ''}</div>
      <footer class="foot">${run ? `<button type="button" class="sec" data-do="start" data-p='{"mode":"gauntlet","opts":{"resume":false}}'>Start over</button><button type="button" class="pri" data-first data-do="start" data-p='{"mode":"gauntlet","opts":{"resume":true}}'>Resume fight ${run.n}</button>` : `<button type="button" class="pri" data-first data-do="start" data-p='{"mode":"gauntlet","opts":{"resume":false}}'>Start a run</button>`}</footer></main>`);
  }

  _local({ last = {} }) {
    const o = { cross: !!last.cross, biome: last.biome || 'random' }, nm = last.names || ['', ''];
    const s = el(`<main>${this.bar('Two players', 'title', 'One device. Hand it over between shots.')}<div class="body setup"><div class="pair">${['wren', 'corvane'].map((p, i) => `<label>${portrait(p)}<span><small>Player ${NUM[i]}</small><input type="text" maxlength="14" autocomplete="off" spellcheck="false" enterkeyhint="done" placeholder="Player ${NUM[i]}" value="${esc(/^Player (one|two)$/.test(nm[i]) ? '' : nm[i])}"></span></label>`).join('')}</div>
      <div class="opts"><div class="opt"><h2>Order of fire</h2>${seg('cross', 'Order of fire', [['0', 'Take turns'], ['1', 'Crossfire']], o.cross ? '1' : '0')}<p class="hint oh"></p></div><div class="opt rg"><h2>Region</h2>${regions(o.biome)}</div></div></div><footer class="foot"><button type="button" class="pri go1" data-first>Choose shells</button></footer></main>`);
    const H = s.querySelector('.oh'), up = () => { H.textContent = o.cross ? 'Aim in secret, then watch both shots fly.' : 'One shot each, back and forth.'; };
    this.segs(s, (k, v) => { if (k === 'cross') o.cross = v === '1'; else o[k] = v; up(); }); s.querySelector('.go1').addEventListener('click', () => this.act('start', { mode: 'local', opts: { ...o, names: [...s.querySelectorAll('input')].map((n, i) => n.value.trim() || `Player ${NUM[i]}`) } })); up(); return s;
  }

  _arsenal({ select }) {
    let id = weapon(select || WEAPONS[0].id).id, fam = weapon(id).family;
    const s = el(`<main>${this.bar('Arsenal', 'title', '48 shells in 8 families')}<div class="body ars"><div class="fams" role="tablist" aria-label="Families">${FAMILIES.map((f) => `<button type="button" role="tab" data-f="${f.id}" style="--fam:${f.color}">${familyIcon(f.id)}<b>${esc(f.name)}</b></button>`).join('')}</div>
      <div class="list" role="listbox" aria-label="Shells"></div><section class="spec"><div class="plot"><canvas aria-hidden="true"></canvas></div><div class="st1" aria-live="polite"></div><button type="button" class="pri try">Try it</button></section></div></main>`);
    const list = s.querySelector('.list'), spec = s.querySelector('.st1'); const D = new Diagram(s.querySelector('canvas'));
    const one = (w) => { id = w; const q = weapon(w); list.querySelectorAll('button').forEach((b) => b.setAttribute('aria-selected', b.dataset.id === w)); s.querySelector('.spec').style.cssText = famStyle(w); spec.innerHTML = `<h2>${esc(q.name)}</h2><p class="ds">${esc(q.desc)}</p><p class="wt">${q.weight ? `Draft weight ${pips(q.weight)}` : 'Always in the rack, never runs out'}</p><p class="rx">${esc(REACT[q.family] || REACT[q.family === 'clockwork' ? 'clock' : 'iron'])}</p>`; D.set(w); };
    const tab = (f, w) => { fam = f; s.querySelectorAll('[role=tab]').forEach((b) => { const on = b.dataset.f === f; b.setAttribute('aria-selected', on); if (on) b.scrollIntoView({ block: 'nearest', inline: 'center' }); }); const ws = WEAPONS.filter((q) => q.family === f); list.innerHTML = ws.map((q) => `<button type="button" role="option" data-id="${q.id}" style="${famStyle(q.id)}">${shellIcon(q.id)}<b>${esc(q.name)}</b>${pips(q.weight)}</button>`).join(''); one(w || ws[0].id); };
    s.addEventListener('click', (e) => { const f = e.target.closest('[data-f]'), w = e.target.closest('[data-id]'); if (f && f.dataset.f !== fam) { this.act('tap'); tab(f.dataset.f); } else if (w) { this.act('tap'); one(w.dataset.id); } else if (e.target.closest('.try')) this.act('start', { mode: 'range', opts: { weapon: id } }); });
    this.ready = () => { this.diagram = D; tab(fam, id); }; return s;
  }

  _settings(d) {
    const from = d.from === 'pause' ? 'pause' : 'title', v = { quality: 'auto', sfx: 0.8, music: 0.5, shake: true, guide: 'short', ...d };
    const sl = (k, t) => `<div class="row"><label for="s-${k}">${t}</label><div class="sld"><input id="s-${k}" type="range" min="0" max="100" step="5" value="${Math.round(v[k] * 100)}" style="--v:${v[k]}"><output>${Math.round(v[k] * 100)}</output></div></div>`;
    const s = el(`<main>${this.bar('Settings', from)}<div class="body rows">${sl('sfx', 'Sound effects')}${sl('music', 'Music')}
      <div class="row"><span>Aim guide</span>${seg('guide', 'Aim guide', [['off', 'Off'], ['short', 'Short'], ['long', 'Long']], v.guide)}</div><div class="row"><span>Graphics</span>${seg('quality', 'Graphics', [['auto', 'Auto'], ['low', 'Low'], ['medium', 'Medium'], ['high', 'High']], v.quality)}</div>
      <div class="row"><span>Screen shake</span>${seg('shake', 'Screen shake', [['1', 'On'], ['0', 'Off']], v.shake ? '1' : '0')}</div>${matchMedia('(any-pointer: coarse)').matches ? `<div class="row"><span>Full screen on phones</span>${seg('fullscreen', 'Full screen on phones', [['1', 'On'], ['0', 'Off']], v.fullscreen ? '1' : '0')}</div>` : ''}</div></main>`);
    this.segs(s, (k, x) => this.act('setting', { key: k, value: k === 'shake' || k === 'fullscreen' ? x === '1' : x }));
    s.addEventListener('input', (e) => { const i = e.target; if (i.type !== 'range') return; i.style.setProperty('--v', i.value / 100); i.nextElementSibling.textContent = i.value; this.act('setting', { key: i.id.slice(2), value: i.value / 100 }); }); return s;
  }

  _draft({ title = 'Choose your crate', who: foe = '', hands = [] }) {
    let k = 0; const note = `Every crate weighs the same.${hands.length > 2 && foe && foe !== 'everyone' ? ` ${esc(foe)} gets one you leave behind.` : ''}`;
    const s = el(`<main>${this.bar(title, this.from, note)}<div class="body crates n${hands.length}" role="radiogroup" aria-label="Crates" data-seg="crate">${hands.map((h, i) => { const sum = h.reduce((a, l) => a + (weapon(l.id).weight || 0) * (l.n || 1), 0); return `<button type="button" role="radio" data-v="${i}" ${i ? '' : 'data-first'} aria-checked="${!i}" class="crate"><span class="ch1"><b>Crate ${NUM[i] || i + 1}</b><small>${h.length} shells, weight ${sum}</small></span><span class="cl">${h.map((l) => { const w = weapon(l.id); return `<span class="ln" style="${famStyle(l.id)}">${shellIcon(l.id)}<span><b>${esc(w.name)}${l.n > 1 ? ` x${l.n}` : ''}</b><small>${esc(w.desc)}</small></span></span>`; }).join('')}</span></button>`; }).join('')}</div>
      <footer class="foot"><button type="button" class="pri go1"></button></footer></main>`);
    const g = s.querySelector('.go1'), up = () => { g.textContent = `Take crate ${NUM[k] || k + 1}`; }; this.segs(s, (_, v) => { k = +v; up(); }); g.addEventListener('click', () => this.act('pick', { id: k })); up(); return s;
  }

  _reward({ n = 2, hp = 200, maxHp = 200, options = [] }) {
    const I = { plate: 'heart', weld: 'wrench', shield: 'shield', tank: 'fuel', scav: 'tray', calib: 'arrow' };
    return el(`<main><header class="bar plain"><h1>Fight ${Math.max(1, n - 1)} won</h1><p>Take one thing with you to fight ${n}.</p></header><div class="hull big" role="img" aria-label="Hull ${Math.round(hp)} of ${maxHp}"><i style="transform:scaleX(${clamp(hp / maxHp, 0, 1)})"></i><span>${Math.round(hp)} of ${maxHp} hull</span></div>
      <div class="body prizes">${options.map((o, i) => `<button type="button" class="prize" ${i ? '' : 'data-first'} data-do="pick" data-p='{"id":${i}}'><span class="pi">${o.kind === 'crate' ? ico('tray') : o.kind === 'shell' ? shellIcon(o.id) : ico(I[o.id] || 'star')}</span><span class="px"><b>${esc(o.name || 'Prize')}</b><small>${esc(o.desc || '')}</small>${o.items ? `<span class="pit">${o.items.map((l) => `<span style="${famStyle(l.id)}">${shellIcon(l.id)}${esc(weapon(l.id).name)}${l.n > 1 ? ` x${l.n}` : ''}</span>`).join('')}</span>` : ''}</span><span class="pg1">${ico('right')}</span></button>`).join('')}</div></main>`);
  }

  _pass({ name = 'the other player', color = '#d9ab62', text = '' }) {
    return el(`<main style="--tc:${esc(color)}"><div class="pz"><p>${esc(text || 'Shot locked in.')}</p><h1>Pass to ${esc(name)}</h1><button type="button" class="pri" data-first data-do="ready">I am ${esc(name)}</button></div></main>`);
  }

  _pause({ objective = '', mode = '' }) {
    const keys = [['Left, Right', 'angle'], ['Up, Down', 'power'], ['A, D', 'move'], ['Q, E', 'shell'], ['Space', 'fire'], ['F', 'faster']];
    const s = el(`<main role="dialog" aria-modal="true" aria-label="Paused"><div class="pz"><h1>Paused</h1><p class="pq">${esc(objective)}</p><div class="stack"><button type="button" class="pri" data-first data-do="resume">Resume</button>${mode === 'gauntlet' ? '' : '<button type="button" class="sec" data-do="retry">Restart fight</button>'}<button type="button" class="sec" data-nav="settings">Settings</button><button type="button" class="sec lv">Leave fight</button></div><div class="stack ask" hidden><button type="button" class="pri stay">Stay</button><button type="button" class="sec" data-do="quit">Leave</button></div>
      <dl class="keys">${keys.map(([k, t]) => `<div><dt>${k}</dt><dd>${t}</dd></div>`).join('')}</dl></div></main>`);
    const [a, b] = s.querySelectorAll('.stack'), h = s.querySelector('h1'), q = s.querySelector('.pq'), ask = (on) => { this.act('tap'); a.hidden = on; b.hidden = !on; h.textContent = on ? 'Leave this fight?' : 'Paused'; q.textContent = on ? (mode === 'gauntlet' ? 'Your run is kept. This fight starts again next time.' : mode === 'range' ? 'The proving ground is always open.' : 'What happened in it will be lost.') : objective; (on ? b : a).querySelector('button').focus({ preventScroll: true }); };
    s.querySelector('.lv').addEventListener('click', () => ask(true)); s.querySelector('.stay').addEventListener('click', () => ask(false)); return s;
  }

  _result({ title, won = false, draw = false, mode = '', stars: st, stats = [], text = '', canRetry = true, next = null }) {
    const foe = stats.some((q) => q.foe != null);
    return el(`<main class="${won ? 'won' : draw ? 'draw' : 'lost'}"><div class="rz">${st != null && (won || st) ? stars(st) : ''}<h1>${esc(title || (won ? 'Field is yours' : draw ? 'Nobody left standing' : 'Crawler lost'))}</h1>${text ? `<p class="tx1">${esc(text)}</p>` : ''}
      ${stats.length ? `<table>${foe ? `<thead><tr><td></td><th scope="col">${mode === 'local' ? 'First' : 'You'}</th><th scope="col">${mode === 'local' ? 'Second' : 'Them'}</th></tr></thead>` : ''}<tbody>${stats.map((q) => `<tr><th scope="row">${esc(q.label)}</th><td>${esc(q.value)}</td>${foe ? `<td>${q.foe != null ? esc(q.foe) : ''}</td>` : ''}</tr>`).join('')}</tbody></table>` : ''}
      <div class="acts">${next ? `<button type="button" class="pri" data-first data-do="next">${esc(typeof next === 'string' ? next : 'Continue')}</button>` : ''}${canRetry ? `<button type="button" class="${next ? 'sec' : 'pri'}" ${next ? '' : 'data-first'} data-do="retry">${won ? 'Play again' : 'Try again'}</button>` : ''}<button type="button" class="sec" data-do="quit">${mode === 'campaign' ? 'Back to the map' : 'Main menu'}</button></div></div></main>`);
  }

  // Arrow keys move focus to the nearest control; Escape goes back. Battle keys belong to the controller.
  key(e) {
    const k = e.key; if (k === 'Tab' || k.startsWith('Arrow') || k === 'Enter' || k === ' ') this.keyed = true; if (this.scene.active) return;
    if (this.name === 'battle') { if (k === 'Escape' && this.hudv.trayOpen) { this.hudv.openTray(false); e.stopImmediatePropagation(); e.preventDefault(); } return; }
    if (k === 'Escape' && this.name !== 'pause') { const b = this.layer.querySelector('.back'); if (b) { e.stopImmediatePropagation(); e.preventDefault(); b.click(); } return; }
    if (k === 'Tab' && !e.ctrlKey && !e.altKey) { // focus stays inside the open screen
      const Q = [...this.layer.querySelectorAll('button:not([disabled]),input')].filter((q) => q.offsetParent && !q.closest('[inert]') && q.tabIndex >= 0), i = Q.indexOf(document.activeElement);
      if (Q.length && (i < 0 || i === (e.shiftKey ? 0 : Q.length - 1))) { e.preventDefault(); (e.shiftKey ? Q[Q.length - 1] : Q[0]).focus(); } return;
    }
    if (!k.startsWith('Arrow')) return; const a = document.activeElement; if (a?.matches?.('input[type=text]') && (k === 'ArrowLeft' || k === 'ArrowRight')) return; if (a?.matches?.('input[type=range]') && (k === 'ArrowLeft' || k === 'ArrowRight')) return;
    const all = [...this.layer.querySelectorAll('button:not([disabled]),input')].filter((q) => q.offsetParent && !q.closest('[inert]')); if (!all.length) return; e.preventDefault(); if (!all.includes(a)) { (this.layer.querySelector('[data-first]') || all[0]).focus(); return; }
    const c = (q) => { const r = q.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, [x, y] = c(a), h = k === 'ArrowLeft' || k === 'ArrowRight', d = k === 'ArrowRight' || k === 'ArrowDown' ? 1 : -1; let best = null, bs = 1e9;
    for (const q of all) { if (q === a) continue; const [u, v] = c(q), m = (h ? u - x : v - y) * d, o = Math.abs(h ? v - y : u - x); if (m < 6) continue; const sc = m + o * 2.4; if (sc < bs) { bs = sc; best = q; } } if (best) { best.focus(); best.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
  }
}

