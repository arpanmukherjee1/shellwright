// Boot and game controller: connects the simulation, the renderer, the interface and the sound.
import { View } from './render/view.js';
import { UI } from './ui/ui.js';
import { AudioEngine } from './audio/audio.js';
import { Match, deal, toLoadout, allShells } from './sim/match.js';
import { MISSIONS, GUNNERS, CORVANE, BIOMES, TWISTS, PERKS } from './sim/content.js';
import { WEAPONS, BY_ID } from './sim/weapons.js';
import { World, STEP, PIVOT } from './sim/world.js';

const $ = id => document.getElementById(id), KEY = 'shellwright.v1';
const PLAYER = { name: 'Wren', style: 'wren', color: '#d98a3d' };
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, pick = a => a[Math.random() * a.length | 0], newSeed = () => 1 + (Math.random() * 2e9 | 0);
let save = { done: {}, unlocked: 1, best: 0, run: null, last: {}, set: { quality: 'auto', sfx: .8, music: .5, shake: true, guide: matchMedia('(pointer:coarse)').matches ? 'long' : 'short', fullscreen: true } };
try { const s = JSON.parse(localStorage.getItem(KEY)); if (s) save = { ...save, ...s, set: { ...save.set, ...s.set } }; } catch { /* private mode */ }
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* ignore */ } };

let view, ui, audio, match = null, game = null, paused = false, ff = false, moveDir = 0, menuWorld = null, screen = 'title', acc = 0, prev = 0;
let ghost = null, track = null, guideDirty = true, overAt = 0, pending = null, booted = false, lastPhase = '', slow = 0, beat = null, drag = null;
const canvas = $('c'), touchy = matchMedia('(pointer:coarse)').matches, small = () => Math.min(innerWidth, innerHeight) < 500;

// ---------- helpers ----------
const human = () => { if (!match || match.phase !== 'aim') return null; if (match.cross) { const p = match.players.find(p => !p.ai && !p.locked && !match.tank(p.id).dead); return p || null; } const p = match.player(); return p.ai ? null : p; };
const meId = () => human()?.id ?? game?.lastMe ?? 0;
function show(name, data = {}) { screen = name; ui.screen(name, data); }
const menus = {
  title: () => ({ save }), campaign: () => ({ done: save.done, unlocked: save.unlocked }), duel: () => ({ last: save.last }), crossfire: () => ({ last: save.last }),
  gauntlet: () => ({ best: save.best, run: save.run && { n: save.run.n, hp: save.run.hp, maxHp: save.run.maxHp, perks: save.run.perks } }), local: () => ({ last: save.last }), arsenal: () => ({}), settings: () => ({ ...save.set, from: match ? 'pause' : 'title' }), pause: () => ({ objective: game?.objective, mode: game?.mode }),
};
function toMenu(name = 'title') {
  match = null; game = null; paused = false; ff = false; pending = null; audio.motor(false); view.setAim(null); view.setGhost(null);
  const b = menuWorld || booted ? pick(BIOMES).id : 'salt'; booted = true;
  // The title camera sits low beside the first tank, so choose ground where that tank stands on the local high point.
  let seed = newSeed(), low = 1e9; for (let k = 0; k < 60 && low > 1; k++) { const s = newSeed(), w = new World({ seed: s, biome: b }), y = w.ground(78); let top = 0; for (let x = 20; x < 150; x += 2) top = Math.max(top, w.ground(x)); if (top - y < low) { low = top - y; seed = s; } }
  const m = new Match({ seed, biome: b, wind: 2, players: [{ ...PLAYER, team: 0, x: 78, loadout: [] }, { name: '', style: 'vesper', color: '#8a6fb3', team: 1, x: 158, loadout: [] }] });
  menuWorld = m.world; menuWorld.events.length = 0; view.load(menuWorld); view.setCamera('menu', {}); audio.music('menu', b); show(name, menus[name]());
}
const gunner = id => id === 'corvane' ? CORVANE : GUNNERS.find(g => g.id === id) || GUNNERS[0];
const foe = (id, skill, hp, loadout, name) => { const g = gunner(id); return { name: name || g.name, style: g.style, color: g.color, team: 1, hp, ai: { profile: g, skill }, loadout }; };

