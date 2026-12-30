// Animated range-table diagrams: a tiny toy simulation per shell, drawn like an engraving.
import { weapon, slug, famColor } from './catalog.js';
const W = 320, H = 180, G = 95, BONE = '#efe6d2', rad = Math.PI / 180;
const base = (x) => 146 + Math.sin(x / 34 + 0.6) * 4 + Math.sin(x / 13) * 1.2;

const S = {
  ramrod: (d) => d.lob({ hit: (s) => d.boom(s.x, s.y, 15) }),
  trident: (d) => [-26, 0, 26].forEach((o) => d.lob({ to: d.tx + o, hit: (s) => d.boom(s.x, s.y, 10) })),
  longnine: (d) => d.lob({ a: 14, look: 'dart', hit: (s) => d.boom(s.x, s.y, 11) }),
  drillhead: (d) => d.lob({ to: d.tx - 34, look: 'dart', hit: (s) => d.shot({ x: s.x, y: s.y, vx: 38, vy: 16, g: 0, ghost: 1, dash: 1, life: 0.95, end: (q) => d.boom(q.x, q.y, 24) }) }),
  skipjack: (d) => { let k = 0; const go = (s) => { d.boom(s.x, s.y, 8, 0); if (++k < 4) d.shot({ x: s.x, y: s.y - 3, vx: 74 - k * 6, vy: -52 + k * 7, hit: go }); }; d.lob({ to: 128, a: 34, hit: go }); },
  cannonade: (d) => { for (let i = 0; i < 5; i++) d.at(i * 0.22, () => d.lob({ to: d.tx - 20 + i * 10, hit: (s) => d.boom(s.x, s.y, 8) })); },
  dandelion: (d) => d.lob({ a: 60, apex: (s) => { s.dead = 1; d.ring(s.x, s.y, 12); for (let i = -3; i < 4; i++) d.shot({ x: s.x, y: s.y, vx: s.vx + i * 11, vy: -14 + Math.abs(i) * 3, r: 1.6, hit: (q) => d.boom(q.x, q.y, 7) }); } }),
  hailstorm: (d) => d.lob({ a: 74, to: d.tx + 12, apex: (s) => { s.dead = 1; for (let i = 0; i < 12; i++) d.at(i * 0.07, () => d.shot({ x: 206 + ((i * 37) % 84), y: 6, vx: 12, vy: 90, r: 1.4, hit: (q) => d.boom(q.x, q.y, 5) })); } }),
  matryoshka: (d) => { const sp = (n) => (s) => { if (!n) return; s.dead = 1; d.ring(s.x, s.y, 5 + n * 3); [-1, 1].forEach((k) => d.shot({ x: s.x, y: s.y, vx: s.vx + k * (n > 1 ? 20 : 11), vy: s.vy, r: 1.4 + n * 0.5, fuse: 0.42, boomAt: sp(n - 1), hit: (q) => d.boom(q.x, q.y, 9) })); }; d.lob({ a: 62, r: 3.4, apex: sp(2) }); },
  popcorn: (d) => d.lob({ to: d.tx - 26, hit: (s) => { d.boom(s.x, s.y, 7); for (let i = 0; i < 5; i++) d.shot({ x: s.x, y: s.y - 3, vx: -14 + i * 15, vy: -62 - (i % 2) * 18, r: 1.8, bounce: 1, hit: (q) => d.boom(q.x, q.y, 7) }); } }),
  carpet: (d) => d.lob({ to: 330, a: 32, every: [0.18, (s) => s.x > 110 && s.x < 290 && d.shot({ x: s.x, y: s.y, vx: s.vx * 0.25, vy: 0, r: 1.7, hit: (q) => d.boom(q.x, q.y, 7) })], hit: () => {} }),
  thistle: (d) => d.lob({ to: d.tx - 14, hit: (s) => { d.boom(s.x, s.y, 6); for (let i = -3; i < 4; i++) d.shot({ x: s.x, y: s.y - 4, vx: i * 17, vy: -96 + Math.abs(i) * 9, r: 1.5, hit: (q) => d.boom(q.x, q.y, 5) }); } }),
  firepot: (d) => d.lob({ to: d.tx - 16, look: 'fire', hit: (s) => { d.boom(s.x, s.y, 6); d.flames(s.x, 34); } }),
  oilskin: (d) => { d.lob({ to: d.tx - 6, hit: (s) => d.slick(s.x, 36) }); d.at(2.3, () => d.lob({ to: d.tx - 30, look: 'fire', hit: (s) => { d.flames(d.tx - 6, 40, 1.8); d.boom(s.x, s.y, 5); } })); },
  sparkler: (d) => { d.slick(d.tx + 4, 24); d.lob({ to: d.tx - 26, look: 'fire', hit: (s) => { d.sparks(s.x, s.y, 26); d.at(0.4, () => d.flames(d.tx + 4, 28, 1.7)); } }); },
  dragonbreath: (d) => d.lob({ to: d.tx + 20, look: 'fire', every: [0.13, (s) => s.x > 90 && d.shot({ x: s.x, y: s.y, vx: s.vx * 0.2, vy: 8, r: 1.6, look: 'fire', hit: (q) => d.flames(q.x, 8, 0.8) })], hit: (s) => d.flames(s.x, 16) }),
  geyser: (d) => d.lob({ to: d.tx - 4, hit: (s) => { d.shake = 0.5; d.at(0.5, () => { for (let i = 0; i < 26; i++) d.at(i * 0.035, () => d.shot({ x: s.x + (i % 5) - 2, y: s.y - 2, vx: ((i * 7) % 11 - 5) * 5, vy: -128 - (i % 4) * 12, r: 2, look: 'fire', notrail: 1, hit: (q) => d.flames(q.x, 4, 0.6) })); d.hop(-34); }); } }),
  sunspear: (d) => d.lob({ hit: (s) => { d.ring(s.x, s.y, 8); d.at(0.5, () => { d.beam(s.x, 16); d.boom(s.x, s.y, 22); d.flames(s.x, 20); }); } }),
  rime: (d) => d.lob({ look: 'ice', hit: (s) => { d.boom(s.x, s.y, 5); d.frost(s.x, 26); d.chill = 1; } }),
  glacier: (d) => d.lob({ to: d.tx - 44, look: 'ice', hit: (s) => { d.frost(s.x, 14); d.wall(s.x, 15, 46, 'ice'); d.at(1.1, () => d.lob({ from: 'foe', to: 44, a: 26, hit: (q) => d.boom(q.x, q.y, 6) })); } }),
  icebreaker: (d) => { d.chill = 1; d.lob({ look: 'dart', a: 34, hit: (s) => { d.boom(s.x, s.y, 24); d.shards(s.x, s.y); d.chill = 0; } }); },
  snowball: (d) => { d.hill(150, 64, 34); d.lob({ to: 160, a: 66, look: 'ice', hit: (s) => d.roll(s.x, 4, 9, (q) => { d.boom(q.x, q.y, 12); d.frost(q.x, 20); d.chill = 1; }) }); },
  icicles: (d) => d.lob({ a: 66, to: d.tx + 2, apexX: d.tx - 12, look: 'ice', apex: (s) => { s.dead = 1; for (let i = 0; i < 5; i++) d.at(i * 0.12, () => d.shot({ x: d.tx - 24 + i * 12, y: s.y, vx: 0, vy: 20, g: 160, look: 'icicle', hit: (q) => { d.boom(q.x, q.y, 6); d.chill = 1; } })); } }),
  whiteout: (d) => d.lob({ to: d.tx - 60, hit: (s) => d.fog(s.x + 20, s.y - 26, 54) }),
  arc: (d) => { d.extra = 296; d.lob({ look: 'volt', to: d.tx, hit: (s) => { d.boom(s.x, s.y, 7); d.zap(s.x, s.y - 6, 296, base(296) - 6); d.at(0.25, () => d.zap(296, base(296) - 6, s.x, s.y - 6)); } }); },
  rainbarrel: (d) => { d.lob({ look: 'water', hit: (s) => { for (let i = 0; i < 16; i++) d.shot({ x: s.x, y: s.y - 3, vx: (i - 8) * 6, vy: -46 - (i % 3) * 14, r: 1.3, look: 'water', notrail: 1, hit: () => {} }); d.wet(s.x, 40); } }); d.at(2.5, () => d.lob({ look: 'volt', to: d.tx - 28, hit: (s) => { d.zap(s.x, s.y, d.tx + 30, base(d.tx + 30)); d.zap(s.x, s.y, d.tx, base(d.tx) - 8); d.boom(d.tx, base(d.tx), 14); } })); },
  teslastake: (d) => d.lob({ to: d.tx - 40, hit: (s) => { d.prop = { k: 'tesla', x: s.x }; [0.7, 1.7, 2.7].forEach((t) => d.at(t, () => { d.zap(s.x, s.y - 18, d.tx, base(d.tx) - 8); d.ring(d.tx, base(d.tx) - 6, 12); })); } }),
  balllightning: (d) => d.shot({ x: 48, y: 122, vx: 44, vy: -12, g: 0, r: 6, look: 'orb', life: 4.2, tick: (s) => { s.vy = Math.cos(d.t * 4) * 16 + (118 - s.y) * 0.3; if (d.f % 14 === 0) d.zap(s.x, s.y, s.x + 14 * Math.sin(d.f), s.y + 16, 0.12); if (s.x > d.tx - 8) { s.dead = 1; d.boom(d.tx, base(d.tx), 15); d.zap(s.x, s.y, d.tx + 16, 140); } } }),
  blackout: (d) => { d.shield = 1; d.lob({ look: 'volt', hit: (s) => { d.shield = 0; d.ring(s.x, s.y - 6, 40); d.ring(s.x, s.y - 6, 26); d.shards(s.x, s.y - 14); } }); },
  stormcaller: (d) => d.lob({ a: 68, hit: (s) => { d.cloud = d.t; [0, 0.6, 1.2].forEach((t, i) => d.at(0.5 + t, () => { const x = s.x + [-18, 14, 0][i]; d.zap(x, 22, x, base(x)); d.boom(x, base(x), 12); })); } }),
  mudslinger: (d) => d.lob({ look: 'dirt', r: 4, hit: () => { d.raise(d.tx, 30, 24); d.dirt(d.tx, 120, 16); } }),
  quake: (d) => d.lob({ to: d.tx - 60, hit: (s) => { d.shake = 1.3; d.boom(s.x, s.y, 6); for (let i = 0; i < 4; i++) d.at(i * 0.25, () => d.dirt(s.x + 20 + i * 18, base(s.x + 20 + i * 18), 6)); d.at(0.6, () => d.hop(-14)); } }),
  sinkhole: (d) => d.lob({ hit: () => { d.shake = 0.5; d.sink(d.tx, 26, 36); } }),
  rampart: (d) => { d.lob({ to: 110, a: 70, hit: (s) => { d.wall(s.x, 20, 44, 'earth'); d.dirt(s.x, s.y, 10); d.at(1, () => d.lob({ from: 'foe', to: 50, a: 24, hit: (q) => d.boom(q.x, q.y, 6) })); } }); },
  boulder: (d) => { d.hill(150, 64, 40); d.lob({ to: 158, a: 68, look: 'rock', r: 5, hit: (s) => d.roll(s.x, 7, 7, (q) => { d.boom(q.x, q.y, 14, 0); d.dirt(q.x, q.y, 14); d.hop(-16); }) }); },
  faultline: (d) => d.lob({ to: d.tx - 60, hit: (s) => { d.shake = 0.9; for (let i = 0; i < 12; i++) d.at(i * 0.06, () => { d.sink(s.x + i * 8, 7, 26 - Math.abs(6 - i) * 1.6); d.dirt(s.x + i * 8, base(s.x + i * 8), 3); }); } }),
  graviton: (d) => { d.lob({ to: 160, a: 72, apex: (s) => { s.dead = 1; d.well = { x: 158, y: 66, r: 38, k: 1 }; } }); d.at(1.9, () => d.lob({ a: 52, to: d.tx + 24, hit: (s) => d.boom(s.x, s.y, 14) })); },
  updraft: (d) => { d.up = { x: 150, w: 26 }; d.at(0.5, () => d.lob({ a: 22, to: 176, hit: (s) => d.boom(s.x, s.y, 14) })); },
  singularity: (d) => d.lob({ to: d.tx - 22, hit: (s) => { d.well = { x: s.x, y: s.y - 14, r: 34, k: 1, pull: 1 }; d.at(1.6, () => { d.well = null; d.boom(s.x, s.y - 4, 34); d.off = 0; }); } }),
  slingshot: (d) => { d.meFly = { t: d.t, x1: 130 }; },
  swapper: (d) => d.lob({ look: 'orb', hit: (s) => { d.ring(s.x, s.y - 6, 22); d.ring(d.mx, base(d.mx) - 6, 22); d.at(0.3, () => { d.swap = 1; d.ring(s.x, s.y - 6, 12); d.ring(d.mx, base(d.mx) - 6, 12); }); } }),
  mirrordome: (d) => { d.dome = { x: d.mx + 4, y: base(d.mx), r: 34 }; d.at(0.4, () => d.lob({ from: 'foe', a: 40, to: d.mx + 4, tick: (s) => { const q = d.dome; if (!s.ref && Math.hypot(s.x - q.x, s.y - q.y) < q.r) { s.ref = 1; s.vx = 96; s.vy = -88; d.ring(s.x, s.y, 8); } }, hit: (s) => d.boom(s.x, s.y, 14) })); },
  sleeper: (d) => d.lob({ to: d.tx - 12, hit: (s) => { d.prop = { k: 'clock', x: s.x, t: d.t }; d.at(2.4, () => { d.prop = null; d.boom(s.x, s.y, 27); }); } }),
  echo: (d) => { d.lob({ from: 'foe', a: 46, to: d.mx + 30, col: BONE, hit: (s) => d.boom(s.x, s.y, 12) }); d.at(2.1, () => d.lob({ a: 46, hit: (s) => d.boom(s.x, s.y, 12) })); },
  metronome: (d) => d.lob({ to: d.tx - 10, hit: (s) => { d.prop = { k: 'metro', x: s.x, t: d.t }; [0.6, 1.3, 2].forEach((t, i) => d.at(t, () => { d.boom(s.x, base(s.x) - 2, 10 + i * 8, i === 2); if (i === 2) d.prop = null; })); } }),
  magpie: (d) => d.lob({ hit: (s) => { d.boom(s.x, s.y, 8); for (let i = 0; i < 9; i++) d.at(0.2 + i * 0.09, () => d.shot({ x: s.x, y: s.y - 8, vx: -128, vy: -72, g: 78, r: 2, look: 'plus', notrail: 1, life: 1.72, hit: () => {} })); } }),
  bloodhound: (d) => d.lob({ to: 120, a: 74, look: 'dart', apex: (s) => { s.home = 1; }, tick: (s) => { if (s.home) { const dx = d.tx - s.x, dy = base(d.tx) - 5 - s.y, l = Math.hypot(dx, dy); s.vx += (dx / l * 125 - s.vx) * 0.1; s.vy += (dy / l * 125 - s.vy) * 0.1; } }, hit: (s) => d.boom(s.x, s.y, 15) }),
  oldthunder: (d) => d.lob({ r: 5, a: 58, hit: (s) => { d.flash = 1; d.shake = 1.2; d.boom(s.x, s.y, 50); d.ring(s.x, s.y, 74); d.dirt(s.x, s.y, 26); } }),
};

