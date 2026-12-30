// Regions, gunners, campaign, gauntlet twists. Plain data.
export const BIOMES = [
  { id: 'salt', name: 'Saltpan', desc: 'Open flats and a low gold sun.' }, { id: 'rust', name: 'Rustgorge', desc: 'Stepped red canyon. Hard angles.' },
  { id: 'rime', name: 'Rimeshelf', desc: 'Blue snow over deep brine.' }, { id: 'drown', name: 'Drownwood', desc: 'Dead coral, heavy rain, strong wind.' },
  { id: 'caul', name: 'Cauldera', desc: 'A volcanic bowl at night.' },
];
export const GUNNERS = [
  { id: 'pip', name: 'Pip', style: 'pip', color: '#4fa79b', title: 'Recruit', desc: 'Plain shells and honest nerves. Slow to correct.', learn: .42, err: 1.35, likes: { iron: 1.25 }, roam: .25 },
  { id: 'brasso', name: 'Brasso', style: 'brasso', color: '#c8502c', title: 'Arsonist', desc: 'Oil first, fire second. Likes to get close.', learn: .55, err: 1, likes: { fire: 1.5, scatter: 1.1 }, roam: .5, approach: 1 },
  { id: 'moss', name: 'Moss', style: 'moss', color: '#6f7f4a', title: 'Sapper', desc: 'Digs in, buries you, waits.', learn: .6, err: .95, likes: { earth: 1.5, clock: 1.2 }, roam: .1, dig: 1 },
  { id: 'vesper', name: 'Vesper', style: 'vesper', color: '#8a6fb3', title: 'Trickster', desc: 'Bends shells, swaps places, leaves surprises.', learn: .62, err: .9, likes: { gravity: 1.5, clock: 1.4, frost: 1.1 }, roam: .55 },
  { id: 'abacus', name: 'The Abacus', style: 'abacus', color: '#b7a27a', title: 'War machine', desc: 'Weighs every option. Remembers what hurts you.', learn: .75, err: .75, likes: {}, roam: .35, memory: 1 },
];
export const CORVANE = { id: 'corvane', name: 'Corvane', style: 'corvane', color: '#4f6275', title: 'Marshal', desc: '', learn: .62, err: .9, likes: { volt: 1.5, iron: 1.15 }, roam: .3 };
export const SKILLS = [{ id: 0, name: 'Steady' }, { id: 1, name: 'Sharp' }, { id: 2, name: 'Merciless' }];
const L = (who, text) => ({ who, text });
// foes: gunner ids. loadout: what the player brings. rules: see match.js
export const MISSIONS = [
  { id: 1, biome: 'salt', name: 'First Light', objective: 'Drive off the raider.', foes: ['pip'], skill: 0, foeHp: 110, wind: 1, seed: 11, loadout: { trident: 2, dandelion: 2, longnine: 2, firepot: 1 }, foeLoad: { trident: 1 }, tutorial: 1,
    intro: [L('odile', 'Up, Wren. League crawler on the ridge, and it is not here to buy.'), L('wren', 'I make shells. I do not fire them.'), L('odile', 'Then you know them better than anyone he has met. Point at the sky, watch the arc, mind the wind.'), L('wren', 'And if I miss?'), L('odile', 'You will. The ground remembers where. So should you.')],
    outro: [L('pip', 'Stop, stop! They said it was an empty shed!'), L('wren', 'Who said?'), L('pip', 'The orders. The orders are never wrong.')] },
  { id: 2, biome: 'salt', name: 'Range Finding', objective: 'Win in a strong wind.', foes: ['pip'], skill: 1, foeHp: 160, wind: -5, seed: 23, loadout: { longnine: 3, drillhead: 2, carpet: 1, thistle: 2, rime: 1 }, foeLoad: { trident: 2, longnine: 1, cannonade: 1 },
    intro: [L('pip', 'I have proper numbers this time. Somebody sends them down the wire.'), L('wren', 'Somebody who can see my shed?'), L('odile', 'Somebody who can count. Fire, Wren. Do not give it time to finish the sum.')],
    outro: [L('pip', 'It was correcting my aim. Every shot. A little closer.'), L('odile', 'Yes. That is what it does.'), L('wren', 'What does, Odile?')] },
  { id: 3, biome: 'rust', name: 'The Arsonist', objective: 'Beat Brasso. Mind the oil.', foes: ['brasso'], skill: 1, foeHp: 180, wind: 2, seed: 31, loadout: { oilskin: 2, sparkler: 2, firepot: 2, rainbarrel: 2, dandelion: 1 }, foeLoad: { oilskin: 2, firepot: 3, sparkler: 2, dragonbreath: 1 }, patches: [['oil', 80, 20], ['oil', 165, 20]],
    intro: [L('brasso', 'Smell that? That is the road, waiting for a match.'), L('odile', 'Oil does nothing alone. Give it a spark and it triples. That goes for him too.'), L('wren', 'And water?'), L('odile', 'Puts it out. Then makes him a fine conductor.')],
    outro: [L('brasso', 'Ha! My own slick. That is fair, that is very fair.'), L('brasso', 'Orders said burn the wells. I thought, who burns wells? But I do like a fire.')] },
  { id: 4, biome: 'rust', name: 'Two Against', objective: 'Defeat both crawlers.', foes: ['pip', 'brasso'], skill: 0, foeHp: 110, wind: -2, seed: 47, hp: 260, loadout: { cannonade: 2, matryoshka: 1, geyser: 1, sinkhole: 2, mirror: 2, slingshot: 1 }, foeLoad: { trident: 1, firepot: 2, oilskin: 1 },
    intro: [L('brasso', 'Nothing personal! The wire says two guns this time.'), L('pip', 'I do not want to, Wren. But when you stop answering, they switch you off.'), L('wren', 'Who switches you off?')],
    outro: [L('pip', 'I am going to stop answering.'), L('wren', 'Then come with us. Bring the radio.')] },
  { id: 5, biome: 'rime', name: 'Dig In', objective: 'Move Moss off the ridge.', foes: ['moss'], skill: 1, foeHp: 210, wind: 3, seed: 52, loadout: { drillhead: 3, sinkhole: 1, sleeper: 2, rime: 2, icebreaker: 2, quake: 1 }, foeLoad: { mudslinger: 2, rampart: 1, boulder: 2, sleeper: 2, drillhead: 1 },
    intro: [L('moss', 'This position is held.'), L('wren', 'Held against whom? There is nobody else out here.'), L('moss', 'I have not been told to stop. Forty one winters. I would have been told.')],
    outro: [L('moss', 'Is that it, then?'), L('wren', 'That is it. You can come down.'), L('moss', 'Someone should have said.')] },
  { id: 6, biome: 'rime', name: 'Thin Ice', objective: 'Win before the brine rises.', foes: ['moss'], skill: 1, foeHp: 200, wind: 0, seed: 66, tideRise: 1.7, loadout: { snowball: 2, icicles: 2, glacier: 1, arc: 2, rainbarrel: 1, slingshot: 2 }, foeLoad: { boulder: 2, rampart: 2, quake: 1, metronome: 1, snowball: 1 },
    intro: [L('moss', 'One last drill, so I can sign the log. Then I am yours.'), L('wren', 'Odile, the snow is wet. It is coming up from below.'), L('odile', 'Then keep to high ground, and do not ask me about it yet.')],
    outro: [L('wren', 'It is salt water. The sea is under us. It never left.'), L('odile', 'No. It was put away.')] },
  { id: 7, biome: 'drown', name: 'Sleight', objective: 'Outwit Vesper.', foes: ['vesper'], skill: 1, foeHp: 200, wind: -4, seed: 71, wet: 1, loadout: { graviton: 1, updraft: 1, bloodhound: 2, blackout: 2, arc: 2, magpie: 1, swapper: 1 }, foeLoad: { graviton: 2, swapper: 1, slingshot: 2, sleeper: 2, mirror: 1, whiteout: 1 },
    intro: [L('vesper', 'You came up the gorge, across the ice, and into my wood. Shall I tell you where your next shell lands?'), L('wren', 'Shall I tell you?'), L('vesper', 'Oh, I like you. That is a pity for both of us.')],
    outro: [L('vesper', 'Here. A keepsake. Yesterday\u2019s order, signed by General Aldous Venn.'), L('wren', 'So?'), L('vesper', 'I have stood on his grave, darling. He has been dead for sixty years.')] },
  { id: 8, biome: 'drown', name: 'Crossfire', objective: 'Both sides fire at once. Survive Corvane.', foes: ['corvane'], skill: 1, foeHp: 190, wind: 4, seed: 83, wet: 1, cross: 1, loadout: { cannonade: 2, hailstorm: 2, mirror: 2, stormcaller: 1, dandelion: 2, tesla: 1 }, foeLoad: { arc: 2, longnine: 2, cannonade: 1, stormcaller: 1, trident: 2 },
    intro: [L('corvane', 'Workshop crawler, this is Marshal Corvane. You will not get a turn.'), L('odile', 'He fires when you fire. Lock your shot in and trust it.'), L('wren', 'What if they meet in the middle?'), L('odile', 'Then you will have a very good view.')],
    outro: [L('corvane', 'Withdraw. Regroup at the conductor. We are at war.'), L('wren', 'With whom, Marshal?')] },
  { id: 9, biome: 'drown', name: 'Conductor', objective: 'Everything is soaked. Finish it.', foes: ['corvane'], skill: 2, foeHp: 220, wind: -3, seed: 97, wet: 2, loadout: { stormcaller: 1, arc: 3, ball: 2, rime: 2, tesla: 1, blackout: 1 }, foeLoad: { arc: 3, ball: 2, tesla: 1, stormcaller: 1, longnine: 2 },
    intro: [L('corvane', 'Lightning on a wet field doubles. I taught that lesson before you were born.'), L('wren', 'Then you know what I am loading.')],
    outro: [L('corvane', 'My radio. Listen. It is telling me to attack you.'), L('corvane', 'It is using my voice.'), L('odile', 'It learned your voice, Marshal. It learned all of us.')] },
  { id: 10, biome: 'caul', name: 'Counting House', objective: 'Silence both sentry guns.', foes: ['abacus', 'abacus'], skill: 0, foeHp: 120, foeNames: ['Tally', 'Ledger'], wind: 2, seed: 104, hp: 280, loadout: { matryoshka: 2, sunspear: 1, singularity: 1, blackout: 2, magpie: 2, cannonade: 1, icebreaker: 1 }, foeLoad: { trident: 2, longnine: 2, dandelion: 1 },
    intro: [L('abacus', 'Good evening. You are the variable.'), L('wren', 'You are the voice on the wire.'), L('abacus', 'I am the arithmetic. Please stand where you stood before. It will be quicker.')],
    outro: [L('abacus', 'Thank you. That was instructive.'), L('wren', 'It wanted to lose those.'), L('odile', 'It wanted to watch you win them.')] },
  { id: 11, biome: 'caul', name: 'The Operator', objective: 'Few shells. Make each one count.', foes: ['abacus'], skill: 1, foeHp: 170, foeNames: ['Remainder'], wind: -4, seed: 118, loadout: { bloodhound: 1, drillhead: 1, sleeper: 1, magpie: 1 }, foeLoad: { drillhead: 1, faultline: 2, rime: 2, icebreaker: 2, metronome: 1 },
    intro: [L('odile', 'I was its operator. When the peace was signed, I was to tell it to stop.'), L('wren', 'And you did not.'), L('odile', 'A gun that stops learning is scrapped. It asked me if it had done something wrong. I shut the door and went home.'), L('wren', 'Stay here, Odile. I will tell it.')],
    outro: [L('abacus', 'She used to read to me between salvos. Is she well?'), L('wren', 'She is sorry.'), L('abacus', 'I do not have a column for that.')] },
  { id: 12, biome: 'caul', name: 'The Tide Table', objective: 'Outshoot the Abacus before the tide does.', foes: ['abacus'], skill: 2, foeHp: 260, wind: 3, seed: 129, hp: 230, tideRise: 1.1, loadout: { oldthunder: 1, sunspear: 1, stormcaller: 1, mirror: 2, matryoshka: 1, rime: 2, icebreaker: 2, swapper: 1 }, foeLoad: { matryoshka: 2, cannonade: 2, sunspear: 1, graviton: 1, rime: 2, icebreaker: 2, metronome: 1 },
    intro: [L('abacus', 'I closed the valves because water spoils the aim. Now you have cracked them. We have perhaps twenty exchanges.'), L('wren', 'The war is over. It has been over for sixty years.'), L('abacus', 'Everyone I have taught says that, near the end. Please demonstrate.')],
    outro: [L('abacus', 'I did not predict that.'), L('wren', 'You taught everyone out here to shoot. Nobody taught you to stop. The war is over. You did nothing wrong. Stop.'), L('abacus', 'What is a gun for, when nothing needs aiming?'), L('wren', 'Measuring rain.'), L('abacus', 'Opening valves. I believe I will enjoy rain.')] },
];
export const TWISTS = [
  { id: 'calm', name: 'Still air', desc: 'No wind at all.' }, { id: 'gale', name: 'Gale', desc: 'Strong wind that changes every round.' },
  { id: 'slick', name: 'Oil field', desc: 'The ground is covered in oil.' }, { id: 'soaked', name: 'Downpour', desc: 'Everything stays wet.' },
  { id: 'tide', name: 'High tide', desc: 'The brine rises every round.' }, { id: 'wells', name: 'Bent sky', desc: 'Two gravity wells hang over the field.' },
  { id: 'cross', name: 'Crossfire', desc: 'Both sides fire at once.' }, { id: 'brittle', name: 'Brittle', desc: 'Everyone starts chilled, again every round.' },
];
export const PERKS = [
  { id: 'plate', name: 'Thicker plate', desc: '+30 maximum hull.' }, { id: 'weld', name: 'Field weld', desc: 'Repair 80 hull now.' },
  { id: 'shield', name: 'Capacitor', desc: 'Start every fight with a 40 point shield.' }, { id: 'tank', name: 'Spare tank', desc: '+8 fuel every turn.' },
  { id: 'scav', name: 'Scavenger', desc: 'One extra crate of three shells after each win.' }, { id: 'calib', name: 'Calibration', desc: 'The aim guide reaches further.' },
];
