// Shells in flight: one ribbon per shell through the path it really flew, plus a tracer glow locked to its tail.
// Everything is rebuilt from stored path points each frame, with no random numbers, so nothing can flicker. One mesh, one draw.
import * as THREE from 'three';
import { U, ATMOS, shaderMat } from './glsl.js';

const S = { SMOKE: 0, FIRE: 1, VOLT: 2, ORB: 3 };
// c smoke colour, a its density, life seconds, w width at shell and at the end, e light colour, h seconds the light lasts, g glow radius, st style
const K = (st, c, a, life, w0, w1, e, h, g) => ({ st, c, a, life, w0, w1, e, h, g });
const LOOK = {
  shell: K(S.SMOKE, [.78, .76, .73], .62, 1.7, .13, .62, [3.4, 1.5, .42], .07, .62),
  dart: K(S.SMOKE, [.84, .84, .85], .60, 1.3, .07, .40, [3.6, 2.2, 1.0], .06, .48),
  drill: K(S.SMOKE, [.46, .36, .27], .66, 1.3, .16, .60, [3.2, 1.2, .3], .06, .58),
  bomblet: K(S.SMOKE, [.72, .69, .66], .50, .9, .12, .42, [3.0, 1.2, .3], .06, .60),
  fire: K(S.FIRE, [.05, .042, .038], .55, 1.5, .46, .85, [1, 1, 1], .55, 1.25),
  oil: K(S.SMOKE, [.012, .010, .009], .85, .75, .26, .10, null, 0, 0),
  ice: K(S.SMOKE, [.70, .88, 1.0], .62, 1.1, .20, .55, [.35, 1.1, 2.0], .28, .80),
  snow: K(S.SMOKE, [.95, .98, 1.05], .66, 1.0, .30, .70, null, 0, 0),
  volt: K(S.VOLT, [.2, .3, .5], .10, .55, .42, .34, [1.0, 2.3, 6.0], .55, 1.25),
  water: K(S.SMOKE, [.48, .66, .74], .70, .7, .30, .14, null, 0, 0),
  rock: K(S.SMOKE, [.40, .33, .26], .60, 1.1, .26, .70, null, 0, 0),
  dirt: K(S.SMOKE, [.24, .16, .10], .66, 1.0, .28, .66, null, 0, 0),
  orb: K(S.ORB, [.12, .06, .22], .16, .95, .42, .08, [1.9, .75, 5.0], .95, 1.35),
  clock: K(S.SMOKE, [.80, .72, .55], .50, 1.2, .12, .48, [2.6, 1.6, .45], .20, .75),
};
const P = 84, RMAX = 56, QMAX = 2600, F = 14;   // points per ribbon, ribbons, quads, floats per vertex

