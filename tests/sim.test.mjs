import test from 'node:test'; import assert from 'node:assert/strict';
import { World } from '../public/sim/world.js'; import { WEAPONS, FAMILIES } from '../public/sim/weapons.js'; import { Match, deal, toLoadout } from '../public/sim/match.js'; import { MISSIONS, GUNNERS, CORVANE, BIOMES } from '../public/sim/content.js';
const duo = (o = {}) => { const w = new World({ seed: 7, ...o }); w.addTank({ x: 60 }); w.addTank({ x: 160 }); w.events.length = 0; return w; };
const run = (w, max = 1800) => { let n = 0; while (!w.settled && n++ < max) w.step(); return n; };
test('48 shells, six per family', () => { assert.equal(WEAPONS.length, 48); for (const f of FAMILIES) assert.equal(WEAPONS.filter(w => w.family === f.id).length, 6); });
test('every shell settles and leaves valid ground, on every biome', () => { for (const b of BIOMES) for (const s of WEAPONS) { const w = duo({ biome: b.id }); w.fire(0, s.id, .8, 62); assert.ok(run(w) < 1800, s.id); w.tick(); run(w); assert.ok(w.h.every(Number.isFinite), s.id); assert.ok(w.tanks.every(t => Number.isFinite(t.x + t.y + t.hp)), s.id); } });
test('same seed, same battle', () => { const go = () => { const w = duo(); w.fire(0, 'popcorn', .9, 60); run(w); return JSON.stringify([w.tanks, [...w.h.slice(200, 600)]]); }; assert.equal(go(), go()); });
test('clone does not disturb the original', () => { const w = duo(), h = w.h.slice(), c = w.clone(); c.fire(0, 'oldthunder', .8, 62); run(c); assert.deepEqual(w.h, h); assert.equal(w.shots.length, 0); assert.equal(w.events.length, 0); });
test('reactions', () => {
  let w = duo(); w.tanks[1].status.chill = 2; w.hurt(w.tanks[1], 20, 0, 'iron'); assert.equal(w.tanks[1].hp, 168);
  w = duo(); w.tanks[1].status.wet = 2; w.hurt(w.tanks[1], 20, 0, 'volt'); assert.equal(w.tanks[1].hp, 160);
  w = duo(); w.addPatch('oil', 160, 20, 4, 0); w.ignite(150, 5, 0); assert.ok(w.tanks[1].hp <= 155); assert.equal(w.patches[0].type, 'fire');
  w.addPatch('wet', 160, 30, 3, 0); assert.ok(!w.patches.some(p => p.type === 'fire'));
  w = duo(); w.tanks[1].status.wet = 2; w.hurt(w.tanks[1], 5, 0, 'frost'); assert.ok(w.tanks[1].status.stuck);
});
test('hands have equal weight', () => { for (let s = 1; s < 60; s++) assert.equal(deal(s, 17).reduce((a, l) => a + WEAPONS.find(w => w.id === l.id).weight, 0), 17); });
test('aim guide agrees with real flight', () => { const w = duo({ wind: 3 }), s = WEAPONS[0].shot, t = w.trace(0, .7, 58, s, { points: false }); w.fire(0, 'ramrod', .7, 58); let l; while (w.shots.length) { l = w.shots[0]; w.step(); } assert.ok(Math.abs(l.x - t.x) < 1.6, `${l.x} ${t.x}`); });
test('stolen hull stays a whole number', () => { const w = duo(); w.tanks[0].hp = 100; w.apply(WEAPONS.find(s => s.id === 'magpie').shot.hit, { x: 163, y: w.ground(163), owner: 0 }); assert.ok(w.tanks[0].hp > 100); assert.equal(w.tanks[0].hp % 1, 0); assert.equal(w.tanks[1].hp % 1, 0); });
