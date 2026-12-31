// Deterministic battlefield. No DOM, no wall clock, no Math.random. Clonable, so the AI can try shots in it.
import { BY_ID } from './weapons.js';
export const G = 20, STEP = 1 / 60, VMAX = 78, TANK = 1.6, MUZZLE = 3.2 * TANK, PIVOT = 2.2 * TANK, FUEL = 14, FLOOR = 1.5;
const TANK_R = 2.3 * TANK, MID = 1.4 * TANK, LIE = .9;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

export function rngNext(o) { // mulberry32 on o.rng
  let t = o.rng = (o.rng + 0x6D2B79F5) | 0;
  t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61);
  return ((t ^ t >>> 14) >>> 0) / 4294967296;
}
const SHAPES = { // base, hill height, wavelength, roughness, mesa steps, central ridge
  salt: [20, 11, 95, .5, 0, 6], rust: [24, 17, 70, .8, 7, 10], rime: [22, 18, 80, .9, 0, 12],
  drown: [18, 12, 60, 1, 0, 5], caul: [23, 20, 75, 1.2, 0, -14],
};
export function makeTerrain(w, biome) {
  const [base, amp, wave, rough, mesa, ridge] = SHAPES[biome], o = { rng: w.seed | 0 };
  const waves = Array.from({ length: 7 }, (_, i) => ({ f: Math.PI * 2 / (wave / Math.pow(1.85, i)), a: i < 2 ? amp / (1 + i * .7) * (.6 + rngNext(o) * .5) : amp * .33 * rough / Math.pow(1.9, i - 1), p: rngNext(o) * 7 }));
  const rc = w.W * (.42 + rngNext(o) * .16), rw = 22 + rngNext(o) * 18;
  for (let i = 0; i < w.N; i++) {
    const x = i * w.dx; let y = base;
    for (const v of waves) y += Math.sin(x * v.f + v.p) * v.a * .5;
    y += ridge * (.6 + .6 * Math.sin(waves[0].p)) * Math.exp(-(((x - rc) / rw) ** 2));
    if (mesa) { const k = y / mesa, f = Math.floor(k), t = clamp((k - f - .35) / .3, 0, 1); y = (f + t * t * (3 - 2 * t)) * mesa; }
    w.h[i] = Math.max(6, y);
  }
  // Settle the land: nothing steeper than a machine can stand on (the mean of the lower and upper slope-limited envelopes), then round the edges.
  const h = w.h, N = w.N, m = LIE * w.dx, lo = h.slice(), hi = h.slice(), r = 5;
  for (let i = 1; i < N; i++) { lo[i] = Math.min(lo[i], lo[i - 1] + m); hi[i] = Math.max(hi[i], hi[i - 1] - m); }
  for (let i = N - 2; i >= 0; i--) { lo[i] = Math.min(lo[i], lo[i + 1] + m); hi[i] = Math.max(hi[i], hi[i + 1] - m); }
  for (let i = 0; i < N; i++) lo[i] = (lo[i] + hi[i]) / 2;
  for (let i = 0; i < N; i++) { let q = 0, k = 0; for (let j = -r; j <= r; j++) { const g = r + 1 - Math.abs(j); q += lo[clamp(i + j, 0, N - 1)] * g; k += g; } h[i] = q / k; }
}

export class World {
  constructor({ seed = 1, biome = 'salt', wind = 0, tide = -20 } = {}) {
    this.W = 240; this.N = 961; this.dx = .25; this.seed = seed; this.rng = seed ^ 0x5bd1e995; this.biome = biome; this.wind = wind; this.tide = tide; this.time = 0;
    this.h = new Float32Array(this.N); makeTerrain(this, biome); this.h0 = this.h.slice();
    this.tanks = []; this.shots = []; this.patches = []; this.fields = []; this.props = []; this.queue = []; this.events = [];
    this.nid = 1; this.last = 'ramrod'; this.collide = false; this.quiet = false; this.hot = 0; // hot: seconds since something last happened
  }
  clone() {
    const w = Object.create(World.prototype); Object.assign(w, this);
    w.h = this.h.slice(); w.events = []; w.quiet = true;
    w.tanks = this.tanks.map(t => ({ ...t, status: { ...t.status } })); w.shots = this.shots.map(s => ({ ...s }));
    w.patches = this.patches.map(p => ({ ...p })); w.fields = this.fields.map(p => ({ ...p })); w.props = this.props.map(p => ({ ...p })); w.queue = this.queue.map(q => ({ ...q }));
    return w;
  }
  emit(e) { if (!this.quiet) this.events.push(e); }
  rand() { return rngNext(this); }
  ground(x) { const f = clamp(x / this.dx, 0, this.N - 1.001), i = f | 0; return this.h[i] + (this.h[i + 1] - this.h[i]) * (f - i); }
  slope(x, d = 2) { return Math.atan2(this.ground(x + d) - this.ground(x - d), 2 * d); }

