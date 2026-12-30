// node tests/arsenal.mjs [part] [parts] : value of each shell when aimed well, over many fields. Value = net hull damage over the shot and the next two rounds.
import { World } from '../public/sim/world.js'; import { WEAPONS } from '../public/sim/weapons.js'; import { BIOMES, GUNNERS } from '../public/sim/content.js'; import { Gunner } from '../public/sim/ai.js';
const [part = 0, parts = 1] = process.argv.slice(2).map(Number), N = 15;
WEAPONS.forEach((s, i) => { if (i % parts !== part) return; let sum = 0, self = 0, zero = 0, time = 0;
  for (let k = 0; k < N; k++) { const w = new World({ seed: 900 + k * 17, biome: BIOMES[k % 5].id, wind: (k % 7) - 3 }); w.addTank({ x: 45 + k % 4 * 5 }); w.addTank({ x: 195 - k % 3 * 9 }); w.events.length = 0;
    const g = new Gunner({ ...GUNNERS[4], roam: 0, err: 0 }, 2, k + 1); const it = g.think(w, 0, [{ id: s.id, n: 1 }]); let r; do r = it.next(); while (!r.done); const o = r.value; w.fire(0, s.id, o.aim, o.power); let n = 0; while (!w.settled && n++ < 1500) w.step(); time += n / 60; for (let t = 0; t < 2; t++) { w.tick(); n = 0; while (!w.settled && n++ < 600) w.step(); }
    const d = 200 - w.tanks[1].hp; sum += d; self += 200 - w.tanks[0].hp; if (d < 5) zero++; }
  console.log([s.weight, s.id.padEnd(13), 'avg', (sum / N).toFixed(0).padStart(4), 'self', (self / N).toFixed(0).padStart(3), 'miss', String(zero).padStart(2), 'sec', (time / N).toFixed(1)].join(' ')); });
