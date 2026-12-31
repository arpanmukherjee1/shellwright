// Deformable 3D land. CPU float arrays are the source of truth; two half-float textures mirror them.
import * as THREE from 'three';
import { TW, TH, IL, IR, JB, MAP, U, FIELD, colX, rowZ, xCol, zRow, setMap, share, AMB } from './glsl.js';

const hf = THREE.DataUtils.toHalfFloat, clamp = (x, a, b) => x < a ? a : x > b ? b : x, lerp = (a, b, t) => a + (b - a) * t;
const sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const hash = (x, y = 0, s = 0) => { let n = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 1274126177); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967295; };
const LAT = Float32Array.from({ length: 65536 }, (_, i) => hash(i & 255, i >> 8, 7) * 2 - 1);   // one lattice for all noise: a table is far quicker than hashing
export function vnoise(x, y, s = 0) { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), a = i + s * 131 & 255, a1 = a + 1 & 255, b = (j + s * 57 & 255) << 8, b1 = b + 256 & 65535, p = LAT[b + a], q = LAT[b1 + a]; return (p + (LAT[b + a1] - p) * u) * (1 - v) + (q + (LAT[b1 + a1] - q) * u) * v; }
export function vfbm(x, y, s = 0, o = 4) { let a = .5, r = 0; for (let i = 0; i < o; i++) { r += a * vnoise(x, y, s + i); x = x * 2.03 + 11.3; y = y * 2.03 + 5.7; a *= .5; } return r; }