  // The tilt of a machine standing at x: a line fitted under the whole length of its tracks.
  lie(x) { let q = 0; for (let k = 1; k <= 4; k++) q += k * (this.ground(x + k) - this.ground(x - k)); return clamp(Math.atan(q / 60), -.75, .75); }
  addTank(o) {
    const x = o.x, c = Math.round(x / this.dx), r = 14, y = this.h[clamp(c, 0, this.N - 1)]; // level a pad so nobody spawns on a cliff
    for (let i = Math.max(0, c - r * 2); i <= Math.min(this.N - 1, c + r * 2); i++) { const t = clamp(2 - Math.abs(i - c) / r, 0, 1); this.h[i] += (y - this.h[i]) * t * t * (3 - 2 * t); }
    this.h0.set(this.h);
    const t = { id: this.tanks.length, team: this.tanks.length, name: 'Tank', color: '#c98b3c', style: 'wren', aim: x < this.W / 2 ? .9 : Math.PI - .9, power: 60, hp: 200, maxHp: 200, shield: 0, fuel: FUEL, maxFuel: FUEL, dead: false, vx: 0, vy: 0, fallFrom: null, dealt: 0, ...o, y: this.ground(x), tilt: this.lie(x), status: { wet: 0, chill: 0, oil: 0, burn: 0, stuck: 0, ...(o.status || {}) } };
    this.tanks.push(t); return t;
  }
  muzzle(t, aim = t.aim) { return [t.x - Math.sin(t.tilt) * PIVOT + Math.cos(aim) * MUZZLE, t.y + Math.cos(t.tilt) * PIVOT + Math.sin(aim) * MUZZLE]; }

  // ---- firing ----
  resolve(id) { return id === 'echo' ? (this.last === 'echo' ? 'ramrod' : this.last) : id; }
  fire(tid, wid, aim, power) {
    const t = this.tanks[tid], real = this.resolve(wid), w = BY_ID[real], s = w.shot, n = s.n || 1;
    this.last = real; this.hot = 0;
    const [mx, my] = this.muzzle(t, aim);
    this.emit({ t: 'fire', x: mx, y: my, angle: aim, weapon: wid, look: w.look, tank: tid });
    if (w.self) { this.apply(s.hit, { x: t.x, y: t.y + MID, owner: tid }); return; }
    for (let i = 0; i < n; i++) {
      const a = aim + ((n > 1 && s.spread ? (i - (n - 1) / 2) * s.spread : 0) + (s.jitter ? (this.rand() - .5) * 2 * s.jitter : 0)) * Math.PI / 180;
      const act = { a: 'launch', def: s, owner: tid, ang: a, v: power / 100 * VMAX * (s.v || 1) };
      if (i && s.stagger) this.queue.push({ at: this.time + i * s.stagger, ...act }); else this.run(act);
    }
  }
  spawn(def, x, y, vx, vy, owner) {
    if (this.shots.length > 60) return null;
    const s = { id: this.nid++, x, y, vx, vy, def, look: def.look || 'shell', size: def.size || 1, owner, age: 0, bounce: def.bounce || 0, drill: 0, roll: 0, trailT: 0, drops: 0, wet: false, reflect: 0 };
    this.shots.push(s); return s;
  }
  run(q) {
    if (q.a === 'launch') { const t = this.tanks[q.owner]; if (t.dead) return; const [x, y] = this.muzzle(t, q.ang); this.spawn(q.def, x, y, Math.cos(q.ang) * q.v, Math.sin(q.ang) * q.v, q.owner); if (q.at) this.emit({ t: 'fire', x, y, angle: q.ang, weapon: null, look: q.def.look, tank: q.owner }); }
    else if (q.a === 'shot') this.spawn(q.def, q.x, q.y, q.vx, q.vy, q.owner);
    else if (q.a === 'hit') this.apply(q.hit, { ...q, y: q.follow ? this.ground(q.x) : q.y });
    else if (q.a === 'bolt') { const y = this.ground(q.x); this.emit({ t: 'bolt', x0: q.x + 6, y0: y + 95, x1: q.x, y1: y }); this.blast(q.x, y, { kind: 'volt', r: q.r, d: q.d, carve: .5 }, q.owner); }
    else if (q.a === 'beam') { const y = this.ground(q.x); this.emit({ t: 'beam', x: q.x, y }); this.blast(q.x, y, { kind: 'fire', r: q.r, d: q.d, carve: 1.2 }, q.owner); this.addPatch('fire', q.x, 10, 2, q.owner); }
  }

