// Shell / mission / gunner lookups. Uses the sim's data once present, a built-in copy until then.
const grab = async (p) => { try { return await import(p); } catch { return {}; } };
const [W, C] = await Promise.all([grab('../sim/weapons.js'), grab('../sim/content.js')]);

export const slug = (s) => String(s ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');

const FAM = [
  ['iron', 'Iron', '#d3cbb8'], ['scatter', 'Scatter', '#e8b44c'], ['fire', 'Fire', '#ff7a3c'], ['frost', 'Frost', '#8ed4ec'],
  ['volt', 'Volt', '#b6a4ff'], ['earth', 'Earth', '#c08a5a'], ['gravity', 'Gravity', '#63cfae'], ['clockwork', 'Clockwork', '#d8a7a0'],
];
const RAW = {
  iron: 'Ramrod|1|Standard shell. Unlimited.;Trident|2|Splits into a three-way spread.;Long Nine|2|Flat and fast. Wind barely touches it.;Drillhead|2|Tunnels through ground, then blows.;Skipjack|2|Skips three times, bursting each time.;Cannonade|3|Five rounds in a row.',
  scatter: 'Dandelion|2|Opens at the top of its arc.;Hailstorm|3|Rain from above.;Matryoshka|3|Splits, then splits again.;Popcorn|2|Bouncing bomblets.;Carpet|3|Drops a line of bombs along its path.;Thistle|2|Bursts upward on impact.',
  fire: 'Firepot|2|Flame that spreads along the ground.;Oilskin|1|Leaves an oil slick. Fire on oil burns triple.;Sparkler|1|Weak and wide. Lights oil.;Dragonbreath|3|Drips fire as it flies.;Geyser|2|Erupts out of the ground.;Sunspear|4|A beam from the sky.',
  frost: 'Rime|1|Chills. Iron shatters a chilled tank.;Glacier|2|Raises a wall of ice.;Icebreaker|3|Triple damage against the chilled.;Snowball|2|Rolls downhill and grows.;Icicles|2|Drop straight down.;Whiteout|1|Fog that blinds the aim guide.',
  volt: 'Arc|2|Jumps between targets.;Rain Barrel|1|Soaks. Volt on wet does double.;Tesla Stake|3|Zaps whatever is near, each turn.;Ball Lightning|3|Drifts toward the enemy.;Blackout|2|Strips shields and devices.;Stormcaller|4|Three strikes from the cloud.',
  earth: 'Mudslinger|1|Buries whatever it hits.;Quake|2|Shakes everyone on the ground.;Sinkhole|2|Takes the ground away.;Rampart|1|Raises a wall.;Boulder|2|Rolls downhill.;Faultline|3|Opens a trench.',
  gravity: 'Graviton|2|Bends every shell for three turns.;Updraft|1|A column of rising air.;Singularity|4|Pulls in, then bursts.;Slingshot|1|Throws the tank that fires it.;Swapper|2|Trade places.;Mirror Dome|3|Reflects shells.',
  clockwork: 'Sleeper|2|Goes off two turns later.;Echo|2|Repeats the last shell anyone fired.;Metronome|3|Three bursts, each bigger.;Magpie|2|Steals hull.;Bloodhound|3|Homes in.;Old Thunder|4|Once per match. Enormous.',
};
export const FAMILIES = W.FAMILIES || FAM.map(([id, name, color]) => ({ id, name, color }));
const mock = Object.entries(RAW).flatMap(([family, s]) => s.split(';').map((r) => {
  const [name, weight, desc] = r.split('|'); return { id: slug(name), name, family, weight: +weight, desc, look: 'shell' };
}));
export const WEAPONS = W.WEAPONS || mock;
export const MOCKED = !W.WEAPONS;
const byId = new Map(); for (const w of WEAPONS) { byId.set(slug(w.name), w); byId.set(w.id, w); }
const famById = new Map(FAMILIES.map((f) => [f.id, f]));
export const weapon = (id) => byId.get(id) || byId.get(slug(id)) || { id, name: String(id ?? 'Shell'), family: 'iron', weight: 1, desc: '', look: 'shell' };
export const family = (id) => famById.get(id) || { id, name: String(id ?? ''), color: '#d3cbb8' };
export const famColor = (wid) => family(weapon(wid).family).color;

const BM = [
  { id: 'salt', name: 'Saltpan', desc: 'Gold dusk on open salt. Steady wind.' },
  { id: 'rust', name: 'Rustgorge', desc: 'Red canyon noon. Steep walls, oil in the ground.' },
  { id: 'rime', name: 'Rimeshelf', desc: 'Blue snow over buried brine.' },
  { id: 'drown', name: 'Drownwood', desc: 'Storm over dead coral. Everything is wet.' },
  { id: 'caul', name: 'Cauldera', desc: 'Volcanic night. The deepest ground there is.' },
];
const listy = (x) => (Array.isArray(x) ? x : x ? Object.entries(x).map(([id, v]) => ({ id, ...v })) : null);
export const BIOMES = BM.map((b) => { const o = (listy(C.BIOMES) || []).find((q) => q.id === b.id) || {}; return { ...b, ...o, name: o.name || b.name, desc: o.desc || b.desc }; });
export const biome = (id) => BIOMES.find((b) => b.id === id) || BIOMES.find((b) => slug(b.name) === slug(id)) || BIOMES[0];

const GN = [
  { id: 'pip', name: 'Pip', role: 'Recruit', desc: 'Simple shells. Slow to correct a miss.' },
  { id: 'brasso', name: 'Brasso', role: 'Arsonist', desc: 'Lays oil, then lights it. Closes distance.' },
  { id: 'moss', name: 'Moss', role: 'Sapper', desc: 'Digs in, raises walls, buries you.' },
  { id: 'vesper', name: 'Vesper', role: 'Trickster', desc: 'Fields, swaps and sleepers.' },
  { id: 'abacus', name: 'The Abacus', role: 'War machine', desc: 'Remembers which shells hurt you most, and how you move.' },
];
export const GUNNERS = (() => {
  const l = listy(C.GUNNERS); if (!l) return GN;
  const m = l.filter((g) => GN.some((q) => slug(g.id).includes(q.id) || slug(g.name).includes(q.id)));
  return (m.length ? m : l).map((g) => { const q = GN.find((k) => slug(g.id).includes(k.id) || slug(g.name).includes(k.id)) || {}; return { ...q, ...g, name: g.name || q.name, role: g.role || g.title || q.role, desc: g.desc || g.blurb || q.desc }; });
})();

const MS = [
  ['salt', 'First Light', 'pip', 'Gentle wind', 'The League raids the workshop. Wren fires at a person for the first time.'],
  ['salt', 'Range Finding', 'pip', 'Strong wind', 'Pip is back with borrowed coordinates. Someone is feeding him ranges.'],
  ['rust', 'The Arsonist', 'brasso', 'Oil fields', 'Brasso burns the road. Odile teaches what shells do to each other.'],
  ['rust', 'Two Against', 'brasso', 'Two enemies', 'Pip and Brasso together. Pip hesitates.'],
  ['rime', 'Dig In', 'moss', 'Deep cover', 'Moss will not leave a dead position. The order never came.'],
  ['rime', 'Thin Ice', 'moss', 'Rising brine', 'The ground weeps salt water. The sea is under them.'],
  ['drown', 'Sleight', 'vesper', 'Fields everywhere', 'An order dated yesterday, signed by a man sixty years dead.'],
  ['drown', 'Crossfire', 'corvane', 'Both sides fire at once', 'Corvane attacks in the storm.'],
  ['drown', 'Conductor', 'corvane', 'Everything is wet', 'Corvane falls. His radio keeps issuing orders to him.'],
  ['caul', 'Counting House', 'abacus', 'Two turrets', 'The machine speaks, politely.'],
  ['caul', 'The Operator', 'abacus', 'Limited shells', 'Odile confesses. Wren goes on without her.'],
  ['caul', 'The Tide Table', 'abacus', 'The tide is rising', 'Outshoot the thing that taught everyone to shoot.'],
].map(([b, name, gunner, rule, beat]) => ({ biome: b, name, gunner, rule, beat }));
export const MISSIONS = MS.map((m, i) => {
  const o = (C.MISSIONS || [])[i] || {};
  const g = o.gunner || o.foe || o.enemy || (Array.isArray(o.foes || o.enemies) ? (o.foes || o.enemies)[0] : null);
  return { ...m, ...o, i, biome: o.biome || m.biome, name: o.name || o.title || m.name, gunner: (typeof g === 'string' ? g : g?.gunner || g?.id) || m.gunner,
    rule: typeof o.rule === 'string' ? o.rule : m.rule, beat: o.beat || o.blurb || m.beat };
});
