// Everything you hear is synthesised here: guns, ground, weather and a generative score.
// Buses: sfx -> comp, music -> comp, ambience -> comp; comp -> limiter -> out. A shared convolver gives the open-air tail.
const MAXV = 24, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), rnd = (a = 1, b = 0) => b + Math.random() * (a - b), hz = (m) => 440 * 2 ** ((m - 69) / 12);
const BIO = { salt: { root: 50, wind: 420, q: 0.7, g: 0.05, gust: 0.09 }, rust: { root: 48, wind: 300, q: 1.6, g: 0.055, gust: 0.06 }, rime: { root: 52, wind: 760, q: 3.2, g: 0.034, gust: 0.12 }, drown: { root: 45, wind: 520, q: 0.5, g: 0.06, gust: 0.16, rain: 1 }, caul: { root: 43, wind: 150, q: 0.9, g: 0.09, gust: 0.05, rumble: 1 } };
// Chords are semitones over the region's root. Open fifths and added seconds; the third is often left out.
const MOOD = {
  menu: { bpm: 56, bar: 6, ch: [[0, 7, 14, 17], [-4, 3, 10, 15], [-7, 5, 12, 14], [-2, 5, 14, 17]], pad: 0.05, bell: 0.4, low: 0, drum: 0, cut: 900 },
  battle: { bpm: 74, bar: 4, ch: [[0, 7, 14], [0, 8, 15], [-5, 7, 12], [-2, 5, 14]], pad: 0.032, bell: 0.2, low: 0.6, drum: 0.5, cut: 700 },
  tense: { bpm: 88, bar: 4, ch: [[0, 7, 13], [0, 6, 15], [-4, 8, 15], [-1, 6, 14]], pad: 0.036, bell: 0.16, low: 1, drum: 0.95, cut: 1000 },
  story: { bpm: 50, bar: 6, ch: [[0, 7, 15, 19], [-4, 3, 12, 19], [-9, 3, 10, 15], [-2, 5, 10, 17]], pad: 0.042, bell: 0.55, low: 0, drum: 0, cut: 800 },
};
const TUNE = [[0, 0], [1.5, 7], [2.5, 5], [4, 2], [6, 3], [7.5, 2], [9, -2]]; // the "tide" motif: up a fifth, then it ebbs

function rawNoise(s, rate, brown) { const n = (rate * s) | 0, d = new Float32Array(n); let l = 0; for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; if (brown) { l = (l + 0.02 * w) / 1.02; d[i] = l * 3.5; } else d[i] = w; } if (brown) for (let i = 0; i < 2000; i++) { const k = i / 2000; d[i] = d[i] * k + d[n - 2000 + i] * (1 - k); } return d; }
function rawIR(s, rate, ch) { // open basin: a few hard early returns, then a darkening wash
  const n = (rate * s) | 0, d = new Float32Array(n); let l = 0; for (let i = 0; i < n; i++) { const t = i / n, k = 0.62 * (1 - t) ** 1.5 + 0.03; l += ((Math.random() * 2 - 1) - l) * k; d[i] = l * (1 - t) ** 3.2 * Math.min(1, i / 400); } for (const [t, a] of [[0.043, 0.5], [0.091, 0.38], [0.17, 0.3], [0.31, 0.2]]) { const p = ((t + ch * 0.006) * rate) | 0; for (let i = 0; i < 240; i++) d[p + i] += (Math.random() * 2 - 1) * a * (1 - i / 240); } return d;
}

export class AudioEngine {
  constructor({ context } = {}) { this.vol = { sfx: 0.8, music: 0.5 }; this.voices = []; this.want = { mood: 'off', biome: 'salt' }; this.last = {}; if (context) this.build(context); }
  safe(fn) { try { return fn(); } catch { return undefined; } }