// uSit: machines dug into a steep face (x, y, slope of the hull, how far). The land under them is drawn as a level step; the rules' ground is untouched.
const SIT = `uniform vec4 uSit[6]; float sitK(vec4 t, vec2 p){ return t.w*(1.-smoothstep(4.,5.8,abs(p.x-t.x)))*(1.-smoothstep(2.8,5.,abs(p.y))); }\n`;
const VERT_PARS = `uniform float uGrow; uniform sampler2D tField, tFieldN; varying vec2 vFuv; ${SIT}`;
const FRAG_PARS = /* glsl */`
${SIT}uniform float uGrow; uniform vec4 uMapX; uniform sampler2D tField, tFieldN, tNoise, tGround, tRock, tPatch; varying vec2 vFuv;
uniform vec3 uA, uB, uRock, uSoil, uS0, uS1, uS2, uS3; uniform vec4 uTer; // tile, nk, rockAt, strataK
uniform vec4 uTer2; // base wet, rough, W, biome kind
uniform vec4 uTank[6]; uniform vec4 uHot[4];
vec3 tAlb, tN, tEm; float tRough, tAO, tOil;
void shadeTerrain(vec3 wp){
  vec4 fa = texture2D(tField, vFuv), fb = texture2D(tFieldN, vFuv);
  if(uGrow > 0.){ fa.g -= fb.a*uGrow; fb.z = mix(fb.z, 1., uGrow*min(1., abs(fb.a)*.3)); vec2 du = vec2(1.5/${TW}., 0.), dv = vec2(0., 1.5/${TH}.); float dx = 3.*uMapX.y;   // ground still on its way up is lit as it stands now
    fb.x += (textureLod(tFieldN, vFuv+du, 0.).a - textureLod(tFieldN, vFuv-du, 0.).a)/dx*uGrow; fb.y += (textureLod(tFieldN, vFuv+dv, 0.).a - textureLod(tFieldN, vFuv-dv, 0.).a)/2.2*uGrow; }
  for(int i=0;i<6;i++) if(uSit[i].w > 0.){ float k = sitK(uSit[i], wp.xz); fb.x = mix(fb.x, uSit[i].z, k); fb.y *= 1.-k; }
  vec3 gn = normalize(vec3(-fb.x, 1., -fb.y));
  float dug = fa.g, sc = fa.b, fr = fa.a*(1. - uGrow*smoothstep(.2,1.5,-fb.a));   // ice comes in with the wall it belongs to
  vec2 sp = wp.xz;   // seen from above; faces steep enough to smear are drawn as rock, mapped from three sides
  vec4 mac = texture2D(tNoise, sp*.0105), mic = texture2D(tNoise, sp*.083);
  float steep = 1. - gn.y; { vec3 am = abs(gn); float ax = am.x/(am.x+am.z+1e-4); mic = mix(mic, mix(texture2D(tNoise, wp.xy*.083), texture2D(tNoise, wp.zy*.083), smoothstep(.35,.65,ax)), smoothstep(.16,.36,steep)); }   // walls take it from the side, so nothing is drawn out into streaks
  vec2 p = sp*uTer.x;
  vec4 d1 = texture2D(tGround, p), d2 = texture2D(tGround, mat2(.8,.6,-.6,.8)*p*.31 + .37);
  vec3 an = abs(gn); an = pow(an, vec3(4.)); an /= an.x+an.y+an.z;
#ifdef LITE
  vec4 ry = texture2D(tRock, wp.xz*.13), rx = texture2D(tRock, an.x > an.z ? wp.zy*.13 : wp.xy*.13), rz = rx;
#else
  vec4 rx = texture2D(tRock, wp.zy*.13), ry = texture2D(tRock, wp.xz*.13), rz = texture2D(tRock, wp.xy*.13);
#endif
  vec4 r = rx*an.x + ry*an.y + rz*an.z;
  vec3 rn = vec3(ry.x*an.y+rz.x*an.z+.5*an.x, rx.y*an.x+rz.y*an.z+.5*an.y, rx.x*an.x+ry.y*an.y+.5*an.z)*2.-1.;
  float digW = smoothstep(.10, .55, dug + (mic.r-.5)*.5);
  float fill = smoothstep(.10, .6, -dug + (mic.g-.5)*.4);
  float rockW = max(smoothstep(uTer.z*.6, uTer.z*1.7, steep + (d2.b-.5)*.18 + (mic.r-.5)*.12), digW);
  // surface
  vec3 surf = mix(uA, uB, clamp(smoothstep(.32,.68, mac.r*.75 + mic.g*.25) + (d2.b-.5)*.8, 0., 1.));
  surf *= mix(.62, 1.38, d1.b)*mix(.8, 1.2, d2.b);
  // rock and strata: beds follow world height, gently warped, with hard and soft layers
  float bed = wp.y*.42 + (mac.g-.5)*2.4 + (mic.r-.5)*.55 + wp.x*.016 + wp.z*.01;
  float k = textureLod(tNoise, vec2(bed*.115, .37), 0.).r, k2 = textureLod(tNoise, vec2(bed*.43, .81), 1.).g;
  vec3 st = mix(uS1, uS0, smoothstep(.50,.56,k)); st = mix(st, uS2, smoothstep(.47,.41,k)); st = mix(st, uS3, smoothstep(.60,.68,k2)*.8);
  vec3 rock = mix(uRock, st, clamp(uTer.w + digW*.8, 0., 1.)) * mix(.45, 1.5, r.b);
  rock = mix(rock, uSoil*mix(.6,1.3,r.b), digW*(1.-smoothstep(.3,1.3,dug + (mic.g-.5)*.9))*.9);   // dark top soil
  vec3 loose = mix(uSoil, uB, .35)*mix(.5,1.4,r.b);
  tAlb = mix(surf, rock, rockW); tAlb = mix(tAlb, loose, fill*(1.-digW)*.85);
  tRough = mix(uTer2.y, .94, rockW);
  vec3 dn = vec3((d1.x-.5)*2. + (d2.x-.5)*1.1, 0., (d1.y-.5)*2. + (d2.y-.5)*1.1)*uTer.y;
  float loosen = max(rockW, fill);
  tN = normalize(gn + mix(vec3(dn.x, 0., dn.z)*.62, rn*1.05, loosen));
  float cav = mix(mix(.6,1.,d1.a), mix(.35,1.,smoothstep(.05,.55,r.a)), loosen);
  tAO = fb.z*cav;
  // wetness, frost
  float zf = abs(wp.z); vec4 pt = texture2D(tPatch, vec2(wp.x/uTer2.z, .5)) * step(0.,wp.x)*step(wp.x,uTer2.z);
  float edge = 1. - smoothstep(2.6, 8., zf + (mic.r-.5)*5. + (mac.g-.5)*2.);
  float ragged = smoothstep(.25,.6, edge + (mic.g-.5)*.5);
  float puddle = smoothstep(.54,.38, mac.g*.5 + mic.r*.5 + steep*1.2);
  float wet = uTer2.x*mix(.55,1.,puddle);
  wet = max(wet, pt.g*ragged*mix(.7,1.,puddle));
  wet = max(wet, smoothstep(.9,-.1, wp.y-uTide)*(1.-uLava));
  // scorch: charcoal with ash flecks
  float s1 = clamp(sc*1.35 - (mic.r-.35)*.9*(1.-sc), 0., 1.);
  tAlb = mix(tAlb, vec3(.024,.020,.018)*mix(.45,2.1,r.b), s1*.88);
  tAlb = mix(tAlb, vec3(.16,.15,.145), smoothstep(.66,.78, mic.g + d1.b*.12)*s1*(1.-s1)*1.4);
  tRough = mix(tRough, .96, s1);
  // frost and snow: an even layer with a soft edge that thins out where the land is too steep to hold it
  float frost = smoothstep(.10,.72, max(min(fr,1.), pt.b*smoothstep(.0,.55,edge)) + (mic.g-.5)*.22) * (1. - smoothstep(.10,.70, steep + (mic.r-.5)*.08)*.72);
  float ice = smoothstep(.95,1.45, fr + (mic.g-.5)*.9*step(.2,fr)); frost *= 1.-ice;
  tAlb = mix(tAlb, vec3(.70,.80,.90)*mix(.8,1.1,d1.b), frost*.88); tRough = mix(tRough, .34, frost);
  if(ice > 0.){ float cr = smoothstep(.45,.10, r.a), vn = smoothstep(.44,.50,mic.r)*smoothstep(.58,.52,mic.r); vec3 ic = mix(vec3(.16,.36,.50), vec3(.50,.72,.84), clamp(r.b*.7+mic.g*.5-.1, 0., 1.)); ic = mix(ic, vec3(.80,.90,.96), max(vn*.55, smoothstep(.75,.95,gn.y)*.7)); ic *= 1.-cr*.35; tAlb = mix(tAlb, ic, ice); tRough = mix(tRough, .16+.25*r.b, ice); tN = normalize(mix(tN, gn, ice*.35)); }
  float wd = wet*(1.-frost*.8);
  tAlb *= mix(1., .46, wd); tRough = mix(tRough, mix(.52,.07,puddle), wd*(1.-rockW*.45));
  tN = normalize(mix(tN, gn, wd*puddle*.75));
  // oil: near-black film with thin interference colour
  tOil = pt.r*ragged; tAlb = mix(tAlb, vec3(.006,.006,.008), tOil*.96); tRough = mix(tRough, .10, tOil); tN = normalize(mix(tN, gn, tOil*.88)); tAO = mix(tAO, 1., tOil*.6);
  tEm = uAmb*vec3(.10,.24,.32)*ice;   // light carried inside the ice
  // burning strip and hot craters
  if(pt.a > .004){ float n2 = textureLod(tNoise, wp.xz*.11 + vec2(uTime*.02, 0.), 1.).b;
  tEm += pt.a*ragged*vec3(2.6,.55,.06)*smoothstep(.62,.18,n2)*(1.1+.5*sin(uTime*9.+wp.x*3.)); }
  for(int i=0;i<4;i++) if(uHot[i].w > .01){ vec3 q = vec3(wp.xy-uHot[i].xy, wp.z); float g = uHot[i].w*(1.-smoothstep(.15,1., length(q)/(uHot[i].z*1.05)))*smoothstep(.55,.2, r.a*.6+mic.b*.5); tEm += vec3(3.4,.62,.07)*g*g*2.; }
  // lava seams of the volcano region
  if(uLava > .5){ float seam = smoothstep(.30,.0, d1.a)*smoothstep(.56,.74, mac.r + (mic.r-.5)*.25)*(1.-rockW*.7); float pulse=.75+.25*sin(uTime*.7+mac.g*20.);
    tEm += vec3(2.8,.42,.04)*seam*pulse*(1.-s1*.5); tEm += vec3(1.6,.22,.02)*smoothstep(1.6,-.2, wp.y-uTide)*.6; }
  // the ground just behind a machine is paler and dustier, so its outline reads; then the contact shadow below it
  for(int i=0;i<6;i++){ vec4 t = uTank[i]; if(t.w > .01){ vec2 q = vec2(wp.x-t.x, wp.z + t.z*1.9)/(t.z*vec2(2.3,2.0)); float k = t.w*exp(-dot(q,q)*1.5)*smoothstep(.0,-3.,wp.z)*(1.-smoothstep(4.,12.,abs(wp.y-t.y))); tAlb = mix(tAlb, mix(tAlb*1.5, uB*1.4+.05, .62), min(k*1.25,.85)); tEm += uKeyCol*tAlb*k*.05; } }
  float cs = 1.; for(int i=0;i<6;i++){ vec4 t = uTank[i]; vec2 q = vec2(wp.x-t.x, wp.z)/vec2(t.z, t.z*.56); cs *= 1. - t.w*(1.-smoothstep(.45,1.25,length(q)))*step(abs(wp.y-t.y),4.); }
  tAO *= cs; tAlb *= mix(1., cs, .35);
}`;