// ---------- starting fights ----------
function begin(g, cfg) {
  game = g; g.cfg = cfg; g.t0 = 0; paused = false; ff = false; ghost = track = null; overAt = 0; pending = null; moveDir = 0; g.lastMe = 0; g.biggest = 0; g.combos = 0;
  const copy = { ...cfg, players: cfg.players.map(p => ({ ...p, loadout: p.loadout.map(l => ({ ...l })) })) };
  // Phones: stand the two sides nearer to each other, so everything on screen is bigger.
  if (small()) { const tall = innerHeight > innerWidth, L = tall ? 82 : 64, R = tall ? 158 : 176, n = [0, 0]; for (const p of copy.players) if (p.x == null) { const k = n[p.team]++; p.x = p.team ? R + k * 22 : L - k * 22; } }
  match = new Match(copy); menuWorld = null; lastPhase = 'aim'; slow = 0; beat = null; drag = null; full(); view.load(match.world); view.setGhost(null); audio.music(g.tense ? 'tense' : 'battle', cfg.biome); show('battle'); intro(g); guideDirty = true;
  if (!g.scene && !g.tutorial && innerHeight > innerWidth && !save.tipped) { save.tipped = 1; store(); setTimeout(() => ui.toast('Pinch to zoom, or turn your phone sideways for a wider view.'), 1500); }
}
// A short scene timed in drawn frames, so slow loading or a pause never eats it: [[delay ms after the previous step, fn], ...].
// Starting another scene, a tap, or leaving the fight ends it.
function play(steps) { let t = 0; beat = { t: 0, steps: steps.map(([d, f]) => [t += d, f]) }; }
function runBeat(dt) { const b = beat; if (!b) return; b.t += dt * 1000; while (beat === b && b.steps.length && b.steps[0][0] <= b.t) b.steps.shift()[1](); if (beat === b && !b.steps.length) beat = null; }
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
function intro(g) {
  battleCam(); if (g.scene || g.mode === 'range') return; const f = match.players.find(p => p.team !== match.players[0].team), G = f.ai?.profile;
  g.hold = true; if (!calm) view.setCamera('gun', { id: f.id, cut: true });
  ui.versus?.({ name: f.name, title: G?.title || (g.mode === 'local' ? 'Opponent' : ''), style: f.style, color: f.color, objective: g.objective, twist: g.twist }, 1700);
  play([[1700, () => { const h = human(); if (h && !calm) view.setCamera('gun', { id: h.id, wide: .35, cut: true }); else battleCam(); }], [h0(), () => { g.hold = false; guideDirty = true; }], [650, battleCam], [500, hint]]);
}
const h0 = () => human() && !calm ? 250 : 0;
const skipBeat = () => { if (!game?.hold) return false; game.hold = false; beat = null; battleCam(); guideDirty = true; hint(); return true; };
const inView = t => { const q = view.toScreen(t.x, t.y + 2); return q.x > 24 && q.x < innerWidth - 24 && q.y > 30 && q.y < innerHeight - 30; };
function myTurn() { guideDirty = true; const h = human(); if (!h || calm || game.mode === 'range') { battleCam(); hint(); return; } view.setCamera('gun', { id: h.id, wide: .35, cut: !inView(match.tank(h.id)) }); play([[1150, battleCam], [500, hint]]); }
function hint() { if (game?.tutorial && game.tut == null && human()) return tutorial(0); if (game?.tip && human()) { game.tip = 0; return tutorial(2); } if (touchy && human() && !save.hinted) ui.aimHint?.(true); }
function full() { if (!touchy || !save.set.fullscreen || document.fullscreenElement || !document.documentElement.requestFullscreen) return; document.documentElement.requestFullscreen({ navigationUI: 'hide' }).then(() => landscape()).catch(() => {}); }
const landscape = () => window.screen.orientation?.lock?.('landscape').catch(() => {});
function mission(i) {
  const m = MISSIONS[i]; if (!m) return toMenu('campaign');
  const rules = { tideRise: m.tideRise, wet: m.wet, patches: m.patches, steady: 1 };
  const go = () => { begin({ mode: 'campaign', i, objective: m.objective, tutorial: m.tutorial, tense: i > 7 }, { seed: m.seed, biome: m.biome, wind: m.wind, cross: !!m.cross, rules, players: [{ ...PLAYER, team: 0, hp: m.hp || 200, loadout: toLoadout(m.loadout) }, ...m.foes.map((f, k) => foe(f, m.skill, m.foeHp, toLoadout(m.foeLoad), m.foeNames?.[k]))] }); };
  // Scenes play over the real battlefield.
  begin({ mode: 'campaign', i, scene: true, objective: m.objective }, { seed: m.seed, biome: m.biome, wind: m.wind, rules, players: [{ ...PLAYER, team: 0, loadout: toLoadout({}) }, ...m.foes.map((f, k) => foe(f, 0, 100, toLoadout({}), m.foeNames?.[k]))] });
  const me = match.tank(0); view.setCamera('cine', { x: me.x + 5, y: me.y + 4, dist: 34, pan: .25, rise: .08 }); audio.music('story', m.biome); ui.story({ lines: m.intro, title: m.name, biome: m.biome }, go);
}
function tutorial(n) { const T = [touchy ? 'Drag anywhere to aim. Up lifts the arc, sideways adds power.' : 'Drag on the battlefield to aim. Distance sets power.', 'The nudge buttons move one step at a time. Press Fire when ready.', 'The faint line is your last shot. Correct from there.']; if (T[n]) ui.toast(T[n]); if (game) game.tut = n; }
const hands = seed => [0, 1, 2].map(k => deal(seed + k * 101, 17, ['updraft']));
function duel(mode, o) {
  save.last = { ...save.last, ...o }; store(); const seed = newSeed(), H = hands(seed), g = gunner(o.gunner || 'pip');
  show('draft', { title: 'Choose your crate', who: g.name, hands: H });
  pending = i => { const rest = H.filter((_, k) => k !== i); begin({ mode, objective: `Defeat ${g.name}`, opts: o, tense: g.id === 'abacus' }, { seed, biome: !o.biome || o.biome === 'random' ? pick(BIOMES).id : o.biome, cross: mode === 'crossfire', players: [{ ...PLAYER, team: 0, loadout: [...toLoadout(), ...H[i]] }, foe(g.id, +o.skill || 0, 200, [...toLoadout(), ...pick(rest)])] }); };
}
function local(o) {
  const seed = newSeed(), H = hands(seed), names = o.names || ['Player one', 'Player two'], got = [];
  const ask = k => { show('draft', { title: `${names[k]}, choose your crate`, who: names[1 - k], hands: H.filter((_, i) => !got.includes(i)) }); pending = i => { got.push([0, 1, 2].filter(x => !got.includes(x))[i]); if (k === 0) return ask(1); begin({ mode: 'local', opts: o, objective: '' }, { seed, biome: !o.biome || o.biome === 'random' ? pick(BIOMES).id : o.biome, cross: !!o.cross, players: names.map((n, t) => ({ ...PLAYER, name: n, style: t ? 'corvane' : 'wren', color: t ? '#5b7f9c' : PLAYER.color, team: t, loadout: [...toLoadout(), ...H[got[t]]] })) }); }; };
  ask(0);
}
function range(o) {
  begin({ mode: 'range', opts: o, objective: 'Try anything. Targets repair themselves.' }, { seed: newSeed(), biome: pick(BIOMES).id, wind: 0, rules: { range: 1, steady: 1 }, players: [{ ...PLAYER, team: 0, hp: 999, loadout: allShells() }, { name: 'Target', style: 'moss', color: '#7a7466', team: 1, hp: 400, x: 150, loadout: [] , dummy: 1 }, { name: 'Target', style: 'pip', color: '#7a7466', team: 1, hp: 400, x: 196, loadout: [], dummy: 1 }] });
  if (o.weapon) match.player(0).weapon = o.weapon;
}
function gauntlet(o) {
  if (!o.resume || !save.run) { const H = hands(newSeed()); show('draft', { title: 'Pack for the long road', who: 'everyone', hands: H }); pending = i => { save.run = { n: 1, hp: 200, maxHp: 200, perks: [], load: H[i], seed: newSeed() }; store(); nextFight(); }; } else nextFight();
}
function nextFight() {
  const r = save.run, seed = r.seed + r.n * 7919, tw = r.n === 1 ? null : TWISTS[(seed >>> 3) % TWISTS.length], g = GUNNERS[(seed >>> 5) % Math.min(GUNNERS.length, 1 + r.n)], has = p => r.perks.filter(x => x === p).length;
  const rules = {}; let wind = null; const id = tw?.id;
  if (id === 'calm') { wind = 0; rules.steady = 1; } if (id === 'gale') rules.gale = 1; if (id === 'slick') rules.patches = [40, 80, 120, 160, 200].map(x => ['oil', x, 34]); if (id === 'soaked') rules.wet = 2; if (id === 'tide') rules.tideRise = 1.5; if (id === 'wells') rules.wells = [[90, 34], [150, 34]]; if (id === 'brittle') rules.brittle = 1;
  begin({ mode: 'gauntlet', objective: `Fight ${r.n}: ${g.name}`, twist: tw, calib: has('calib') }, { seed, biome: BIOMES[(seed >>> 7) % 5].id, wind, cross: id === 'cross', rules, players: [{ ...PLAYER, team: 0, hp: r.hp, maxHp: r.maxHp, shield: has('shield') * 40, fuel: 14 + has('tank') * 8, loadout: [...toLoadout(), ...r.load] }, foe(g.id, r.n < 4 ? 0 : r.n < 8 ? 1 : 2, Math.min(280, 85 + r.n * 16), [...toLoadout(), ...deal(seed, 9 + r.n)])] });
  if (tw) ui.toast(`${tw.name}: ${tw.desc}`);
}
const merge = (load, items) => { for (const it of items) { const l = load.find(l => l.id === it.id); if (l) l.n += it.n; else load.push({ ...it }); } };
function finish() {
  const g = game, won = match.winner === 0, draw = match.winner === -1, me = match.player(0), t = match.tank(0), f = match.players[1], hull = t.hp / t.maxHp;
  const pct = p => p.shots ? Math.round(p.hits / p.shots * 100) + '%' : '0%';
  const stats = [{ label: 'Hits', value: pct(me), foe: pct(f) }, { label: 'Damage', value: Math.round(t.dealt), foe: Math.round(match.tank(1).dealt) }, { label: 'Rounds', value: match.round }, { label: 'Biggest hit', value: g.biggest }, { label: 'Reactions', value: g.combos }];
  audio.ui(won || g.mode === 'local' ? 'win' : 'lose'); const res = { won, draw, mode: g.mode, stats, canRetry: g.mode !== 'gauntlet', next: null };
  if (g.mode === 'campaign') {
    const m = MISSIONS[g.i], stars = won ? 1 + (hull >= .4) + (hull >= .75) : 0;
    if (won) { save.done[m.id] = Math.max(save.done[m.id] || 0, stars); save.unlocked = Math.max(save.unlocked, Math.min(12, m.id + 1)); store(); }
    const end = () => show('result', { ...res, title: won ? m.name + ' complete' : draw ? 'Nobody left standing' : 'Crawler lost', stars, next: won ? (g.i < 11 ? 'Next mission' : 'Return to the shore') : null });
    if (won) { const w = match.tank(0); view.setCamera('cine', { x: w.x, y: w.y + 4, dist: 32, pan: -1, rise: .5 }); audio.music('story', m.biome); ui.story({ lines: m.outro, title: '', biome: m.biome }, end); } else end(); return;
  }
  if (g.mode === 'gauntlet') {
    const r = save.run; if (!won) { save.best = Math.max(save.best, r.n - 1); save.run = null; store(); return show('result', { ...res, title: `Stopped at fight ${r.n}`, next: 'Start again' }); }
    r.hp = Math.min(r.maxHp, Math.round(t.hp + 25)); r.load = me.loadout.filter(l => l.id !== 'ramrod' && l.n > 0).map(l => ({ ...l })); const s = newSeed(); if (r.perks.includes('scav')) merge(r.load, deal(s + 9, 6).slice(0, 3)); save.best = Math.max(save.best, r.n); r.n++; store();
    const perks = PERKS.filter(p => p.id !== 'weld' || r.hp < r.maxHp).sort(() => Math.random() - .5).slice(0, 2), items = deal(s, 9); const options = [...perks.map(p => ({ kind: 'perk', ...p })), { kind: 'crate', id: 'crate', name: 'Shell crate', desc: 'Fresh shells for the rack.', items }];
    show('reward', { n: r.n, hp: r.hp, maxHp: r.maxHp, options });
    pending = i => { const o = options[i]; if (o.kind === 'crate') merge(r.load, o.items); else if (o.id === 'plate') { r.maxHp += 30; r.hp += 30; } else if (o.id === 'weld') r.hp = Math.min(r.maxHp, r.hp + 80); else r.perks.push(o.id); store(); nextFight(); }; return;
  }
  const w = match.winner >= 0 ? match.players.find(p => p.team === match.winner).name : ''; show('result', { ...res, title: draw ? 'Nobody left standing' : g.mode === 'local' ? `${w} wins` : won ? `${f.name} is beaten` : `${f.name} wins` });
}