  // ---- lifecycle
  unlock() {
    this.safe(() => {
      if (!this.ctx) { const A = globalThis.AudioContext || globalThis.webkitAudioContext; if (!A) return; if (globalThis.navigator?.audioSession) this.safe(() => { navigator.audioSession.type = 'playback'; }); this.build(new A({ latencyHint: 'interactive' })); }
      if (!this.held && this.ctx.state !== 'running' && this.ctx.state !== 'closed') this.ctx.resume?.()?.catch?.(() => {});
    });
  }
  suspend() { this.held = true; this.safe(() => { this.motor(false); this.ctx?.suspend?.()?.catch?.(() => {}); }); }
  resume() { this.held = false; this.safe(() => { if (this.ctx && this.ctx.state !== 'running') this.ctx.resume?.()?.catch?.(() => {}); }); }
  build(c) {
    this.ctx = c; const g = (v, to) => { const n = c.createGain(); n.gain.value = v; n.connect(to); return n; };
    const lim = c.createDynamicsCompressor(); lim.threshold.value = -3; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = 0.001; lim.release.value = 0.09;
    this.out = g(0.82, c.destination); const clip = c.createWaveShaper(), cv = new Float32Array(1025); for (let i = 0; i < 1025; i++) { const x = (i / 512 - 1) * 1.6; cv[i] = Math.tanh(x * 0.9) * 0.98; } clip.curve = cv; const pre = g(0.625, clip); lim.connect(pre); clip.connect(this.out);
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -15; comp.knee.value = 10; comp.ratio.value = 3.5; comp.attack.value = 0.004; comp.release.value = 0.22; comp.connect(g(1.55, lim));
    this.sfx = g(this.vol.sfx, comp); this.mus = g(this.vol.music, g(0.72, comp)); this.amb = g(this.vol.sfx, comp); this.duck = g(1, this.mus);
    this.noise = this.makeNoise(2.5); this.brown = this.makeNoise(3, 1); const rv = c.createConvolver(); rv.normalize = true; rv.buffer = this.makeIR(2.6); this.rev = g(0.9, rv); rv.connect(this.sfx); const r2 = c.createConvolver(); r2.buffer = rv.buffer; this.mrev = g(0.7, r2); r2.connect(this.duck);
    c.addEventListener?.('statechange', () => { if (c.state === 'interrupted') this.cut = true; else if (c.state === 'running') this.cut = false; });
    this.music(this.want.mood, this.want.biome);
  }
  // The long buffers are sums over hundreds of thousands of samples, so they are computed ahead at 48 kHz, a slice at a time, while the title is up.
  prepare() { if (this.ctx || this.raw) return; this.raw = {}; const jobs = [() => rawNoise(2.5, 48000), () => rawNoise(3, 48000, 1), () => rawIR(2.6, 48000, 0), () => rawIR(2.6, 48000, 1)], keys = ['n', 'b', 'l', 'r'], next = () => { const k = keys.shift(); if (!k || this.ctx) return; this.raw[k] = jobs[3 - keys.length](); setTimeout(next, 60); }; next(); }
  fill(b, ch, raw, make) { const d = b.getChannelData(ch); d.set(raw && raw.length >= d.length ? raw.subarray(0, d.length) : make()); }
  makeNoise(s, brown) { const c = this.ctx, b = c.createBuffer(1, (c.sampleRate * s) | 0, c.sampleRate); this.fill(b, 0, this.raw?.[brown ? 'b' : 'n'], () => rawNoise(s, c.sampleRate, brown)); return b; }
  makeIR(s) { const c = this.ctx, b = c.createBuffer(2, (c.sampleRate * s) | 0, c.sampleRate); for (let ch = 0; ch < 2; ch++) this.fill(b, ch, this.raw?.[ch ? 'r' : 'l'], () => rawIR(s, c.sampleRate, ch)); return b; }
  setVolume({ sfx, music } = {}) { if (sfx != null) this.vol.sfx = clamp(+sfx || 0, 0, 1); if (music != null) this.vol.music = clamp(+music || 0, 0, 1); this.safe(() => { if (!this.ctx) return; const t = this.ctx.currentTime; this.sfx.gain.setTargetAtTime(this.vol.sfx, t, 0.03); this.amb.gain.setTargetAtTime(this.vol.sfx, t, 0.03); this.mus.gain.setTargetAtTime(this.vol.music, t, 0.05); }); }

