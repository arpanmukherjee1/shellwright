import test from 'node:test'; import assert from 'node:assert/strict';
import { Match, toLoadout } from '../public/sim/match.js'; import { Gunner } from '../public/sim/ai.js'; import { GUNNERS } from '../public/sim/content.js';
for (const cross of [false, true]) test(`two humans can both hurt each other (crossfire ${cross})`, () => {
  const hurt = [0, 0];
  for (let s = 1; s <= 6; s++) {
    const m = new Match({ seed: s * 13, biome: 'rime', cross, players: ['A', 'B'].map((name, team) => ({ name, team, hp: 200, loadout: toLoadout() })) });
    const minds = [0, 1].map(i => new Gunner(GUNNERS[4], 2, s * 5 + i));
    for (let r = 0, n = 0; r < 8 && m.phase !== 'over' && n < 40000; n++) { if (m.phase === 'aim') { const p = m.players.find(p => !p.locked && !m.tank(p.id).dead && (cross || p.id === m.cur)); if (p) { const it = minds[p.id].think(m.world, p.id, p.loadout); let q; do q = it.next(); while (!q.done); const t = m.tank(p.id); t.aim = q.value.aim; t.power = q.value.power; assert.ok(m.fire(p.id)); minds[p.id].noteOwn(0); r++; } } m.step(0); }
    hurt[0] += m.tank(1).dealt; hurt[1] += m.tank(0).dealt;
  }
  assert.ok(hurt[0] > 100 && hurt[1] > 100, `damage taken A ${hurt[0]}, B ${hurt[1]}`); assert.ok(Math.max(...hurt) / Math.min(...hurt) < 2.5, `lopsided ${hurt}`);
});