// Noise that shapes every map in the same places (warps, ripples, how loose earth crumbles). Only the profile and the lowlands differ per map,
// so this is worked out once, while the title loads, and later fights open quickly.
let FIX = null;
function fixed(X, Z, W) {
  if (FIX && FIX.W === W) return FIX; const n = TW * TH, s = 4211, A = () => new Float32Array(n), o = FIX = { W, M: A(), wx: A(), ra: A(), rb: A(), lk: A() };
  for (let j = 0; j < TH; j++) { const z = Z[j], az = Math.abs(z), a = Math.max(0, az - SHELF);
    for (let i = 0; i < TW; i++) { const q = j * TW + i, x = X[i], off = Math.max(0, x < 0 ? -x : x - W); o.M[q] = 1.05 + vnoise(x * .6, z * .6, s + 90) * .45;
      o.wx[q] = a > 0 ? x + vfbm(x * .03, z * .045, s + 5, 3) * Math.min(a, z > 0 ? 10 : 26) * sm(0, 7, a) : x;
      o.ra[q] = a > 0 ? (1 - sm(70, 170, z)) * vfbm(x * .09, z * .09, s, 4) * sm(0, 14, a) * (z > 0 ? .34 : .6) : 0; if (off > 0) o.ra[q] += vfbm(x * .022, z * .02, s + 40, 4) * 1.8 * sm(0, 60, off);
      o.rb[q] = a > 0 ? vfbm(x * .32, z * .32, s + 3, 3) * sm(0, 5, a) * .6 * (1 - sm(30, 70, az)) : 0;
      o.lk[q] = z < 0 ? sm(6, 75, a) : sm(4, 56, a + vfbm(x * .035, z * .05, s + 8, 4) * 22 * sm(2, 14, a)); } }
  return o;
}
const SHELF = 3.4;   // half the depth of a machine and a little more