export class Trails {
  constructor() {
    this.a = new Float32Array(QMAX * 4 * F); this.b = new THREE.InterleavedBuffer(this.a, F); this.b.setUsage(THREE.DynamicDrawUsage); const g = this.g = new THREE.BufferGeometry();
    ['position', 'aU', 'aC', 'aE'].forEach((n, i) => g.setAttribute(n, new THREE.InterleavedBufferAttribute(this.b, i ? 4 : 2, i ? i * 4 - 2 : 0)));
    const ix = new Uint16Array(QMAX * 6); for (let i = 0; i < QMAX; i++) ix.set([0, 1, 2, 2, 1, 3].map(k => k + i * 4), i * 6); g.setIndex(new THREE.BufferAttribute(ix, 1));
    this.mat = shaderMat({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: U,
      vertexShader: 'attribute vec4 aU,aC,aE; varying vec4 vU,vC,vE; void main(){ vU=aU; vC=aC; vE=aE; gl_Position=projectionMatrix*viewMatrix*vec4(position.xy,aU.w>9.5?aU.z:0.,1.); }',
      fragmentShader: ATMOS + /* glsl */`
      uniform sampler2D tNoise; varying vec4 vU,vC,vE;   // vU: across -1..1, metres along the path, age 0..1, style; vE: light colour, heat 1..0
      vec3 fire(float x){ return vec3(5.2,1.35,.12)*pow(x,1.2) + vec3(2.2,2.6,1.1)*pow(max(x-.55,0.)*2.2,2.) + vec3(.6,.04,.0)*smoothstep(0.,.3,x); }
      void main(){
        if(vU.w > 9.5){ float r=max(0.,1.-length(vU.xy)); r*=r; gl_FragColor=vec4(vE.rgb*(r*.30+r*r*r*1.5),0.); return; }
        float s=abs(vU.x), age=vU.z, rag=smoothstep(.01,.20,age), n=texture2D(tNoise, vec2(vU.y*.055, vU.x*.07+.37)).r, m=texture2D(tNoise, vec2(vU.y*.16+age*.06, vU.x*.17+.71)).r;
        float x=vU.x+(n-.5)*1.5*rag; s=min(1.,max(abs(x),s*s));   // the column wanders inside its ribbon
        // smoke: solid line at the shell, softly ragged with age
        float q=(1.-s) - ((m-.42)*1.5+(n-.5)*.5)*rag; float body=smoothstep(.0,.45+.4*age,q)*smoothstep(1.,.8,abs(vU.x))*mix(1.,clamp(.35+1.5*(m-.12),.3,1.25),rag); float up=vC.a<0.?0.:1.;
        vec3 smoke=vC.rgb*(uKeyCol*.20*(.55+.65*x*up)+uAmb*(.85+.35*x*up))*mix(1.,.62+.8*m,rag); float al=clamp(abs(vC.a)*body,0.,1.); vec3 col=smoke*al; float core=1.-s, h=max(vE.a,0.);   // clamped here, not per vertex, or the light would jump whenever a path point is added
       
        if(vU.w<.5) col+=vE.rgb*h*h*smoothstep(.15,.9,core);
        else if(vU.w<1.5){ float f=texture2D(tNoise, vec2(vU.y*.050+uTime*.55, vU.x*.20+.13)).r; float x=smoothstep(0.,.75,core)*(.30+.72*h) - (f-.36)*(1.7*(1.-h)+.35*smoothstep(1.,.8,h)) - (1.-h)*.34; x=clamp(x,0.,1.)*smoothstep(0.,.18,h); col+=fire(x); al=max(al,smoothstep(.02,.4,x)*.88); }
        else if(vU.w<2.5){ float w=(texture2D(tNoise, vec2(vU.y*.11, .21)).r-.5)*3.2*(1.-h)*smoothstep(1.,.85,h)+ (texture2D(tNoise, vec2(vU.y*.31, .63)).r-.5)*1.4*(1.-h); float d=abs(vU.x-clamp(w,-.75,.75)); col+=vE.rgb*(smoothstep(.26,.05,d)*1.7*h + pow(core,2.)*.26*h) + vec3(1.3)*smoothstep(.13,.0,d)*h; }
        else { col+=vE.rgb*(core*core*.55*h + smoothstep(.62,.95,core)*1.0*h*h); }
        gl_FragColor=vec4(col,al);
      }` });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 79; this.mesh.visible = false;
    this.free = Array.from({ length: RMAX }, () => ({ p: new Float32Array(P * 4) })); this.live = new Map(); this.old = [];
  }
  _end(id) { const r = this.live.get(id); if (r) { this.live.delete(id); r.te = this.t; this.old.push(r); } }
  _add(r, x, y, t, d) { const k = r.i * 4, p = r.p; p[k] = x; p[k + 1] = y; p[k + 2] = t; p[k + 3] = d; r.i = (r.i + 1) % P; if (r.n < P) r.n++; r.lx = x; r.ly = y; r.d = d; }
  // shots: list with .px/.py drawn position; k: line width in world units that keeps a ribbon visible at any zoom
  update(world, dt, k, pos, kt = k) {
    const t = this.t = (this.t || 0) + dt, A = this.a; for (const r of this.live.values()) r.seen = false;
    for (const o of world.shots) {
      const L = LOOK[o.look] || LOOK.shell, q = pos(o); let r = this.live.get(o.id); if (r && Math.hypot(q.x - r.hx, q.y - r.hy) > 24) { this._end(o.id); r = null; }
      if (!r) { r = this.free.pop() || (this.old.length ? this.old.shift() : null); if (!r) continue; r.n = r.i = 0; r.te = -1; r.L = L; r.sz = Math.min(2, Math.max(.62, o.size || 1)); this.live.set(o.id, r); this._add(r, q.x, q.y, t, (o.id * 7.3) % 40); }
      const sp = Math.hypot(o.vx, o.vy); r.seen = true; r.L = L; r.hx = q.x; r.hy = q.y; r.ht = t; r.a = q.a; if (Math.hypot(q.x - r.lx, q.y - r.ly) > Math.max(.9, sp * L.life / (P - 8))) this._add(r, q.x, q.y, t, r.d + Math.hypot(q.x - r.lx, q.y - r.ly));
    }
    for (const [id, r] of this.live) if (!r.seen) this._end(id);
    let n = 0; const wind = (world.wind || 0) * .22, X = this._x ||= new Float32Array((P + 1) * 4);
    const V = (o, x, y, a, b, c, d, c0, c1, c2, ca, e, h) => { A[o] = x; A[o + 1] = y; A[o + 2] = a; A[o + 3] = b; A[o + 4] = c; A[o + 5] = d; A[o + 6] = c0; A[o + 7] = c1; A[o + 8] = c2; A[o + 9] = ca; A[o + 10] = e ? e[0] : 0; A[o + 11] = e ? e[1] : 0; A[o + 12] = e ? e[2] : 0; A[o + 13] = h; };
    const strip = (r, live) => {
      const L = r.L, p = r.p; let m = 0; if (live || r.hx != null) { X[0] = r.hx; X[1] = r.hy; X[2] = r.ht; X[3] = r.d + Math.hypot(r.hx - r.lx, r.hy - r.ly); m = 1; }
      for (let j = 1; j <= r.n; j++) { const q = ((r.i - j + P) % P) * 4; if (m === 1 && Math.hypot(p[q] - X[0], p[q + 1] - X[1]) < .02) continue; const o = m * 4; X[o] = p[q]; X[o + 1] = p[q + 1]; X[o + 2] = p[q + 2]; X[o + 3] = p[q + 3]; m++; if (t - p[q + 2] > L.life) break; }
      if (m < 2) return t - X[2] < L.life; const te = r.te >= 0 ? Math.min(1, (t - r.te) / .28) : -1, cut = te * 16 + 2, W = kt * r.sz, c = L.c; let ox = 0, oy = 0, po = -1;
      for (let j = 0; j < m; j++) {
        const o = j * 4, a = Math.max(j - 1, 0) * 4, b = Math.min(j + 1, m - 1) * 4; let tx = X[a] - X[b], ty = X[a + 1] - X[b + 1]; const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l; if (j && tx * ox + ty * oy < -.2) { tx = ox; ty = oy; } ox = tx; oy = ty;
        const e = te < 0 ? 1 : Math.min(1, (X[3] - X[o + 3]) / cut), end = te < 0 ? 1 : e * e * (3 - 2 * e) * (1 - te * .45);   // shell gone: the tip dissolves back along the path
        const age = Math.max(0, t - X[o + 2]), u = Math.min(1, age / L.life), w = (L.w0 + (L.w1 - L.w0) * Math.sqrt(u)) * W * (.35 + .65 * end), up = tx >= 0 ? 1 : -1, nx = -ty * w * up, ny = tx * w * up, x = X[o] + wind * age * u, y = X[o + 1] + .35 * age * u, f = 1 - u, al = L.a * f * Math.min(1, f * 1.6) * end, h = L.h ? (1 - age / L.h) * end : 0, v0 = (n * 4) * F;
        if (j && n < QMAX - RMAX) { V(v0 + F * 2, x + nx, y + ny, 1, X[o + 3], u, L.st, c[0], c[1], c[2], al, L.e, h); V(v0 + F * 3, x - nx, y - ny, -1, X[o + 3], u, L.st, c[0], c[1], c[2], al, L.e, h); n++; }
        if (j < m - 1 && n < QMAX - RMAX) { const q = n * 4 * F; V(q, x + nx, y + ny, 1, X[o + 3], u, L.st, c[0], c[1], c[2], al, L.e, h); V(q + F, x - nx, y - ny, -1, X[o + 3], u, L.st, c[0], c[1], c[2], al, L.e, h); } po = o;
      }
      return t - X[2] < L.life;
    };
    for (let i = this.old.length; i-- > 0;) if (!strip(this.old[i], false)) { const r = this.old.splice(i, 1)[0]; r.hx = null; this.free.push(r); }
    for (const r of this.live.values()) strip(r, true);
    // tracer glow sits on the tail of the shell and never changes brightness
    for (const r of this.live.values()) { const L = r.L; if (!L.g || n >= QMAX) continue; const s = L.g * k * r.sz * 1.25, bx = r.hx - Math.cos(r.a) * .42 * k * r.sz, by = r.hy - Math.sin(r.a) * .42 * k * r.sz, e = L.st === S.FIRE ? [4.4, 1.7, .42] : L.e, q = n * 4 * F; for (let j = 0; j < 4; j++) { const a = j & 1 ? -1 : 1, b = j & 2 ? -1 : 1; V(q + F * j, bx + a * s, by + b * s, a, b, .2 + .6 * k * r.sz, 10, 0, 0, 0, 0, e, 1); } n++; }
    this.mesh.visible = n > 0; this.count = n; this.g.setDrawRange(0, Math.max(1, n) * 6); if (n) { this.b.clearUpdateRanges(); this.b.addUpdateRange(0, n * 4 * F); this.b.needsUpdate = true; }
  }
  dispose() { this.g.dispose(); this.mat.dispose(); }
}
