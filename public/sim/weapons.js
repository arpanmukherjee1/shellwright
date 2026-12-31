// The arsenal. Shells are data: `shot` says how it flies, `hit` lists what happens where it lands.
// The world (world.js) interprets both. Definitions are shared between cloned worlds, so never mutate them.
export const FAMILIES = [
  { id: 'iron', name: 'Iron', color: '#c9c2b4' }, { id: 'scatter', name: 'Scatter', color: '#e0b04a' },
  { id: 'fire', name: 'Fire', color: '#ff7a33' }, { id: 'frost', name: 'Frost', color: '#9fd8ee' },
  { id: 'volt', name: 'Volt', color: '#8fa8ff' }, { id: 'earth', name: 'Earth', color: '#b98a5a' },
  { id: 'gravity', name: 'Gravity', color: '#c08be0' }, { id: 'clock', name: 'Clockwork', color: '#d6c25e' },
];
const blast = (kind, r, d, o = {}) => ({ e: 'blast', kind, r, d, ...o });
const patch = (type, w, turns = 3) => ({ e: 'patch', type, w, turns });
const spike = (r, d, o = {}) => ({ look: 'bomblet', size: .5, hit: [blast('iron', r, d)], ...o });
const ember = { look: 'fire', size: .5, wind: .6, hit: [blast('fire', 3, 7, { carve: .3 }), patch('fire', 5, 2)] };
const W = (id, name, family, weight, desc, shot, hit, o = {}) => ({ id, name, family, weight, desc, look: shot.look || 'shell', shot: { look: 'shell', size: 1, ...shot, hit }, ...o });

