// Shellwright renderer. Contract: docs/04-TECH-SPEC.md, section "View".
import * as THREE from 'three';
import { U, HELD } from './glsl.js';
import { TANK } from '../sim/world.js';
import { BIOME } from './biomes.js';
import { Textures } from './textures.js';
import { Terrain } from './terrain.js';
import { Scenery } from './scenery.js';
import { Sky } from './sky.js';
import { Water } from './water.js';
import { TankView, styleGeo } from './tanks.js';
import { Particles, Debris, Weather } from './particles.js';
import { Effects } from './effects.js';
import { FX } from './fx.js';
import { Post } from './post.js';

// dpr: densest scene picture; out: densest canvas. The last pass scales one up to the other with its own edge filter, so the browser never stretches our pixels.
const TIERS = {
  low: { dpr: 1.5, out: 2, shadow: 1024, samples: 0, first: 2, levels: 4, parts: 800, density: .5, weather: 240, debris: 60, bloom: .5 },
  medium: { dpr: 2, out: 3, shadow: 1024, samples: 4, first: 2, levels: 5, parts: 1500, density: .8, weather: 420, debris: 100, bloom: .5 },
  high: { dpr: 2, out: 3, shadow: 2048, samples: 4, first: 1, levels: 6, parts: 3200, density: 1.25, weather: 900, debris: 180, bloom: .42 },
};
const coarse = () => !!globalThis.matchMedia?.('(pointer:coarse)').matches; // finger is the main pointer: phones and tablets, not touch laptops
const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, lerp = (a, b, t) => a + (b - a) * t, clamp = (x, a, b) => x < a ? a : x > b ? b : x, D2R = Math.PI / 180, RAD = D2R;

const low = t => 1.8 + 3.4 * Math.abs(Math.sin(t.tilt || 0));   // how far a machine reaches below its middle: more when it leans