// ---------- player intent ----------
const again = () => { if (game.mode === 'campaign') mission(game.i); else if (game.mode === 'local') local(game.opts); else if (game.mode === 'range') range(game.opts); else if (game.mode === 'gauntlet') gauntlet({}); else duel(game.mode, game.opts); };
const starts = { duel: o => duel('duel', o), crossfire: o => duel('crossfire', o), local, gauntlet, range };
const canNext = () => !!match && !match.cross && game.mode !== 'local' && match.phase !== 'over' && !human() && !match.tank(0).dead; // pick the next shell while waiting
const acts = {
  nav: ({ to }) => { if (to === 'settings' || to === 'pause') show(to, menus[to]()); else if (match || !menuWorld) toMenu(to); else show(to, menus[to] ? menus[to]() : {}); },
  start: ({ mode, opts }) => starts[mode]?.(opts || {}), mission: ({ i }) => { if (i < save.unlocked) mission(i); },
  aim: ({ angle, power }) => { const p = human(); if (!p) return; const t = match.tank(p.id); if (angle != null) t.aim = side(t) > 0 ? angle * Math.PI / 180 : Math.PI - angle * Math.PI / 180; if (power != null) t.power = clamp(power, 5, 100); guideDirty = true; },
  nudge: ({ da = 0, dp = 0 }) => { const p = human(); if (!p || paused) return; const t = match.tank(p.id); t.aim = clamp(t.aim + side(t) * da * Math.PI / 180, 0, Math.PI); t.power = clamp(t.power + dp, 5, 100); guideDirty = true; audio.ui('tick'); if (game.tut === 0) tutorial(1); },
  move: ({ dir }) => { moveDir = dir; }, weapon: ({ id }) => { const p = human() || (canNext() ? match.player(0) : null); if (p && match.count(p.id, id) > 0) { p.weapon = id; guideDirty = true; audio.ui('tick'); } },
  fire: () => fire(), ff: ({ on }) => { ff = on ?? !ff; }, pause: () => { if (match && !overAt && !game.scene) { paused = true; show('pause', menus.pause()); audio.motor(false); } }, resume: () => { paused = false; show('battle'); if (!skipBeat() && match.phase === 'aim') { beat = null; battleCam(); } },
  quit: () => toMenu(game?.mode === 'campaign' ? 'campaign' : 'title'), retry: () => again(), next: () => { if (game.mode === 'campaign') { if (game.i < 11) mission(game.i + 1); else toMenu('title'); } else again(); },
  pick: ({ id }) => { const f = pending; pending = null; f?.(+id); }, ready: () => { game.pass = false; show('battle'); battleCam(); },
  setting: ({ key, value }) => { save.set[key] = value; store(); if (key === 'quality') view.setQuality(value); if (key === 'shake') view.shakeScale = value ? 1 : 0; if (key === 'sfx' || key === 'music') audio.setVolume({ sfx: save.set.sfx, music: save.set.music }); guideDirty = true; },
};
const act = (n, p = {}) => { audio.unlock(); if (!['aim', 'nudge', 'move', 'weapon', 'fire', 'setting', 'ff'].includes(n)) audio.ui('tap'); acts[n]?.(p); };
const side = t => { const o = match.world.tanks.filter(q => q.team !== t.team && !q.dead)[0]; return o ? (o.x > t.x ? 1 : -1) : (t.x < 120 ? 1 : -1); }; // which way "angle 0" faces
function fire() {
  const p = human(); if (!p || paused || game.pass || screen !== 'battle' || skipBeat()) return; if (match.count(p.id, p.weapon) < 1) return;
  game.lastMe = p.id; if (!match.fire(p.id)) return; if (touchy && !save.hinted) { save.hinted = 1; store(); ui.aimHint?.(false); } audio.ui('fire'); view.setAim(null); moveDir = 0; 
  if (match.cross && game.mode === 'local' && match.phase === 'aim' && human()) { const q = human(); game.pass = true; show('pass', { name: q.name, color: q.color, text: 'Shot locked in. Hand over the device.' }); }
}

