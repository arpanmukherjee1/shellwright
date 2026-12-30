// The gunners. They never read the true wind: they aim through a belief that starts wrong and is corrected by
// watching their own shells land. Everything else is honest search: they try shots in a cloned world.
import { World, STEP, VMAX, FUEL, rngNext } from './world.js';
import { BY_ID } from './weapons.js';
const SKILL = [{ err: 3.4, learn: .5, tries: 12, hand: 3.2, pick: .5 }, { err: 1.9, learn: .75, tries: 28, hand: 1.3, pick: .8 }, { err: 1, learn: 1.05, tries: 54, hand: .4, pick: 1 }];
const gauss = r => (rngNext(r) + rngNext(r) + rngNext(r) - 1.5) / .75;

export class Gunner {
  constructor(profile, skill, seed) {
    this.p = profile; this.s = SKILL[skill]; this.r = { rng: seed | 0 }; this.hurtBy = {}; this.lastX = null; this.drift = 0; this.turns = 0;
    this.windErr = 0; this.powErr = 0; this.reset(1);
  }
  reset(k) { const e = this.s.err * this.p.err * k; this.windErr += gauss(this.r) * 2.1 * e; this.powErr += gauss(this.r) * .05 * e; }
  // Called with what the player just did, so the Abacus can remember.
  noteEnemy(x, dealt, family) { if (this.lastX !== null) { const m = x - this.lastX; this.drift = this.drift * .5 + m * .5; if (Math.abs(m) > 3) this.reset(Math.min(.35, Math.abs(m) * .02)); } this.lastX = x; }
  noteOwn(dealt, family) { const k = 1 - Math.min(.92, this.p.learn * this.s.learn); this.windErr *= k; this.powErr *= k; if (family) { const h = this.hurtBy[family] ||= [0, 0]; h[0] += dealt; h[1]++; } }
  windChanged() { this.reset(.3); }

