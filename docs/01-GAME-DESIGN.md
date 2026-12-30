# Shellwright: game design

**One line.** A realistic-looking artillery duel on the floor of a drained sea, where shells react with each other, both sides can fire at once, and the enemy gunner visibly learns your range.

Shellwright is an original game in the turn-based artillery genre. Its world, characters, machines, arsenal, levels, art and audio are its own. Everything is made in code.

## Pillars
1. **Shells are ingredients.** Oil then spark, water then lightning, cold then iron. Combos beat raw damage.
2. **No dead time.** The AI decides within about 2 s, flight can be fast-forwarded, and Crossfire mode has no enemy turn at all.
3. **An opponent that ranges, not cheats.** The AI starts with a wrong guess about the wind, sees where its shell lands, and corrects. You can watch it close in.
4. **Ground is a weapon.** Every shot changes the land for good.
5. **Fair.** Nothing for sale, no ads. Unlocks add variety, never stats. Drafts have equal budgets.

Evidence behind these (from genre research): waiting between turns is the clearest complaint about the genre; AI that is alternately foolish and perfect; random drafts that leave one side with only weak weapons; pay-for-power.

## Core loop
Read wind and land -> move (limited fuel) -> choose shell -> aim (drag; nudge buttons) -> fire -> watch land, status and combos change -> adjust using the ghost of your last shot.

Hull 200. World 240 m wide. Fuel 14 m per turn. A duel lasts 4 to 7 minutes: from round 12 the brine rises each round ("the tide returns") so a match always ends.

## Reactions
| First | Then | Result |
|---|---|---|
| Oil on ground or tank | any fire | **Inferno**: oil burns at triple damage |
| Wet ground or tank | any volt | **Conduction**: double damage, arcs to everything wet |
| Chilled tank | any iron | **Shatter**: damage x1.6, chill consumed |
| Wet tank | frost | **Deep freeze**: tank cannot move next turn |
| Fire | water or frost | **Quench**: fire goes out in a burst of steam |
| Gravity well | any shell | shell path bends, including yours |

## Arsenal: 48 shells, 8 families
Weight is draft cost (1 to 4). Ramrod is unlimited.

- **Iron**: Ramrod (standard), Trident (three-way), Long Nine (flat and fast), Drillhead (tunnels, then blows), Skipjack (skips three times, bursting each time), Cannonade (five in a row)
- **Scatter**: Dandelion (opens at the top of its arc), Hailstorm (rain from above), Matryoshka (splits, then splits again), Popcorn (bouncing bomblets), Carpet (line of bombs along its path), Thistle (bursts upward on impact)
- **Fire**: Firepot (spreading flame), Oilskin (oil slick), Sparkler (weak, wide, lights oil), Dragonbreath (drips fire as it flies), Geyser (eruption from the ground), Sunspear (beam from the sky)
- **Frost**: Rime (chills), Glacier (ice wall), Icebreaker (triples against chilled), Snowball (rolls and grows), Icicles (drop straight down), Whiteout (fog that blinds the aim guide)
- **Volt**: Arc (jumps between targets), Rain Barrel (soaks), Tesla Stake (zaps nearby each turn), Ball Lightning (drifts toward the enemy), Blackout (strips shields and devices), Stormcaller (three strikes)
- **Earth**: Mudslinger (buries), Quake (shakes everyone on the ground), Sinkhole (removes the ground), Rampart (wall), Boulder (rolls downhill), Faultline (opens a trench)
- **Gravity**: Graviton (bends shells for 3 turns), Updraft (column of rising air), Singularity (pulls in, then bursts), Slingshot (throws the tank), Swapper (trade places), Mirror Dome (reflects shells)
- **Clockwork**: Sleeper (goes off two turns later), Echo (repeats the last shell anyone fired), Metronome (three bursts, each bigger), Magpie (steals hull), Bloodhound (homes in), Old Thunder (once per match, enormous)

## Modes
1. **Campaign**: 12 missions in 5 regions, with story scenes and mission rules.
2. **Duel**: against one of five AI gunners, three skill levels, any region.
3. **Crossfire**: both sides lock in secretly, then everything flies together. Shells can collide in the air.
4. **Gauntlet**: endless run. Hull carries over, pick one of three rewards after each win, and each battlefield has a twist.
5. **Two players**: pass and play on one device, turn-based or Crossfire.
6. **Proving ground**: all 48 shells, unlimited, targets, no pressure.

## AI gunners
Every gunner uses the same physics as the player and *simulates* candidate shots, but aims through an imperfect belief: wind error and power error. After each shot it sees its miss and corrects. Skill sets the first error, the correction rate and how many candidates it considers.
- **Pip**, recruit: simple shells, slow to correct.
- **Brasso**, arsonist: sets up oil, then fire. Closes distance.
- **Moss**, sapper: digs in, walls, buries you.
- **Vesper**, trickster: fields, swaps, sleepers.
- **The Abacus**, war machine: evaluates everything, remembers which shells hurt you most and how you move.

## Controls
- Touch or mouse: drag anywhere on the battlefield to aim (direction and distance), release, then press Fire. Nudge buttons for 1 degree and 1 power.
- Keyboard: left/right angle, up/down power, A/D move, Q/E shell, Space fire, F fast-forward.
- Portrait phones get a stacked HUD; landscape is best.

## Look
Physically plausible miniature-cinema: low sun, haze, real shadows, scorched craters with exposed strata, machines with worn paint and dust. Five regions: **Saltpan** (gold dusk), **Rustgorge** (red canyon noon), **Rimeshelf** (blue snow), **Drownwood** (storm, rain, dead coral), **Cauldera** (volcanic night). HUD: gunner's instruments, brass and enamel, quiet until needed.

## Done means
60 fps on desktop and a mid-range phone, all modes finishable, all 48 shells working, AI win rate rising with skill, no console errors.