// ---------- pointer and keys ----------
const pts = new Map(); let pinch = 0, pinchX = 0;
function aimAt(e) { const p = human(); if (!p || paused || game.pass || screen !== 'battle' || game.scene) return; const t = match.tank(p.id), s = view.toScreen(t.x - Math.sin(t.tilt) * PIVOT, t.y + Math.cos(t.tilt) * PIVOT), dx = e.clientX - s.x, dy = s.y - e.clientY, d = Math.hypot(dx, dy); if (d < 14) return; let a = Math.atan2(dy, dx); if (a < 0) a = a < -Math.PI / 2 ? Math.PI : 0; t.aim = a; t.power = clamp((d - 14) / (Math.min(innerWidth * .62, innerHeight * .72)) * 100, 5, 100); guideDirty = true; }
// Touch: drag anywhere. Up lifts the arc, sideways toward the enemy throws it further. Slow moves are fine, fast moves are coarse.
function dragBy(e, old) {
  const p = human(); if (!p || paused || game.pass || screen !== 'battle' || game.scene) return; const t = match.tank(p.id), d = side(t), dx = (e.clientX - old[0]) * d, dy = old[1] - e.clientY;
  drag.far += Math.abs(dx) + Math.abs(dy); if (drag.far < 6) return; drag.on = true;
  const k = clamp(Math.hypot(dx, dy) / 7, .45, 1.5), full = Math.min(innerWidth, innerHeight), el = clamp((d > 0 ? t.aim : Math.PI - t.aim) + dy * k * 1.5 / full, 0, Math.PI);
  t.aim = d > 0 ? el : Math.PI - el; t.power = clamp(t.power + dx * k * 88 / full, 5, 100); guideDirty = true;
  if (!save.hinted) { save.hinted = 1; store(); ui.aimHint?.(false); }
}
canvas.addEventListener('pointerdown', e => { audio.unlock(); if (skipBeat()) return; pts.set(e.pointerId, [e.clientX, e.clientY]); try { canvas.setPointerCapture(e.pointerId); } catch { /* synthetic */ } pinch = 0; drag = e.pointerType === 'mouse' ? null : { far: 0, on: false }; if (!drag && pts.size === 1 && e.button === 0) aimAt(e); });
canvas.addEventListener('pointermove', e => {
  if (!pts.has(e.pointerId)) return; const old = pts.get(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]);
  if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), mid = (a[0] + b[0]) / 2; if (pinch) { view.zoomBy(d / pinch); view.panBy(pinchX - mid); } pinch = d; pinchX = mid; if (drag) { drag.on = false; drag.off = true; } }
  else if (drag) { if (!drag.off) dragBy(e, old); } else if (e.buttons & 2) view.panBy(old[0] - e.clientX); else if (e.buttons & 1) aimAt(e);
});
for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, e => { pts.delete(e.pointerId); pinch = 0; if (!pts.size) drag = null; if (game?.tut === 0 && n === 'pointerup') tutorial(1); });
canvas.addEventListener('contextmenu', e => e.preventDefault());
canvas.addEventListener('wheel', e => { e.preventDefault(); view.zoomBy(e.deltaY < 0 ? 1.1 : .9); }, { passive: false });
const held = {};
addEventListener('keydown', e => {
  if (e.target.closest?.('input,select,textarea')) return; const k = e.key.toLowerCase(); if (k === 'escape' && !e.repeat) { if (paused) act('resume'); else if (screen === 'battle') act('pause'); return; }
  if (screen !== 'battle' || paused || game?.scene) return; const p = human(), t = p && match.tank(p.id), s = e.shiftKey ? 5 : 1;
  if (k === 'arrowleft') t && nud(t, 1, s); else if (k === 'arrowright') t && nud(t, -1, s); else if (k === 'arrowup') act('nudge', { dp: s }); else if (k === 'arrowdown') act('nudge', { dp: -s });
  else if (k === 'a') { held.a = 1; moveDir = -1; } else if (k === 'd') { held.d = 1; moveDir = 1; } else if (k === ' ' && !e.repeat) fire(); else if (k === 'f' && !e.repeat) ff = !ff;
  else if ((k === 'q' || k === 'e') && p) { const L = p.loadout.filter(l => l.n > 0), i = L.findIndex(l => l.id === p.weapon); act('weapon', { id: L[(i + (k === 'e' ? 1 : -1) + L.length) % L.length].id }); } else return;
  e.preventDefault();
});
const nud = (t, d, s) => { t.aim = clamp(t.aim + d * s * Math.PI / 180, 0, Math.PI); guideDirty = true; };
addEventListener('keyup', e => { const k = e.key.toLowerCase(); if (k === 'a' || k === 'd') { held[k] = 0; moveDir = held.a ? -1 : held.d ? 1 : 0; } });
addEventListener('blur', () => { moveDir = 0; pts.clear(); drag = null; });
document.addEventListener('visibilitychange', () => { if (document.hidden) { audio.suspend(); if (screen === 'battle' && !game?.scene) acts.pause(); } else { audio.resume(); prev = 0; } });