export const WEAPONS = [
  // Iron
  W('ramrod', 'Ramrod', 'iron', 0, 'Plain, honest iron. You never run out.', {}, [blast('iron', 7, 34)]),
  W('trident', 'Trident', 'iron', 2, 'Three shells in a narrow fan.', { n: 3, spread: 3.2, size: .8 }, [blast('iron', 5.5, 24)]),
  W('longnine', 'Long Nine', 'iron', 2, 'Fast and flat. Barely notices the wind.', { look: 'dart', v: 1.35, g: .8, wind: .25, size: .8 }, [blast('iron', 5, 46)]),
  W('drillhead', 'Drillhead', 'iron', 2, 'Bores through the ground, then goes off.', { look: 'drill', drill: 16 }, [blast('iron', 9, 46)]),
  W('skipjack', 'Skipjack', 'iron', 2, 'Skips three times and bursts at every skip.', { bounce: 3, bounceHit: [blast('iron', 5.5, 26)] }, [blast('iron', 7, 40)]),
  W('cannonade', 'Cannonade', 'iron', 3, 'Five shells, one after another.', { n: 5, stagger: .22, jitter: 1.4, size: .7 }, [blast('iron', 5, 14)]),
  // Scatter
  W('dandelion', 'Dandelion', 'scatter', 2, 'Opens at the top of its arc.', { apex: { n: 7, spread: 11, shot: spike(4.5, 16) } }, [blast('iron', 5, 20)]),
  W('hailstorm', 'Hailstorm', 'scatter', 3, 'Marks a spot. Iron rain follows.', { size: .6 }, [{ e: 'rain', n: 12, w: 10, shot: spike(4.2, 15) }]),
  W('matryoshka', 'Matryoshka', 'scatter', 3, 'Splits in two, then each half does it again.', { fuse: { t: .55, frac: true, n: 2, spread: 7, shot: { look: 'shell', size: .8, fuse: { t: .7, n: 3, spread: 6, shot: spike(4.5, 17) }, hit: [blast('iron', 5.5, 22)] } } }, [blast('iron', 7, 32)]),
  W('popcorn', 'Popcorn', 'scatter', 2, 'Bomblets that keep on bouncing.', {}, [blast('iron', 4, 14), { e: 'burst', n: 7, v: 15, shot: spike(3.8, 9, { bounce: 2, bounceHit: [blast('iron', 2.8, 3)] }) }]),
  W('carpet', 'Carpet', 'scatter', 3, 'Lays a line of bombs under its path.', { trail: { every: .13, after: .5, max: 20, shot: spike(4.6, 17) } }, [blast('iron', 6, 32)]),
  W('thistle', 'Thistle', 'scatter', 2, 'Bursts upward and comes down as spikes.', {}, [blast('iron', 5, 18), { e: 'burst', n: 9, v: 24, up: 1, shot: spike(3.6, 12) }]),
  // Fire
  W('firepot', 'Firepot', 'fire', 2, 'Spreads burning fuel. Lights oil.', { look: 'fire' }, [blast('fire', 6, 22, { carve: .4 }), patch('fire', 15, 3)]),
  W('oilskin', 'Oilskin', 'fire', 1, 'A wide slick. Harmless until something lights it.', { look: 'oil' }, [blast('earth', 3, 4, { carve: .2 }), patch('oil', 26, 5)]),
  W('sparkler', 'Sparkler', 'fire', 1, 'Weak sparks over a wide area. Loves oil.', { look: 'fire', size: .6 }, [{ e: 'burst', n: 12, v: 20, up: .6, shot: { ...ember, hit: [blast('fire', 3, 4, { carve: .1 })] } }]),
  W('dragonbreath', 'Dragonbreath', 'fire', 3, 'Drips fire the whole way across.', { look: 'fire', trail: { every: .22, after: .7, max: 10, shot: ember } }, [blast('fire', 7, 26, { carve: .5 }), patch('fire', 10, 2)]),
  W('geyser', 'Geyser', 'fire', 3, 'Opens a vent. The ground does the rest.', { look: 'rock' }, [{ e: 'vent', n: 9, v: 27, gap: .1, shot: ember }]),
  W('sunspear', 'Sunspear', 'fire', 4, 'A marker. Then a beam straight down.', { size: .5, look: 'orb' }, [{ e: 'beam', delay: 1.1, r: 7, d: 54 }]),
  // Frost
  W('rime', 'Rime', 'frost', 1, 'Chills. Iron shatters whatever is cold.', { look: 'ice' }, [blast('frost', 8, 20, { carve: .5 }), patch('frost', 16, 3)]),
  W('glacier', 'Glacier', 'frost', 2, 'Throws up a wall of ice.', { look: 'ice' }, [blast('frost', 7, 16, { carve: 0 }), { e: 'raise', w: 4.5, h: 15, steep: 1, ice: 1 }]),
  W('icebreaker', 'Icebreaker', 'frost', 2, 'Triple damage to a chilled tank.', { look: 'dart', v: 1.1 }, [blast('iron', 6, 24, { shatter: 3 })]),
  W('snowball', 'Snowball', 'frost', 2, 'Rolls downhill and grows as it goes.', { look: 'snow', roll: 5, grow: 1 }, [blast('frost', 6, 26, { carve: .4 })]),
  W('icicles', 'Icicles', 'frost', 3, 'Stops at its peak, then falls straight down.', { look: 'ice', v: 1.42, apex: { n: 6, spread: 0, drop: 3, shot: { look: 'ice', size: .6, g: 1.7, wind: 0, hit: [blast('frost', 4.6, 20, { carve: .8 })] } } }, [blast('frost', 6, 22)]),
  W('whiteout', 'Whiteout', 'frost', 1, 'Freezing fog. Whoever is inside loses the aim guide.', { look: 'snow' }, [blast('frost', 6, 12, { carve: .1 }), { e: 'field', type: 'fog', r: 20, turns: 4 }]),
  // Volt
  W('arc', 'Arc', 'volt', 2, 'Jumps to anything nearby. Doubles on wet targets.', { look: 'volt' }, [blast('volt', 5, 24, { carve: .4 }), { e: 'arc', r: 26, d: 22 }]),
  W('rainbarrel', 'Rain Barrel', 'volt', 1, 'Soaks a wide area. Puts out fires.', { look: 'water' }, [blast('water', 7, 9, { carve: .3, push: 8 }), patch('wet', 34, 4)]),
  W('tesla', 'Tesla Stake', 'volt', 3, 'Stays in the ground and zaps every turn.', { look: 'volt', size: .8 }, [blast('volt', 4, 14, { carve: 0 }), { e: 'prop', type: 'tesla', turns: 6 }]),
  W('ball', 'Ball Lightning', 'volt', 3, 'Drifts slowly toward the enemy.', { look: 'volt', size: 1.3, v: .8, g: .55, wind: .5, home: 17 }, [blast('volt', 8.5, 52, { carve: .5 })]),
  W('blackout', 'Blackout', 'volt', 1, 'Strips shields, fields and devices.', { look: 'volt' }, [blast('volt', 9, 20, { carve: .2 }), { e: 'emp', r: 28 }]),
  W('stormcaller', 'Stormcaller', 'volt', 4, 'Three strikes from the clouds.', { look: 'orb', size: .6 }, [{ e: 'storm', n: 3, w: 6, gap: .5, r: 6.5, d: 33 }]),
  // Earth
  W('mudslinger', 'Mudslinger', 'earth', 1, 'Buries the target. It cannot move next turn.', { look: 'dirt', size: 1.3 }, [blast('earth', 7, 14, { carve: 0 }), { e: 'raise', w: 9, h: 8, stick: 1 }]),
  W('quake', 'Quake', 'earth', 3, 'Shakes everything that stands on the ground.', { look: 'rock' }, [{ e: 'quake', w: 48, d: 48 }]),
  W('sinkhole', 'Sinkhole', 'earth', 2, 'Takes the ground away. Falling hurts.', { look: 'orb' }, [blast('void', 13, 10, { carve: 1.25 })]),
  W('rampart', 'Rampart', 'earth', 1, 'A tall wall, exactly where you need it.', { look: 'dirt' }, [{ e: 'raise', w: 4, h: 19, steep: 1 }]),
  W('boulder', 'Boulder', 'earth', 2, 'Heavy. Rolls until it finds something.', { look: 'rock', size: 1.7, roll: 6 }, [blast('earth', 7, 42, { push: 16 })]),
  W('faultline', 'Faultline', 'earth', 3, 'Splits the ground forward from where it lands.', { look: 'drill' }, [{ e: 'fault', n: 9, step: 4.4, gap: .09, r: 5.6, d: 21 }]),
  // Gravity
  W('graviton', 'Graviton', 'gravity', 2, 'A well that bends every shell for three turns.', { look: 'orb' }, [blast('void', 5, 18, { carve: .5 }), { e: 'field', type: 'well', r: 26, turns: 6, lift: 12 }]),
  W('updraft', 'Updraft', 'gravity', 1, 'A column of rising air. Shells overshoot it.', { look: 'orb' }, [blast('iron', 5, 16), { e: 'field', type: 'updraft', r: 9, turns: 6 }]),
  W('singularity', 'Singularity', 'gravity', 4, 'Drags everything in, then lets go.', { look: 'orb', size: 1.2 }, [{ e: 'pull', r: 34, v: 13 }, { e: 'later', t: 1, hit: [blast('void', 13, 66)] }]),
  W('slingshot', 'Slingshot', 'gravity', 2, 'Little damage. Throws the tank a long way.', { look: 'orb' }, [blast('void', 9, 16, { carve: .3, push: 34 })]),
  W('swapper', 'Swapper', 'gravity', 2, 'Land it close and trade places.', { look: 'orb' }, [blast('void', 5, 8, { carve: 0 }), { e: 'swap', r: 16 }]),
  W('mirror', 'Mirror Dome', 'gravity', 2, 'Raises a dome over you. It sends shells back.', { look: 'orb', self: 1 }, [{ e: 'field', type: 'mirror', r: 7.5, turns: 3 }], { self: true }),
  // Clockwork
  W('sleeper', 'Sleeper', 'clock', 2, 'Buries itself. Goes off two turns later.', { look: 'clock' }, [{ e: 'prop', type: 'sleeper', turns: 2 }]),
  W('echo', 'Echo', 'clock', 2, 'Becomes the last shell anyone fired.', { look: 'clock' }, [blast('iron', 7, 34)]),
  W('metronome', 'Metronome', 'clock', 3, 'Three bursts, one per turn, each bigger.', { look: 'clock' }, [blast('iron', 5, 16), { e: 'prop', type: 'metronome', turns: 3 }]),
  W('magpie', 'Magpie', 'clock', 2, 'Steals hull and brings it home.', { look: 'clock' }, [blast('void', 7, 28, { carve: .4, steal: .7 })]),
  W('bloodhound', 'Bloodhound', 'clock', 3, 'Picks up the scent after its peak.', { look: 'dart', home: 44, homeAfterApex: 1 }, [blast('iron', 7, 54)]),
  W('oldthunder', 'Old Thunder', 'clock', 5, 'One per match. Stand well back.', { look: 'shell', size: 2.2, v: .92 }, [blast('old', 21, 92)]),
];
export const BY_ID = Object.fromEntries(WEAPONS.map(w => [w.id, w]));