  // Generator: yields often so the caller can spread the work over frames. Returns {move, weapon, aim, power}.
  *think(world, tid, loadout, { cross = false } = {}) {
    const me = world.tanks[tid], foes = world.tanks.filter(t => !t.dead && t.team !== me.team), r = this.r; this.turns++;
    const foe = foes.sort((a, b) => a.hp - b.hp || Math.abs(a.x - me.x) - Math.abs(b.x - me.x))[0]; if (!foe) return null;
    const base = world.clone(); base.wind = world.wind; const m = base.tanks[tid];
    let move = 0; if (!me.status.stuck) move = this.chooseMove(base, m, foe);
    if (move) { const x0 = m.x; let n = 0; const dir = Math.sign(move); while (Math.abs(m.x - x0) < Math.abs(move) && n++ < 400) if (!base.drive(m, dir)) break; move = m.x - x0; yield; }
    const target = base.tanks[foe.id]; if (cross && this.p.memory && this.turns > 2) { target.x = Math.max(5, Math.min(world.W - 5, target.x + this.drift)); target.y = base.ground(target.x); }
    const wind = world.wind + this.windErr, pk = 1 + this.powErr;
    // Shells worth trying, best guesses first.
    let ids = [...new Set(loadout.filter(l => l.n > 0).map(l => l.id))].map(id => ({ id, w: BY_ID[id] })).filter(o => o.w);
    for (const o of ids) o.bias = this.bias(o.w, world, me, foe) * (.8 + rngNext(r) * .4);
    ids.sort((a, b) => b.bias - a.bias); ids = ids.slice(0, Math.max(3, Math.round(ids.length * this.s.pick)));
    const cache = {}, opts = []; let tries = 0;
    for (const o of ids) {
      if (o.w.self) { const v = this.selfValue(o.w, world, me, foe); if (v > 0) opts.push({ id: o.id, aim: m.aim, power: 50, score: v * o.bias }); continue; }
      const real = BY_ID[world.resolve(o.id)], s = real.shot, key = [s.v || 1, s.g || 1, s.wind ?? 1].join();
      if (!cache[key]) { cache[key] = this.solve(base, tid, target, s, wind); yield; }
      const sols = cache[key].slice(0, this.s.tries > 40 ? 4 : this.s.tries > 20 ? 3 : 2);
      for (const [aim, power] of sols) for (const dp of s.home || s.roll || s.apex ? [0, -6, 6] : [0]) {
        if (tries++ >= this.s.tries) break;
        const sc = this.rate(base, tid, foe, o.id, aim, Math.min(100, power + dp), wind) * (o.bias); yield;
        opts.push({ id: o.id, aim, power: Math.min(100, power + dp), score: sc });
      }
    }
    if (!opts.length) { const dir = foe.x > me.x ? .9 : Math.PI - .9; return { move, weapon: 'ramrod', aim: dir, power: 65 }; }
    opts.sort((a, b) => b.score - a.score);
    const best = opts[0].score <= 0 && ids.some(o => o.id === 'ramrod') ? { ...opts[0], id: 'ramrod' } : opts[0], hand = this.s.hand;
    return { move, weapon: best.id, aim: best.aim + gauss(r) * hand * .009, power: Math.max(8, Math.min(100, best.power * pk + gauss(r) * hand * .5)), score: best.score };
  }
  // For a spread of angles, find the power that lands on the target; prefer paths that hit the tank itself.
  solve(w, tid, foe, s, wind) {
    const me = w.tanks[tid], dir = foe.x > me.x ? 1 : -1, out = [], saved = w.wind; w.wind = wind;
    for (let deg = 18; deg <= 84; deg += 6) {
      const aim = dir > 0 ? deg * Math.PI / 180 : Math.PI - deg * Math.PI / 180; let lo = 5, hi = 100, best = null;
      for (let i = 0; i < 9; i++) { const p = (lo + hi) / 2, t = w.trace(tid, aim, p, s, { points: false, wind }), miss = (t.x - foe.x) * dir, a = Math.hypot(t.x - foe.x, t.y - foe.y - 1); if (!best || a < best[2]) best = [aim, p, a, t.n]; if (miss > 0) hi = p; else lo = p; }
      out.push(best);
    }
    w.wind = saved; return out.sort((a, b) => (a[2] + a[3] * .006) - (b[2] + b[3] * .006));
  }
  rate(base, tid, foe, id, aim, power, wind) {
    const w = base.clone(); w.wind = wind; const me = w.tanks[tid], hp0 = w.tanks.map(t => t.hp + t.shield), st0 = { ...w.tanks[foe.id].status };
    w.fire(tid, id, aim, power); let n = 0; while (!w.settled && n++ < 900) w.step();
    const now = w.tanks.map(t => t.hp + t.shield); let v = 0;
    const count = k => { w.tanks.forEach((t, i) => { const d = (k ? now[i] : hp0[i]) - t.hp - t.shield; v += (t.team === me.team ? -1.25 : 1) * d * (k || 1); }); };
    count(0); if (w.props.length || w.patches.length) { const a = w.tanks.map(t => t.hp + t.shield); w.tick(); for (let i = 0; i < 90; i++) w.step(); w.tanks.forEach((t, i) => { v += (t.team === me.team ? -1.25 : 1) * (a[i] - t.hp - t.shield) * .7; }); for (const p of w.props) if (p.owner === tid && Math.abs(p.x - foe.x) < 12) v += 22; }
    const f = w.tanks[foe.id]; if (f.dead) v += 120; if (me.dead) v -= 400;
    if (f.status.oil > st0.oil) v += 16; if (f.status.wet > st0.wet) v += 10; if (f.status.chill > st0.chill) v += 12; if (f.status.stuck > st0.stuck) v += 6;
    return v + 4;
  }
  bias(w, world, me, foe) {
    let b = this.p.likes[w.family] || 1; const st = foe.status;
    if (st.chill && w.family === 'iron') b *= 1.3; if (st.oil && w.family === 'fire') b *= 1.6; if (st.wet && w.family === 'volt') b *= 1.5;
    if (this.p.memory) { const h = this.hurtBy[w.family]; if (h && h[1]) b *= .8 + Math.min(.7, h[0] / h[1] / 70); }
    if (foe.hp < 60 && w.weight >= 4) b *= .8; if (w.id === 'ramrod') b *= .9; return b;
  }
  selfValue(w, world, me, foe) { if (world.fields.some(f => f.type === 'mirror' && f.owner === me.id)) return 0; return me.hp < 90 ? 34 : me.hp < 140 ? 20 : 8; }
  chooseMove(w, m, foe) {
    const burning = w.patches.some(p => (p.type === 'fire' || p.type === 'oil') && Math.abs(p.x - m.x) < p.w / 2 + 1), low = m.y + 1 < w.tide + 3, device = w.props.some(p => p.owner !== m.id && Math.abs(p.x - m.x) < 13), r = rngNext(this.r);
    if (!burning && !low && !device && r > this.p.roam) return 0;
    const F = m.fuel; let best = 0, bs = -1e9;
    for (const d of [-F, -F * .6, F * .6, F]) { const x = m.x + d; if (x < 6 || x > w.W - 6 || Math.abs(x - foe.x) < 26) continue; let s = rngNext(this.r) * 3 + (low ? w.ground(x) * 2 : w.ground(x) * .12); for (const p of w.patches) if (p.type !== 'wet' && Math.abs(p.x - x) < p.w / 2 + 1) s -= 14; for (const p of w.props) if (p.owner !== m.id && Math.abs(p.x - x) < 13) s -= 12; if (this.p.approach) s -= Math.abs(x - foe.x) * .06; if (this.p.dig) s -= w.ground(x) * .25 * (low ? 0 : 1); if (s > bs) { bs = s; best = d; } }
    return best;
  }
}