// ---------- frame ----------
function battleCam() { view.setCamera('battle', { focus: match.world.tanks.filter(t => !t.dead).map(t => t.x) }); }
function guide() {
  guideDirty = false; const p = human(); if (!p || game.pass || game.scene || screen !== 'battle') { view.setAim(null); return; }
  const w = match.world, t = match.tank(p.id), d = BY_ID[w.resolve(p.weapon)], foggy = w.fields.some(f => f.type === 'fog' && Math.abs(f.x - t.x) < f.r);
  if (d.self || foggy || save.set.guide === 'off') return view.setAim(null);
  const full = game.mode === 'range', max = full ? 1200 : (save.set.guide === 'long' ? 110 : 62) + (game.tutorial ? 60 : 0) + (game.calib || 0) * 40; const tr = w.trace(p.id, t.aim, t.power, d.shot, { every: 5, max }), hit = tr.n < Math.min(max, 1200); if (hit) tr.points.push([tr.x, tr.y]); view.setAim(tr.points, t.color, { hit });
}
function emit(e) {
  const w = match ? match.world : menuWorld; view.event(e.t === 'shake' && !save.set.shake ? { ...e, mag: 0 } : e, w); ui.event(e, w, (x, y) => view.toScreen(x, y)); audio.event(e, w); if (!match) return;
  if (e.t === 'hit') { if (track && match.tank(e.tank).team !== match.tank(track.tank).team) track.hit = true; if (e.tank === 0) buzz(Math.min(90, 25 + e.dmg)); } else if (e.t === 'fire' && e.tank === 0) buzz(18);
  if (e.t === 'turn') { guideDirty = true; ff = false; const h = human(); if (h) { game.lastMe = h.id; if (!game.hold) myTurn(); } else if (!game.hold) { battleCam(); if (!calm && !match.cross && game.mode !== 'range') play([[350, () => { if (match.phase === 'aim' && !human()) view.setCamera('gun', { id: match.cur, wide: .6 }); }]]); } }
  else if (e.t === 'death' && match.alive(match.tank(e.tank).team).length === 0 && !game.scene && !calm) { beat = null; slow = 1.5; ghost = null; view.setGhost(null); const q = view.toScreen(e.x, e.y + 1.5), seen = q.x > 40 && q.x < innerWidth - 40 && q.y > 50 && q.y < innerHeight - 40; view.setCamera('gun', { id: e.tank, cut: !seen }); } else if (e.t === 'terrain') guideDirty = true;
  else if (e.t === 'hit' && match.tank(e.tank).team !== 0 && e.by === 0) game.biggest = Math.max(game.biggest, Math.round(e.done)); else if (e.t === 'combo') game.combos++;
}
const buzz = ms => { if (touchy && save.set.shake) try { navigator.vibrate?.(ms); } catch { /* not allowed yet */ } };
// Tell the player how to correct: distance along the ground to the nearest enemy, measured the way they are facing.
function missBy() {
  const end = track.pts.at(-1), me = match.tank(track.tank); if (!end || BY_ID[match.world.last].self) return; const foes = match.world.tanks.filter(t => t.team !== me.team && !t.dead); if (!foes.length) return;
  const f = foes.reduce((a, b) => Math.abs(b.x - end[0]) < Math.abs(a.x - end[0]) ? b : a), d = (end[0] - f.x) * Math.sign(f.x - me.x), m = Math.round(Math.abs(d)); if (m >= 4) ui.toast(`${m} m ${d < 0 ? 'short' : 'long'}`);
}
function tick() {
  const h = human(); if (h && moveDir && !game.pass) { if (match.drive(h.id, moveDir)) guideDirty = true; else if (match.tank(h.id).fuel <= 0) moveDir = 0; }
  const was = lastPhase; match.step(3); lastPhase = match.phase; if (was === 'aim' && match.phase === 'flight') { beat = null; view.setCamera('shot', match.cross ? { all: 1 } : {}); track = { id: null, pts: [], tank: match.cross ? game.lastMe : match.cur }; }
  if (match.phase === 'flight' && track) { const s = match.world.shots.find(s => track.id ? s.id === track.id : s.owner === track.tank); if (s && !match.player(track.tank).ai) { track.id = s.id; track.pts.push([s.x, s.y]); } }
  if (was === 'flight' && match.phase !== 'flight' && track) { if (!match.player(track.tank).ai && !track.hit && game.mode !== 'range') missBy(); if (track.pts.length > 5 && match.phase !== 'over') { ghost = track.pts.filter((_, i) => i % 4 === 0); view.setGhost(ghost); if (game.tut != null && game.tut < 2 && !match.player(track.tank).ai) game.tip = 1; } track = null; }
  if (game.mode === 'range' && match.phase === 'aim') { if (match.player().dummy) { if (match.cur === 1) match.endRound(); match.close(); } for (const p of match.players) { const t = match.tank(p.id); if (t.dead) { t.dead = false; t.hp = t.maxHp; } if (p.dummy) t.hp = Math.min(t.maxHp, t.hp + 2); } }
}
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(.05, prev ? (now - prev) / 1000 : STEP); prev = now;
  if (match && !paused && screen === 'battle') runBeat(dt);
  if (match && !paused && !game.scene && !game.hold) {
    if (slow > 0) slow -= dt; acc += dt * (slow > 0 ? .33 : ff && match.phase !== 'aim' ? 3 : 1); let n = 0; while (acc >= STEP && n++ < 9) { tick(); acc -= STEP; } if (n >= 9) acc = 0; match.world.alpha = acc / STEP;
    if (match.phase === 'over' && !overAt) { overAt = now + (calm ? 2200 : 3400); } else if (overAt > 0 && now > overAt && screen === 'battle') { overAt = Infinity; const c = game; finish(); void c; }
  } else if (match && !paused) { match.world.events.length = 0; }
  const w = match ? match.world : menuWorld; if (!w) return;
  if (w.events.length) { const E = w.events; w.events = []; for (const e of E) emit(e); }
  if (guideDirty && match) guide(); audio.motor(!!(moveDir && human()));
  view.timeScale = slow > 0 ? .33 : 1; view.frame(w, paused ? 0 : dt);
  if (match && screen === 'battle' && !game.scene) ui.hud(hud());
}
const H = {};
function hud() {
  const id = meId(), t = match.tank(id), p = match.player(id), h = human(), a = t.aim * 180 / Math.PI;
  H.phase = game.hold ? 'intro' : match.phase === 'over' ? 'over' : match.phase !== 'aim' ? 'flight' : h ? 'aim' : 'enemy'; H.turn = match.cur; H.round = match.round; H.wind = match.world.wind; H.angle = side(t) > 0 ? a : 180 - a; H.power = t.power; H.fuel = t.fuel; H.maxFuel = t.maxFuel; H.tanks = match.world.tanks; H.me = id; H.weapon = { id: p.weapon }; H.loadout = p.loadout; H.crossfire = match.cross; H.locked = p.locked; H.objective = game.objective; H.canFire = !!h && match.count(id, p.weapon) > 0; H.ff = ff; H.next = canNext(); H.dragging = !!drag?.on; H.twist = game.twist || null; H.mode = game.mode; H.tide = match.world.tide; return H;
}

