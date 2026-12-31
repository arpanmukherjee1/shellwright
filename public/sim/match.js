// Rules of a fight: turns or crossfire, loadouts, tide, win and loss. Runs headless.
import { World, STEP, FUEL, rngNext } from './world.js';
import { BY_ID, WEAPONS } from './weapons.js';
import { Gunner } from './ai.js';

// Two hands of equal weight, drawn from the same shelf.
export function deal(rng, budget = 17, not = []) {
  const o = typeof rng === 'number' ? { rng } : rng, pool = WEAPONS.filter(w => w.weight && !not.includes(w.id)), out = []; let left = budget;
  while (left > 0) { const fit = pool.filter(w => w.weight <= left && !out.some(x => x.id === w.id)); if (!fit.length) break; const w = fit[Math.floor(rngNext(o) * fit.length)]; out.push({ id: w.id, n: 1 }); left -= w.weight; }
  return out;
}
export const toLoadout = map => [{ id: 'ramrod', n: Infinity }, ...Object.entries(map || {}).map(([id, n]) => ({ id, n }))];
export const allShells = () => WEAPONS.map(w => ({ id: w.id, n: Infinity }));

export class Match {
  // players: [{name,style,color,team,hp,shield,fuel,x,loadout:[{id,n}],ai:{profile,skill}|null}]
  constructor({ seed = 1, biome = 'salt', wind = null, cross = false, players, rules = {} }) {
    this.r = { rng: seed ^ 0x9e3779b9 }; this.rules = rules; this.cross = cross;
    const w = this.world = new World({ seed, biome, wind: wind ?? (rngNext(this.r) - .5) * 9 });
    const left = players.filter(p => p.team === players[0].team).length; let i = 0, j = 0;
    this.players = players.map(p => { const mine = p.team === players[0].team, k = mine ? i++ : j++, n = mine ? left : players.length - left; const x = p.x ?? (mine ? 44 + k * 26 + rngNext(this.r) * 12 : w.W - 44 - k * 26 - rngNext(this.r) * 12); return { ...p, _x: x }; });
    for (const p of this.players) { const t = w.addTank({ x: p._x, name: p.name, style: p.style, color: p.color, team: p.team, hp: p.hp || 200, maxHp: p.maxHp || p.hp || 200, shield: p.shield || 0, fuel: p.fuel || FUEL, maxFuel: p.fuel || FUEL }); p.id = t.id; p.weapon = 'ramrod'; p.locked = false; p.shots = 0; p.hits = 0; p.mind = p.ai ? new Gunner(p.ai.profile, p.ai.skill, seed * 31 + t.id * 77) : null; }
    w.collide = cross; w.tide = Math.min(...w.h) + (rules.tideStart ?? -2.5);
    for (const [type, x, ww] of rules.patches || []) w.addPatch(type, x, ww, 9, -1);
    for (const [x, y] of rules.wells || []) w.addField('well', x, w.ground(x) + y, 26, 999, -1);
    this.round = 1; this.turn = 0; this.phase = 'aim'; this.cur = 0; this.winner = null; this.t = 0; this.plan = {}; this.after = 0; this.begin();
  }
  player(id = this.cur) { return this.players[id]; }
  tank(id = this.cur) { return this.world.tanks[id]; }
  alive(team) { return this.world.tanks.filter(t => !t.dead && (team === undefined || t.team === team)); }
  begin() {
    this.phase = 'aim'; this.t = 0; this.plan = {}; const w = this.world;
    const act = this.cross ? this.players : [this.players[this.cur]];
    for (const p of act) { const t = this.tank(p.id); if (t.dead) continue; t.fuel = t.maxFuel; p.locked = false; if (p.mind) this.plan[p.id] = { gen: p.mind.think(w, p.id, p.loadout, { cross: this.cross }), out: null, moved: 0 }; }
    this.before = w.tanks.map(t => t.hp + t.shield); w.emit({ t: 'turn', tank: this.cur });
  }
  count(id, wid) { const l = this.player(id).loadout.find(l => l.id === wid); return l ? l.n : 0; }
  drive(id, dir) { return this.phase === 'aim' && !this.player(id).locked && this.world.drive(this.tank(id), dir); }
  fire(id = this.cur) { // lock in (crossfire) or fire now
    const p = this.player(id), t = this.tank(id); if (this.phase !== 'aim' || t.dead || p.locked || (!this.cross && id !== this.cur) || this.count(id, p.weapon) < 1) return false;
    p.locked = true; if (this.cross && this.players.some(q => !q.locked && !this.tank(q.id).dead)) return true;
    for (const q of this.cross ? this.players : [p]) if (q.locked) this.launch(q); this.phase = 'flight'; this.t = 0; return true;
  }
  launch(p) { const t = this.tank(p.id); p.lastFam = BY_ID[this.world.resolve(p.weapon)].family; this.world.fire(p.id, p.weapon, t.aim, t.power); const l = p.loadout.find(l => l.id === p.weapon); l.n--; p.shots++; if (l.n <= 0) p.weapon = 'ramrod'; }
  think(ms = 4) { // spend up to ms on AI search, then play out its plan
    for (const id in this.plan) {
      const q = this.plan[id], p = this.player(id), t = this.tank(id); if (p.locked || t.dead || this.phase !== 'aim') continue;
      if (!q.out) { const end = ms === Infinity ? Infinity : performance.now() + ms; do { const s = q.gen.next(); if (s.done) { q.out = s.value || { move: 0, weapon: 'ramrod', aim: t.aim, power: 60 }; q.x0 = t.x; q.wait = 0; break; } } while (performance.now() < end); if (!q.out) continue; }
      const o = q.out; if (o.move && !q.stop && Math.abs(t.x - q.x0) < Math.abs(o.move) - .05) { if (!this.world.drive(t, Math.sign(o.move))) q.stop = 1; continue; }
      p.weapon = this.count(id, o.weapon) > 0 ? o.weapon : 'ramrod'; const da = o.aim - t.aim, dp = o.power - t.power; t.aim += Math.max(-.035, Math.min(.035, da)); t.power += Math.max(-1.4, Math.min(1.4, dp));
      if (Math.abs(da) < .002 && Math.abs(dp) < .05 && (q.wait += STEP) > .35) { t.aim = o.aim; t.power = o.power; this.fire(+id); }
    }
  }
  step(ms = 4) { // one 1/60 s tick
    if (this.phase === 'over') { this.world.step(); return; } this.t += STEP;
    if (this.phase === 'aim') { this.world.step(); if (Object.keys(this.plan).length && this.t > (ms === Infinity ? 0 : .5)) this.think(ms); if (this.tank().dead && !this.cross) this.close(); else if (this.cross && this.phase === 'aim' && this.checkOver()) return; return; }
    this.world.step(); if (this.phase === 'flight' && this.world.settled) { this.phase = 'after'; this.after = this.world.time; this.score(); if (this.checkOver()) return; if (this.cross || this.turn % this.alive().length === this.alive().length - 1) this.endRound(); else this.world.tickLight?.(); this.world.hot = 0; }
    else if (this.phase === 'after' && this.world.settled && this.world.time - this.after > .5) this.close();
  }
  score() {
    const w = this.world;
    for (const p of this.players) { if (!p.locked) continue; const foes = this.players.filter(q => q.team !== p.team); let d = 0; for (const f of foes) d += Math.max(0, this.before[f.id] - w.tanks[f.id].hp - w.tanks[f.id].shield); if (d > 0) p.hits++; if (p.mind) p.mind.noteOwn(d, p.lastFam); for (const f of foes) if (f.mind) f.mind.noteEnemy(this.tank(p.id).x); }
  }
  endRound() {
    const w = this.world, R = this.rules; w.tick(); this.round++;
    const rise = R.tideRise || 0, late = this.round > 12 && !R.range ? 1.6 : 0; if (rise || late) { w.tide += rise + late; w.emit({ t: 'tide', y: w.tide }); }
    if (R.gale) { w.wind = (rngNext(this.r) - .5) * 14; this.windNew(); } else if (!R.steady) { w.wind = Math.max(-6, Math.min(6, w.wind + (rngNext(this.r) - .5) * 1.6)); }
    for (const t of w.tanks) if (!t.dead) { if (R.wet) t.status.wet = Math.max(t.status.wet, 2); if (R.brittle) t.status.chill = Math.max(t.status.chill, 2); }
  }
  windNew() { for (const p of this.players) p.mind?.windChanged(); }
  checkOver() { const teams = new Set(this.alive().map(t => t.team)); if (teams.size > 1) return false; if (this.rules.range) { return false; } this.phase = 'over'; this.winner = teams.size ? [...teams][0] : -1; this.world.emit({ t: 'over', winner: this.winner }); return true; }
  close() { if (this.checkOver()) return; this.turn++; for (const p of this.players) p.locked = false; if (!this.cross) do this.cur = (this.cur + 1) % this.players.length; while (this.tank().dead); this.begin(); }
}