export class Diagram {
  constructor(canvas) { this.c = canvas; this.g = canvas.getContext('2d'); this.run = false; this.loop = this.loop.bind(this); this.still = matchMedia?.('(prefers-reduced-motion: reduce)').matches; }
  set(id) { this.id = slug(weapon(id).name); this.col = famColor(id); this.reset(); if (this.still) { for (let i = 0; i < 150; i++) this.step(1 / 60); this.draw(); } else if (!this.run) { this.run = true; this.last = 0; requestAnimationFrame(this.loop); } }
  stop() { this.run = false; }
  reset() {
    this.t = 0; this.f = 0; this.mx = 34; this.tx = 252; this.h = Float32Array.from({ length: W + 1 }, (_, x) => base(x)); this.shots = []; this.fx = []; this.q = []; this.hist = []; this.idle = 0;
    this.well = this.up = this.dome = this.prop = this.extra = this.cloud = this.meFly = null; this.chill = this.shield = this.swap = this.shake = this.flash = this.off = 0; this.jump = null;
    this.at(0.35, () => (S[this.id] || S.ramrod)(this));
  }
  at(t, fn) { this.q.push([this.t + t, fn]); }
  gy(x) { return this.h[Math.max(0, Math.min(W, Math.round(x)))]; }
  shot(o) { const s = { g: G, r: 2.4, vx: 0, vy: 0, tr: [], t: 0, ...o }; this.shots.push(s); return s; }
  lob(o) {
    const foe = o.from === 'foe', x0 = foe ? this.tx - 10 : this.mx + 10, y0 = this.gy(x0) - 12, x1 = o.to ?? this.tx, a = (o.a ?? 52) * rad, dx = Math.abs(x1 - x0), dy = y0 - (this.gy(Math.min(x1, W)) - 4);
    const v = Math.sqrt((G * dx * dx) / (2 * Math.cos(a) ** 2 * Math.max(8, dx * Math.tan(a) - dy))); this.puff(x0, y0, 5);
    return this.shot({ ...o, x: x0, y: y0, vx: Math.cos(a) * v * (foe ? -1 : 1), vy: -Math.sin(a) * v, foe });
  }
  add(k, o) { this.fx.push({ k, t: 0, life: 0.8, ...o }); }
  ring(x, y, r) { this.add('ring', { x, y, r, life: 0.55 }); }
  puff(x, y, r) { this.add('puff', { x, y, r, life: 0.5 }); }
  sparks(x, y, r) { for (let i = 0; i < 14; i++) { const a = i * 2.4; this.add('spark', { x, y, vx: Math.cos(a) * r * 2.4, vy: -Math.abs(Math.sin(a)) * r * 3, life: 0.4 + (i % 4) * 0.12 }); } }
  dirt(x, y, n) { for (let i = 0; i < n; i++) this.add('dirt', { x, y: y - 2, vx: (i - n / 2) * 7, vy: -50 - ((i * 29) % 50), life: 1 }); }
  shards(x, y) { for (let i = 0; i < 12; i++) this.add('shard', { x, y, vx: Math.cos(i * 2.1) * 60, vy: -30 - ((i * 17) % 60), life: 0.8 }); }
  boom(x, y, r, dig = 1) {
    this.add('boom', { x, y, r, life: 0.5 }); this.ring(x, y, r * 1.5); this.sparks(x, y, r);
    if (dig) for (let i = Math.max(0, Math.ceil(x - r)); i <= Math.min(W, x + r); i++) { const c = y + Math.sqrt(r * r - (i - x) ** 2) * 0.62; if (this.h[i] < c && this.h[i] > y - r) this.h[i] = Math.min(c, H - 8); }
  }
  flames(x, w, k = 1) { for (let i = -w; i <= w; i += 6) this.at(Math.abs(i) * 0.012, () => this.add('flame', { x: x + i, k2: k * (1 - Math.abs(i) / (w + 8) * 0.5), life: 2.2 })); }
  slick(x, w) { this.add('slick', { x, w, life: 9 }); } wet(x, w) { this.add('wet', { x, w, life: 9 }); } frost(x, w) { this.add('frost', { x, w, life: 9 }); }
  fog(x, y, r) { this.add('fog', { x, y, r, life: 6 }); } beam(x, w) { this.add('beam', { x, w, life: 0.9 }); }
  zap(x0, y0, x1, y1, life = 0.3) { this.add('zap', { x0, y0, x1, y1, life }); }
  raise(x, w, h) { for (let i = 0; i < 16; i++) this.at(i * 0.03, () => this.shape(x, w, -h / 16)); }
  sink(x, w, h) { for (let i = 0; i < 20; i++) this.at(i * 0.025, () => this.shape(x, w, h / 20)); }
  hill(x, w, h) { this.shape(x, w, -h); }
  shape(x, w, h) { for (let i = Math.max(0, Math.ceil(x - w)); i <= Math.min(W, x + w); i++) this.h[i] = Math.min(H - 6, this.h[i] + h * (0.5 + 0.5 * Math.cos(((i - x) / w) * Math.PI))); }
  wall(x, w, h, k) { if (k === 'ice') { this.add('ice', { x, w, h, life: 9 }); this.iceAt = [x, w, h]; } for (let s = 0; s < 14; s++) this.at(s * 0.03, () => { for (let i = Math.ceil(x - w / 2); i <= x + w / 2; i++) this.h[i] -= h / 14; }); }
  roll(x, r0, r1, hit) { this.shots.push({ roll: 1, x, y: 0, r: r0, r0, r1, vx: 26, vy: 0, g: 0, tr: [], t: 0, hit, look: r1 > 7 ? 'ice' : 'rock' }); }
  hop(v) { this.jump = { y: 0, v }; }
  step(dt) {
    this.t += dt; this.f++;
    for (let i = this.q.length; i--;) if (this.q[i] && this.q[i][0] <= this.t) { const [, fn] = this.q.splice(i, 1)[0]; fn(); }
    if (this.jump) { this.jump.y += this.jump.v * dt; this.jump.v += 90 * dt; if (this.jump.y > 0) this.jump = null; }
    if (this.well?.pull) this.off = Math.max(-20, (this.off || 0) - dt * 12);
    this.shake = Math.max(0, this.shake - dt); this.flash = Math.max(0, this.flash - dt * 2.5);
    if (this.meFly) { const u = (this.t - this.meFly.t) / 1.7; if (u >= 1) { this.mx = this.meFly.x1; this.puff(this.mx, this.gy(this.mx), 9); this.meFly = null; } }
    for (const s of [...this.shots]) {
      s.t += dt;
      if (s.roll) { s.vx += 40 * dt; s.x += s.vx * dt; s.r = s.r0 + (s.r1 - s.r0) * Math.min(1, s.t / 1.4); s.y = this.gy(s.x) - s.r; if (s.x > this.tx - 8) { s.dead = 1; s.hit(s); } continue; }
      const px = s.vy; s.vy += s.g * dt;
      if (this.well && !this.well.pull) { const w = this.well, dx = w.x - s.x, dy = w.y - s.y, l = Math.hypot(dx, dy); if (l < w.r * 1.7) { s.vx += dx / l * 210 * dt; s.vy += dy / l * 210 * dt; } }
      if (this.up && Math.abs(s.x - this.up.x) < this.up.w) s.vy -= 235 * dt;
      s.x += s.vx * dt; s.y += s.vy * dt; s.tick?.(s); if (s.dead) continue;
      if (this.f % 3 === 0 && !s.notrail) s.tr.push(s.x, s.y);
      if (s.every && s.t > (s.nx ?? s.every[0])) { s.nx = s.t + s.every[0]; s.every[1](s); }
      if (s.apex && ((px < 0 && s.vy >= 0) || (s.apexX && s.x > s.apexX))) { const a = s.apex; s.apex = null; a(s); }
      if (s.fuse && s.t > s.fuse) { s.fuse = 0; s.boomAt(s); }
      if (s.life && s.t > s.life) { s.dead = 1; s.end?.(s); }
      if (!s.ghost && !s.dead) { const tgt = s.foe ? this.mx : this.tx, near = !(s.t < 0.3) && Math.hypot(s.x - tgt, s.y - this.gy(tgt) + 5) < 8; if (s.y >= this.gy(s.x) || near) { if (s.x < W && s.x > 0) { if (s.bounce) { s.bounce--; s.y = this.gy(s.x) - 1; s.vy = -Math.abs(s.vy) * 0.55; } else { s.dead = 1; s.hit?.(s); } } else s.dead = 1; } }
      if (s.x > W + 40 || s.x < -40 || s.y > H + 20) s.dead = 1;
    }
    for (const s of this.shots) if (s.dead && s.tr.length) { this.hist.push([s.tr, s.dash]); if (this.hist.length > 40) this.hist.shift(); }
    this.shots = this.shots.filter((s) => !s.dead);
    for (const e of this.fx) { e.t += dt; if (e.vx !== undefined) { e.x += e.vx * dt; e.y += e.vy * dt; e.vy += 110 * dt; } }
    this.fx = this.fx.filter((e) => e.t < e.life);
    if (!this.shots.length && !this.q.length && !this.meFly && this.t > 1.5) { this.idle += dt; if (this.idle > 1.7) this.reset(); } else this.idle = 0;
    if (this.t > 9) this.reset();
  }
  loop(ts) { if (!this.run || !this.c.isConnected) { this.run = false; return; } const dt = this.last ? Math.min(0.05, (ts - this.last) / 1000) : 0.016; this.last = ts; this.acc = (this.acc || 0) + dt * 1.5; while (this.acc >= 1 / 60) { this.step(1 / 60); this.acc -= 1 / 60; } this.draw(); requestAnimationFrame(this.loop); }
  tank(g, x, y, dir, hue, a = 48) { g.save(); g.translate(x, y); g.fillStyle = hue; g.beginPath(); g.moveTo(-11, 0); g.lineTo(11, 0); g.lineTo(13, -4); g.lineTo(-13, -4); g.closePath(); g.moveTo(-8, -5); g.lineTo(8, -5); g.lineTo(5, -10); g.lineTo(-5, -10); g.closePath(); g.fill(); g.strokeStyle = hue; g.lineWidth = 2.4; g.lineCap = 'butt'; g.beginPath(); g.moveTo(0, -8); g.lineTo(dir * Math.cos(a * rad) * 13, -8 - Math.sin(a * rad) * 13); g.stroke(); g.restore(); }
  draw() {
    const c = this.c, dpr = Math.min(2, devicePixelRatio || 1), w = c.clientWidth || W, k = (w * dpr) / W; if (c.width !== Math.round(W * k)) { c.width = Math.round(W * k); c.height = Math.round(H * k); }
    const g = this.g, col = this.col; g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, W, H);
    g.strokeStyle = 'rgba(239,230,210,.07)'; g.lineWidth = 0.6; g.beginPath(); for (let x = 20; x < W; x += 20) { g.moveTo(x, 0); g.lineTo(x, H); } for (let y = 20; y < H; y += 20) { g.moveTo(0, y); g.lineTo(W, y); } g.stroke();
    g.save(); if (this.shake > 0) g.translate(Math.sin(this.f * 1.9) * 1.8 * Math.min(1, this.shake), Math.cos(this.f * 2.3) * 1.4 * Math.min(1, this.shake));
    // field effects behind the ground
    if (this.up) { g.strokeStyle = col; g.lineWidth = 1.2; for (let i = 0; i < 6; i++) { const y = 150 - ((this.t * 60 + i * 26) % 150); g.globalAlpha = 0.5; g.beginPath(); for (const o of [-14, 0, 14]) { g.moveTo(this.up.x + o - 4, y + 5); g.lineTo(this.up.x + o, y); g.lineTo(this.up.x + o + 4, y + 5); } g.stroke(); } g.globalAlpha = 1; }
    if (this.well) { const q = this.well; g.strokeStyle = col; for (let i = 0; i < 4; i++) { const r = ((1 - ((this.t * 0.6 + i / 4) % 1)) * q.r) + 3; g.globalAlpha = 0.75 - r / q.r * 0.55; g.lineWidth = 1.2; g.beginPath(); g.ellipse(q.x, q.y, r, r, 0, this.t * 2 + i, this.t * 2 + i + 5); g.stroke(); } g.globalAlpha = 1; g.fillStyle = '#050808'; g.beginPath(); g.arc(q.x, q.y, 5, 0, 7); g.fill(); g.strokeStyle = BONE; g.stroke(); }
    if (this.dome) { g.strokeStyle = col; g.lineWidth = 1.6; g.beginPath(); g.arc(this.dome.x, this.dome.y, this.dome.r, Math.PI, 0); g.stroke(); g.globalAlpha = 0.12; g.fillStyle = col; g.fill(); g.globalAlpha = 1; }
    g.lineWidth = 1.1; g.setLineDash([2, 3]); g.strokeStyle = col;
    const path = (tr) => { g.beginPath(); for (let i = 0; i < tr.length; i += 2) i ? g.lineTo(tr[i], tr[i + 1]) : g.moveTo(tr[0], tr[1]); g.stroke(); };
    g.globalAlpha = 0.45; for (const [tr] of this.hist) path(tr); g.globalAlpha = 0.85; for (const s of this.shots) { g.strokeStyle = s.col || col; path(s.tr); } g.setLineDash([]); g.globalAlpha = 1;
    // ground
    g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W; x += 1) g.lineTo(x, this.h[x]); g.lineTo(W, H); g.closePath(); g.fillStyle = '#1d2724'; g.fill(); g.save(); g.clip(); g.strokeStyle = 'rgba(217,171,98,.2)'; g.lineWidth = 0.7; g.beginPath(); for (let x = -60; x < W + 60; x += 7) { g.moveTo(x, H); g.lineTo(x + 60, 80); } g.stroke();
    for (const e of this.fx) if (e.k === 'ice') { g.fillStyle = 'rgba(142,212,236,.55)'; g.fillRect(e.x - e.w / 2 - 1, 0, e.w + 2, 150); }
    for (const [tr, dash] of this.hist) if (dash) { g.strokeStyle = col; g.setLineDash([2, 2]); path(tr); g.setLineDash([]); } for (const s of this.shots) if (s.ghost) { g.strokeStyle = col; path(s.tr); }
    g.restore(); g.beginPath(); for (let x = 0; x <= W; x += 1) x ? g.lineTo(x, this.h[x]) : g.moveTo(0, this.h[0]); g.strokeStyle = 'rgba(239,230,210,.8)'; g.lineWidth = 1.3; g.stroke();
    for (const e of this.fx) { if (e.k === 'slick' || e.k === 'wet' || e.k === 'frost') { g.beginPath(); const l = Math.min(1, e.t * 3) * e.w; for (let x = -l; x <= l; x += 2) g.lineTo(e.x + x, this.gy(e.x + x) - 0.5); g.strokeStyle = e.k === 'slick' ? '#7a4a78' : e.k === 'wet' ? '#4f9fd0' : '#dff4fb'; g.lineWidth = 3.4; g.stroke(); } }
    // tanks
    let mx = this.mx, my = this.gy(mx) + 1, tx = this.tx + (this.off || 0), ty = this.gy(tx) + 1 + (this.jump?.y || 0);
    if (this.meFly) { const u = Math.min(1, (this.t - this.meFly.t) / 1.7), x1 = this.meFly.x1; const y0 = this.gy(34), y1 = this.gy(x1); mx = 34 + (x1 - 34) * u; my = y0 + (y1 - y0) * u - Math.sin(u * Math.PI) * 88; g.strokeStyle = col; g.setLineDash([2, 3]); g.beginPath(); for (let v = 0; v <= u; v += 0.04) g.lineTo(34 + (x1 - 34) * v, y0 + (y1 - y0) * v - Math.sin(v * Math.PI) * 88 - 4); g.stroke(); g.setLineDash([]); }
    if (this.swap) { this.tank(g, mx, my, 1, '#e2654a'); this.tank(g, tx, ty, -1, BONE); } else { this.tank(g, mx, my, 1, BONE); this.tank(g, tx, ty, -1, this.chill ? '#9fdcf0' : '#e2654a'); }
    if (this.extra) this.tank(g, this.extra, this.gy(this.extra) + 1, -1, '#e2654a');
    if (this.shield) { g.strokeStyle = '#8ed4ec'; g.lineWidth = 1.5; g.beginPath(); g.arc(tx, ty - 5, 17, Math.PI * 0.95, Math.PI * 0.05); g.stroke(); }
    if (this.cloud) { g.globalAlpha = Math.min(0.9, (this.t - this.cloud) * 3); g.fillStyle = '#59646a'; g.beginPath(); for (const [x, y, r] of [[-26, 17, 9], [-12, 11, 13], [8, 10, 14], [25, 17, 9]]) { g.moveTo(this.tx + x + r, y); g.arc(this.tx + x, y, r, 0, 7); } g.fill(); g.globalAlpha = 1; }
    if (this.prop) { const p = this.prop, y = this.gy(p.x); g.strokeStyle = BONE; g.fillStyle = col; g.lineWidth = 1.6; g.beginPath(); if (p.k === 'tesla') { g.moveTo(p.x, y); g.lineTo(p.x, y - 16); g.moveTo(p.x - 4, y - 6); g.lineTo(p.x + 4, y - 6); g.moveTo(p.x - 4, y - 10); g.lineTo(p.x + 4, y - 10); g.stroke(); g.beginPath(); g.arc(p.x, y - 18, 3, 0, 7); g.fill(); } else if (p.k === 'clock') { g.fillStyle = '#1d2724'; g.arc(p.x, y - 6, 7, 0, 7); g.fill(); g.stroke(); const a = (this.t - p.t) * 2.6 - 1.57; g.beginPath(); g.moveTo(p.x, y - 6); g.lineTo(p.x + Math.cos(a) * 5, y - 6 + Math.sin(a) * 5); g.strokeStyle = col; g.stroke(); } else { g.moveTo(p.x - 7, y); g.lineTo(p.x - 3, y - 16); g.lineTo(p.x + 3, y - 16); g.lineTo(p.x + 7, y); g.stroke(); const a = Math.sin((this.t - p.t) * 4.5) * 0.7; g.beginPath(); g.moveTo(p.x, y - 3); g.lineTo(p.x + Math.sin(a) * 18, y - 3 - Math.cos(a) * 18); g.strokeStyle = col; g.stroke(); } }
    // shells
    for (const s of this.shots) {
      g.save(); g.translate(s.x, s.y); const L = s.look; g.fillStyle = L === 'fire' ? '#ff9a4a' : L === 'ice' || L === 'icicle' ? '#cdeefa' : L === 'water' ? '#5fb0e0' : L === 'volt' || L === 'orb' ? col : L === 'dirt' || L === 'rock' ? '#c08a5a' : BONE; g.rotate(Math.atan2(s.vy, s.vx)); g.beginPath();
      if (s.roll || L === 'orb' || L === 'dirt' || s.r < 2) g.arc(0, 0, s.r, 0, 7); else if (L === 'plus') { g.rect(-s.r * 1.4, -0.7, s.r * 2.8, 1.4); g.rect(-0.7, -s.r * 1.4, 1.4, s.r * 2.8); } else { const l = L === 'dart' || L === 'icicle' ? 7 : s.r * 2; g.moveTo(l, 0); g.quadraticCurveTo(l * 0.4, -s.r, -l * 0.7, -s.r); g.lineTo(-l * 0.7, s.r); g.quadraticCurveTo(l * 0.4, s.r, l, 0); } g.fill();
      if (s.roll) { g.rotate(s.x / s.r); g.strokeStyle = '#0c1413'; g.lineWidth = 1; g.beginPath(); g.arc(0, 0, s.r * 0.6, 0, 1.6); g.stroke(); } if (L === 'orb') { g.globalAlpha = 0.3; g.beginPath(); g.arc(0, 0, s.r * 2, 0, 7); g.fill(); } g.restore();
    }
    for (const e of this.fx) {
      const u = e.t / e.life, o = 1 - u; g.globalAlpha = o;
      if (e.k === 'boom') { g.fillStyle = col; g.globalAlpha = o * 0.9; g.beginPath(); g.arc(e.x, e.y, e.r * (0.5 + 0.5 * Math.sqrt(u)), 0, 7); g.fill(); g.fillStyle = '#fff4d8'; g.globalAlpha = o * o; g.beginPath(); g.arc(e.x, e.y, e.r * 0.62 * o, 0, 7); g.fill(); }
      else if (e.k === 'ring') { g.strokeStyle = col; g.lineWidth = 1.6 * o; g.beginPath(); g.arc(e.x, e.y, e.r * Math.sqrt(u), 0, 7); g.stroke(); }
      else if (e.k === 'puff') { g.fillStyle = 'rgba(239,230,210,.5)'; g.beginPath(); g.arc(e.x, e.y, e.r * (0.4 + u), 0, 7); g.fill(); }
      else if (e.k === 'spark') { g.strokeStyle = col; g.lineWidth = 1; g.beginPath(); g.moveTo(e.x, e.y); g.lineTo(e.x - e.vx * 0.04, e.y - e.vy * 0.04); g.stroke(); }
      else if (e.k === 'dirt' || e.k === 'shard') { g.fillStyle = e.k === 'dirt' ? '#c08a5a' : '#cdeefa'; g.fillRect(e.x - 1.3, e.y - 1.3, 2.6, 2.6); }
      else if (e.k === 'flame') { const y = this.gy(e.x), h = (9 + Math.sin(this.t * 13 + e.x) * 3) * e.k2 * Math.min(1, e.t * 6) * Math.min(1, (e.life - e.t) * 2); g.globalAlpha = 0.9; for (const [c2, q] of [['#ff7a3c', 1], ['#ffd27a', 0.5]]) { g.fillStyle = c2; g.beginPath(); g.moveTo(e.x - 4 * q, y); g.quadraticCurveTo(e.x - 3 * q, y - h * q * 0.7, e.x + Math.sin(this.t * 9 + e.x) * 2, y - h * q * 1.5); g.quadraticCurveTo(e.x + 4 * q, y - h * q * 0.5, e.x + 4 * q, y); g.fill(); } }
      else if (e.k === 'zap') { g.strokeStyle = '#fff'; g.lineWidth = 1.7; const n = 8, dx = e.x1 - e.x0, dy = e.y1 - e.y0, l = Math.hypot(dx, dy) || 1; g.beginPath(); for (let i = 0; i <= n; i++) { const j = i && i < n ? (((i * 73 + this.f * 31) % 17) - 8) * Math.min(1, l / 60) : 0; g.lineTo(e.x0 + dx * i / n - dy / l * j, e.y0 + dy * i / n + dx / l * j); } g.stroke(); g.globalAlpha = o * 0.5; g.lineWidth = 5; g.strokeStyle = col; g.stroke(); }
      else if (e.k === 'beam') { const l = g.createLinearGradient(e.x - e.w, 0, e.x + e.w, 0); l.addColorStop(0, 'rgba(255,190,90,0)'); l.addColorStop(0.5, '#fff6dc'); l.addColorStop(1, 'rgba(255,190,90,0)'); g.fillStyle = l; g.fillRect(e.x - e.w, 0, e.w * 2, this.gy(e.x)); }
      else if (e.k === 'fog') { const a = Math.min(1, e.t * 1.5) * Math.min(1, (e.life - e.t)); for (let i = 0; i < 6; i++) { g.globalAlpha = a * 0.3; g.fillStyle = '#e6eef0'; g.beginPath(); g.ellipse(e.x + Math.sin(i * 1.9 + this.t * 0.4) * e.r * 0.6, e.y + Math.cos(i * 2.7) * 18, e.r * 0.62, 17, 0, 0, 7); g.fill(); } }
      g.globalAlpha = 1;
    }
    g.restore(); if (this.flash > 0) { g.fillStyle = `rgba(255,244,216,${this.flash * 0.8})`; g.fillRect(0, 0, W, H); }
  }
}
export const HAS = (id) => !!S[slug(weapon(id).name)];
