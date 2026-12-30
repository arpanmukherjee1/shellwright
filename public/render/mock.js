// Bench driver: the real simulation with hand-placed tanks and one-line triggers. Used by dev.html only.
import { World, STEP } from '../sim/world.js';
const COL = { wren: '#2f8f8a', pip: '#e0a030', brasso: '#c4512a', moss: '#6f8a3c', vesper: '#8a5cc4', corvane: '#b03036', abacus: '#8a3a2a' };
export function mockWorld(biome = 'salt', seed = 3, styles = ['wren', 'corvane'], xs = [50, 190]) {
  const w = new World({ seed, biome, wind: 2.5 }); styles.forEach((style, i) => w.addTank({ x: xs[i], team: i % 2, name: style, style, color: COL[style] })); w.tide = Math.min(...w.h) - 2.5; let acc = 0;
  w.at = x => w.ground(x); w.boom = (x, r = 7, kind = 'iron', carve = 1) => w.blast(x, w.ground(x), { kind, r, d: 0, carve: kind === 'frost' ? .5 : carve }, -1);
  w.shoot = (i, id = 'ramrod', p = 62) => w.fire(i, id, w.tanks[i].aim, p); w.path = (i, p = 62) => w.trace(i, w.tanks[i].aim, p, { wind: 1, g: 1 }, { every: 5 }).points;
  w.advance = dt => { acc += dt; while (acc >= STEP) { w.step(); acc -= STEP; } };
  return w;
}
