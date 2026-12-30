# Shellwright

An original artillery game for desktop and phone browsers. The sea drained away ninety years ago, the war over what was left never got the message that it ended, and you make shells for a living.

- **48 shells in 8 families** that react: oil and spark, water and lightning, cold and iron.
- **Modes**: 12 mission campaign, Duel, Crossfire (both sides fire at once), Gauntlet, two players on one device, Proving ground.
- **AI gunners that range in.** They start with a wrong guess about the wind, watch where the shell lands and correct. They never read the true wind.
- Destructible 3D ground, five regions, all art and sound generated in code.

## Play locally
```
npm install
npm start        # http://localhost:5173
npm test
node tests/balance.mjs 24
```
No build step: `public/` is the whole game and can be hosted anywhere static.

## Controls
Drag to aim, distance sets power, then Fire. Keyboard: arrows aim, A/D move, Q/E shell, Space fire, F fast-forward, Esc pause.

## Design documents
[Game design](docs/01-GAME-DESIGN.md) · [Story](docs/02-STORY.md) · [Storyboard](docs/03-STORYBOARD.svg) · [Technical spec](docs/04-TECH-SPEC.md)

Rendering uses [three.js](https://threejs.org) (MIT, vendored). Shellwright is an independent work and is not affiliated with any other artillery game.