  // ---- effects ----
  apply(hit, c) {
    const x = clamp(c.x, 0, this.W), y = c.y, dir = c.vx < 0 ? -1 : 1, own = c.owner;
    for (const e of hit) switch (e.e) {
      case 'blast': this.blast(x, y, c.grow ? { ...e, r: e.r * (1 + c.grow * .7), d: e.d * (1 + c.grow) } : e, own); break;
      case 'patch': this.addPatch(e.type, x, e.w, e.turns, own); break;
      case 'raise': this.raise(x, e.w, e.h, e.steep, e.stick, own, e.ice); break;
      case 'field': this.addField(e.type, x, e.lift ? Math.max(y, this.ground(x)) + e.lift : y, e.r, e.turns, own); break;
      case 'prop': this.props.push({ id: this.nid++, type: e.type, x, y: this.ground(x), turns: e.turns, owner: own, n: 0 }); this.emit({ t: 'prop', type: e.type, x, y: this.ground(x) }); break;
      case 'burst': for (let i = 0; i < e.n; i++) { const k = (i + .5) / e.n, a = Math.PI * (.5 + (k - .5) * (e.up ? .75 : 1)) + (this.rand() - .5) * .15, v = e.v * (.75 + this.rand() * .5); this.spawn(e.shot, x, Math.max(y, this.ground(x)) + 1, Math.cos(a) * v, Math.sin(a) * v, own); } this.emit({ t: 'split', x, y }); break;
      case 'vent': for (let i = 0; i < e.n; i++) { const a = Math.PI / 2 + (this.rand() - .5) * .75, v = e.v * (.7 + this.rand() * .4); this.queue.push({ at: this.time + .3 + i * e.gap, a: 'shot', def: e.shot, x, y: this.ground(x) + 1, vx: Math.cos(a) * v, vy: Math.sin(a) * v, owner: own }); } this.blast(x, y, { kind: 'fire', r: 6, d: 20 }, own); break;
      case 'rain': for (let i = 0; i < e.n; i++) this.queue.push({ at: this.time + .5 + i * .12, a: 'shot', def: e.shot, x: x + (this.rand() - .5) * 2 * e.w, y: this.ground(x) + 75, vx: 0, vy: -28, owner: own }); this.emit({ t: 'split', x, y }); break;
      case 'beam': this.queue.push({ at: this.time + e.delay, a: 'beam', x, r: e.r, d: e.d, owner: own }); break;
      case 'storm': for (let i = 0; i < e.n; i++) this.queue.push({ at: this.time + .6 + i * e.gap, a: 'bolt', x: clamp(x + (i ? (this.rand() - .5) * 2 * e.w : 0), 0, this.W), r: e.r, d: e.d, owner: own }); break;
      case 'arc': { let px = x, py = y; const seen = []; for (let k = 0; k < 3; k++) { let b = null, bd = e.r; for (const t of this.tanks) { if (t.dead || seen.includes(t) || t.id === own) continue; const r = t.status.wet ? e.r * 1.8 : e.r, d = Math.hypot(t.x - px, t.y + MID - py); if (d < r && d < bd * (t.status.wet ? 1.8 : 1)) { b = t; bd = d; } } if (!b) break; seen.push(b); this.emit({ t: 'bolt', x0: px, y0: py, x1: b.x, y1: b.y + MID }); this.hurt(b, e.d, own, 'volt'); px = b.x; py = b.y + MID; } break; }
      case 'emp': for (const t of this.tanks) if (!t.dead && Math.abs(t.x - x) < e.r && t.shield) { t.shield = 0; this.emit({ t: 'status', tank: t.id, kind: 'blackout' }); } this.fields = this.fields.filter(f => Math.abs(f.x - x) > e.r + f.r); this.props = this.props.filter(p => Math.abs(p.x - x) > e.r); break;
      case 'quake': this.emit({ t: 'shake', mag: 2.2, x, w: e.w }); this.quake(x, e.w); for (const t of this.tanks) { const d = Math.abs(t.x - x); if (!t.dead && d < e.w && t.fallFrom === null) this.hurt(t, e.d * (1 - .6 * d / e.w) * (t.id === own ? .5 : 1), own, 'earth'); } break;
      case 'fault': for (let i = 0; i < e.n; i++) this.queue.push({ at: this.time + i * e.gap, a: 'hit', follow: 1, x: x + dir * i * e.step, y, owner: own, hit: [{ e: 'blast', kind: 'earth', r: e.r, d: e.d }] }); break;
      case 'pull': this.emit({ t: 'field', type: 'well', x, y: y + 3, r: e.r }); for (const t of this.tanks) { const d = x - t.x; if (!t.dead && Math.abs(d) < e.r) t.vx += Math.sign(d) * Math.min(e.v, Math.abs(d) * 2.4); } break;
      case 'later': this.queue.push({ at: this.time + e.t, a: 'hit', follow: 1, hit: e.hit, x, y, owner: own }); break;
      case 'swap': { let b = null, bd = e.r; for (const t of this.tanks) { const d = Math.hypot(t.x - x, t.y - y); if (!t.dead && t.id !== own && d < bd) { b = t; bd = d; } } const o = this.tanks[own]; if (b && !o.dead) { [b.x, o.x] = [o.x, b.x];[b.y, o.y] = [o.y, b.y]; b.vx = o.vx = 0; b.status.stuck = 1; this.emit({ t: 'swap', a: own, b: b.id }); } break; }
    }
  }
  blast(x, y, e, own) {
    this.hot = 0; this.emit({ t: 'explode', x, y, r: e.r, kind: e.kind });
    if (e.r > 8) this.emit({ t: 'shake', mag: e.r / 9 });
    const carve = (e.carve ?? 1) * e.r * .72; if (carve > .6) this.carve(x, y, carve);
    const from = this.tanks[own]; let stolen = 0;
    for (const t of this.tanks) {
      if (t.dead) continue; const dx = t.x - x, dy = t.y + MID - y, d = Math.max(0, Math.hypot(dx, dy) - TANK_R); if (d >= e.r) continue;
      const k = 1 - (d / e.r) ** 1.4, got = this.hurt(t, e.d * k, own, e.kind, e);
      if (t.id !== own) stolen += got * (e.steal || 0);
      const p = (e.push || e.r * .35) * k; t.vx += (dx === 0 ? 0 : Math.sign(dx)) * p; if (e.push > 12) { t.vy = e.push * .45 * k; t.y += .05; t.fallFrom = t.y; }
    }
    if (stolen && from && !from.dead) { const a = Math.round(Math.min(stolen, from.maxHp - from.hp)); from.hp += a; if (a) this.emit({ t: 'heal', tank: own, amount: a }); }
    if (e.kind === 'fire' || e.kind === 'old') this.ignite(x, e.r, own);
    if (e.kind === 'water' || e.kind === 'frost') this.quench(x, e.r);
  }
  hurt(t, d, own, kind, e = {}) {
    if (t.dead || d < .5) return 0; const st = t.status, was = t.hp + t.shield; let name = null;
    if (kind === 'iron' || kind === 'old') { if (st.chill) { d *= e.shatter || 1.6; st.chill = 0; name = 'Shatter'; } }
    else if (kind === 'volt') { if (st.wet || t.y < this.tide) { d *= 2; name = 'Conduction'; } }
    else if (kind === 'fire') { if (st.oil) { d *= 3; st.oil = 0; name = 'Inferno'; } if (!st.wet) st.burn = Math.max(st.burn, 2); st.chill = 0; }
    else if (kind === 'frost') { if (st.wet) { st.stuck = 2; name = 'Deep freeze'; } st.chill = 3; st.burn = 0; }
    else if (kind === 'water') { st.wet = 3; st.burn = 0; }
    if (name) this.emit({ t: 'combo', name, x: t.x, y: t.y + 5 });
    d = Math.min(Math.round(d), 150); const s = Math.min(t.shield, d); t.shield -= s; t.hp = Math.max(0, t.hp - (d - s)); this.hot = 0;
    const done = was - t.hp - t.shield; if (own >= 0 && this.tanks[own] && this.tanks[own].team !== t.team) this.tanks[own].dealt += done;
    this.emit({ t: 'hit', tank: t.id, dmg: d, done, x: t.x, y: t.y + 3, combo: name, by: own });
    if (t.hp <= 0) { t.dead = true; this.emit({ t: 'death', tank: t.id, x: t.x, y: t.y }); this.carve(t.x, t.y + 1, 4.5); }
    return done;
  }
  addPatch(type, x, w, turns, own) {
    if (type === 'fire') { this.ignite(x, w / 2, own); if (this.tide > this.ground(x)) return; this.patches = this.patches.filter(p => !(p.type === 'frost' && Math.abs(p.x - x) < w / 2)); }
    if (type === 'wet' || type === 'frost') this.quench(x, w / 2);
    this.patches.push({ id: this.nid++, type, x, w, turns, owner: own }); this.emit({ t: 'patch', type, x, w });
    for (const t of this.tanks) if (!t.dead && Math.abs(t.x - x) < w / 2 + 1) {
      if (type === 'oil') t.status.oil = 3; if (type === 'wet') { t.status.wet = 3; t.status.burn = 0; } if (type === 'frost') t.status.chill = Math.max(t.status.chill, 2);
      if (type !== 'fire') this.emit({ t: 'status', tank: t.id, kind: type });
    }
  }
  ignite(x, r, own) {
    for (const p of this.patches) if (p.type === 'oil' && Math.abs(p.x - x) < p.w / 2 + r) {
      p.type = 'fire'; p.turns = 3; p.hot = 1; p.owner = own; this.hot = 0; this.emit({ t: 'ignite', x: p.x, w: p.w });
      for (const t of this.tanks) if (!t.dead && Math.abs(t.x - p.x) < p.w / 2 + 1) { t.status.oil = 1; this.hurt(t, 15, own, 'fire'); }
      this.ignite(p.x, p.w / 2, own);
    }
  }
  quench(x, r) { for (const p of this.patches) if (p.type === 'fire' && Math.abs(p.x - x) < p.w / 2 + r) { p.turns = 0; this.emit({ t: 'quench', x: p.x, w: p.w }); } this.patches = this.patches.filter(p => p.turns > 0); }
  addField(type, x, y, r, turns, own) { if (type === 'mirror') this.fields = this.fields.filter(f => !(f.type === 'mirror' && f.owner === own)); this.fields.push({ id: this.nid++, type, x, y, r, turns, owner: own }); this.emit({ t: 'field', type, x, y, r }); }
  carve(x, y, r) {
    const a = Math.max(0, Math.ceil((x - r) / this.dx)), b = Math.min(this.N - 1, Math.floor((x + r) / this.dx)); let any = false;
    for (let i = a; i <= b; i++) { const s = Math.sqrt(Math.max(0, r * r - (i * this.dx - x) ** 2)), lo = y - s, h = this.h[i]; if (h <= lo) continue; this.h[i] = Math.max(FLOOR, h > y + s ? h - 2 * s : lo); any = true; }
    if (any) this.emit({ t: 'terrain', x0: a * this.dx, x1: b * this.dx, x, y, r });
  }
  raise(x, w, h, steep, stick, own, ice) {
    const R = w * (steep ? 1.5 : 1.8), a = Math.max(0, Math.ceil((x - R) / this.dx)), b = Math.min(this.N - 1, Math.floor((x + R) / this.dx));
    for (let i = a; i <= b; i++) { const d = Math.abs(i * this.dx - x) / R, k = steep ? clamp((1 - d) * 2.4, 0, 1) : (1 + Math.cos(Math.PI * d)) / 2; this.h[i] = Math.min(72, this.h[i] + h * k * k * (3 - 2 * k)); }
    this.hot = 0; this.emit({ t: 'terrain', x0: a * this.dx, x1: b * this.dx, x, y: this.ground(x), r: R }); this.emit({ t: 'raise', x, y: this.ground(x), w: R, h, steep, ice });
    for (const t of this.tanks) if (!t.dead && Math.abs(t.x - x) < R) { t.y = this.ground(t.x); if (stick) { t.status.stuck = 2; this.emit({ t: 'status', tank: t.id, kind: 'stuck' }); } }
  }
  quake(x, w) { // slump: smooth the ground and drop loose peaks
    const a = Math.max(3, Math.round((x - w) / this.dx)), b = Math.min(this.N - 4, Math.round((x + w) / this.dx));
    for (let k = 0; k < 60; k++) for (let i = a; i <= b; i++) this.h[i] += ((this.h[i - 3] + this.h[i + 3]) / 2 - this.h[i]) * .5;
    this.emit({ t: 'terrain', x0: a * this.dx, x1: b * this.dx, x, y: this.ground(x), r: w });
  }