  // ---- voice helper: one node group, one pan, one life
  voice(dur, { x, pan, wet = 0.25, gain = 1, pri = 1, bus, delay = 0 } = {}) {
    const c = this.ctx, t = c.currentTime + delay; this.voices = this.voices.filter((v) => v.end > c.currentTime);
    if (this.voices.length >= MAXV) { let w = null; for (const v of this.voices) if (v.pri <= pri && (!w || v.pri < w.pri || (v.pri === w.pri && v.end < w.end))) w = v; if (!w) return null; w.kill(); }
    const g = c.createGain(); g.gain.value = gain; let tail = g; if (c.createStereoPanner) { tail = c.createStereoPanner(); tail.pan.value = clamp(pan ?? (x == null ? 0 : (x / 240 - 0.5) * 1.5), -0.85, 0.85); g.connect(tail); } tail.connect(bus || this.sfx);
    let s = null; if (wet > 0) { s = c.createGain(); s.gain.value = wet; tail.connect(s); s.connect(this.rev); }
    const src = [], v = { t, g, src, pri, end: t + dur + 0.1, kill: () => { v.end = 0; try { g.gain.cancelScheduledValues(c.currentTime); g.gain.setTargetAtTime(0, c.currentTime, 0.012); for (const q of src) q.stop(c.currentTime + 0.06); } catch { /* already stopped */ } } };
    v.osc = (type, f0, f1, d, a, at = 0.002, off = 0, to = g) => { const o = c.createOscillator(), e = c.createGain(), T = t + off; o.type = type; o.frequency.setValueAtTime(f0, T); if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), T + d); this.env(e.gain, T, at, a, d); o.connect(e); e.connect(to); o.start(T); o.stop(T + d + 0.05); src.push(o); return o; };
    v.nz = (type, f0, f1, d, a, { q = 0.7, at = 0.002, off = 0, buf = this.noise, rate = 1, to = g, fd } = {}) => { const o = c.createBufferSource(), f = c.createBiquadFilter(), e = c.createGain(), T = t + off; o.buffer = buf; o.loop = true; o.playbackRate.value = rate; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, T); if (f1 && f1 !== f0) f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), T + (fd || d)); this.env(e.gain, T, at, a, d); o.connect(f); f.connect(e); e.connect(to); o.start(T, Math.random() * (buf.duration - 0.1)); o.stop(T + d + 0.05); src.push(o); return f; };
    this.voices.push(v); const last = () => { try { tail.disconnect(); s?.disconnect(); } catch { /* gone */ } }; queueMicrotask(() => { let l = null; for (const o of src) l = o; if (src.length) { const z = c.createConstantSource?.(); if (z) { z.offset.value = 0; z.connect(g); z.start(t); z.stop(v.end); z.onended = last; } else if (l) l.onended = last; } }); return v;
  }
  env(p, T, at, a, d) { p.setValueAtTime(0.0001, T); p.linearRampToValueAtTime(a, T + at); p.exponentialRampToValueAtTime(0.0001, T + Math.max(at + 0.01, d)); }
  gate(k, ms) { const n = this.ctx.currentTime * 1000; if (n - (this.last[k] ?? -1e9) < ms) return false; this.last[k] = n; return true; }
  dip(amt, t = 1.2) { const g = this.duck.gain, n = this.ctx.currentTime; g.cancelScheduledValues(n); g.setTargetAtTime(1 - amt, n, 0.02); g.setTargetAtTime(1, n + 0.25, t / 3); }

  // ---- the guns
  shot(x, look = 'shell', k = 1) {
    if (look === 'dart') k *= 0.9; const small = look === 'bomblet', v = this.voice(1.7, { x, wet: 0.5, gain: (small ? 0.5 : 0.95) * k, pri: 3 }); if (!v) return; const j = rnd(1.07, 0.93);
    v.nz('highpass', 2600, 1400, 0.045, 2.1, { at: 0.0006 }); // muzzle crack
    v.nz('bandpass', 1500 * j, 260, 0.2, 2.6, { q: 0.6, at: 0.001 }); // report
    v.osc('sine', 150 * j, 34, 0.42, 1.15, 0.002); v.osc('triangle', 92 * j, 40, 0.2, 0.5, 0.001); // thump in the chest
    v.nz('lowpass', 3200, 240, 0.42, 0.9, { at: 0.002 }); v.nz('lowpass', 900, 90, 1.1, 0.9, { at: 0.012, buf: this.brown }); // gas and rolling tail
    v.osc('triangle', 610 * j, 560 * j, 0.16, 0.045, 0.001, 0.05); v.osc('sine', 1370 * j, 1320 * j, 0.1, 0.03, 0.001, 0.06); // breech ring
    if (look === 'fire') v.nz('bandpass', 700, 1500, 0.5, 0.35, { q: 0.8, at: 0.05 }); if (look === 'volt' || look === 'orb') { v.osc('sawtooth', 1900, 130, 0.22, 0.13); } if (look === 'water') v.nz('bandpass', 500, 900, 0.3, 0.4, { q: 2, at: 0.03 });
    this.dip(0.35);
  }
  boom(x, r, kind) {
    const big = clamp(r / 9, 0.35, 2.4), d = 0.55 + big * 0.75, v = this.voice(d + 0.9, { x, wet: 0.32 + big * 0.14, gain: clamp(0.42 + big * 0.34, 0.4, 1.1) * ({ frost: 2.4, volt: 1.9, water: 2.6 }[kind] || 1), pri: 2 + big }); if (!v) return; const j = rnd(1.12, 0.9);
    const body = (sub = 1, dirt = 1) => { v.osc('sine', (118 / Math.sqrt(big)) * j, 26, d * 0.8, 1.05 * sub, 0.003); v.nz('lowpass', 3800 * j, 130, d, 1.7, { at: 0.002, fd: d * 0.6 }); v.nz('lowpass', 420, 60, d * 1.35, 0.8 * sub, { at: 0.02, buf: this.brown }); if (dirt) v.nz('bandpass', 900, 380, d * 0.9, 0.4 * dirt, { q: 0.8, at: 0.12, off: 0.12 }); };
    if (kind === 'fire') { body(0.8, 0.4); v.nz('bandpass', 260, 1100, d * 1.3, 0.55, { q: 0.7, at: 0.09 }); this.crackle(v, d + 0.5, 12, 0.2); }
    else if (kind === 'frost') { v.osc('sine', 130, 45, 0.3, 0.7); v.nz('highpass', 3200, 5200, 0.28, 0.4, { at: 0.001 }); for (let i = 0; i < 11; i++) { const f = rnd(5200, 1700); v.osc('sine', f, f * 0.985, rnd(0.5, 0.12), rnd(0.085, 0.03), 0.001, rnd(0.4)); } v.nz('bandpass', 1500, 600, 0.5, 0.2, { q: 1.5, at: 0.01 }); }
    else if (kind === 'volt') { this.zap(v, 0.5); v.osc('sine', 95, 38, 0.4, 0.8); v.nz('lowpass', 1600, 120, d, 0.55, { at: 0.003 }); }
    else if (kind === 'earth') { v.osc('sine', 78 * j, 27, d, 1.1, 0.006); v.nz('lowpass', 520, 80, d * 1.2, 1.1, { at: 0.008, buf: this.brown }); this.dirt(v, d + 0.3, 14, 0.24); }
    else if (kind === 'void') { v.osc('sine', 44, 190, 0.34, 0.5, 0.25); v.nz('bandpass', 180, 1500, 0.34, 0.35, { q: 3, at: 0.3 }); v.osc('sine', 170, 24, d, 1.1, 0.004, 0.34); v.osc('sine', 173, 25.500, d, 0.6, 0.004, 0.34); v.nz('lowpass', 900, 70, d, 0.6, { at: 0.004, off: 0.34 }); }
    else if (kind === 'water') { v.nz('bandpass', 700, 300, 0.7, 0.8, { q: 0.8, at: 0.01 }); v.osc('sine', 90, 40, 0.3, 0.5); this.drops(v, 9); }
    else { body(kind === 'old' ? 1.35 : 1, 1); v.nz('highpass', 3000, 1600, 0.06, 1.5, { at: 0.0008 }); if (kind === 'iron') for (let i = 0; i < 2; i++) { const f = rnd(2600, 900); v.osc('triangle', f, f * 0.97, 0.18, 0.05, 0.001, rnd(0.05)); } }
    if (kind === 'old') { const w = this.voice(4, { x, wet: 0.7, gain: 1, pri: 6 }); w?.osc('sine', 58, 21, 2.6, 1.1, 0.01); w?.nz('lowpass', 700, 45, 3.4, 1.1, { at: 0.05, buf: this.brown }); w?.nz('lowpass', 1800, 90, 1.6, 0.6, { at: 0.02, off: 0.18 }); }
    if (r > 5) this.dip(0.3 + 0.15 * Math.min(2, big), 1.8);
  }
  crackle(v, d, n, a) { for (let i = 0; i < n; i++) v.nz('bandpass', rnd(4200, 1500), 0, rnd(0.03, 0.008), rnd(a, a * 0.3), { q: 2, at: 0.0008, off: 0.1 + rnd(d - 0.15) }); }
  dirt(v, d, n, a) { for (let i = 0; i < n; i++) { const o = 0.18 + d * (i / n) * rnd(1, 0.7); v.nz('lowpass', rnd(1500, 420), 200, rnd(0.09, 0.03), rnd(a, a * 0.3), { at: 0.002, off: o }); } }
  drops(v, n) { for (let i = 0; i < n; i++) { const f = rnd(1300, 420); v.osc('sine', f, f * 1.7, 0.06, rnd(0.09, 0.03), 0.002, 0.1 + rnd(0.6)); } }
  zap(v, d) { const c = this.ctx, a = c.createGain(), l = c.createOscillator(), lg = c.createGain(); a.gain.value = 0.55; l.type = 'square'; l.frequency.value = rnd(74, 48); lg.gain.value = 0.45; l.connect(lg); lg.connect(a.gain); a.connect(v.g); l.start(v.t); l.stop(v.t + d + 0.1); v.src.push(l); v.osc('sawtooth', rnd(1500, 900), 90, d, 0.32, 0.001, 0, a); v.nz('bandpass', 3800, 1500, d, 0.75, { q: 0.9, at: 0.001, to: a }); v.nz('highpass', 5000, 3500, 0.03, 0.9, { at: 0.0005 }); }

  // Incoming shells: a pitch that sags as the shell falls. Fed from world.shots, two at most.
  whistle(world) {
    const c = this.ctx, T = c.currentTime; let s = null; for (const q of world?.shots || []) if (q.vy < -9 && q.look !== 'fire' && q.look !== 'water' && q.look !== 'dirt' && (!s || (q.size || 1) > (s.size || 1))) s = q;
    if (!this.wh) { if (!s) return; const o = c.createOscillator(), n = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), ng = c.createGain(), p = c.createStereoPanner?.() || c.createGain(); o.type = 'sine'; n.buffer = this.noise; n.loop = true; f.type = 'bandpass'; f.Q.value = 14; ng.gain.value = 2.6; g.gain.value = 0; o.connect(g); n.connect(f); f.connect(ng); ng.connect(g); g.connect(p); p.connect(this.sfx); const w = c.createGain(); w.gain.value = 0.4; p.connect(w); w.connect(this.rev); o.start(); n.start(); this.wh = { o, n, f, g, p, w }; }
    const w = this.wh; if (s) { const y = s.y ?? 40, fall = clamp((-s.vy - 8) / 38, 0, 1), fr = 1750 - fall * 1050; w.o.frequency.setTargetAtTime(fr, T, 0.05); w.f.frequency.setTargetAtTime(fr * 1.02, T, 0.05); w.g.gain.setTargetAtTime(0.012 + 0.07 * fall * clamp(1.4 - y / 130, 0.3, 1), T, 0.06); if (w.p.pan) w.p.pan.setTargetAtTime(clamp((s.x / 240 - 0.5) * 1.5, -0.8, 0.8), T, 0.05); w.off = 0; }
    else { w.g.gain.setTargetAtTime(0, T, 0.025); if (!w.off) w.off = T; else if (T - w.off > 1) { w.o.stop(); w.n.stop(); w.w.disconnect(); w.p.disconnect(); this.wh = null; } }
  }

  event(e, world) {
    if (!this.ctx || !e || this.ctx.state === 'suspended') return; this.world = world || this.world;
    this.safe(() => {
      const x = e.x ?? world?.tanks?.find((t) => t.id === e.tank)?.x;
      switch (e.t) {
        case 'fire': if (this.gate('fire', 45)) this.shot(x, e.look, e.weapon === 'oldthunder' ? 1.15 : 1); break;
        case 'raise': if (this.gate('ra', 48)) this.boom(x, e.w || 6, e.ice ? 'frost' : 'earth'); break;
        case 'explode': if (this.gate('ex' + e.kind, e.r > 6 ? 25 : 48)) this.boom(x, e.r || 5, e.kind); break;
        case 'terrain': if (e.r > 3 && this.gate('dirt', 160)) { const v = this.voice(1.5, { x, wet: 0.12, gain: 1.4 }); v && this.dirt(v, 1.1, 14, 0.5); } break;
        case 'hit': if (this.gate('hit', 70)) { const v = this.voice(0.7, { x, wet: 0.2, gain: clamp(0.6 + e.dmg / 60, 0.6, 1.7), pri: 2 }), f = rnd(330, 240); if (v) { v.osc('triangle', f, f * 0.94, 0.42, 0.4, 0.001); v.osc('sine', f * 2.76, f * 2.7, 0.3, 0.26, 0.001); v.osc('sine', f * 5.4, f * 5.3, 0.14, 0.16, 0.001); v.nz('bandpass', 1900, 700, 0.07, 0.7, { q: 1, at: 0.0008 }); } } break;
        case 'death': { this.boom(x, 15, 'fire'); const v = this.voice(2.6, { x, wet: 0.5, gain: 0.7, pri: 5, delay: 0.12 }); if (v) { for (let i = 0; i < 6; i++) { const f = rnd(700, 170), o = rnd(1.1, 0.05); v.osc('triangle', f, f * 0.9, 0.5, 0.17, 0.001, o); v.osc('sine', f * 2.71, f * 2.6, 0.3, 0.08, 0.001, o); } v.osc('sawtooth', 82, 27, 1.6, 0.14, 0.05, 0.2); } break; }
        case 'bounce': if (this.gate('bn', 60)) { const v = this.voice(0.3, { x, wet: 0.15, gain: 1.3 }); if (v) { if (e.mirror) { v.osc('sine', 1240, 1220, 0.3, 0.4); v.osc('sine', 1865, 1850, 0.24, 0.2); } else { v.osc('sine', 170, 75, 0.12, 0.8); v.nz('lowpass', 1300, 300, 0.09, 0.6); } } } break;
        case 'split': if (this.gate('sp', 60)) { const v = this.voice(0.35, { x, wet: 0.35, gain: 1.6 }); if (v) { v.nz('bandpass', 2600, 900, 0.1, 0.9, { q: 0.8 }); v.osc('sine', 420, 140, 0.12, 0.5); } } break;
        case 'bolt': if (this.gate('bolt', 60)) { const sky = Math.abs((e.y0 || 0) - (e.y1 || 0)) > 40, v = this.voice(sky ? 2.4 : 0.5, { x: e.x1, wet: sky ? 0.7 : 0.3, gain: sky ? 0.8 : 1.7, pri: 3 }); if (v) { this.zap(v, sky ? 0.3 : 0.28); if (sky) { v.nz('lowpass', 1500, 60, 2.2, 0.9, { at: 0.03, off: 0.05, buf: this.brown }); v.osc('sine', 70, 28, 1.2, 0.5, 0.02, 0.05); } } } break;
        case 'beam': { const v = this.voice(1.5, { x, wet: 0.5, gain: 0.7, pri: 4 }); if (v) { v.osc('sawtooth', 52, 104, 1, 0.2, 0.04); v.osc('sine', 416, 832, 0.8, 0.16, 0.02); v.nz('bandpass', 900, 4200, 1.1, 0.55, { q: 0.8, at: 0.02 }); } break; }
        case 'ignite': if (this.gate('ig', 120)) { const v = this.voice(2.2, { x, wet: 0.2, gain: 1.2, pri: 2 }); if (v) { v.nz('lowpass', 260, 1500, 0.7, 1, { at: 0.12 }); v.nz('bandpass', 520, 380, 2, 0.4, { q: 0.6, at: 0.3 }); this.crackle(v, 2, 22, 0.32); } } break;
        case 'quench': if (this.gate('qu', 150)) { const v = this.voice(1.5, { x, wet: 0.25, gain: 0.4 }); if (v) { v.nz('highpass', 2400, 6000, 1.3, 0.6, { at: 0.02 }); v.nz('bandpass', 1200, 3200, 0.9, 0.35, { q: 1, at: 0.05 }); } } break;
        case 'patch': if (e.type === 'oil' && this.gate('oil', 200)) { const v = this.voice(0.8, { x, wet: 0.1, gain: 0.4 }); if (v) { v.nz('lowpass', 700, 180, 0.6, 0.9, { at: 0.03 }); v.osc('sine', 210, 90, 0.16, 0.5); v.osc('sine', 150, 260, 0.12, 0.3, 0.01, 0.2); } } break;
        case 'field': if (this.gate('fd', 120)) { const v = this.voice(1.6, { x, wet: 0.45, gain: 0.4, pri: 2 }); if (v) { if (e.type === 'updraft' || e.type === 'fog') v.nz('bandpass', 300, 1400, 1.4, 0.8, { q: 1.4, at: 0.4 }); else if (e.type === 'mirror') for (const [f, o] of [[880, 0], [1320, 0.05], [1980, 0.1]]) v.osc('sine', f, f, 1, 0.2, 0.01, o); else { v.osc('sine', 62, 48, 1.5, 0.8, 0.2); v.osc('sine', 65.500, 50, 1.5, 0.6, 0.2); v.osc('triangle', 440, 110, 1.1, 0.12, 0.1); } } } break;
        case 'prop': { const v = this.voice(0.7, { x, wet: 0.2, gain: 0.35 }); if (v) for (let i = 0; i < 4; i++) { v.nz('bandpass', 3400, 0, 0.02, 0.9, { q: 4, at: 0.0006, off: i * 0.11 }); v.osc('sine', 1500, 1450, 0.03, 0.25, 0.001, i * 0.11); } break; }
        case 'combo': if (this.gate('cb', 200)) { const r = BIO[this.want.biome]?.root ?? 50, v = this.voice(1.6, { x, wet: 0.5, gain: 0.32, pri: 4 }); if (v) [24, 31, 38].forEach((n, i) => this.bell(v, hz(r + n), 0.4, i * 0.07, 1.2)); } break;
        case 'swap': { const v = this.voice(0.9, { wet: 0.5, gain: 0.4, pri: 3 }); if (v) { v.osc('sine', 220, 1300, 0.4, 0.4, 0.05); v.osc('sine', 1300, 220, 0.4, 0.4, 0.05, 0.12); v.nz('bandpass', 700, 2600, 0.5, 0.4, { q: 2, at: 0.1 }); } break; }
        case 'shield': { const v = this.voice(0.8, { x, wet: 0.35, gain: 0.35 }); if (v) { v.osc('sine', 330, 660, 0.6, 0.4, 0.04); v.osc('sine', 495, 990, 0.6, 0.25, 0.08); } break; }
        case 'heal': { const v = this.voice(0.9, { x, wet: 0.3, gain: 0.35 }); if (v) [0, 4, 7].forEach((n, i) => v.osc('triangle', hz(74 + n), hz(74 + n), 0.3, 0.35, 0.005, i * 0.09)); break; }
        case 'status': if (e.kind === 'blackout') { const v = this.voice(0.9, { x, wet: 0.3, gain: 1 }); v?.osc('sawtooth', 640, 40, 0.8, 0.3, 0.004); } else if (e.kind === 'stuck' && this.gate('st', 200)) { const v = this.voice(0.4, { x, wet: 0.1, gain: 0.4 }); v?.nz('lowpass', 500, 160, 0.3, 1, { at: 0.02 }); } break;
        case 'splash': if (this.gate('sl', 90)) { const v = this.voice(1.1, { x, wet: 0.25, gain: 1.3 }); if (v) { v.nz('bandpass', 1300, 450, 0.6, 0.9, { q: 0.7, at: 0.006 }); v.osc('sine', 130, 55, 0.16, 0.6); this.drops(v, 7); } } break;
        case 'shake': if (e.mag > 1.6 && this.gate('qk', 400)) { const v = this.voice(1.8, { wet: 0.3, gain: 0.6 }); v?.nz('lowpass', 130, 50, 1.6, 1.3, { at: 0.12, buf: this.brown }); } break;
        case 'tide': if (this.gate('td', 800)) { const v = this.voice(3, { wet: 0.4, gain: 0.4 }); if (v) { v.nz('bandpass', 260, 620, 2.6, 0.9, { q: 0.6, at: 1.1 }); this.drops(v, 5); } } break;
        case 'turn': case 'over': this.whistleOff(); break; default:
      }
    });
  }
  whistleOff() { if (this.wh) this.wh.g.gain.setTargetAtTime(0, this.ctx.currentTime, 0.03); }

  ui(name) {
    if (!this.ctx || this.ctx.state === 'suspended') return; this.safe(() => {
      const r = BIO[this.want.biome]?.root ?? 50; if (name === 'win' || name === 'lose') { const v = this.voice(4, { wet: 0.6, gain: 0.5, pri: 9 }); if (!v) return; (name === 'win' ? [[0, 12], [0.22, 19], [0.44, 24], [0.8, 26], [1.2, 31]] : [[0, 24], [0.35, 19], [0.75, 15], [1.25, 12]]).forEach(([o, n]) => this.bell(v, hz(r + n), 0.42, o, 2)); v.osc('sine', hz(r), hz(r), 2.6, 0.45, 0.05); this.dip(0.6, 3); return; }
      const v = this.voice(0.25, { wet: name === 'fire' ? 0.1 : 0.03, gain: name === 'tick' ? 1.9 : name === 'fire' ? 0.8 : 1.5, pri: 4 }); if (!v) return;
      if (name === 'tick') { v.nz('bandpass', 4200, 0, 0.02, 0.9, { q: 3, at: 0.0005 }); v.osc('sine', 2100, 1900, 0.02, 0.22, 0.0008); } else if (name === 'fire') { v.nz('bandpass', 1300, 500, 0.05, 1.2, { q: 1.5, at: 0.0008 }); v.osc('triangle', 240, 110, 0.09, 0.8, 0.001); v.nz('highpass', 3500, 0, 0.012, 0.6, { at: 0.0005, off: 0.05 }); } else { v.nz('bandpass', 2300, 1500, 0.02, 0.9, { q: 2, at: 0.0006 }); v.osc('sine', 680, 500, 0.05, 0.4, 0.001); }
    });
  }
  bell(v, f, a, off, d) { v.osc('sine', f, f, d, a, 0.003, off); v.osc('sine', f * 2.004, f * 2.004, d * 0.5, a * 0.32, 0.002, off); v.osc('sine', f * 3.76, f * 3.76, d * 0.16, a * 0.16, 0.001, off); }

  // Tracks and a loaded servo. Called every frame, so it only acts on change.
  motor(on) {
    if (!this.ctx || !!on === !!this.mt) { return; } this.safe(() => {
      const c = this.ctx, T = c.currentTime; if (!on) { const m = this.mt; this.mt = null; m.g.gain.cancelScheduledValues(T); m.g.gain.setTargetAtTime(0, T, 0.07); m.f.frequency.setTargetAtTime(160, T, 0.1); for (const o of m.s) o.stop(T + 0.5); setTimeout(() => this.safe(() => m.g.disconnect()), 800); return; }
      const g = c.createGain(), f = c.createBiquadFilter(), s = []; g.gain.setValueAtTime(0, T); g.gain.linearRampToValueAtTime(0.2, T + 0.12); f.type = 'lowpass'; f.frequency.setValueAtTime(220, T); f.frequency.linearRampToValueAtTime(620, T + 0.35); f.connect(g); g.connect(this.sfx);
      const o = (t, a, b, v, to) => { const q = c.createOscillator(), k = c.createGain(); q.type = t; q.frequency.setValueAtTime(a, T); q.frequency.linearRampToValueAtTime(b, T + 0.35); k.gain.value = v; q.connect(k); k.connect(to); q.start(T); s.push(q); return k; }; o('sawtooth', 34, 52, 0.55, f); o('square', 51, 78.500, 0.16, f); o('triangle', 260, 470, 0.05, g);
      const n = c.createBufferSource(), nf = c.createBiquadFilter(), ng = c.createGain(); n.buffer = this.noise; n.loop = true; nf.type = 'bandpass'; nf.frequency.value = 1500; nf.Q.value = 0.9; ng.gain.value = 0.16; n.connect(nf); nf.connect(ng); ng.connect(g); n.start(T); s.push(n); o('square', 7, 13, 0.15, ng.gain); this.mt = { g, f, s };
    });
  }

  // ---- weather and score
  music(mood = 'off', biome) {
    biome = BIO[biome] ? biome : this.want.biome; const ch = biome !== this.want.biome; this.want = { mood: MOOD[mood] ? mood : 'off', biome }; if (!this.ctx) return; this.safe(() => {
      if (this.want.mood === 'off') this.ambient(null); else if (!this.air || ch) this.ambient(biome);
      if (this.play !== this.want.mood || ch) { this.play = this.want.mood; this.fade(); this.bar = 0; this.next = this.ctx.currentTime + 0.25; }
      if (!this.timer && !this.offline) { this.timer = setInterval(() => this.safe(() => { if (this.ctx.state === 'running') { this.whistle(this.world); this.sched(1.2); } }), 50); this.timer?.unref?.(); }
    });
  }
  fade() { const c = this.ctx, o = this.sec; if (o) { o.gain.setTargetAtTime(0, c.currentTime, 0.6); setTimeout(() => this.safe(() => o.disconnect()), 4500); } this.sec = c.createGain(); this.sec.gain.value = 1; this.sec.connect(this.duck); const s = c.createGain(); s.gain.value = 0.7; this.sec.connect(s); s.connect(this.mrev); }
  ambient(id) {
    const c = this.ctx, T = c.currentTime; if (this.air) { const a = this.air; this.air = null; a.g.gain.setTargetAtTime(0, T, 0.5); for (const s of a.s) s.stop(T + 3); setTimeout(() => this.safe(() => a.g.disconnect()), 3500); } if (!id) return;
    const b = BIO[id], g = c.createGain(), s = []; g.gain.setValueAtTime(0, T); g.gain.linearRampToValueAtTime(1, T + 2.5); g.connect(this.amb);
    const layer = (buf, type, f, q, a, rate, lfo, depth, pan) => { const n = c.createBufferSource(), F = c.createBiquadFilter(), G = c.createGain(), l = c.createOscillator(), lg = c.createGain(), lf = c.createGain(); n.buffer = buf; n.loop = true; n.playbackRate.value = rate; F.type = type; F.frequency.value = f; F.Q.value = q; G.gain.value = a; l.frequency.value = lfo; lg.gain.value = a * depth; lf.gain.value = f * 0.35 * depth; l.connect(lg); lg.connect(G.gain); l.connect(lf); lf.connect(F.frequency); n.connect(F); F.connect(G); let o = G; if (c.createStereoPanner) { o = c.createStereoPanner(); o.pan.value = pan; G.connect(o); } o.connect(g); n.start(T, Math.random() * 2); l.start(T); s.push(n, l); };
    layer(this.noise, 'bandpass', b.wind, b.q, b.g, 0.9, b.gust, 0.7, -0.4); layer(this.noise, 'bandpass', b.wind * 1.6, b.q * 1.3, b.g * 0.55, 1.1, b.gust * 1.7, 0.8, 0.5); layer(this.brown, 'lowpass', 220, 0.5, b.g * 1.4, 1, b.gust * 0.6, 0.5, 0);
    if (b.rain) { layer(this.noise, 'highpass', 2600, 0.4, 0.03, 1, 0.21, 0.25, 0.3); layer(this.noise, 'bandpass', 1100, 0.6, 0.022, 0.7, 0.13, 0.3, -0.3); } if (b.rumble) layer(this.brown, 'lowpass', 70, 1.2, 0.2, 0.6, 0.07, 0.8, 0.1); this.air = { g, s };
  }
  sched(ahead) {
    const M = MOOD[this.play]; if (!M || this.vol.music <= 0) { this.next = this.ctx.currentTime + 0.2; return; } if (this.next < this.ctx.currentTime - 0.5) this.next = this.ctx.currentTime + 0.1; // came back from an interruption
    while (this.next < this.ctx.currentTime + ahead) { this.phrase(M, this.next, this.bar++); this.next += (60 / M.bpm) * M.bar; }
  }
  note(type, f, T, at, d, a, cut, det = 0) { const c = this.ctx, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.value = f; o.detune.value = det; g.gain.setValueAtTime(0, T); g.gain.linearRampToValueAtTime(a, T + at); g.gain.setTargetAtTime(0, T + Math.max(at, d * 0.6), d * 0.22); let n = o; if (cut) { n = c.createBiquadFilter(); n.type = 'lowpass'; n.Q.value = 0.5; n.frequency.setValueAtTime(cut * 0.45, T); n.frequency.linearRampToValueAtTime(cut, T + d * 0.45); n.frequency.linearRampToValueAtTime(cut * 0.4, T + d * 1.3); o.connect(n); } n.connect(g); g.connect(this.sec); o.start(T); o.stop(T + d * 1.9 + 0.1); o.onended = () => g.disconnect(); }
  struck(m, T, a, d = 2.6) { const f = hz(m); this.note('sine', f, T, 0.006, d, a); this.note('sine', f * 2.005, T, 0.004, d * 0.4, a * 0.3); this.note('sine', f * 4.1, T, 0.002, d * 0.12, a * 0.12); }
  hit(T, a, f = 62) { const c = this.ctx, o = c.createOscillator(), g = c.createGain(), n = c.createBufferSource(), nf = c.createBiquadFilter(), ng = c.createGain(); o.frequency.setValueAtTime(f * 1.7, T); o.frequency.exponentialRampToValueAtTime(f * 0.7, T + 0.25); this.env(g.gain, T, 0.004, a, 0.55); n.buffer = this.noise; nf.type = 'lowpass'; nf.frequency.value = 520; this.env(ng.gain, T, 0.002, a * 0.4, 0.09); o.connect(g); n.connect(nf); nf.connect(ng); g.connect(this.sec); ng.connect(this.sec); o.start(T); o.stop(T + 0.65); n.start(T, Math.random()); n.stop(T + 0.2); o.onended = () => { g.disconnect(); ng.disconnect(); }; }
  phrase(M, T, i) {
    const r = BIO[this.want.biome].root, b = 60 / M.bpm, L = b * M.bar, ch = M.ch[(i >> 1) % M.ch.length], first = i % 2 === 0;
    if (first) for (const [k, n] of ch.entries()) { const f = hz(r + n + (n < 0 ? 12 : 0) + (k ? 0 : 0)), a = M.pad * (k ? 0.75 : 1); this.note('sawtooth', f, T + k * 0.09, L * 0.55, L * 1.7, a, M.cut, -6); this.note('sawtooth', f, T + k * 0.09, L * 0.6, L * 1.7, a, M.cut * 0.9, 7); }
    if (first) this.note('sine', hz(r + ch[0] - 12 + (r < 47 ? 12 : 0)), T, 0.6, L * 1.6, 0.12);
    const say = i % 8; if (M.bell > 0.3 ? say === 0 || say === 4 : say === 4 && M.bell > 0.15) { const up = say === 4 ? 12 : 24; for (const [o, n] of TUNE) if (say === 0 || o < 7) this.struck(r + n + up, T + o * b * 0.9 + rnd(0.02), 0.075 * (0.5 + M.bell)); } else if (Math.random() < M.bell * 0.8) { const n = ch[(Math.random() * ch.length) | 0]; this.struck(r + n + 24, T + b * ((Math.random() * M.bar) | 0), 0.04, 3); }
    if (M.low) for (let k = 0; k < M.bar * 2; k++) { if (M.low < 1 && k % 4 === 3) continue; if (k % 2 && Math.random() > M.low * 0.8) continue; this.note('triangle', hz(r + ch[0] - 12 + (r < 47 ? 12 : 0) + (k === 5 ? 7 : 0)), T + (k * b) / 2, 0.012, b * 0.42, k % 4 ? 0.07 : 0.11, 420); }
    if (M.drum && i > 1) { this.hit(T, 0.34 * M.drum); if (M.drum > 0.7) { this.hit(T + b * 1.5, 0.17); this.hit(T + b * 2.5, 0.22, 74); if (i % 4 === 3) this.hit(T + b * 3.5, 0.2, 90); } else if (i % 2) this.hit(T + b * 2.5, 0.12, 74); }
  }
}