export class View {
  constructor(canvas, { quality = 'auto' } = {}) {
    HELD.clear(); this.canvas = canvas; this.auto = quality === 'auto';
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' });
    r.toneMapping = THREE.NoToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.shadowMap.autoUpdate = false; r.info.autoReset = false; r.debug.checkShaderErrors = /[?&]gldebug/.test(globalThis.location?.search || ''); r.setPixelRatio(1);
    this.tier = this.auto ? this._detect() : TIERS[quality] ? quality : 'medium'; this.T = TIERS[this.tier]; this.touch = coarse();
    this.scene = new THREE.Scene(); this.scene.fog = new THREE.FogExp2(0, .001); this.camera = new THREE.PerspectiveCamera(32, 1, 1, 3000); this.scene.add(this.camera);
    this.tex = new Textures(r, this.tier === 'high' ? 4 : 2); this.stage = 0; this.wait = [[], [], []]; U.tNoise.value = this.tex.make('noise', 512); this.post = new Post(r); this.sky = new Sky(r, this.tex); this.scene.add(this.sky.group);
    this.tanks = new Map(); this.objScale = 1; this.fxs = 1.35; this.pxWorld = .1; this.fxe = new Effects(this);
    this.cam = { x: 120, y: 30, d: 90, p: .1, yaw: 0, fov: 32, vx: 0, vy: 0, vd: 0 }; this.goal = { ...this.cam }; this.mode = 'menu'; this.opts = {}; this.user = { z: 1, x: 0 }; this.trauma = 0; this.impact = null; this.modeT = 0; this.snap = true; this.shot = { x: 0, y: 0, dir: 0, has: false };
    this.scale = 1; this._stats = { fps: 60, ms: 0, calls: 0, tris: 0, tier: this.tier, scale: 1 }; this.ad = { n: 0, sum: 0, last: 0, good: 0, bad: 0, target: 16.7, back: 15, probe: 0, floor: 0, base: 0 }; this.lite = false;
    this._v = new THREE.Vector3(); this._q = new THREE.Vector3(); this._out = { x: 0, y: 0 };
    this._lost = e => { e.preventDefault(); this.lost = true; }; this._back = () => { this.lost = false; this.wait = [[], [], []]; this.tex.rebake(); this.warmed = false; if (this.world) { this._finish(); this.terrain.resend(); this.stage = 1; this._essential(); } r.shadowMap.needsUpdate = true; this.ad.last = 0; };
    canvas.addEventListener('webglcontextlost', this._lost); canvas.addEventListener('webglcontextrestored', this._back); this.resize(); this._kick([this.sky.mesh], 0); this.wait[0].push(...this.post.compile());
    for (const [n, z] of [['rock', 512], ['metal', 512], ['water', 256], ['smoke', 1024]]) this.tex.make(n, z);
  }
  _detect() {
    const gl = this.r.getContext(), e = gl.getExtension('WEBGL_debug_renderer_info'), g = (e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER) || '') + '', nav = globalThis.navigator || {}, touch = coarse(), small = Math.min(innerWidth, innerHeight) < 620;
    if (/swiftshader|llvmpipe|software|basic render/i.test(g)) return 'low';
    if (/adreno.*?\b[3-5]\d\d\b|adreno.*?\b6[01]\d\b|mali-[t4]|mali-g[35][12]\b|powervr/i.test(g) || (nav.deviceMemory && nav.deviceMemory <= 3)) return 'low';
    if (touch || small) return 'medium'; if (/intel/i.test(g) && !/arc/i.test(g)) return 'medium';
    return 'high';
  }
  // ---- world
  load(world) {
    this._clear(); this.world = world; this.gc = null; const b = this.b = BIOME[world.biome] || BIOME.salt, T = this.T;
    const q = []; this.terrain = new Terrain(world, b, this.tex, this.tier, q); q.push(() => { this.scenery = new Scenery(world, this.terrain, this.tex, b, this.tier); }); this.sky.load(b); this.sky.setShadow(T.shadow); this.water = new Water(world, b, this.tex);
    this.pt = new Particles(this.tex, T.parts); this.pt.density = T.density; this.clod = new THREE.Color(b.soil); this.debris = new Debris(T.debris, b.soil); this.weather = new Weather(b.weather, b.weather === 'dust' ? T.weather * .5 | 0 : T.weather); this.fx = new FX(this.tex, b.dust); this.fxe.load(b);
    for (const t of world.tanks) this._tank(t, world);
    q.push(() => { this.scene.add(this.terrain.group, this.scenery.group, this.water.mesh, this.pt.mesh, this.debris.mesh, this.weather.mesh, this.fx.group); if (this.stage > 1) this.stage = 1; this._essential(); this._show(false); this._boot(world); this.ad.last = 0; this.ad.n = this.ad.sum = this.ad.sq = 0; this.ad.skip = 20; });
    this.jobs = q;   // the ground is finished over the next few frames, while the last picture stays on the screen
    this.post.grade(b.grade); U.uFog.value.set(b.fog, b.fogH, this.terrain.minH - 4, 80); U.uWind.value = world.wind || 0; this.impact = null; this.shot.has = false; this.snap = true; this.trauma = 0; this._goal(world, 0); this._place(world, 0); this._apply(0);
  }
  _finish() { const q = this.jobs; this.jobs = null; if (q) for (const f of q) f(); }
  _tank(t, world) { const v = new TankView(t, world, this.tex, this.b.dust); this.tanks.set(t.id, v); this.scene.add(v.root); return v; }
  _clear() {
    if (!this.world) return; this._finish(); for (const t of this.tanks.values()) { this.scene.remove(t.root); t.dispose(); } this.tanks.clear();
    for (const o of [this.terrain, this.scenery, this.water, this.pt, this.debris, this.weather, this.fx]) { this.scene.remove(o.group || o.mesh); o.dispose(); } if (this.keep) { for (const m of this.keep) { this.scene.remove(m); m.material.dispose(); } this.keep = null; } this.world = null;
  }
  // Start-up is staged so nothing blocks. Programs link on the driver's threads while we poll:
  // stage 0 waits for the sky and post programs, 1 shows the sky and waits for the world, 2 shows the world while effects link, 3 is done.
  _kick(objs, lv = 1) {
    const r = this.r, P = r.info.programs, n = P.length, old = r.getRenderTarget(); r.setRenderTarget(this.post.rt); for (const o of objs) r.compile(o, this.camera, this.scene);
    // the shadow pass uses its own programs; borrow the meshes to start those too
    r.setRenderTarget(old); const out = P.slice(n); for (const p of out) p.usedTimes++; this.wait[lv].push(...out);   // pinned: later loads reuse them
  }
  _depth(meshes, lv = 1) { const s = this.ds ||= new THREE.Scene(), g = this.sun0 ||= new THREE.DirectionalLight(); g.castShadow = true; s.add(g); const old = meshes.map(m => m.material); meshes.forEach(m => { m.material = m.customDepthMaterial; }); const r = this.r, P = r.info.programs, n = P.length; r.setRenderTarget(this.post.rt); for (const m of meshes) r.compile(m, this.camera, s); r.setRenderTarget(null); meshes.forEach((m, i) => { m.material = old[i]; }); const out = P.slice(n); for (const p of out) p.usedTimes++; this.wait[lv].push(...out); }
  _linked(lv = 1) { return !(this.wait[lv] = this.wait[lv].filter(p => !p.isReady())).length; }
  _boot(world) {
    if (this.stage === 0) { if (!this._linked(0) || !this.tex.ready('noise')) return; this.tex.draw('noise'); this.stage = 1; }
    if (this.stage === 1) { if (!this._linked() || !this.tex.ready()) return; this.tex.draw(); this.stage = 2; this._show(true); this.ad.skip = 30; this.ad.n = this.ad.sum = this.ad.sq = 0; this.r.shadowMap.needsUpdate = true;
      if (!this.warmed) { this._keep(); this._kick([...this.keep, this.fx.group], 2); this.fx.group.visible = false; } }   // effects stay hidden until linked: drawing one early would block the frame
    if (this.stage === 2 && !this.warmed && this._linked(2)) { this.fx.group.visible = true; this._warm(world); this.warmed = true; }
    if (this.stage === 2 && this.warmed) { // other regions' ground, one at a time, so a new fight never waits
      if (!this.tex.ready()) return; this.tex.draw(); const k = [0, 1, 2, 3, 4].find(k => !this.tex.t['ground' + k]); if (k == null) this.stage = 3; else this.tex.make('ground', 512, k, 'ground' + k); }
  }
  get ready() { return this.stage >= 2; }
  _world() { return [this.terrain.group, this.scenery.group, this.water.mesh, this.pt.mesh, this.debris.mesh, this.weather.mesh, this.fx.group, ...[...this.tanks.values()].map(t => t.root)]; }
  _show(v) { for (const o of this._world()) o.visible = v; }
  _essential() { const t = this.tanks.values().next().value; this._kick([this.terrain.mesh, ...(t ? [t.hull] : []), this.scenery.rocks, this.terrain.back, this.water.mesh, this.pt.mesh, this.debris.mesh, this.weather.mesh]); this._depth([this.terrain.mesh, this.scenery.feat]); }
  _keep() { this.keep = ['well', 'updraft', 'fog', 'mirror', 'shield'].map(t => { const m = new THREE.Mesh(this.fx.plane, this.fx.fmat(t)); m.frustumCulled = false; m.visible = false; m.position.set(120, -500, 0); return m; }); }
  // One hidden draw of every effect, so the driver's own pipeline set-up does not land on the first blast.
  _warm() {
    const S = this.fx.sh, vis = []; for (const m of this.keep) { this.scene.add(m); m.visible = true; } this.fx.group.traverse(o => { if (o.isMesh && !o.visible) { vis.push(o); o.visible = true; } }); if (!this.debris.mesh.visible) { vis.push(this.debris.mesh); this.debris.mesh.visible = true; }
    const cnt = {}; for (const k in S) { cnt[k] = S[k].count; if (!S[k].count) { S[k].count = 1; S[k].setMatrixAt(0, new THREE.Matrix4().makeTranslation(0, -500, 0)); } } this.fx.bg.setDrawRange(0, 3);
    this.post.render(this.scene, this.camera, .5); for (const o of vis) o.visible = false; for (const k in S) S[k].count = cnt[k]; for (const m of this.keep) { this.scene.remove(m); m.material.dispose(); } this.keep = null; this.fx.dirtyDots = true;
  }
  // ---- events
  timeScale = 1;   // slows everything but the camera: particles, debris, smoke, water, machines
  shakeScale = 1;   // 0 turns camera shake off entirely
  shake(m) { this.trauma = Math.min(1, this.trauma + m * this.shakeScale); }
  event(e, world) {
    if (!this.terrain) return; if (this.jobs && ['terrain', 'raise', 'explode', 'shake'].includes(e.t)) this._finish(); const f = this.fxe, x = this.fx, tv = id => this.tanks.get(typeof id === 'object' && id ? id.id : id), T = this.terrain;
    switch (e.t) {
      case 'fire': { const t = tv(e.tank); if (t) { t.fire(); f.muzzle(t, e.look); this.shake(.13); } break; }
      case 'explode': f.explode(e, world); this.impact = { x: e.x, y: e.y, t: 0, r: e.r || 4 }; for (const t of this.tanks.values()) { const d = Math.abs(t.x - e.x); if (d < e.r * 2 + 6) t.hit(Math.min(2.2, e.r / Math.max(d, 2))); } break;
      case 'terrain': T.carve(e, world); this.scenery.seat(e.x0 - 30, e.x1 + 30, true); break;
      case 'hit': { const t = tv(e.tank); if (t) { t.hit(Math.min(2.5, .4 + (e.dmg || 10) / 30)); f.sparks(e.x ?? t.x, e.y ?? t.y + 1.5, 12 + Math.min(24, (e.dmg || 0) / 2)); } break; }
      case 'death': { const t = tv(e.tank); if (t && !t.dead) t.die(); const px = e.x ?? t?.x, py = (e.y ?? t?.y) + 1.4; f.later(.12, () => { f.explode({ x: px, y: py, r: 6, kind: 'old' }, world); this.shake(.5); for (let i = 0; i < 14; i++) this.debris.spawn(px, py, .5, (Math.random() - .5) * 18, 7 + Math.random() * 13, (Math.random() - .3) * 9, .2 + Math.random() * .4, 9, i % 3 && t ? t.u.uTeam.value : new THREE.Color('#2a2624')); });   // a beat after the shell's own blast, so both can be seen
         this.impact = { x: px, y: py, t: 0, r: 8 }; break; }
      case 'bounce': if (e.drill) { f.drill(e.x, e.y); break; } f.sparks(e.x, e.y, 9); f.dustRing(e.x, e.y, 1.2, f.dust, .35, 5); break;
      case 'split': this.pt.emit(2, e.x, e.y, .5, 0, 0, 0, .2, 2.4, 3, 8, 5, 2.4, 1, 0, 0); f.sparks(e.x, e.y, 14); for (let i = 0; i < 5; i++) this.pt.emit(0, e.x, e.y, 0, (Math.random() - .5) * 5, (Math.random() - .5) * 5, 0, 1.6, .5, 1.8, .4, .38, .36, .5, -.2, 2); break;
      case 'bolt': x.bolt(e.x0, e.y0, e.x1, e.y1, .5, 1); f.flash((e.x0 + e.x1) / 2, (e.y0 + e.y1) / 2, 2, 14, [.45, .7, 1], 11, .3); f.sparks(e.x1, e.y1, 12, [3, 6, 12]); if (Math.abs(e.y1 - e.y0) > 40) f.sf = .8; this.shake(.12); break;
      case 'beam': x.beam(e.x, e.y); f.flash(e.x, e.y + 3, 2, 16, [1, .7, .35], 22, 1.0); this.shake(.35); T.stain(e.x, e.y, 3.4, 1, 0); f.sparks(e.x, e.y, 30); break;
      case 'ignite': for (let i = 0; i < Math.min(12, e.w / 2 + 2); i++) { const px = e.x + (Math.random() - .5) * e.w, py = T.h(px); for (let j = 0; j < 3; j++) this.pt.emit(6, px, py, Math.random() * 2 - .5, (Math.random() - .5) * 2, 3 + Math.random() * 4, 0, .5 + Math.random() * .5, .8, 2.4, 1, 1, 1, 1, -3, 1.6, 1.3); } f.flash(e.x, T.h(e.x) + 2, 2, e.w * .6 + 3, [1, .5, .18], 9, .6); T.stain(e.x, T.h(e.x), Math.min(e.w * .4, 7), .75, 0); break;
      case 'quench': f.steam(e.x, T.h(e.x), e.w || 5, 20 + (e.w || 5)); break;
      case 'field': case 'prop': { const vol = e.type === 'mirror' || e.type === 'well'; this.pt.emit(2, e.x, e.y + (vol ? 0 : 1.5), 1, 0, 0, 0, .5, 3, 6, vol ? 1.6 : 2.4, vol ? 1.1 : 1.7, vol ? 3 : .8, 1, 0, 0); if (e.t === 'prop') f.dustRing(e.x, e.y, 1.6, f.dust, .4, 8); break; }
      case 'status': { const t = tv(e.tank); if (t && e.kind === 'wet') f.splash(t.x, t.y + 1, 2.4); else if (t && e.kind === 'chill') for (let i = 0; i < 8; i++) this.pt.emit(0, t.x + (Math.random() - .5) * 4, t.y + 1 + Math.random(), 1, (Math.random() - .5) * 2, .6, .4, 1.6, .7, 2, .78, .9, 1, .4, 0, 1.5); break; }
      case 'raise': f.raise(e); if (e.ice) T.ice(e.x, e.w); this.impact = { x: e.x, y: e.y, r: e.w, t: 0 }; break;   // a wall has no blast of its own: frame it, and whoever it lifts
      case 'combo': f.warp(e.x, e.y, .012, 26); break;
      case 'swap': for (const id of [e.a, e.b]) { const t = tv(id), w = world.tanks.find(q => q.id === (typeof id === 'object' ? id.id : id)); for (const p of [t, w]) if (p) { f.flash(p.x, p.y + 2, 2, 8, [.55, .32, 1], 4, .45); this.pt.emit(2, p.x, p.y + 1.6, 1, 0, 0, 0, .28, 2.6, .8, 1.1, .5, 2.6, 1, 0, 0); } if (t && w) { t.x = w.x; t.y = w.y; t.tilt = w.tilt; t.tY = null; t.jump = 0; } } break;
      case 'shake': this.shake(clamp((e.mag ?? .6) * .45, 0, 1)); if (e.w) { f.quake(e.x, e.w); T.both = true; }   // the land rolls to its new shape, falls included
         if ((e.mag ?? 0) > .4) for (const t of this.tanks.values()) f.dustRing(t.x, t.y, 2.4, f.dust, .4, 6); break;
      case 'shield': { const t = tv(e.tank); if (t) x.hitShield(t.id); break; }
      case 'heal': { const t = tv(e.tank); if (t) for (let i = 0; i < 16; i++) this.pt.emit(1, t.x + (Math.random() - .5) * 5, t.y + Math.random() * 1.5, 1 + Math.random(), 0, 2.5 + Math.random() * 2.5, 0, .9 + Math.random() * .6, .05 * this.fxs, .03, 1.4, 4.2, 1.6, 1, -.5, .4); break; }
      case 'splash': f.splash(e.x, e.y); break;
    }
  }
  // ---- camera
  setCamera(mode, opts = {}) {
    const k = mode + (opts.focus ? opts.focus.map(v => Math.round(v / 2)).join() : opts.x != null ? [opts.x, opts.y, opts.dist, opts.pan, opts.rise].join() : mode === 'gun' ? opts.id : mode === 'shot' && opts.all ? 'all' : ''); if (k === this.camKey) { if (mode === 'gun') { this.opts = opts; if (opts.cut) this.snap = true; } return; }
    const was = this.mode, cut = opts.cut || mode !== 'gun' && was !== 'gun' && ((mode === 'cine') !== (was === 'cine') || (mode === 'menu') !== (was === 'menu')); this.held = mode === 'gun' ? opts.id : mode === 'battle' && was === 'gun' ? this.opts.id : null;
    this.camKey = k; this.mode = mode; this.opts = opts; this.modeT = 0; this.hold2 = null; this.user.z = 1; this.user.x = 0; if (mode === 'shot') { this.impact = this.crew = null; this.peak = 0; this.shot.has = false; this.hold = { ...this.goal }; } if (cut) this.snap = true;
  }
  // Screen space the controls cover, in CSS pixels. main.js sets cover() to the live areas; reading it costs layout, so four times a second is enough.
  // The numbers below stand in when there is no answer. Changes are eased: a panel that appears must not jerk the camera.
  cover = null; ins = null;
  _insets(dt) {
    const W = this.cssW, H = this.cssH; if (this.ck !== W * 1e4 + H || (this.cn = (this.cn || 0) - dt) <= 0) { if (this.ck !== W * 1e4 + H) this.ab = 0; this.ck = W * 1e4 + H; this.cn = .25; const c = this.cover?.(); this.cv = c && isFinite(c.top + c.bottom) ? { top: c.top, bottom: Math.max(c.bottom, c.left?.[1] || 0, c.right?.[1] || 0) } : null; }
    const m = this.mode, aim = m === 'battle' || m === 'gun', port = H > W && W <= 760, flat = !port && H <= 520, i = this.ins ||= { t: -1, b: 0 };
    const t = Math.min(this.cv?.top ?? (port ? 86 : flat ? 60 : 84), H * .3), b = m === 'cine' ? port ? 224 + Math.min(.56 * (H * .89 - 220), 340) : Math.max(118, H * .27) : Math.min(this.cv?.bottom ?? (port ? aim ? 200 : 216 : flat ? aim ? 122 : 106 : aim ? 150 : 140), H * .45);
    // the aim panels slide in after the turn starts: count on them from the first frame, at the height they had last time
    if (aim && this.modeT > 1 && this.cv) this.ab = b; const b1 = aim && this.modeT <= 1 ? Math.min(Math.max(b, this.ab || (port ? 200 : flat ? 122 : 150)), H * .45) : b;
    const k = this.snap || i.t < 0 ? 1 : 1 - Math.exp(-dt * 5); i.t += (t - i.t) * k; i.b += (b1 - i.b) * k;
  }
  _free() {
    const W = this.cssW, H = this.cssH, i = this.ins, o = this._fr ||= { L: -1, R: 1, B: -1, T: 1 };
    o.L = -1 + 20 / W; o.R = 1 - 20 / W; o.B = -1 + 2 * (i.b + 8) / H; o.T = 1 - 2 * i.t / H; if (this.mode === 'cine' && W > H * 1.2) { const h = Math.min(.94 * (H <= 520 ? H - 162 : H * .89 - Math.max(H * .26, 190)), 640); o.L = Math.min(-.2, -1 + 2 * (W * .05 + h * .70 + 10) / W); o.R = -o.L; } return o;   // speakers stand at the sides, as in style.css
  }
  // Move the goal as little as needed so that a box in the play plane lies inside the free part of the screen; back off if it does not fit.
  _fit(g, tv, asp, x0, x1, y0, y1) {
    const f = this._free(), k = .95, L = f.L * k, R = f.R * k, B = f.B * k, T = f.T * k; const w = tv * asp, cy = Math.cos(g.yaw), sy = Math.sin(g.yaw), XL = L * w / (cy + L * w * sy), XR = R * w / (cy + R * w * sy);   // k: the lower half of the picture is nearer than the plane; XL, XR: the edges on the plane when the camera looks at it from the side
    g.d = Math.max(g.d, (x1 - x0) / (XR - XL), (y1 - y0) / ((T - B) * tv)); const hh = g.d * tv; g.x = clamp(g.x, x1 - XR * g.d, x0 - XL * g.d); g.y = clamp(g.y, y1 - T * hh, y0 - B * hh);
  }
  zoomBy(f) { this.user.z = clamp(this.user.z / Math.max(f, .01), .3, 1.25); }
  panBy(dx) { this.user.x = clamp(this.user.x + dx * this.pxWorld, -140, 140); }
  _goal(world, dt) {
    const g = this.goal, asp = this.cssW / this.cssH, por = clamp((1.05 - asp) / .5, 0, 1), W = world.W, T = this.terrain; this.modeT += dt; this._insets(dt); g.fov = 32 + por * 13; const tv = Math.tan(g.fov * D2R / 2); g.yaw = 0;
    const wide = w => w / 2 / (tv * asp);
    if (this.mode === 'cine') { const o = this.opts; const t = 9 * (1 - Math.exp(-this.modeT / 9)); g.x = (o.x ?? W / 2) + (o.pan || 0) * t; g.y = (o.y ?? 20) + (o.rise || 0) * t; g.d = (o.dist || 40) * (1 + por * .35); g.p = 4 * RAD; g.yaw = 0; let n = null; for (const a of world.tanks) if (Math.abs(a.x - (o.x ?? W / 2)) < 12 && (!n || Math.abs(a.x - o.x) < Math.abs(n.x - o.x))) n = a; const mz = n && (world.muzzle?.(n) || [n.x, n.y]); if (n) this._fit(g, tv, asp, Math.min(n.x - 5, mz[0] - .8), Math.max(n.x + 5, mz[0] + .8), n.y - .8, Math.max(n.y + 7, mz[1] + .8)); return; }
    if (this.mode === 'menu') { // the machine stands in the part of the title screen that has no text: right on a desktop, left on a phone held sideways, above the list on one held upright
      const a = world.tanks[0], t = this.modeT, x = a ? a.x : W / 2, y = a ? a.y : T.h(x), tall = asp < .8, flat = !tall && this.cssH < 500; g.d = tall ? wide(23) : flat ? wide(50) : Math.max(34, wide(26)); const hh = g.d * tv, hw = hh * asp;
      g.x = x - hw * (tall ? .06 : flat ? -.50 : .42) + Math.sin(t * .07) * (tall ? 1.2 : flat ? 2.5 : 5); g.y = tall ? y + 2 - hh * .28 : flat ? y + 2 + hh * .16 : y + hh * .26; g.y += Math.sin(t * .05) * (tall ? .5 : 1); g.p = (tall ? 6 : 3.2) * RAD; g.yaw = Math.sin(t * .045) * .10 - .06; return; }
    if (this.mode === 'shot' && this.opts.all) { // both sides fire at once: every machine that was alive at the start stays in the picture, and the view opens upward for the shells
      const crew = this.crew ||= world.tanks.filter(t => !t.dead).map(t => t.id); this._field(world, g, tv, asp, por, world.tanks.filter(t => crew.includes(t.id))); const d0 = g.d, X = this.bx, f = this._free();
      let top = 0; for (const s of world.shots) { const q = this.shotPos(s); top = Math.max(top, q.y + (s.vy > 0 && !(s.drill > 0) ? s.vy * s.vy / (40 * (s.def?.g || 1)) : 0) + 4); }
      this.peak = Math.max(top, this.peak + (top - this.peak) * (1 - Math.exp(-dt * 1.2))); if (this.peak > X.d) { g.d = clamp((this.peak - X.c) / ((f.T - f.B) * .95 * tv), d0, d0 * 1.5); this._fit(g, tv, asp, X.a, X.b, X.c, Math.min(this.peak, X.c + g.d * (f.T - f.B) * .95 * tv)); }
      g.d *= Math.max(this.user.z, .6); g.x += this.user.x; return;
    }
    if (this.mode === 'shot') {
      // follow the shell itself: eased ground height and heading, exact shell velocity (g.ux, g.uy) so fast shells do not run ahead
      const S = this.shot; let L0 = null, n = 0, sx = 0, sy = 0, vx = 0, vy = 0, mx = -1e9, mn = 1e9, key = 0; for (const s of world.shots) { const q = this.shotPos(s); n++; sx += q.x; sy += q.y; vx += s.vx; vy += s.vy; mx = Math.max(mx, q.x); mn = Math.min(mn, q.x); L0 ||= s; key = key * 31 + s.id | 0; }
      if (n) { const e = k => 1 - Math.exp(-dt * k); sx /= n; sy /= n; vx /= n; vy /= n; const gr0 = T.h(clamp(sx, 0, W)), sp = mx - mn;
        if (!S.has) { S.has = true; S.own = L0.owner; S.px = null; S.ox = S.oy = 0; S.gr = gr0; S.dir = Math.sign(vx) || 1; S.sp = sp; S.t = 0; S.alt = Math.max(0, sy - gr0); } else if (key !== S.key) { S.ox += S.rx - sx; S.oy += S.ry - sy; }   // a split moves the centre: ease it over
        S.key = key; S.rx = sx; S.ry = sy; S.t += dt; S.ox *= 1 - e(3); S.oy *= 1 - e(3); S.x = clamp(sx + S.ox, -6, W + 6); S.y = Math.max(sy + S.oy, gr0 - 3);   // beyond the map there is nothing to show
        S.gr += (gr0 - S.gr) * e(2.2); S.dir += ((Math.abs(vx) < 1.5 ? 0 : Math.sign(vx)) - S.dir) * e(2.5); S.sp += (sp - S.sp) * e(3); S.alt += (Math.max(0, S.y - S.gr) - S.alt) * e(4);
        const v = Math.max(S.alt * .62 + 24, S.sp / asp * 1.3 + 14); g.d = clamp(Math.max(v / (2 * tv * .72), wide(S.sp + 34)), 44, 60 / (tv * asp) + 60); const hh = g.d * tv, A = S.gr + hh * .30, B = S.y - hh * .16, k = hh * .2, r = Math.sqrt((A - B) * (A - B) + k * k);
        g.x = S.x + S.dir * hh * asp * .12; g.y = (A + B + r) / 2 - k * .3; g.p = (5.5 + por * 6) * RAD; g.yaw = -S.dir * .13;
        // machines near the shell belong in the picture: the closer it flies, the more of each one is held in the free area
        const X = this.bx ||= {}; X.a = S.x - 2; X.b = S.x + 2; X.c = S.y - 2; X.d = S.y + 2; let near = 0; for (const t of world.tanks) { const w = 1 - sm(40, 88, Math.abs(t.x - S.x)); near = Math.max(near, w); this._with(X, t, w, S.x, S.y); }
        // the last second before it comes down: open the view to where it will land and to whoever stands there
        { let px = L0.x, py = L0.y, qy = L0.vy, qx = L0.vx, tl = 0; const ay = -20 * (L0.def?.g || 1), ax = (world.wind || 0) * (L0.def?.wind ?? 1); while (tl < 1.6 && py > T.h(clamp(px, 0, W))) { tl += .05; qx += ax * .05; qy += ay * .05; px += qx * .05; py += qy * .05; }
          const w = L0.drill > 0 || L0.roll > 0 ? 0 : 1 - sm(.5, 1.5, tl); if (w > 0) { px = clamp(px, -6, W + 6); py = Math.max(py, T.low); X.a = Math.min(X.a, lerp(S.x, px - 6, w)); X.b = Math.max(X.b, lerp(S.x, px + 6, w)); X.c = Math.min(X.c, lerp(S.y, py - 3, w)); for (const t of world.tanks) this._with(X, t, w * (1 - sm(44, 60, Math.abs(t.x - px))), S.x, S.y); } }
        // on the way up, already stand back far enough for the top of the arc: no dip in and out again
        if (vy > 0 && near > 0) { const F = this._free(), top = S.y - S.gr + vy * vy / 40; g.d = Math.max(g.d, (top * .9 + 9) * near / ((F.T - F.B) * .95 * tv)); }
        this._fit(g, tv, asp, X.a, X.b, X.c, X.d);
        // the true speed of the target, so the springs follow without lag
        if (S.px != null && dt > 0) { const q = e(14); S.ux += (clamp((g.x - S.px) / dt, -110, 110) - S.ux) * q; S.uy += (clamp((g.y - S.py) / dt, -110, 110) - S.uy) * q; S.ul += (clamp(Math.log(g.d / S.pd) / dt, -1.2, 1.2) - S.ul) * q; } else { S.ul = 0; S.ux = vx; S.uy = vy * .5 * (1 + (B - A) / r); } S.px = g.x; S.py = g.y; S.pd = g.d; g.ux = S.ux; g.uy = S.uy; g.ul = S.ul; const e2 = this.end ||= {}; e2.x = g.x; e2.y = g.y; e2.d = g.d; }
      else if (this.impact) { const i = this.impact, t = (i.t += dt), r = Math.max(i.r, 4), gy = Math.max(i.y, T.h(clamp(i.x, 0, W))); g.d = Math.max(46 + r * 2.2, wide(40 + r * 3)) * (1 - Math.min(t, 3) * .035); g.x = i.x; g.y = gy + g.d * tv * (.24 + .1 * por); g.p = (4.6 + por * 6.5) * RAD; g.yaw = -S.dir * (.08 - Math.min(t, 4) * .02);
        const X = this.bx ||= {}; X.a = i.x - r - 4; X.b = i.x + r + 4; X.c = gy - 3; X.d = gy + r * 1.6 + 5; for (const t of world.tanks) this._with(X, t, 1 - sm(44, 60, Math.abs(t.x - i.x)), i.x, gy); this._fit(g, tv, asp, X.a, X.b, X.c, X.d); }
      else if (S.has) { g.x = this.end.x; g.y = this.end.y; g.d = this.end.d; }   // gone without a blast: stay where it was last seen
      else if (this.hold) { g.x = this.hold.x; g.y = this.hold.y; g.d = this.hold.d; g.p = this.hold.p; }
      g.d *= Math.max(this.user.z, .6); g.x += this.user.x; return;
    }
    if (this.mode === 'gun') { const o = this.opts, a = world.tanks.find(t => t.id === o.id), k = clamp(o.wide || 0, 0, 1);
      if (a) { if (k > 0) this._field(world, g, tv, asp, por); const B = k > 0 ? { ...g } : null; this._gun(a, world, g, tv, asp, por); if (B) { const G = { ...g }; g.d = G.d * Math.pow(Math.max(B.d / G.d, 1), k); const m = B.d > G.d ? (g.d - G.d) / (B.d - G.d) : k; g.x = lerp(G.x, B.x, m); g.y = lerp(G.y, B.y, m); g.p = lerp(G.p, B.p, m); g.yaw = G.yaw * (1 - k); }
        if (!this.snap && !this.hold2) { const far = Math.abs(a.x - this.cam.x); if (far > this.cam.d * tv * asp * 1.15) g.d = Math.max(g.d, Math.min(far * .8 / (tv * asp), 330)); }   // a long way off: pull back first, then go there
        this._fit(g, tv, asp, a.x - 5.6, a.x + 5.6, a.y - low(a), a.y + 7.4); this._sight(a, g); g.d *= this.user.z; g.x += this.user.x; return; } }
    this._field(world, g, tv, asp, por); const up = (g.y - this._y0) / g.d, z = Math.max(this.user.z, Math.min(1, 38 / g.d)); g.d *= z; if (z >= 1) { g.x += this.user.x; g.y = this._y0 + up * g.d; return; }
    // zooming in goes to the player's own machine, looking toward the enemy; a drag moves on from there
    const id = this.me?.(), a = world.tanks.find(t => t.id === id && !t.dead) || world.tanks.find(t => !t.dead && t.team === 0) || world.tanks[0], hh = g.d * tv, hw = hh * asp, k = sm(1, .55, z), f = this._free(); if (!a) return;
    const lim = Math.max(0, lerp(f.R * .95 - 5.6 / hw, .42, k)); g.x = clamp(clamp(g.x, a.x - lim * hw, a.x + lim * hw) + this.user.x, -10, W + 10); const near = 1 - sm(.8, 1.5, Math.abs(a.x - g.x) / hw), gy = lerp(this._y0, lerp(T.h(clamp(g.x, 0, W)), a.y, near), k); g.y = gy + up * g.d;
    if (near > 0) { const lo = a.y + 9 - f.T * .95 * hh, hi = a.y - 1 - f.B * .95 * hh; g.y = lerp(g.y, lo > hi ? hi : clamp(g.y, lo, hi), near); }
  }
  // Grow a box toward a machine by weight w, so it enters the framing gradually.
  _with(X, t, w, x, y) { if (w <= 0) return; X.a = Math.min(X.a, lerp(x, t.x - 5.6, w)); X.b = Math.max(X.b, lerp(x, t.x + 5.6, w)); X.c = Math.min(X.c, lerp(y, t.y - low(t), w)); X.d = Math.max(X.d, lerp(y, t.y + 7.6, w)); }
  // Smallest pitch from which the machine is seen over the land; past 45 degrees come closer instead.
  _sight(a, g) {
    let wide = 1; const T = this.terrain, N = 24, W = this.world.W, blocked = (x, y, d, yaw, p) => { const cp = Math.cos(p), cx = x + Math.sin(yaw) * d * cp, cz = Math.cos(yaw) * d * cp, cy = Math.max(y + Math.sin(p) * d, T.groundAt(cx, Math.min(cz, 200)) + 3);
      for (let k = -wide; k <= wide; k++) { const ax = a.x + k * 2.6, ay = a.y + 1.3; for (let i = 1; i <= N; i++) { const f = i / N * .96, z = 2.4 + (cz - 2.4) * f; if (T.groundAt(clamp(ax + (cx - ax) * f, -90, W + 90), z) + .35 * Math.min(1, z / 8) > ay + (cy - ay) * f) return true; } } return false; };
    const solve = (o, p) => { while (p < .8 && blocked(o.x, o.y, o.d, o.yaw, p)) p += .025; return p; };
    const d0 = g.d, p0 = g.p; let p = solve(g, g.p); if (p >= .42) { wide = 0; p = solve(g, g.p); }   // a track end is dug in: the middle will do
    for (let i = 0; i < 4 && p >= .8; i++) { g.d *= .8; p = solve(g, g.p); } if (p >= .8) { g.d = d0; p = Math.max(p0, .5); } g.p = p;   // buried: no angle helps, just look down on the spot
    const c = this.cam; if (!this.snap && Math.abs(c.x - a.x) < c.d * .6) { const q = solve(c, Math.min(c.p, g.p)); if (q < .8) g.p = Math.max(g.p, q); }   // and from where the camera is now, on its way in
  }
  // Close three-quarter framing of one machine, looking past it toward the enemy.
  _gun(a, world, g, tv, asp, por) {
    const T = this.terrain, W = world.W; let ex = 0, en = 0; for (const t of world.tanks) if (t.team !== a.team && !t.dead) { ex += t.x; en++; } const dir = en ? (ex / en >= a.x ? 1 : -1) : this.tanks.get(a.id)?.face || 1, w = (24 - por * 8) * (a.dead ? 1.75 : 1.35); g.d = w / 2 / (tv * asp); const hh = g.d * tv;
    // turn as far as the land allows: a hill between camera and gun straightens the view, then lifts it
    if (!this.gc || this.gc.id !== a.id || (this.gn = (this.gn | 0) + 1) % 20 === 0 || this.modeT === 0) { let best = null; for (const yw of [.44, .30, .16, 0]) { let need = -1; for (let i = 1; i <= 8; i++) { const r = g.d * i / 8, x = a.x - dir * Math.sin(yw) * r, z = Math.cos(yw) * r; need = Math.max(need, (T.groundAt(clamp(x, -60, W + 60), z) + .5 - a.y) / r); } const p = clamp(Math.atan(need) + .02, 3.4 * RAD, 17 * RAD), c = p + (.44 - yw) * .22; if (!best || c < best.c) best = { c, yw, p, id: a.id }; } this.gc = best; }
    g.x = a.x + dir * w * (.20 - por * .07); g.y = a.y + hh * (.44 - por * .32); g.p = this.gc.p - .02 + por * .08; g.yaw = -dir * this.gc.yw;
  }
  _field(world, g, tv, asp, por, crew) {
    const T = this.terrain, W = world.W;
    const f = crew ? crew.map(t => t.x) : this.mode === 'battle' && this.opts.focus?.length ? (this.fo?.f === this.opts.focus ? this.fo : this.fo = { f: this.opts.focus, t: this.opts.focus.map(x => world.tanks.find(t => Math.abs(t.x - x) < 1.5)?.id) }).t.map((id, i) => world.tanks.find(t => t.id === id)?.x ?? this.opts.focus[i]) : world.tanks.filter(t => !t.dead).map(t => t.x); let a = Infinity, b = -Infinity, y0 = Infinity, y1 = -Infinity; for (const x of f) { a = Math.min(a, x); b = Math.max(b, x); const y = T.h(x), t = world.tanks.find(t => Math.abs(t.x - x) < .5); y0 = Math.min(y0, t ? y - low(t) + 1.8 : y); y1 = Math.max(y1, crew && t ? t.y : y); } if (a > b) { a = b = W / 2; y0 = y1 = T.h(a); }
    g.d = Math.max((b - a + 12.4 - por * 2.4) / 2 / (tv * asp), 52); g.p = (5.6 + por * 11.4) * RAD; g.x = (a + b) / 2; this._y0 = y0; this._y1 = y1; g.y = y0 + (.30 - por * .26) * g.d * tv; g.yaw = 0; const X = this.bx ||= {}; X.a = a - 6 + por * 1.6; X.b = b + 6 - por * 1.6; X.c = y0 - 1.8; X.d = y1 + 10; this._fit(g, tv, asp, X.a, X.b, X.c, X.d);
  }
  _place(world, dt) {
    const c = this.cam, g = this.goal, m = this.mode; if (this.snap) { Object.assign(c, g); this.snap = false; c.vx = c.vy = c.vd = c.vp = c.va = c.vf = 0; c.l = Math.log(c.d); return; }
    if (!(dt > 0)) return; const h = Math.min(dt, .05), fly = m === 'shot' && !this.opts.all && world.shots.length > 0;
    // critically damped springs in the frame of the target (u = its velocity): no velocity jumps, no lag; distance moves in log space so zooms feel even
    this.kw = lerp(this.kw ?? 5, m === 'shot' ? (fly ? 5.5 : 4) : m === 'cine' || m === 'menu' ? 8 : m === 'gun' ? 3.6 * (this.opts.speed || 1) : 4.6, 1 - Math.exp(-h * 6));
    const sp = (k, v, t, u = 0, w = this.kw) => { const x = c[k] - (t - u * h), q = c[v] - u, tmp = (q + w * x) * h, e = Math.exp(-w * h); c[v] = (q - w * tmp) * e + u; c[k] = t + (x + tmp) * e; };
    sp('x', 'vx', g.x, fly ? g.ux : 0); sp('y', 'vy', g.y, fly ? g.uy : 0); c.l ??= Math.log(c.d); sp('l', 'vd', Math.log(g.d), fly ? g.ul : 0); c.d = Math.exp(c.l); sp('p', 'vp', g.p, 0, 3); sp('yaw', 'va', g.yaw, 0, 2.6); sp('fov', 'vf', g.fov, 0, 3);
    const S = this.shot, own = fly && S.has ? S.own?.id ?? S.own : null, who = own ?? (m === 'gun' || m !== 'shot' && this.modeT < 2.5 ? this.held : null); if (who !== this.hw) { this.hw = who; if (own != null) this.hold2 = null; }
    if (who != null) { // zooming must not push the machine off the edge on the way: once in view it is held in the free area, starting from where it was seen first
      const a = world.tanks.find(t => t.id === who); if (a) { const f = this._free(), hh = c.d * Math.tan(c.fov * D2R / 2), hw = hh * this.cssW / this.cssH, X = a.x - c.x, cy = Math.cos(c.yaw), sy = Math.sin(c.yaw), kx = hw / c.d, near = Math.max(.4, 1 - X * sy / c.d), x = X * cy / near / hw, y = (a.y - c.y) / near / hh; let q = this.hold2; if (!q && Math.abs(x) < 1 && Math.abs(y) < 1) q = this.hold2 = { x: Math.abs(x), lo: y, hi: y };
        if (q) { const e = 1 - Math.exp(-h * 5), lx = Math.max(.1, Math.min(f.R, -f.L) - 5.6 / near / hw) + (own != null ? 2 * (Math.max(0, Math.abs(S.x - a.x) - 36) / 24) ** 2 : 0), lo = f.B * .95 + low(a) / near / hh, hi = Math.max(lo + .02, f.T * .95 - 7.4 / near / hh); q.x = Math.max(lx, q.x + (lx - q.x) * e); q.lo = Math.min(lo, q.lo + (lo - q.lo) * e); q.hi = Math.max(hi, q.hi + (hi - q.hi) * e); const n = clamp(x, -q.x, q.x); if (n !== x) { const to = a.x - n * hw / (cy + n * kx * sy); if (own != null) c.vx += clamp((to - c.x) / h, -60, 60) * .5; c.x = to; } c.y += (y - clamp(y, q.lo, q.hi)) * near * hh; } } }
    if (fly) { // the shell always stays in the free part of the screen
      const f = this._free(), hh = c.d * Math.tan(c.fov * D2R / 2), hw = hh * this.cssW / this.cssH, k = Math.min(1, S.t * 2.2), y = (S.y - c.y) / hh, x = (S.x - c.x) / hw, dy = y - clamp(y, f.B + .05, f.T - .06), dx = x - clamp(x, -.80, .80); c.y += dy * hh * k; c.x += dx * hw * k; }
  }
  // Where a shell is drawn: the sim runs in 60 Hz steps, world.alpha says how far we are into the next one.
  shotPos(o) { const q = this._sp ||= { x: 0, y: 0, a: 0 }, k = (this.world?.alpha || 0) / 60, dr = o.drill > 0 && o.da != null, vx = dr ? Math.cos(o.da) * 26 : o.vx, vy = dr ? Math.sin(o.da) * 26 : o.vy; q.x = o.x + vx * k; q.y = o.y + vy * k; q.a = Math.atan2(vy, vx); return q; }
  _apply(dt) {
    const c = this.cam, cam = this.camera, asp = this.cssW / this.cssH; cam.fov = c.fov; cam.aspect = asp; cam.near = Math.max(1, c.d * .06); cam.updateProjectionMatrix(); const cp = Math.cos(c.p), px = c.x + Math.sin(c.yaw) * c.d * cp, pz = Math.cos(c.yaw) * c.d * cp; let py = c.y + Math.sin(c.p) * c.d; const gy = this.terrain ? this.terrain.groundAt(px, Math.min(pz, 200)) + 3 : -1e9; py = Math.max(py, gy);
    cam.position.set(px, py, pz); cam.up.set(0, 1, 0); cam.lookAt(c.x, c.y, 0); cam.updateMatrixWorld(); this._base = this._base || new THREE.Matrix4(); this._base.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    this.trauma = Math.max(0, this.trauma - dt * 1.25); const k = this.trauma * this.trauma, t = (this.clock = (this.clock || 0) + dt) * 31; if (k > .0004) { const n = (a, b) => Math.sin(t * a + b) * .6 + Math.sin(t * a * 1.73 + b * 2.1) * .4; cam.position.x += n(1, 1) * k * c.d * .010; cam.position.y += n(1.2, 4) * k * c.d * .010; cam.rotation.z += n(.8, 7) * k * .012; cam.rotation.x += n(1.1, 9) * k * .006; cam.updateMatrixWorld(); }
    this.pxWorld = 2 * c.d * Math.tan(c.fov * D2R / 2) / this.cssH; this.objScale = TANK;   // one size in the world at every zoom: the same machine the rules fire from and hit
  }
  toScreen(x, y) { const e = this._base?.elements; if (!e) return { x: 0, y: 0 }; const w = e[3] * x + e[7] * y + e[15]; return { x: ((e[0] * x + e[4] * y + e[12]) / w * .5 + .5) * this.cssW, y: (.5 - (e[1] * x + e[5] * y + e[13]) / w * .5) * this.cssH }; }
  setAim(points, color, opts) { this.fx?.setLine('aim', points, color, opts); }
  setGhost(points) { this.fx?.setLine('ghost', points); }
  // ---- frame
  frame(world, dt) {
    if (this.lost || !this.world) return; if (world !== this.world) this.load(world); const t0 = performance.now(); if (this.jobs) { do this.jobs.shift()(); while (this.jobs.length && performance.now() - t0 < 6); if (!this.jobs.length) this.jobs = null; return; } if (this.stage < 3) this._boot(world); if (this.stage === 0) return; if (this.stage > 1) this._adapt(t0); if (this.cssW !== this.canvas.clientWidth || this.cssH !== this.canvas.clientHeight) this.resize();
    dt = clamp(dt || 0, 0, .1); const sdt = dt * (this.timeScale ?? 1); U.uTime.value += sdt; U.uWind.value += ((world.wind || 0) - U.uWind.value) * Math.min(1, dt * 2); const T = this.terrain;
    this._goal(world, dt); this._place(world, dt); this._apply(dt); dt = sdt; const moved = T.update(world, dt); if (T.grew) this.scenery.seat(-1e9, 1e9); this.water.update(world, dt, T.low); let sig = this.cam.x + this.cam.y * 3 + this.cam.d * 7 + U.uWind.value;
    const st = T.u.uSit.value; let j = 0; for (const v of this.tanks.values()) if (v.sit > .01 && !v.fly && j < 6) st[j++].set(v.x, v.y, Math.tan(v.tilt), v.sit); for (; j < 6; j++) st[j].w = 0;
    const tk = T.u.uTank.value; let i = 0; for (const t of world.tanks) { let v = this.tanks.get(t.id); if (!v) v = this._tank(t, world); if (t.dead && !v.dead) v.die(true); v.update(t, dt, world.wind || 0, T); sig += v.x * 3.1 + v.y * 5.3 + v.el * 9 + v.yaw + v.tilt * 7 + v.kick + v.scale + (v.fly && !v.fly.still ? t0 : 0); if (i < 6) tk[i++].set(v.x, v.y, 2.75 * v.scale, .62); } for (const v of this.tanks.values()) if (v.tx != null && i < 6) tk[i++].set(v.tx, v.ty, 1.5 * v.scale, .5); for (; i < 6; i++) tk[i].w = 0;
    this.fxe.update(world, dt); this.fx.update(world, dt, this); this.debris.update(dt, T); this.pt.flush();
    const c = this.cam, tv = Math.tan(c.fov * D2R / 2), hh = c.d * tv, hw = hh * this.camera.aspect; this.weather.update(c.x, c.y, c.d * .28, Math.max(hh, hw * .62) * .85); this.sky.u.uCamX.value = c.x; U.uFog.value.w = c.d * 1.02;
    const R = clamp(Math.max(hw, hh * .8) * 1.12, 42, 125); this.sky.aim(c.x, c.y - hh * .35, R); if (moved || world.shots.length || Math.abs(sig - (this.sig || 0)) > 1e-3 || (this.tk = (this.tk | 0) + 1) % 4 === 0) this.r.shadowMap.needsUpdate = true; this.sig = sig;
    const sh = this.post.fu.uShock.value; for (let k = 0; k < 2; k++) { const s = this.fxe.shock[k]; if (s.a > 0) { s.t += dt; const p = this.toScreen(s.x, s.y); sh[k].set(p.x / this.cssW, 1 - p.y / this.cssH, s.t * s.v / (2 * hh), s.a * Math.max(0, 1 - s.t / .7)); if (s.t > .7) s.a = 0; } else sh[k].w = 0; }
    this.post.fu.uT.value = (U.uTime.value * 7.13) % 1; this.r.info.reset(); if (this.stage < 2) this._show(false); this.post.render(this.scene, this.camera, this.T.bloom); const ms = performance.now() - t0; this._stats.ms += (ms - this._stats.ms) * .08; const n = this.r.info.render; this._stats.calls = n.calls; this._stats.tris = n.triangles;
  }
  // Adaptive resolution with hysteresis; a steady 33 ms that ignores resolution is an OS cap, not load.
  _adapt(now) {
    const a = this.ad, last = a.last; a.last = now; if (!last) return; const d = now - last; if (d > 250) return; this._stats.fps += (1000 / Math.max(d, 1) - this._stats.fps) * .05; if (a.skip > 0) { a.skip--; return; }
    a.sum += d; a.sq = (a.sq || 0) + d * d; if (d > (a.t1 || 0)) { a.t2 = a.t1 || 0; a.t1 = d; } else if (d > (a.t2 || 0)) a.t2 = d; if (++a.n < 24 && (a.sum < 450 || a.n < 10)) return;
    // the two longest frames do not count: one hitch is not a slow scene
    const n = a.n - 2, sum = a.sum - a.t1 - a.t2, sq = a.sq - a.t1 * a.t1 - a.t2 * a.t2, m = sum / n, sd = Math.sqrt(Math.max(0, sq / n - m * m)); a.n = a.sum = a.sq = a.t1 = a.t2 = 0; if (!this.adaptive) return;
    a.lo = Math.min(a.lo || 18.4, m); if (a.target < 20) a.target = Math.max(16.7, a.lo);   // screens that tick at 56 Hz must not read as overload
    if (m > a.target * 1.13) { a.good = 0; if (a.probe) { a.back = Math.min(150, a.back * 2); a.probe = 0; }
      if (m > 31 && m < 35.5 && sd < 3.5) { if (!a.capT) { a.capT = m; a.capS = this.scale; a.capN = 0; } else if (Math.abs(m - a.capT) < 1.2 && ++a.capN >= 2) { a.target = 33.4; this._scale(a.capS); a.capT = 0; return; } } else a.capT = 0;
      const lo = this.touch ? .6 : .75; if (this.scale > lo + .01) this._scale(Math.max(lo, this.scale * clamp(Math.sqrt(a.target / m), .72, .9)));   // very late frames take a bigger step
      else if (!this.lite && ++a.bad >= 4) { a.bad = 0; this.lite = true; this.pt.density = this.T.density * .55; this.resize(); }
    } else { a.bad = 0; if (a.target > 20 && m < 25) a.target = Math.max(16.7, a.lo); if (a.probe) { if (++a.good > 5) { a.probe = 0; a.good = 0; } } else if (this.scale < 1 && m < a.target * 1.06 && ++a.good >= a.back) { a.good = 0; a.probe = 1; this._scale(Math.min(1, this.scale * 1.12)); } }
  }
  get adaptive() { return this._ad !== false; } set adaptive(v) { this._ad = v; if (!v) this._scale(1); }
  _scale(s) { this.scale = s; this.resize(); this.ad.skip = 8; }
  resize() {
    const c = this.canvas, w = this.cssW = c.clientWidth || innerWidth, h = this.cssH = c.clientHeight || innerHeight; this.small = Math.min(w, h) < 500; const dev = globalThis.devicePixelRatio || 1, dpr = Math.min(dev, this.touch ? Math.min(this.T.dpr, 1.75) : this.tier !== 'medium' ? this.T.dpr : 1.5); this.dpr = Math.min(dev, this.scale < .85 ? Math.min(2, this.T.out) : this.T.out); const W = Math.round(w * this.dpr), H = Math.round(h * this.dpr), k = this.scale * dpr / this.dpr; if (c.width !== W || c.height !== H) this.r.setSize(W, H, false);
    this.post.size(Math.max(2, Math.round(W * k)), Math.max(2, Math.round(H * k)), W, H, this.lite ? 0 : this.tier === 'medium' ? 2 : this.T.samples, this.T.first, this.T.levels); if (this.fx) this.fx.dirtyDots = true;
  }
  setQuality(q) {
    this.auto = q === 'auto'; const n = this.auto ? this._detect() : TIERS[q] ? q : 'medium'; if (n === this.tier) return; this.tier = n; this.T = TIERS[n]; this.lite = false; this.scale = 1; const w = this.world, old = this.terrain; this.resize();
    if (w) { const keep = { F: old.F, S: old.S, R: old.R, O: old.O }, cam = { ...this.cam }, aim = this.fx.aim, ghost = this.fx.ghost; this.load(w); this._finish(); for (const k in keep) this.terrain[k].set(keep[k]); this.terrain._region(0, 639, 0, 127); this.scenery.seat(-1e9, 1e9); Object.assign(this.cam, cam); this.snap = false; this.fx.aim = aim; this.fx.ghost = ghost; }
  }
  get stats() { const s = this._stats; return { fps: Math.round(s.fps), ms: +s.ms.toFixed(2), calls: s.calls, tris: s.tris, tier: this.tier, scale: +this.scale.toFixed(2) }; }
  dispose() { this._clear(); this.canvas.removeEventListener('webglcontextlost', this._lost); this.canvas.removeEventListener('webglcontextrestored', this._back); this.post.dispose(); this.sky.dispose(); this.tex.dispose(); this.r.dispose(); }
}
export { styleGeo };