  // ---- motion ----
  accel(s, out) { // shared by real flight and by the aim guide, so the guide never lies
    const d = s.def; let ax = this.wind * (d.wind ?? 1), ay = -G * (d.g || 1);
    for (const f of this.fields) {
      const dx = f.x - s.x, dy = f.y - s.y;
      if (f.type === 'well') { const q = Math.hypot(dx, dy); if (q < f.r && q > .5) { const k = 62 * (1 - q / f.r) / q; ax += dx * k; ay += dy * k; } }
      else if (f.type === 'updraft' && Math.abs(dx) < f.r && s.y - f.y < 60) ay += 30 * (1 - Math.abs(dx) / f.r * .5);
    }
    out[0] = ax; out[1] = ay;
  }
  end(s, hit = s.def.hit) { s.gone = true; this.apply(hit, { x: s.x, y: s.y, vx: s.vx, owner: s.owner, grow: s.def.grow ? Math.min(1.4, s.roll * .45) : 0 }); }
  kids(s, c) { for (let i = 0; i < c.n; i++) { const k = i - (c.n - 1) / 2; if (c.drop) this.spawn(c.shot, s.x + k * c.drop, s.y, 0, 0, s.owner); else { const v = Math.hypot(s.vx, s.vy), a = Math.atan2(s.vy, s.vx) + k * c.spread * Math.PI / 180; const q = Math.max(v, 14); this.spawn(c.shot, s.x, s.y, Math.cos(a) * q, Math.sin(a) * q, s.owner); } } this.emit({ t: 'split', x: s.x, y: s.y }); s.gone = true; }
  stepShot(s) {
    const d = s.def, dt = STEP; s.age += dt;
    if (s.roll) return this.stepRoll(s);
    if (s.drill > 0) { const v = 26; s.x += Math.cos(s.da) * v * dt; s.y += Math.sin(s.da) * v * dt; s.drill -= v * dt; if ((s.trailT += dt) > .12) { s.trailT = 0; this.emit({ t: 'bounce', x: s.x, y: this.ground(s.x), drill: 1 }); } if (s.drill <= 0 || s.y > this.ground(s.x) + .5 || s.y < FLOOR || this.touch(s)) this.end(s); return; }
    this.accel(s, ACC); const up = s.vy > 0;
    if (d.home && (!d.homeAfterApex || !up)) { let b = null, bd = 70; for (const t of this.tanks) { const q = Math.hypot(t.x - s.x, t.y - s.y); if (!t.dead && t.team !== this.tanks[s.owner].team && q < bd) { b = t; bd = q; } } if (b && s.age > .4) { ACC[0] += (b.x - s.x) / bd * d.home; ACC[1] += (b.y + MID - s.y) / bd * d.home * .5; } }
    s.vx += ACC[0] * dt; s.vy += ACC[1] * dt; s.x += s.vx * dt; s.y += s.vy * dt;
    for (const f of this.fields) if (f.type === 'mirror' && s.reflect < 2) { const dx = s.x - f.x, dy = s.y - f.y, q = Math.hypot(dx, dy); if (q < f.r && s.vx * dx + s.vy * dy < 0 && !(s.owner === f.owner && s.age < .5)) { const nx = dx / q, ny = dy / q, k = 2 * (s.vx * nx + s.vy * ny); s.vx -= k * nx; s.vy -= k * ny; s.x = f.x + nx * f.r; s.y = f.y + ny * f.r; s.reflect++; this.emit({ t: 'bounce', x: s.x, y: s.y, mirror: 1 }); } }
    if (d.apex && up && s.vy <= 0 && s.age > .25) return this.kids(s, d.apex);
    if (d.fuse) { const t = d.fuse.frac ? (up && s.vy <= 8 ? 0 : 9) : d.fuse.t; if (s.age > Math.max(t, .3)) return this.kids(s, d.fuse); }
    if (d.trail && s.age > d.trail.after && s.drops < d.trail.max && (s.trailT += dt) > d.trail.every) { s.trailT = 0; s.drops++; this.spawn(d.trail.shot, s.x, s.y - .8, s.vx * .25, -4, s.owner); }
    if (s.x < -60 || s.x > this.W + 60 || s.age > 20) { s.gone = true; return; }
    if (!s.wet && s.y < this.tide && s.x > 0 && s.x < this.W) { s.wet = true; s.vx *= .5; s.vy *= .5; this.emit({ t: 'splash', x: s.x, y: this.tide }); }
    if (this.touch(s)) return this.end(s);
    if (s.x < 0 || s.x > this.W) { if (s.y < FLOOR) s.gone = true; return; }
    const g = this.ground(s.x); if (s.y > g) return;
    s.y = g;
    if (s.bounce > 0) { s.bounce--; const m = this.slope(s.x, 1), c = Math.cos(2 * m), n = Math.sin(2 * m), vx = s.vx, vy = s.vy; s.vx = (vx * c + vy * n) * .72; s.vy = (vx * n - vy * c) * .62; if (s.vy < 5) s.vy = 5; s.y += .4; this.emit({ t: 'bounce', x: s.x, y: s.y }); if (d.bounceHit) this.apply(d.bounceHit, { x: s.x, y: s.y, vx: s.vx, owner: s.owner }); s.y = Math.max(s.y, this.ground(s.x) + .4); return; }
    if (d.roll) { s.roll = STEP; const m = this.slope(s.x, 1); s.vx = (s.vx * Math.cos(m) + s.vy * Math.sin(m)) * .8; this.emit({ t: 'bounce', x: s.x, y: s.y }); return; }
    if (d.drill) { s.drill = d.drill; s.da = Math.atan2(s.vy, s.vx); return; }
    this.end(s);
  }
  stepRoll(s) {
    const m = this.slope(s.x, 1); s.roll += STEP; s.vx += -Math.sin(m) * G * .8 * STEP; s.vx *= .996; s.x += s.vx * Math.cos(m) * STEP; s.y = this.ground(s.x) + s.size * .5; s.vy = 0;
    if (s.def.grow) s.size = 1 + Math.min(2.2, s.roll * .7);
    if (s.x < 0 || s.x > this.W) { s.gone = true; return; }
    if (this.touch(s) || s.roll > s.def.roll || (s.roll > .8 && Math.abs(s.vx) < 1.2)) this.end(s);
  }
  touch(s) { for (const t of this.tanks) if (!t.dead && !(t.id === s.owner && s.age < .35) && Math.hypot(t.x - s.x, t.y + MID - s.y) < TANK_R + s.size * .3) return true; return false; }
  stepTank(t) {
    const dt = STEP; if (t.dead) { t.y = Math.max(this.ground(t.x), t.y - 12 * dt); return false; }
    let busy = false;
    if (Math.abs(t.vx) > .05) { t.x = clamp(t.x + t.vx * dt, 4, this.W - 4); if (t.fallFrom === null) t.vx *= .93; busy = Math.abs(t.vx) > .5; } else t.vx = 0;
    const g = this.ground(t.x);
    if (t.y > g + .12) { if (t.fallFrom === null) t.fallFrom = t.y; t.vy -= G * dt; t.y += t.vy * dt; t.fallFrom = Math.max(t.fallFrom, t.y); busy = true; }
    if (t.y <= g + .12 && !(t.vy > 0 && t.y > g)) { const f = t.fallFrom === null ? 0 : t.fallFrom - g; t.y = g; t.vy = 0; t.fallFrom = null; if (f > 3.5) this.hurt(t, Math.min(45, (f - 3.5) * 3), -1, 'fall'); }
    t.tilt += clamp((this.lie(t.x) - t.tilt) * .16, -.03, .03);
    return busy;
  }
  drive(t, dir) { // one step of the player's or AI's tracks
    if (t.dead || t.fuel <= 0 || t.status.stuck || t.fallFrom !== null) return false;
    const m = this.slope(t.x + dir * 1.5, 1.2) * dir; if (m > .95) return false;
    const v = 6.5 * (m > 0 ? 1 - m * .6 : 1) * STEP; t.x = clamp(t.x + dir * v, 4, this.W - 4); t.fuel = Math.max(0, t.fuel - v); const g = this.ground(t.x); if (t.y - g < 1.2) t.y = g; return true;
  }
  step() {
    this.time += STEP; this.hot += STEP; let busy = false;
    if (this.queue.length) { busy = true; const due = this.queue.filter(q => q.at <= this.time); if (due.length) { this.queue = this.queue.filter(q => q.at > this.time); for (const q of due) this.run(q); } }
    for (let i = 0, n = this.shots.length; i < n; i++) if (!this.shots[i].gone) this.stepShot(this.shots[i]);
    if (this.collide) for (let i = 0; i < this.shots.length; i++) for (let j = i + 1; j < this.shots.length; j++) { const a = this.shots[i], b = this.shots[j]; if (!a.gone && !b.gone && this.tanks[a.owner].team !== this.tanks[b.owner].team && Math.hypot(a.x - b.x, a.y - b.y) < 2.6) { this.emit({ t: 'combo', name: 'Mid-air', x: a.x, y: a.y }); this.end(a); this.end(b); } }
    if (this.shots.length) { this.shots = this.shots.filter(s => !s.gone); busy = true; }
    for (const t of this.tanks) if (this.stepTank(t)) busy = true;
    return busy;
  }
  get settled() { return !this.shots.length && !this.queue.length && this.hot > .7 && this.tanks.every(t => t.dead || (t.fallFrom === null && Math.abs(t.vx) < .5)); }

