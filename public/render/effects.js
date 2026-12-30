// Turns sim events and state into particles, light, sound-free drama: blasts, fire strips, trails, statuses.
import * as THREE from 'three';
import { T } from './particles.js';
import { U } from './glsl.js';

const R = Math.random, rr = (a, b) => a + (b - a) * R(), PI = Math.PI, C = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
const { SMOKE, SPARK, GLOW, RING, DROP, DIRT, FLAME } = T;
const KIND = {
  water: { flash: [.3, .4, .45], heat: 0, smoke: [.7, .8, .84], dirt: .2, fire: 0, sparks: null, wet: 1 },
  iron: { flash: [1, .78, .48], heat: 1.0, smoke: [.06, .055, .052], dirt: 1, fire: 1, sparks: [9, 4.2, 1.1] },
  fire: { flash: [1, .55, .2], heat: 1.25, smoke: [.028, .024, .022], dirt: .35, fire: 1.9, sparks: [10, 3.6, .6] },
  old: { flash: [1, .85, .62], heat: 1.35, smoke: [.05, .043, .04], dirt: 1.6, fire: 1.8, sparks: [11, 5.5, 1.6] },
  earth: { flash: [.5, .35, .2], heat: 0, smoke: null, dirt: 2.2, fire: 0, sparks: null },
  frost: { flash: [.5, .8, 1], heat: 0, smoke: [.72, .84, .95], dirt: .3, fire: 0, sparks: [2.2, 4.5, 7] },
  volt: { flash: [.45, .7, 1], heat: 0, smoke: [.16, .19, .26], dirt: .45, fire: 0, sparks: [3, 6, 12] },
  void: { flash: [.55, .32, 1], heat: 0, smoke: [.045, .03, .08], dirt: .5, fire: 0, sparks: [5, 2.2, 11] },
};
const LOOK = { shell: ['#6a6058', 0], dart: ['#8a8078', 0], drill: ['#7a5a40', 0], bomblet: ['#6a6058', 0], fire: ['#ff7a20', 1], oil: ['#0a0908', 0], ice: ['#cfe8f8', 0], snow: ['#f2f8ff', 0], volt: ['#6fa8ff', 0], water: ['#a8c8d0', 0], rock: ['#7a6a58', 0], dirt: ['#6b4f38', 0], orb: ['#9a5cff', 0], clock: ['#b98a45', 0] };