try {
  view = new View(canvas, { quality: save.set.quality }); view.shakeScale = save.set.shake ? 1 : 0; audio = new AudioEngine(); audio.setVolume({ sfx: save.set.sfx, music: save.set.music }); ui = new UI($('ui'), act); view.me = meId; view.cover = () => match && screen === 'battle' && !game.scene ? ui.cover() : null;
  let turned = innerWidth > innerHeight; addEventListener('resize', () => { view.resize(); const t = innerWidth > innerHeight; if (t !== turned) { turned = t; if (match && screen === 'battle' && !game.scene && !game.hold && match.phase === 'aim') { beat = null; battleCam(); guideDirty = true; } } }); toMenu(); requestAnimationFrame(frame); const t0 = performance.now(), lift = () => { if (!view.ready && performance.now() - t0 < 20000) return setTimeout(lift, 50); setTimeout(() => audio.prepare(), 300); $('boot').style.opacity = 0; setTimeout(() => $('boot').remove(), 700); }; lift();
  window.__game = { get ghost() { return ghost; }, get hold() { return !!game?.hold; }, get match() { return match; }, get game() { return game; }, get screen() { return screen; }, view, act, WEAPONS, save }; // for tests
} catch (e) { console.error(e); $('bootmsg').textContent = 'This device could not start WebGL 2. Try an up to date Chrome, Safari or Firefox.'; }