export class Terrain {
  // later: a list that takes the slow parts, to be run in order, one per frame; without it everything happens now.
  constructor(world, biome, tex, tier, later) {
    const jobs = [], run = f => jobs.push(f);
    this.world = world; this.b = biome; this.seed = (world.seed | 0) % 9973; setMap(world.W);
    const n = TW * TH;
    this.F = new Float32Array(n); this.O = new Float32Array(n); this.S = new Float32Array(n); this.R = new Float32Array(n); this.sx = new Float32Array(n); this.sz = new Float32Array(n);
    this.hc = new Float32Array(world.h0 || world.h); this.dH = new Float32Array(world.N);
    this.X = Float32Array.from({ length: TW }, (_, i) => colX(i)); this.Z = Float32Array.from({ length: TH }, (_, j) => rowZ(j));
    this.minH = Infinity; let sum = 0; for (const v of this.hc) { this.minH = Math.min(this.minH, v); sum += v; } this.meanH = sum / this.hc.length;
    this.low = this.minH - .5;
    this.pa = new Uint16Array(n * 4); this.pb = new Uint16Array(n * 4);
    const T = a => { const t = new THREE.DataTexture(a, TW, TH, THREE.RGBAFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.whole = true; t.onUpdate = () => { t.whole = false; }; t.needsUpdate = true; return t; };   // no partial upload until the whole texture has been sent once
    this.ta = T(this.pa); this.tb = T(this.pb); U.tField.value = this.ta; U.tFieldN.value = this.tb;
    this.patch = new Float32Array(480 * 4); this.patch8 = new Uint8Array(480 * 4); this.tp = new THREE.DataTexture(this.patch8, 480, 1); this.tp.minFilter = this.tp.magFilter = THREE.LinearFilter; this.tp.needsUpdate = true; this.patchLive = 2;
    this.dirty = null; this.cuts = 0; this.A = new Float32Array(n); this.gb = null; this.gk = 0; this.gt = 0; this.live = false; this.both = false; this._base(run);
    this.hi = tier === 'high'; this.group = new THREE.Group(); run(() => this._mesh(tex, tier)); run(() => this._backdrop(tex));
    run(() => {
    const d = world.h; let changed = false; for (let i = 0; i < world.N; i++) if (Math.abs(d[i] - this.hc[i]) > .01) { changed = true; break; }
    if (changed) this.carve({ x0: 0, x1: world.W, x: world.W / 2, y: 0, r: 7 }, world); else this._region(0, TW - 1, 0, TH - 1);
    this.flush(); this.live = true; });
    if (later) later.push(...jobs); else for (const f of jobs) f();
  }
  // Height of the land as drawn right now: behind h() while a wall is still rising.
  hv(x) { const y = this.h(x); if (!(this.gk > 0)) return y; const i = clamp(xCol(x), 0, TW - 1.001), a = i | 0, q = JB * TW + a; return y + lerp(this.A[q], this.A[q + 1], i - a) * this.gk; }
  // F holds the new land and old the land before: draw the difference and let it run out. Drops stay instant (a flash covers them) unless both is set.
  _grow(old, c0, c1, j0, j1) {
    const { A, F, gk, gb } = this; if (gb) for (let j = gb[2]; j <= gb[3]; j++) for (let i = gb[0]; i <= gb[1]; i++) A[j * TW + i] *= gk;   // still moving: go on from where it is
    let top = 0; const w = c1 - c0 + 1; for (let j = j0; j <= j1; j++) for (let i = c0; i <= c1; i++) { const q = j * TW + i, d = old[(j - j0) * w + i - c0] - F[q]; if (d < 0 || this.both) { A[q] += d; } if (Math.abs(A[q]) > top) top = Math.abs(A[q]); }
    const b = gb ? [Math.min(gb[0], c0), Math.max(gb[1], c1), Math.min(gb[2], j0), Math.max(gb[3], j1)] : [c0, c1, j0, j1]; this.both = false;
    if (top < .35) { for (let j = b[2]; j <= b[3]; j++) A.fill(0, j * TW + b[0], j * TW + b[1] + 1); this.gb = null; this.gk = this.u.uGrow.value = 0; } else { this.gb = b; this.gt = 0; this.gk = this.u.uGrow.value = 1; }
    return b;
  }
  h(x, a = this.hc) { const N = this.world.N, t = clamp(x / this.world.dx, 0, N - 1.001), i = t | 0; return a[i] + (a[i + 1] - a[i]) * (t - i); }
  // Copies of the profile smoothed more and more, so ridges lose their extruded look away from the play line.
  _blur() {
    const N = this.world.N, dx = this.world.dx, h = this.hc, P = this.sum ||= new Float64Array(N + 1); for (let i = 0; i < N; i++) P[i + 1] = P[i] + h[i];
    this.bl ||= [h, new Float32Array(N), new Float32Array(N), new Float32Array(N)]; [3, 9, 22].forEach((w, k) => { const R = Math.round(w / dx), out = this.bl[k + 1]; for (let i = 0; i < N; i++) { const a = Math.max(0, i - R), b = Math.min(N, i + R + 1); out[i] = (P[b] - P[a] + h[0] * Math.max(0, R - i) + h[N - 1] * Math.max(0, i + R + 1 - N)) / (2 * R + 1); } });
  }
  // The machines stand on a level strip SHELF metres deep on both sides of z = 0. In front of it the land always falls away toward the
  // camera, so no machine is ever hidden and nothing has to be cut open later. The noise is kept, so a blast can rebuild its surroundings.
  _base(run) {
    const { X, Z, F, O, seed, b } = this, n = TW * TH, amp = b.relief, W = this.world.W; this._blur();
    const K = fixed(X, Z, W), rn = this.rn = new Float32Array(n), Lv = this.Lv = new Float32Array(n), low = lerp(this.minH, this.meanH, .55) - 2; this.wx = K.wx; this.lk = K.lk; this.M = K.M;
    for (let j = 0; j < TH; j++) { const z = Z[j], az = Math.abs(z);
      for (let i = 0; i < TW; i++) { const q = j * TW + i, x = X[i]; rn[q] = K.ra[q] * amp + K.rb[q];
        if (i & 1 && i < TW - 1) continue;   // the lowlands are smooth: work out every other column and fill in between
        Lv[q] = z < 0 ? low + vfbm(x * .011, z * .013, seed + 20, 5) * amp * 2.6 + vfbm(x * .045, z * .05, seed + 28, 4) * amp * .9 + sm(120, 270, az) * 4
          : this.low - z * .03 + (z < 130 ? vfbm(x * .02, z * .022, seed + 60, z > 30 ? 3 : 5) * amp * 1.1 * (1 - sm(45, 130, z)) : 0) - sm(90, 260, z) * 7; }
      for (let i = 1; i < TW - 1; i += 2) { const q = j * TW + i; Lv[q] = (Lv[q - 1] + Lv[q + 1]) / 2; } }
    this._gen(0, TW - 1, 0, TH - 1); for (let k = 0; k < 3; k++) run(() => this._slump(1, TW - 2, 1, TH - 2, 4)); run(() => O.set(F));
  }
  _gen(i0, i1, j0, j1, out = this.F, k = 0) { // k: 0 writes the height, -1 and 1 write the change between two calls
    const { X, Z, wx, rn, Lv, lk, bl } = this, W = this.world.W, lv = [0, 5, 20, 58];
    for (let j = j0; j <= j1; j++) { const z = Z[j], a = Math.max(0, Math.abs(z) - SHELF); let l = 0; while (l < 2 && a > lv[l + 1]) l++; const lt = clamp((a - lv[l]) / (lv[l + 1] - lv[l]), 0, 1);
      for (let i = i0; i <= i1; i++) { const q = j * TW + i, x = X[i], off = Math.max(0, x < 0 ? -x : x - W); let y = lerp(this.h(wx[q], bl[l]), this.h(wx[q], bl[l + 1]), lt); if (off > 0) y = lerp(y, this.meanH, sm(0, 90, off));
        if (z > 0) { const top = y - .16 * a; y = lerp(y - .5 * a, Lv[q], lk[q]) + rn[q]; if (y > top) y = top; } else y = lerp(y - .05 * a, Lv[q], lk[q]) + rn[q];
        if (k === 0) out[q] = y; else if (k < 0) out[q] = -y; else out[q] += y; } }
  }
  // world.h changed: a bowl (or mound) of radius ~r behind the play line, and in front of it land rebuilt from the new profile, which opens the crater toward the camera.
  carve(e, world) {
    const h = world.h, { hc, dH, F, X, Z, seed } = this, N = world.N, dx = world.dx;
    const n0 = clamp(Math.floor(e.x0 / dx) - 1, 0, N - 1), n1 = clamp(Math.ceil(e.x1 / dx) + 1, 0, N - 1); let any = false;
    for (let n = n0; n <= n1; n++) { dH[n] = h[n] - hc[n]; if (Math.abs(dH[n]) > 1e-4) any = true; } if (!any) return;
    const c0 = clamp(Math.floor(xCol(e.x0 - 26)), 0, TW - 1), c1 = clamp(Math.ceil(xCol(e.x1 + 26)), 0, TW - 1), jf = clamp(Math.ceil(zRow(72)), 0, TH - 1), G = this.tmp ||= new Float32Array(TW * TH);
    const g0 = clamp(c0 - 8, 0, TW - 1), g1 = clamp(c1 + 8, 0, TW - 1), gj = clamp(Math.floor(zRow(-(e.r || 8) * 1.6 - 12)) - 8, 0, JB), gl = clamp(jf + 6, 0, TH - 1), old = this.live ? new Float32Array((g1 - g0 + 1) * (gl - gj + 1)) : null; if (old) for (let j = gj; j <= gl; j++) old.set(F.subarray(j * TW + g0, j * TW + g1 + 1), (j - gj) * (g1 - g0 + 1));
    this._gen(c0, c1, JB + 1, jf, G, -1); for (let n = n0; n <= n1; n++) hc[n] = h[n]; this._blur(); this._gen(c0, c1, JB + 1, jf, G, 1);   // G: how much the land in front changes
    const cx = e.x ?? (e.x0 + e.x1) / 2, half = Math.max(cx - e.x0, e.x1 - cx, 1), r = Math.max(e.r || half, 1.5), radial = half < r * 2.1, R = (radial ? half * 1.15 + 1 : r * 1.35 + 1) + SHELF;
    const D = x => { const t = x / dx; if (t <= n0 || t >= n1) return 0; const i = t | 0; return dH[i] + (dH[i + 1] - dH[i]) * (t - i); };
    const i0 = clamp(Math.floor(xCol(e.x0 - 1)), 0, TW - 1), i1 = clamp(Math.ceil(xCol(e.x1 + 1)), 0, TW - 1), j0 = clamp(Math.floor(zRow(-R)), 0, TH - 1);
    for (let j = j0; j <= JB; j++) { const z = Z[j], a = Math.max(0, -z - SHELF * .5);
      for (let i = i0; i <= i1; i++) {
        const x = X[i], q = j * TW + i; let v; if (x < 0 || x > world.W) continue; if (j === JB) { F[q] = this.h(x); continue; }
        const wob = 1 + vfbm(x * .35, z * .35, seed + 77, 3) * .32 * Math.min(1, a / 2.5);
        if (radial) { const px = x - cx, rr = Math.hypot(px, a) * wob; if (rr < 1e-3) v = D(cx); else { const w = clamp(.5 + .5 * px / rr * wob, 0, 1); v = D(cx + rr) * w + D(cx - rr) * (1 - w); } }
        else v = D(x) * (1 - sm(r * .45, r * 1.35, a * wob));
        F[q] += v; if (Math.abs(v) > .05) { this.R[q] = Math.min(this.R[q], 1) * .8; F[q] += vnoise(x * 1.3, z * 1.3, seed + 9) * Math.min(.16, Math.abs(v) * .1) * Math.min(1, a / 1.5); }
      }
    }
    for (let j = JB + 1; j <= jf; j++) for (let i = c0; i <= c1; i++) { const q = j * TW + i, x = X[i], away = Math.max(e.x0 - x, x - e.x1, 0); F[q] += G[q] * (1 - sm(2, 15, away)); if (Z[j] < R && !away && this.R[q] > 0) this.R[q] = Math.min(this.R[q], 1) * .8; }   // snow is only disturbed by a blast; the scorch of a hot one melts it
   
    this.cuts++; this._slump(i0 - 6, i1 + 6, j0 - 3, Math.min(jf, Math.ceil(zRow(R * 1.6))), 9); const b = old ? this._grow(old, g0, g1, gj, gl) : null; if (b) this._region(Math.min(b[0], c0 - 8), Math.max(b[1], c1 + 8), Math.min(b[2], j0 - 8), Math.max(b[3], jf + 6)); else this._region(c0 - 8, c1 + 8, j0 - 8, jf + 6);
  }
  // Loose earth cannot stand vertical: let steep faces crumble so rims look broken, not cut. The play line itself never moves: the rules own it.
  _slump(i0, i1, j0, j1, n) {
    i0 = clamp(i0, 1, TW - 2); i1 = clamp(i1, 1, TW - 2); j0 = clamp(j0, 1, TH - 2); j1 = clamp(j1, 1, TH - 2); const { F, X, Z, M } = this;
    for (let k = 0; k < n; k++) for (let j = j0; j <= j1; j++) { const pin = j === JB ? 0 : 1, pn = j + 1 === JB ? 0 : 1, dz = Z[j + 1] - Z[j];
      for (let i = i0; i <= i1; i++) { const q = j * TW + i, m = M[q]; let d, l, t;
        if (pin) { d = F[q] - F[q + 1]; l = (X[i + 1] - X[i]) * m; t = d > l ? (d - l) * .3 : d < -l ? (d + l) * .3 : 0; F[q] -= t; F[q + 1] += t; }
        d = F[q] - F[q + TW]; l = dz * m; t = d > l ? (d - l) * .3 : d < -l ? (d + l) * .3 : 0; if (t) { F[q] -= t * pin * (pn ? 1 : 2); F[q + TW] += t * pn * (pin ? 1 : 2); } } }
  }
  // Paint scorch (ch=0) or frost (ch=1)
  stain(cx, cy, r, amt, ch = 0) {
    const A = ch ? this.R : this.S, { X, Z, F, seed } = this, R = r * 1.9;
    const i0 = clamp(Math.floor(xCol(cx - R)), 0, TW - 1), i1 = clamp(Math.ceil(xCol(cx + R)), 0, TW - 1), j0 = clamp(Math.floor(zRow(-R)), 0, TH - 1), j1 = clamp(Math.ceil(zRow(R)), 0, TH - 1);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const q = j * TW + i, px = X[i] - cx, z = Z[j], a = Math.atan2(z, px), d = Math.hypot(px, (F[q] - cy) * .8, z) / r, ray = ch ? vfbm(X[i] * .3, (z - F[q]) * .3, seed + 7, 3) * .28 : vnoise(a * 4.2 + cx, 2.5, seed) * .38;   // soot flies out in rays, frost settles as a patch
      const v = amt * (1 - sm(ch ? .3 : .55, ch ? 1.6 : 1.75, d * (1 + ray))); if (v > A[q]) A[q] = v; if (ch) this.S[q] *= 1 - v * .7; else if (v > 0) this.R[q] *= 1 - v;
    }
    this._region(i0, i1, j0, j1, true);
  }
  _region(i0, i1, j0, j1, colourOnly) {
    i0 = clamp(i0, 0, TW - 1); i1 = clamp(i1, 0, TW - 1); j0 = clamp(j0, 0, TH - 1); j1 = clamp(j1, 0, TH - 1);
    const { F, O, X, Z, pa, pb, S, R } = this;
    for (let j = j0; j <= j1; j++) { const ja = Math.max(j - 1, 0), jb = Math.min(j + 1, TH - 1), iz = 1 / (Z[jb] - Z[ja]), jl = Math.max(j - 5, 0), jh = Math.min(j + 5, TH - 1);
      for (let i = i0; i <= i1; i++) { const q = j * TW + i, p = q * 4;
        if (!colourOnly) {
          const ia = i > 0 ? i - 1 : 0, ib = i < TW - 1 ? i + 1 : i, il = Math.max(i - 6, 0), ih = Math.min(i + 6, TW - 1), y = F[q];
          const conc = (F[j * TW + il] + F[j * TW + ih] + F[jl * TW + i] + F[jh * TW + i] + F[jl * TW + il] + F[jl * TW + ih] + F[jh * TW + il] + F[jh * TW + ih]) * .125 - y;
          pb[p] = hf((F[j * TW + ib] - F[j * TW + ia]) / (X[ib] - X[ia])); pb[p + 1] = hf((F[jb * TW + i] - F[ja * TW + i]) * iz); pb[p + 2] = hf(clamp(1 - conc * .16, .32, 1.12)); pb[p + 3] = this.gb ? hf(this.A[q]) : 0;
          pa[p] = hf(y); pa[p + 1] = hf(O[q] - y);
        }
        pa[p + 2] = hf(S[q]); pa[p + 3] = hf(R[q]);
      } }
    const d = this.dirty; if (!d) this.dirty = [i0, i1, j0, j1]; else { d[0] = Math.min(d[0], i0); d[1] = Math.max(d[1], i1); d[2] = Math.min(d[2], j0); d[3] = Math.max(d[3], j1); }
  }
  flush() {
    const d = this.dirty; if (!d) return false; this.dirty = null;
    for (const t of [this.ta, this.tb]) { if (!t.whole && (d[3] - d[2]) < TH - 1) for (let j = d[2]; j <= d[3]; j++) t.addUpdateRange((j * TW + d[0]) * 4, (d[1] - d[0] + 1) * 4); else { t.whole = true; t.clearUpdateRanges(); } t.needsUpdate = true; }
    return true;
  }
  resend() { for (const t of [this.ta, this.tb]) { t.whole = true; t.clearUpdateRanges(); t.needsUpdate = true; } this.tp.needsUpdate = true; }
  groundAt(x, z = 0) { const i = clamp(xCol(x), 0, TW - 1.001), j = clamp(zRow(z), 0, TH - 1.001), a = i | 0, b = j | 0, u = i - a, v = j - b, q = b * TW + a, F = this.F, y = lerp(lerp(F[q], F[q + 1], u), lerp(F[q + TW], F[q + TW + 1], u), v); if (!(this.gk > 0)) return y; const A = this.A; return y + this.gk * lerp(lerp(A[q], A[q + 1], u), lerp(A[q + TW], A[q + TW + 1], u), v); }
  slopeAt(x) { return (this.h(x + .6) - this.h(x - .6)) / 1.2; }
  update(world, dt) {
    // ease painted ground strips
    const P = this.patch, n = 480, W = world.W; let sig = world.patches.length; for (const p of world.patches) sig = (sig * 31 + p.x * 7 + p.w * 3 + p.type.length * 5 + (+p.id || 0)) % 1e9;
    if (sig !== this.psig) { this.psig = sig; this.patchLive = 2.5; }
    if (this.patchLive > 0) {
      this.patchLive -= Math.max(dt, .008); const k = 1 - Math.exp(-dt * 4);
      for (let i = 0; i < n; i++) { const x = (i + .5) / n * W; let a = 0, b = 0, c = 0, d = 0;
        for (const p of world.patches) { const v = 1 - sm(p.w * .5 - .8, p.w * .5 + .5, Math.abs(x - p.x)); if (v <= 0) continue; if (p.type === 'oil') a = Math.max(a, v); else if (p.type === 'wet') b = Math.max(b, v); else if (p.type === 'frost') c = Math.max(c, v); else d = Math.max(d, v); }
        const q = i * 4; P[q] += (a - P[q]) * k; P[q + 1] += (b - P[q + 1]) * k; P[q + 2] += (c - P[q + 2]) * k; P[q + 3] += (d - P[q + 3]) * k; for (let m = 0; m < 4; m++) this.patch8[q + m] = P[q + m] * 255; }
      this.tp.needsUpdate = true;
    }
    if ((this.tick = (this.tick | 0) + 1) % 20 === 0) { let a = -1, b = -1; for (let i = 0; i < world.N; i++) if (Math.abs(world.h[i] - this.hc[i]) > .02) { if (a < 0) a = i; b = i; } if (a >= 0) this.carve({ x0: a * world.dx - .5, x1: b * world.dx + .5, r: Math.min(8, (b - a) * world.dx * .5 + 1) }, world); }
    let live = false; if (this.gb) { live = true; this.gt += dt; const t = clamp(this.gt / .36, 0, 1); this.gk = this.u.uGrow.value = (1 - t) * (1 - t) * (1 + 2 * t); if (t >= 1) { const b = this.gb; for (let j = b[2]; j <= b[3]; j++) this.A.fill(0, j * TW + b[0], j * TW + b[1] + 1); this.gb = null; this.gk = this.u.uGrow.value = 0; } }
    this.grew = live; return this.flush() || live;
  }
  // A wall of ice: values above 1 in the frost channel are drawn as ice. A later blast through it brings the earth back.
  ice(x, w) { const { X, Z, F, R, O } = this, j0 = clamp(Math.floor(zRow(-w * 1.6 - 4)), 0, TH - 1), j1 = clamp(Math.ceil(zRow(w * 2 + 8)), 0, TH - 1), i0 = clamp(Math.floor(xCol(x - w * 1.3)), 0, TW - 1), i1 = clamp(Math.ceil(xCol(x + w * 1.3)), 0, TW - 1); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const q = j * TW + i, up = F[q] - O[q]; R[q] = Math.max(R[q], 2 * sm(.8, 3, up) * (1 - sm(w * .95, w * 1.3, Math.abs(X[i] - x))) * (1 - sm(w * .9, w * 2 + 6, Z[j]))); } this._region(i0, i1, j0, j1, true); }
  _mesh(tex, tier) {
    const cols = [], rows = [], ws = tier === 'high' ? 1 : tier === 'medium' ? 2 : 2, os = tier === 'high' ? 2 : 4, rs = tier === 'high' ? 1 : 2;
    for (let i = 0; i < TW; i++) if (i < IL ? i % os === 0 : i > IR ? (i - IR) % os === 0 || i === TW - 1 : (i - IL) % ws === 0) cols.push(i);
    for (let j = 0; j < TH; j++) if ((j - JB) % rs === 0 || j === 0 || j === TH - 1) rows.push(j);
    const nc = cols.length, nr = rows.length, pos = new Float32Array(nc * nr * 3), uv = new Float32Array(nc * nr * 2);
    rows.forEach((j, b) => cols.forEach((i, a) => { const q = b * nc + a; pos[q * 3] = this.X[i]; pos[q * 3 + 1] = 0; pos[q * 3 + 2] = this.Z[j]; uv[q * 2] = (i + .5) / TW; uv[q * 2 + 1] = (j + .5) / TH; }));
    const idx = [], quad = (sc, sr, r0, r1, c0, c1) => { for (let b = r0 + Math.floor((r1 - r0 - 1) / sr) * sr; b >= r0; b -= sr) for (let a = c0; a < c1; a += sc) { const e = Math.min(a + sc, nc - 1), f = Math.min(b + sr, nr - 1), A = b * nc + a, B = b * nc + e, C = f * nc + a, D = f * nc + e; if ((a / sc + b / sr) & 1) idx.push(A, C, B, B, C, D); else idx.push(A, C, D, A, D, B); } };
    quad(1, 1, 0, nr - 1, 0, nc - 1); const full = idx.length;
    const rA = rows.findIndex(j => this.Z[j] > -75), rB = rows.findIndex(j => this.Z[j] > 60), cA = cols.findIndex(i => this.X[i] > -70), cB = cols.findIndex(i => this.X[i] > this.world.W + 70);
    quad(1, 1, rA, rB, cA, cB); const coarse = idx.length - full;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(pos.length).fill(0).map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx); g.setDrawRange(0, full);
    const b = this.b, C = h => ({ value: new THREE.Color(h) }), kind = { salt: 0, rust: 1, rime: 2, drown: 3, caul: 4 }[this.world.biome] || 0;
    this.u = { uGrow: { value: 0 }, uSit: { value: Array.from({ length: 6 }, () => new THREE.Vector4()) }, tGround: { value: tex.make('ground', 512, kind, 'ground' + kind) }, tRock: { value: tex.make('rock', 512) }, tPatch: { value: this.tp },
      uA: C(b.a), uB: C(b.b), uRock: C(b.rock), uSoil: C(b.soil), uS0: C(b.strata[0]), uS1: C(b.strata[1]), uS2: C(b.strata[2]), uS3: C(b.strata[3]),
      uTer: { value: new THREE.Vector4(b.tile, b.nk, b.rockAt, b.strataK) }, uTer2: { value: new THREE.Vector4(b.wet, b.rough, this.world.W, kind) },
      uTank: { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, -999, 1, 0)) }, uHot: { value: Array.from({ length: 4 }, () => new THREE.Vector4(0, 0, 1, 0)) } };
    const m = this.mat = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 }); if (tier !== 'high') m.defines.LITE = 1;
    const vert = s => s.replace('#include <common>', '#include <common>\n' + VERT_PARS).replace('#include <begin_vertex>', 'vFuv = uv; vec3 transformed = vec3(position.x, texture2D(tField, uv).r + (uGrow > 0. ? texture2D(tFieldN, uv).a*uGrow : 0.), position.z); for(int i=0;i<6;i++) if(uSit[i].w > 0.) transformed.y = mix(transformed.y, uSit[i].y - .05 + (position.x-uSit[i].x)*uSit[i].z, sitK(uSit[i], position.xz));');
    m.onBeforeCompile = s => { share(s); Object.assign(s.uniforms, this.u);
      s.vertexShader = vert(s.vertexShader).replace('#include <beginnormal_vertex>', 'vec4 fN = texture2D(tFieldN, uv); vec3 objectNormal = normalize(vec3(-fN.x, 1., -fN.y));');
      s.fragmentShader = s.fragmentShader.replace('#include <clipping_planes_pars_fragment>', FRAG_PARS)
        .replace('#include <map_fragment>', 'shadeTerrain(vFogW); diffuseColor.rgb = tAlb;')
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = tRough;')
        .replace('#include <lights_fragment_maps>', AMB('tN'))
        .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize((viewMatrix*vec4(tN,0.)).xyz); vec3 nonPerturbedNormal = normal;').replace('#include <normal_fragment_maps>', '')
        .replace('#include <aomap_fragment>', `reflectedLight.indirectDiffuse *= tAO; reflectedLight.indirectSpecular *= tAO*mix(.5,1.,tAO); reflectedLight.directDiffuse += tAlb*flashLight(vFogW, tN);
          { float th = texture2D(tNoise, vFogW.xz*.05 + uTime*.004).r*9. + (1.-saturate(dot(normal, normalize(vViewPosition))))*5.; reflectedLight.indirectSpecular *= mix(vec3(1.), .5+1.1*(.5+.5*cos(vec3(0.,2.1,4.2)+th*2.)), tOil*.4); } totalEmissiveRadiance += tEm;`); };
    const mesh = this.mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.receiveShadow = mesh.castShadow = true;
    const dm = new THREE.MeshDepthMaterial({ side: THREE.BackSide }); dm.onBeforeCompile = s => { share(s); s.uniforms.uGrow = this.u.uGrow; s.uniforms.uSit = this.u.uSit; s.vertexShader = vert(s.vertexShader).replace('varying vec2 vFuv;', '').replace('vFuv = uv;', ''); }; mesh.customDepthMaterial = this.dmat = dm;
    mesh.onBeforeShadow = () => g.setDrawRange(full, coarse); mesh.onAfterShadow = () => g.setDrawRange(0, full);
    this.group.add(mesh);
  }
  // Far country: a coarse static height mesh, shaped per biome.
  _backdrop(tex) {
    const nx = this.hi ? 260 : 190, nz = this.hi ? 56 : 44, W = this.world.W, pos = [], idx = [], kind = this.b.ridge.kind, s = this.seed + 300, base = lerp(this.minH, this.meanH, .5);
    for (let j = 0; j < nz; j++) { const t = j / (nz - 1), z = -205 - Math.pow(t, 1.5) * 1150, spread = 700 + t * 1500;
      for (let i = 0; i < nx; i++) { const x = W / 2 + (i / (nx - 1) * 2 - 1) * spread; let y; const n = vfbm(x * .0035, z * .0045, s, 5), rise = sm(-250, -620, -(-z) * 1) || sm(250, 620, -z);
        const near = sm(215, 330, -z);
        if (kind === 1) { const m = vfbm(x * .0042, z * .0034, s + 9, 4); const rim = vfbm(x * .021, z * .017, s + 17, 4) * .075, st = (v, w) => sm(v - w, v + w, m + rim); y = (st(.03, .06) * 32 + st(.12, .05) * 28 + st(.21, .055) * 32) * rise + n * 16 + vfbm(x * .03, z * .024, s + 23, 3) * 9 * rise; }
        else if (kind === 2) { const r = 1 - Math.abs(vfbm(x * .0040, z * .0040, s + 9, 5)) * 2.4; const r2 = 1 - Math.abs(vfbm(x * .011, z * .010, s + 31, 4)) * 2; y = (Math.pow(clamp(r, 0, 1), 1.5) * 74 + clamp(r, 0, 1) * clamp(r2, 0, 1) * 34) * rise + n * 16; }
        else if (kind === 3) { const r = 1 - Math.abs(vfbm(x * .005, z * .005, s + 9, 5)) * 2.6, c = Math.hypot(x - W / 2 - 260, z + 980); y = Math.pow(clamp(r, 0, 1), 2) * 70 * rise + clamp(1 - c / 420, 0, 1) ** 1.6 * 230 * (c < 52 ? .84 : 1) + n * 14; }
        else { const m = vfbm(x * .003, z * .004, s + 9, 5); y = Math.max(0, m + .06) * 120 * rise + n * 12; }
        pos.push(x, base - 10 + near * 9 + y * near, z); } }
    for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i; idx.push(a, a + 1, a + nx, a + 1, a + nx + 1, a + nx); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    const b = this.b, m = this.bmat = new THREE.MeshStandardMaterial({ roughness: .95 }), C = h => ({ value: new THREE.Color(h) });
    m.onBeforeCompile = s => { share(s); Object.assign(s.uniforms, { tRock: this.u.tRock, uA: C(b.a), uB: C(b.b), uRock: C(b.rock), uS0: C(b.strata[0]), uS2: C(b.strata[2]), uSK: { value: b.strataK } });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vNw;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvNw = normal;');
      s.fragmentShader = s.fragmentShader.replace('#include <clipping_planes_pars_fragment>', 'varying vec3 vNw; uniform sampler2D tNoise, tRock; uniform vec3 uA,uB,uRock,uS0,uS2; uniform float uSK;')
        .replace('#include <map_fragment>', `vec3 wp=vFogW; vec4 nA=texture2D(tNoise, wp.xz*.004), r1=texture2D(tRock, vec2(wp.x+wp.z*.4, wp.y*1.6)*.011), r2=texture2D(tRock, wp.xz*.017); float st=1.-normalize(vNw).y; float rw=smoothstep(.06,.26,st+(r2.b-.5)*.2);
          float bk=texture2D(tNoise, vec2(wp.y*.011+nA.g*.25,.37)).r; vec3 rk=mix(uRock, mix(uS2,uS0,smoothstep(.42,.58,bk)), uSK*.8)*mix(.5,1.45,r1.b);
          diffuseColor.rgb=mix(mix(uA,uB,nA.r)*mix(.8,1.2,r2.b), rk, rw); vec3 bN=normalize(vNw+vec3((r1.x-.5)*1.4*rw+(r2.x-.5)*.5,0.,(r1.y-.5)*1.2*rw+(r2.y-.5)*.5));`)
        .replace('#include <lights_fragment_maps>', AMB('bN')).replace('#include <normal_fragment_begin>', 'vec3 normal=normalize((viewMatrix*vec4(bN,0.)).xyz); vec3 nonPerturbedNormal=normal;').replace('#include <normal_fragment_maps>', ''); };
    const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; this.group.add(mesh); this.back = mesh;
  }
  dispose() { this.group.traverse(o => o.geometry?.dispose()); this.mat.dispose(); this.dmat.dispose(); this.bmat.dispose(); this.ta.dispose(); this.tb.dispose(); this.tp.dispose(); }
}