export class Effects {
  constructor(view) { this.v = view; this.columns = []; this.flashes = [{ t: 0, d: 1, a: 0 }, { t: 0, d: 1, a: 0 }]; this.fi = 0; this.trail = new Map(); this.hot = []; this.hi = 0; this.acc = { f: 0, p: 0, s: 0, g: 0 }; for (const l in LOOK) LOOK[l][2] ||= C(LOOK[l][0]); this.shock = [{ a: 0 }, { a: 0 }]; this.si = 0; this.vis = 1; }
  load(b) { this.b = b; this.dust = C(b.dust); this.soil = C(b.soil); this.columns.length = 0; this.trail.clear(); this.hot = [0, 1, 2, 3].map(() => ({ x: 0, y: 0, r: 1, h: 0 })); this.flashes.forEach(f => f.a = 0); this.shock.forEach(s => s.a = 0); }
  n(x) { const v = x * this.v.pt.density; return Math.floor(v) + (R() < v % 1 ? 1 : 0); }
  flash(x, y, z, r, col, power, dur) { const i = this.fi = (this.fi + 1) % 2, f = this.flashes[i]; f.t = 0; f.d = dur; f.a = power; f.c = col; U.uFlash.value[i].set(x, y, z, r); }
  warp(x, y, power, speed) { const s = this.shock[this.si = (this.si + 1) % 2]; s.x = x; s.y = y; s.a = power; s.t = 0; s.v = speed; }
  dustRing(x, y, r, col, a = .55, n = 16) { const p = this.v.pt; for (let i = this.n(n); i-- > 0;) { const an = R() * PI * 2, sp = r * rr(2.2, 4.6), c = Math.cos(an), s = Math.sin(an); p.emit(SMOKE, x + c * r * .4, y + r * .08, s * r * .4 + .5, c * sp, rr(.2, 1.2), s * sp * .7, rr(1.4, 3), r * rr(.18, .3), r * rr(.6, 1.05), col[0], col[1], col[2], a * rr(.6, 1), -.15, rr(2.2, 3.4)); } }
  // ejecta: fingers of earth, each a string of puffs thrown along one ballistic ray
  plume(x, y, r, col, k = 1) {
    const p = this.v.pt, rays = this.n(7 + 5 * k);
    for (let i = 0; i < rays; i++) { const a = PI / 2 + (R() + R() - 1) * 1.05, sp = Math.sqrt(r) * rr(5.4, 9.4) * Math.sqrt(k), z = rr(-.45, .45), len = 5; const br = rr(.55, 1.25);
      for (let j = 0; j < len; j++) { const t = (j + 1) / len; p.emit(DIRT, x + rr(-.2, .2) * r, y + .1 * r, z * r * .3, Math.cos(a) * sp * t, Math.sin(a) * sp * t, z * sp * t * .5, rr(1, 1.9) * (.6 + .4 * t), r * .09 + (1 - t) * r * .12, r * rr(.2, .36) * (1.35 - t * .6), col[0] * br, col[1] * br, col[2] * br, .85, 10.5, .55); } }
    for (let i = this.n(7 * k); i-- > 0;) { const br = rr(.6, 1.1); p.emit(DIRT, x + rr(-.5, .5) * r, y + rr(0, .3) * r, rr(-.3, .5) * r, rr(-1, 1) * r * .8, rr(.8, 2.4) * r * .7, rr(-.5, .5) * r, rr(1, 2.1), r * .3, r * rr(.6, .95), col[0] * br, col[1] * br, col[2] * br, .8, 3.2, 1.5); }
    const d = this.v.debris; for (let i = this.n(16 * k); i-- > 0;) { const a = PI / 2 + (R() + R() - 1) * 1.1, sp = Math.sqrt(r) * rr(3.5, 9.5); d.spawn(x + rr(-.3, .3) * r, y + .3, rr(-.3, .3) * r, Math.cos(a) * sp, Math.sin(a) * sp, rr(-.5, .6) * sp * .6, rr(.1, .34) * Math.sqrt(r) * .62, rr(4, 9), this.v.clod); }
  }
  explode(e, world) {
    const v = this.v, p = v.pt, k = KIND[e.kind] || KIND.iron, r = Math.max(1.2, e.r || 4), x = e.x, y = e.y, kind = e.kind, g = v.terrain.h(x), ground = y - g < r * 1.1, S = Math.sqrt(r);
    const f = k.flash, big = kind === 'old' ? 1.5 : 1;
    this.flash(x, y + r * .45, r * .7, r * 1.7 * big, f, (k.fire ? 11 : 6), k.fire ? .36 + r * .02 : .3); p.emit(GLOW, x, y, 1, 0, 0, 0, .13 + r * .004, r * 1.5, r * 2.1, f[0] * 9, f[1] * 9, f[2] * 9, 1, 0, 0); p.emit(GLOW, x, y, 1, 0, 0, 0, .5, r * 2.6, r * 3.4, f[0] * .7, f[1] * .7, f[2] * .7, 1, 0, 0);
    if (r > 2) this.warp(x, y, Math.min(.02, .0035 * S) * big, r * 7);
    const hb = ground ? 0 : 1;
    // fireball: hot puffs that cool into the smoke column
    if (k.fire) { const sm = k.smoke; for (let i = this.n((11 + r * 1.3) * Math.min(k.fire, 1.5)); i-- > 0;) { const a = hb ? R() * PI * 2 : rr(-.15, PI + .15), q = R(), sp = r * rr(1.6, 4.6) * (1 - q * .3); p.emit(SMOKE, x + rr(-.25, .25) * r, y + rr(0, .3) * r, rr(-.2, .6) * r, Math.cos(a) * sp, Math.sin(a) * sp * .95 + r * .4, rr(-1, 1) * sp * .5, rr(1.6, 3.9) * (.8 + S * .1), r * rr(.26, .42), r * rr(.7, 1.25), sm[0], sm[1], sm[2], .93, -1.3 - r * .06, rr(2.6, 3.8), k.heat * rr(.8, 1.1)); }
      for (let i = this.n(8 * k.fire); i-- > 0;) { const a = rr(.1, PI - .1), sp = r * rr(2, 5.5); p.emit(FLAME, x, y + r * .15, rr(0, .8) * r, Math.cos(a) * sp, Math.sin(a) * sp, rr(-.4, .4) * sp, rr(.35, .8), r * .35, r * rr(.6, .95), 1, 1, 1, 1, -3, 3.4, 1.25); } }
    if (k.sparks) { const s = k.sparks; for (let i = this.n(22 + r * 4); i-- > 0;) { const a = hb ? R() * PI * 2 : rr(.05, PI - .05), sp = S * rr(4, 15); p.emit(SPARK, x, y + .2, rr(-.2, .6), Math.cos(a) * sp, Math.sin(a) * sp, rr(-.5, .7) * sp * .6, rr(.4, 1.9), rr(.035, .085) * v.fxs, .03, s[0], s[1], s[2], rr(.8, 2.2), kind === 'volt' ? 3 : 9.8, rr(.3, 1.1)); } }
    if (ground) {
      const col = kind === 'frost' ? [.7, .8, .9] : this.soil; if (k.dirt > .25) this.plume(x, y, r * Math.min(1.15, .7 + k.dirt * .3), col, k.dirt); this.dustRing(x, g, r, kind === 'frost' ? [.8, .88, .95] : this.dust, .4, 14 + r);
      p.emit(RING, x, g + .3, 0, 0, 0, 0, .55 + r * .03, r * .5, r * 3.4, ...(kind === 'frost' ? [.9, .95, 1] : this.dust), .55, 0, 0);
      if (kind === 'frost') v.terrain.stain(x, y, r * 1.1, 1, 1); else v.terrain.stain(x, y, r * (k.fire ? 1.0 : .7), kind === 'earth' || kind === 'water' ? .1 : kind === 'volt' ? .7 : kind === 'void' ? .85 : 1, 0);
      if (k.fire) { const h = this.hot[this.hi = (this.hi + 1) % 4]; h.x = x; h.y = g; h.r = r; h.h = 1.1 * Math.min(1.3, k.fire); }
    }
    if (k.fire && r > 2.5) this.columns.push({ x, y: g + .2, t: 0, d: kind === 'fire' ? 5.5 : 4 + r * .4, r, sm: k.smoke, a: 0, ground, fire: k.fire > 1.5 });
    if (kind === 'water') { this.splash(x, y, r * 1.2); this.steam(x, y, r, 8); }
    if (kind === 'frost') { for (let i = this.n(16 + r); i-- > 0;) { const a = rr(0, PI), sp = r * rr(1, 4); p.emit(SMOKE, x, y + r * .1, rr(-.3, .5) * r, Math.cos(a) * sp, Math.sin(a) * sp * .7, rr(-.5, .5) * sp, rr(1.4, 3.4), r * .25, r * rr(.7, 1.15), .66, .80, .93, .62, .35, 3.2); } for (let i = this.n(26); i-- > 0;) { const a = rr(.1, PI - .1), sp = S * rr(3, 9); p.emit(DROP, x, y, rr(-.3, .5) * r, Math.cos(a) * sp, Math.sin(a) * sp, rr(-1, 1) * sp * .4, rr(.6, 1.4), .05 * v.fxs, .04, 1.6, 2.1, 2.5, .9, 9, .5); } }
    if (kind === 'volt') { for (let i = 0; i < 5; i++) { const a = rr(.1, PI - .1), l = r * rr(1, 2.1); v.fx.bolt(x, y + .3, x + Math.cos(a) * l, y + Math.sin(a) * l, .32 + R() * .25, .5); } for (let i = this.n(9); i-- > 0;) p.emit(SMOKE, x + rr(-.5, .5) * r, y + r * .2, rr(-.5, .5), rr(-1.5, 1.5) * r, rr(.3, 1.8) * r, 0, rr(1, 2.4), r * .2, r * rr(.4, .7), .16, .19, .25, .3, -.8, 2); }
    if (kind === 'void') { for (let i = this.n(26); i-- > 0;) { const a = R() * PI * 2, l = r * rr(1.3, 2.4), t = rr(.25, .5); p.emit(SPARK, x + Math.cos(a) * l, y + Math.sin(a) * l, 0, -Math.cos(a) * l / t, -Math.sin(a) * l / t, 0, t, .06 * v.fxs, .03, 5, 2.4, 12, 2, 0, 0); } for (let i = this.n(14); i-- > 0;) { const a = R() * PI * 2, sp = r * rr(1, 4); p.emit(SMOKE, x, y, rr(0, .5) * r, Math.cos(a) * sp, Math.sin(a) * sp, 0, rr(1, 2.4), r * .3, r * rr(.7, 1.1), .06, .035, .12, .8, -.6, 3); } p.emit(RING, x, g + .4, 0, 0, 0, 0, .8, r * .4, r * 3, 1, .6, 2.4, 1, 0, 0, 1.6); }
    if (!ground && !k.fire && k.smoke) for (let i = this.n(6); i-- > 0;) p.emit(SMOKE, x, y, 0, rr(-1, 1) * r, rr(-.3, 1) * r, 0, rr(1, 2.2), r * .3, r * .9, ...k.smoke, .5, -.4, 2);
    const tide = v.water.y; if (tide > g && y < tide + r) this.splash(x, tide, r);
    v.shake(Math.min(1, .16 + r * .055) * big, x);
  }
  splash(x, y, r = 2.5) { const p = this.v.pt, lava = U.uLava.value > .5, c = lava ? [6, 1.4, .15] : [.75, .85, .88]; for (let i = this.n(20); i-- > 0;) { const a = PI / 2 + rr(-.55, .55), sp = Math.sqrt(r) * rr(3, 8); p.emit(lava ? SPARK : DROP, x + rr(-.4, .4) * r, y, rr(-.3, .5) * r, Math.cos(a) * sp, Math.sin(a) * sp, rr(-.3, .4) * sp, rr(.7, 1.6), .07 * this.v.fxs, .06, ...c, .8, 9.8, .25); } for (let i = this.n(9); i-- > 0;) p.emit(lava ? SMOKE : DIRT, x + rr(-.5, .5) * r, y, rr(-.2, .4) * r, rr(-1, 1) * r * .4, rr(1.6, 3.8) * Math.sqrt(r), 0, rr(.8, 1.4), r * .2, r * rr(.4, .7), ...(lava ? [.1, .08, .08] : [.7, .78, .8]), .6, 8, .6, lava ? .8 : 0); p.emit(RING, x, y + .2, 0, 0, 0, 0, 1.3, r * .3, r * 2.6, .8, .88, .9, .8, 0, 0); }
  steam(x, y, w, n = 14) { const p = this.v.pt; for (let i = this.n(n); i-- > 0;) p.emit(SMOKE, x + rr(-.5, .5) * w, y + rr(0, .5), rr(-1, 1.4), rr(-.6, .6), rr(1.8, 4.2), rr(-.3, .3), rr(1.4, 3.4), .5, rr(1.6, 3), .82, .86, .88, .42, -.8, .9); }
  muzzle(tv, look) {
    const p = this.v.pt, m = tv.muzzle(this._m ||= {}), s = tv.scale, c = Math.cos(m.a), sn = Math.sin(m.a), z = .1, fire = look !== 'water' && look !== 'snow' && look !== 'ice';
    p.emit(GLOW, m.x + c * .4 * s, m.y + sn * .4 * s, .5, 0, 0, 0, .09, 1.5 * s, 2.0 * s, 6, 3.4, 1.4, 1, 0, 0); this.flash(m.x + c * s, m.y + sn * s, 1.2, 3.4 * s, [1, .7, .4], 9, .16);
    if (fire) for (let i = this.n(7) + 3; i-- > 0;) { const q = i / 9, sp = 34 * s * q; p.emit(FLAME, m.x, m.y, z, c * sp + rr(-1, 1) * 2, sn * sp + rr(-1, 1) * 2, rr(-1, 1), rr(.12, .3), .3 * s, rr(.55, 1.0) * s * (1.2 - q * .5), 1, .95, .8, 1, 0, 6, 1.6); }
    for (let i = this.n(15); i-- > 0;) { const sp = rr(2, 17) * s, sd = i % 3 === 0 ? (R() < .5 ? -1 : 1) * rr(3, 6) * s : rr(-.8, .8) * s; p.emit(SMOKE, m.x + c * .3, m.y + sn * .3, rr(-.3, .5), c * sp - sn * sd, sn * sp + c * sd, rr(-1.2, 1.2), rr(.9, 2.5), .3 * s, rr(.8, 1.9) * s, .42, .40, .38, .42, -.5, rr(3, 5)); }
    for (let i = this.n(9); i-- > 0;) { const sp = rr(9, 26); p.emit(SPARK, m.x, m.y, z, c * sp + rr(-3, 3), sn * sp + rr(-3, 3), rr(-2, 2), rr(.15, .5), .04 * this.v.fxs, .02, 9, 4, 1, 1.4, 9, 2); }
    this.dustRing(tv.x, tv.y, 1.7 * s, this.dust, .32, 7);
  }
  sparks(x, y, n = 18, c = [9, 4.6, 1.4]) { const p = this.v.pt; for (let i = this.n(n); i-- > 0;) { const a = rr(0, PI), sp = rr(4, 16); p.emit(SPARK, x, y, rr(.2, 1.2), Math.cos(a) * sp, Math.sin(a) * sp, rr(-1, 5), rr(.2, .8), .045 * this.v.fxs, .02, ...c, 1.6, 9.8, .6); } p.emit(GLOW, x, y, 1.2, 0, 0, 0, .14, 2.2, 3, c[0], c[1], c[2], 1, 0, 0); }
  update(world, dt) {
    const p = this.v.pt, A = this.acc, tr = this.v.terrain, wind = world.wind;
    for (let i = 0; i < 2; i++) { const f = this.flashes[i]; f.t += dt; const q = f.a > 0 ? Math.max(0, 1 - f.t / f.d) : 0, a = f.a * q * q * (.85 + .15 * Math.sin(f.t * 90)); if (f.c) U.uFlashCol.value[i].setRGB(f.c[0] * a, f.c[1] * a, f.c[2] * a); if (q <= 0) f.a = 0; }
    const hu = tr.u.uHot.value; for (let i = 0; i < 4; i++) { const h = this.hot[i]; h.h *= Math.exp(-dt * .42); hu[i].set(h.x, h.y, h.r, h.h < .02 ? 0 : h.h); }
    for (let i = this.columns.length; i-- > 0;) { const c = this.columns[i]; c.t += dt; if (c.t > c.d) { this.columns.splice(i, 1); continue; } const q = 1 - c.t / c.d; c.a += dt * (8 + c.r * .8) * (.35 + q) * p.density; const gy = tr.h(c.x);
      while (c.a > 1) { c.a--; p.emit(SMOKE, c.x + rr(-.65, .65) * c.r, (c.ground ? gy : c.y) + .3, rr(-.4, .3) * c.r, rr(-.8, .8), rr(2.2, 5.2), rr(-.2, .2), rr(2.8, 6), c.r * rr(.12, .24), c.r * rr(.7, 1.45), c.sm[0] * 1.5, c.sm[1] * 1.5, c.sm[2] * 1.5, (.55 * q + .1) * rr(.6, 1), -1.6, .75, c.fire ? .6 * q : 0); if (c.fire && R() < .7 * q) p.emit(FLAME, c.x + rr(-.5, .5) * c.r, gy + .2, rr(-.3, .5) * c.r, rr(-.4, .4), rr(1.5, 3.5), 0, rr(.5, 1), .5, rr(.9, 1.7), 1, 1, 1, 1, -2, 1.2, .95); } }
    // fire strips, wet drips, oil fumes
    A.p += dt; if (A.p > .05) { const st = A.p; A.p = 0; for (const q of world.patches) { if (q.type !== 'fire') continue; const n = this.n(Math.min(q.w, 40) * 2.6 * st); for (let i = 0; i < n; i++) { const x = q.x + rr(-.5, .5) * q.w, y = tr.h(x), h = rr(.6, 1.5); p.emit(FLAME, x, y + .15, rr(-1.6, 2), rr(-.3, .3), rr(1.4, 3.2), 0, rr(.45, .95), .45 * h, 1.25 * h, 1, 1, 1, 1, -2.4, 1.4, 1.05); if (R() < .3) p.emit(SMOKE, x, y + 1.2, rr(-1.4, 1), rr(-.4, .4), rr(1.6, 3), 0, rr(1.8, 3.6), .5, rr(1.4, 2.6), .035, .03, .028, .42, -1.4, .7); if (R() < .3) p.emit(SPARK, x, y + .5, rr(-1, 1.5), rr(-1, 1), rr(2, 6), 0, rr(.6, 1.8), .035 * this.v.fxs, .02, 9, 3, .5, 1, -1.5, .8); } }
      for (const f of world.fields) { const n = this.n((f.type === 'fog' ? 9 : f.type === 'well' ? 12 : f.type === 'updraft' ? 9 : 0) * st * (f.type === 'fog' ? Math.max(1, f.r / 9) : 1)); for (let i = 0; i < n; i++) { const a = R() * PI * 2, l = Math.sqrt(R()) * f.r;
          if (f.type === 'fog') { const x = f.x + Math.cos(a) * l, g = tr.h(x), y = Math.max(g + .6, f.y + Math.sin(a) * l * .7); p.emit(SMOKE, x, y, rr(-3, 3.5), rr(-.4, .4), rr(-.1, .3), 0, rr(4, 6.5), f.r * .22, f.r * rr(.4, .62), .78, .84, .88, .34, -.02, .4); }
          else if (f.type === 'well') { const q = f.r * rr(.55, 1), t = rr(.7, 1.3); p.emit(SPARK, f.x + Math.cos(a) * q, f.y + Math.sin(a) * q, rr(-.5, .5), (-Math.cos(a) * .9 - Math.sin(a) * .8) * q / t, (-Math.sin(a) * .9 + Math.cos(a) * .8) * q / t, 0, t * .9, .05 * this.v.fxs, .03, 3, 1.6, 7, .9, 0, 0); }
          else { const x = f.x + rr(-1, 1) * f.r * .8; p.emit(SMOKE, x, tr.h(x) + rr(0, 4), rr(-2, 2), 0, rr(9, 16), 0, rr(1.2, 2.2), .4, rr(1, 2), ...this.dust, .22, -5, .4); } } } }
    // tanks: burn, wet, chill, wreck
    A.s += dt; if (A.s > .06) { const st = A.s; A.s = 0; for (const t of world.tanks) { const tv = this.v.tanks.get(t.id); if (!tv) continue; const s = tv.scale, x = tv.x, y = tv.y, S = t.status || {};
        if (t.dead) { const h = tv.heat; for (let i = this.n((3 + h * 11) * st); i-- > 0;) p.emit(SMOKE, x + rr(-1, .6) * s, y + 1.3 * s, rr(-.6, .4), rr(-.3, .3), rr(1.8, 3.4), 0, rr(2.6, 5), .5 * s, rr(1.5, 2.7) * s, .03, .027, .025, .62, -1.7, .6); if (h > .08) for (let i = this.n(16 * h * st); i-- > 0;) p.emit(FLAME, x + rr(-1.4, 1.2) * s, y + rr(.7, 1.5) * s, rr(-.4, 1.4), rr(-.3, .3), rr(1.5, 3.2), 0, rr(.4, .9), .45 * s, rr(.8, 1.3) * s, 1, 1, 1, 1, -2, 1.3, 1.05); }
        else { if (S.burn) { for (let i = this.n(17 * st); i-- > 0;) p.emit(FLAME, x + rr(-2, 1.6) * s, y + rr(.9, 1.9) * s, rr(.2, 1.5), rr(-.3, .3), rr(1.4, 3), 0, rr(.35, .75), .35 * s, rr(.6, 1.05) * s, 1, 1, 1, 1, -2, 1.3, 1); for (let i = this.n(5 * st); i-- > 0;) p.emit(SMOKE, x + rr(-1, 1) * s, y + 2.2 * s, 0, 0, 2.2, 0, rr(1.6, 3), .5 * s, 1.6 * s, .03, .027, .025, .5, -1.4, .7); }
          else if (t.hp < t.maxHp * .35) for (let i = this.n(4.5 * st); i-- > 0;) p.emit(SMOKE, x - 1.2 * s * tv.face, y + 1.7 * s, .3, rr(-.2, .2), 1.6, 0, rr(1.5, 3), .3 * s, 1.3 * s, .07, .065, .06, .5, -1.1, .7);
          if (S.wet) for (let i = this.n(9 * st); i-- > 0;) p.emit(DROP, x + rr(-2.2, 2.2) * s, y + rr(1, 1.9) * s, 1.5 * s, 0, 0, .2, .7, .03 * this.v.fxs, .03, .8, .95, 1, .8, 9, .2);
          if (S.chill) for (let i = this.n(5 * st); i-- > 0;) p.emit(SMOKE, x + rr(-2, 2) * s, y + rr(.4, 1.6) * s, rr(.4, 1.6), rr(-.3, .3), -.3, .3, rr(1.4, 2.6), .4 * s, 1.2 * s, .75, .87, .97, .26, .3, 1); } } }
    // shells: distance-based trails
    for (const o of world.shots) { let q = this.trail.get(o.id); if (!q) { q = { x: o.x, y: o.y, f: 0 }; this.trail.set(o.id, q); } q.f = 0; const L = LOOK[o.look] || LOOK.shell, dx = o.x - q.x, dy = o.y - q.y, d = Math.hypot(dx, dy), step = 1.15 / Math.min(1.4, p.density + .3) * Math.max(1, this.v.fxs * .6), sz = .5 * Math.min(2, Math.max(.6, o.size || 1)) * this.v.fxs * .8; if (d < step) continue; if (d > 60) { q.x = o.x; q.y = o.y; continue; }
      const n = Math.min(14, Math.floor(d / step)); for (let i = 1; i <= n; i++) { const t = i / n, x = q.x + dx * t, y = q.y + dy * t, c = L[2];
        switch (o.look) {
          case 'fire': p.emit(FLAME, x, y, 0, rr(-.6, .6), rr(-.3, .9), 0, rr(.3, .7), sz * .9, sz * 1.5, 1, 1, 1, 1, -1, 1.5, 1.15); if (i % 2) p.emit(SMOKE, x, y, 0, 0, .4, 0, rr(.9, 1.8), sz * .5, sz * 2, .04, .035, .03, .5, -.8, 1); break;
          case 'volt': p.emit(SPARK, x, y, 0, rr(-3, 3), rr(-3, 3), rr(-2, 2), rr(.15, .4), .05 * this.v.fxs, .02, 3, 6, 13, 1.4, 0, 1); p.emit(GLOW, x, y, 0, 0, 0, 0, .25, sz * 1.3, sz * .8, .5, 1, 2.4, 1, 0, 0); break;
          case 'orb': p.emit(GLOW, x, y, 0, 0, 0, 0, .5, sz * 1.5, sz * .6, 1.1, .5, 2.6, 1, 0, 0); break;
          case 'ice': case 'snow': p.emit(SMOKE, x, y, 0, 0, -.2, 0, rr(.6, 1.4), sz * .4, sz * 1.5, .8, .9, 1, .32, .2, 1); if (R() < .5) p.emit(DROP, x, y, 0, rr(-1, 1), rr(-1, 1), 0, .7, .035 * this.v.fxs, .03, 1.5, 1.9, 2.3, .8, 6, .3); break;
          case 'water': case 'oil': p.emit(DROP, x, y, 0, rr(-1, 1), rr(-1, 1), 0, .8, sz * .2, sz * .14, c[0], c[1], c[2], .9, 8, .2); p.emit(DIRT, x, y, 0, 0, 0, 0, .5, sz * .3, sz * .7, c[0], c[1], c[2], .4, 5, .5); break;
          case 'rock': case 'dirt': p.emit(DIRT, x, y, 0, rr(-.5, .5), rr(-.5, .5), 0, rr(.5, 1.1), sz * .3, sz * 1.1, c[0], c[1], c[2], .4, 2, 1); break;
          default: p.emit(SMOKE, x, y, 0, rr(-.2, .2), rr(-.1, .3), 0, rr(.8, 2.1), sz * .28, sz * rr(1, 1.5), .5, .48, .46, .36, -.15, 1); if (i === n) p.emit(GLOW, x, y, 0, 0, 0, 0, .1, sz * 1.5, sz, 3, 1.5, .5, 1, 0, 0); } }
      q.x = o.x; q.y = o.y; }
    for (const [id, q] of this.trail) if (++q.f > 3) this.trail.delete(id);
    // props
    A.g += dt; if (A.g > .12) { A.g = 0; for (const o of world.props) if (o.type === 'tesla' && R() < .35) { const a = R() * PI * 2; this.v.fx.bolt(o.x, o.y + 3.4 * this.v.objScale, o.x + Math.cos(a) * 1.6, o.y + (3.2 + Math.sin(a) * 1.2) * this.v.objScale, .16, .22); } }
    if (this.b.weather === 'rain') { this.lt = (this.lt ?? 4) - dt; if (this.lt < 0) { this.lt = rr(7, 18); this.sf = 1; } }
    this.sf = Math.max(0, (this.sf || 0) - dt * 2.4); U.uSkyFlash.value = this.sf > 0 ? this.sf * (.4 + .6 * Math.abs(Math.sin(this.sf * 23))) * 1.1 : 0;
  }
}