  // ---- between turns: burning ground, devices, water, statuses ----
  tick() {
    this.hot = 0;
    for (const t of this.tanks) { let worst = null; for (const p of this.patches) if (p.type === 'fire' && !t.dead && Math.abs(t.x - p.x) < p.w / 2 + 1 && (!worst || (p.hot || 0) > (worst.hot || 0))) worst = p; if (worst) this.hurt(t, worst.hot ? 20 : 13, worst.owner, 'fire'); } // standing in fire hurts once, however many flames overlap
    for (const t of this.tanks) { if (t.dead) continue; const s = t.status; if (s.burn) this.hurt(t, 5, -1, 'burn'); if (t.y + 1.5 < this.tide) { this.hurt(t, 22, -1, 'drown'); s.wet = 2; s.burn = 0; } for (const k in s) if (s[k] > 0) s[k]--; }
    for (const p of this.props) {
      p.turns--; p.y = this.ground(p.x);
      if (p.type === 'tesla') { let b = null, bd = 34; for (const t of this.tanks) { const d = Math.hypot(t.x - p.x, t.y - p.y); if (!t.dead && t.team !== this.tanks[p.owner].team && d < bd) { b = t; bd = d; } } if (b) { this.emit({ t: 'bolt', x0: p.x, y0: p.y + 4, x1: b.x, y1: b.y + MID }); this.hurt(b, 16, p.owner, 'volt'); } }
      else if (p.type === 'sleeper') { if (p.turns <= 0) this.blast(p.x, p.y, { kind: 'iron', r: 11, d: 66 }, p.owner); }
      else { p.n++; this.blast(p.x, p.y, { kind: 'iron', r: 5 + p.n * 2.6, d: 14 + p.n * 11 }, p.owner); }
    }
    for (const a of [this.patches, this.fields]) for (const p of a) p.turns--;
    this.patches = this.patches.filter(p => p.turns > 0); this.fields = this.fields.filter(p => p.turns > 0); this.props = this.props.filter(p => p.turns > 0);
  }

  // Path of a shell with this shot definition, ground and fields included. Used by the aim guide and the AI.
  trace(tid, aim, power, def, { max = 1e9, every = 1, wind = this.wind, points = true } = {}) {
    const t = this.tanks[tid], [x, y] = this.muzzle(t, aim), v = power / 100 * VMAX * (def.v || 1), s = { x, y, def }; let vx = Math.cos(aim) * v, vy = Math.sin(aim) * v; const out = [], save = this.wind; this.wind = wind;
    let n = 0; for (; n < Math.min(max, 1200); n++) { this.accel(s, ACC); vx += ACC[0] * STEP; vy += ACC[1] * STEP; if (def.apex?.drop && vy <= 0) vx = 0; s.x += vx * STEP; s.y += vy * STEP; if (points && n % every === 0) out.push([s.x, s.y]); if (s.x < -40 || s.x > this.W + 40) break; if (s.x >= 0 && s.x <= this.W && s.y <= this.ground(s.x)) break; }
    this.wind = save; return { points: out, x: s.x, y: s.y, n };
  }
}
const ACC = [0, 0];
