# Technical spec and module contracts

Original game "Shellwright". No assets from any other game. All geometry, textures, audio made in code.

Plain ES modules, **no build step**. `index.html` has an import map: `three` -> `./vendor/three.module.min.js`. Static hosting on Cloudflare. All paths relative. Everything deployable lives in `public/`.

```
public/index.html, main.js (boot + Game controller)      owner: lead
public/sim/*.js   deterministic, no DOM, runs in Node     owner: lead
public/render/*.js  Three.js WebGLRenderer                owner: render agent
public/ui/*.js, ui/style.css  DOM menus, HUD, story       owner: ui agent
public/audio/*.js  WebAudio synthesis                     owner: ui agent
tests/*.test.mjs  node --test
```

## Units
Metres, radians, seconds. x right, y up, z toward the camera; gameplay is on z = 0. Aim angle 0 = right, PI/2 = up, PI = left. World is W=240 wide. Heights are about 5..60. Tanks are about 5 m long, 3 m tall, origin at ground contact, barrel pivot 2.2 m above it, barrel 3.2 m long.

## World (plain data, read-only for render/ui/audio)
```
world.W, world.N (columns, 961), world.dx (0.25)
world.h  Float32Array(N) current ground height; world.h0 original
world.biome 'salt'|'rust'|'rime'|'drown'|'caul'
world.seed, world.time, world.wind (m/s², -6..6), world.tide (y of water surface, may be below ground)
world.tanks [{id,team,name,color:'#rrggbb',style:'wren'|'pip'|'brasso'|'moss'|'vesper'|'corvane'|'abacus',
   x,y,tilt(rad),aim(rad),power(0..100),hp,maxHp,shield,fuel,dead,
   status:{wet,chill,oil,burn,stuck}  // turns remaining, 0 = none }]
world.shots [{id,x,y,vx,vy,look,size,owner}]  look: 'shell'|'dart'|'drill'|'bomblet'|'fire'|'oil'|'ice'|'snow'|'volt'|'water'|'rock'|'dirt'|'orb'|'clock'
world.patches [{id,type:'oil'|'fire'|'wet'|'frost',x,w}]  ground strip, centre x, width w
world.fields [{id,type:'well'|'updraft'|'fog'|'mirror',x,y,r,turns}]
world.props  [{id,type:'tesla'|'sleeper'|'metronome',x,y,turns}]
```
`world.events` holds events; the controller drains them each frame and passes every one to view, ui and audio.

## Events `{t:type,...}`
fire{x,y,angle,weapon,look,tank} · explode{x,y,r,kind:'iron'|'fire'|'frost'|'volt'|'earth'|'void'|'old'} · terrain{x0,x1,x,y,r} (world.h changed between x0 and x1; r = nominal radius) · hit{tank,dmg,x,y} · death{tank,x,y} · bounce{x,y} · split{x,y} · bolt{x0,y0,x1,y1} · beam{x,y} · ignite{x,w} · quench{x,w} · patch{type,x,w} · field{type,x,y,r} · prop{type,x,y} · status{tank,kind} · combo{name,x,y} · swap{a,b} · shake{mag} · shield{tank} · heal{tank,amount} · splash{x,y}

## View (render/view.js)
```
export class View {
  constructor(canvas, {quality:'auto'|'low'|'medium'|'high'})
  load(world)                    // build terrain, tanks, sky for the biome; reusable
  event(e, world)
  frame(world, dt)               // once per rAF. dt real seconds. reads world, draws
  setCamera(mode, opts)          // 'menu' (slow drift) | 'battle' {focus:[x,...]} (fits these xs plus headroom)
                                 // | 'shot' (follows world.shots; holds on last impact) | 'cine' {x,y,dist,pan,rise}
  zoomBy(f), panBy(dx)           // user override of battle camera, eases back on next setCamera
  setAim(points|null, color)     // [[x,y],...] dotted arc guide
  setGhost(points|null)          // faint path of the last shot
  toScreen(x,y) -> {x,y}         // CSS px
  setQuality(q); get stats() -> {fps, ms, calls, tris, tier, scale}
  resize(), dispose()
}
```
Budgets (phone tier): <=80 draw calls and <=150k triangles including shadows, DPR <=1.5 with adaptive scale down to 0.75, shadow 1024, bloom at reduced resolution, one combined final pass. Fixed-size instanced/pooled particles; no per-frame allocation in hot paths. Terrain: 3D landscape, not a slab: land continues behind z=0 and falls away in front so tanks are never hidden; craters are round in 3D and show scorch and strata. Handle webglcontextlost/restored.

## UI (ui/ui.js)
```
export class UI {
  constructor(root, act)         // act(name, payload) sends player intent to the controller
  screen(name, data)             // 'title'|'campaign'|'duel'|'crossfire'|'gauntlet'|'local'|'arsenal'|'settings'|'draft'|'reward'|'battle'|'result'|'pause'|'pass'
  hud(state)                     // called up to 60/s; diff before touching the DOM
  event(e, world, toScreen)      // damage numbers, combo names, status callouts
  story(scene, onDone)           // scene = {lines:[{who,text}]}; tap to advance, Skip button
  toast(text)
}
```
hud state: `{phase:'aim'|'flight'|'enemy'|'over', turn, round, wind, angle(deg from the tank's facing horizon,0..180), power, fuel, maxFuel, tanks:[...world.tanks], me:id, weapon:{id}, loadout:[{id,n(count, Infinity ok)}], timer, crossfire:bool, locked:bool, objective:string, canFire}`

Acts sent by UI: `start{mode,opts}`, `mission{i}`, `aim{angle,power}` (nudges: `nudge{da,dp}`), `move{dir}` (press) / `move{dir:0}` (release), `weapon{id}`, `fire`, `ff{on}`, `pause`, `resume`, `quit`, `retry`, `next`, `pick{id}` (draft or reward), `ready` (pass screen), `setting{key,value}`. The controller owns dragging on the canvas.

`public/sim/weapons.js` exports `WEAPONS` (array of `{id,name,family,weight,desc,look,...}`) and `FAMILIES` (`[{id,name,color}]`). UI must render icons from family and look procedurally (inline SVG), never emoji.
`public/sim/content.js` exports `MISSIONS`, `GUNNERS`, `BIOMES`, `TWISTS`.

## Audio (audio/audio.js)
```
export class AudioEngine { constructor(); unlock(); event(e, world); music(mood /*'menu'|'battle'|'tense'|'story'|'off'*/, biome); ui(name /*'tap'|'tick'|'fire'|'win'|'lose'*/); motor(on); setVolume({sfx,music}); suspend(); resume() }
```
All synthesised. Original generative score. Limit ~24 voices.
