// All textures are baked on the GPU at load: tileable noise, ground detail, rock, metal wear, water, smoke atlas.
import * as THREE from 'three';
import { NOISE } from './glsl.js';

const FRAG = {
  noise: `vec4 bake(vec2 p){ return vec4(fbm(p*4.,4.,7)*.75+.5, fbm(p*8.+3.,8.,6)*.75+.5, bil(p*6.,6.,6)*.8, 1.-wor(p*24.,24.).x); }`,
  ground: `  float peb(vec2 p,float n,float dens){ vec3 w=wor(p*n,n); return step(w.z,dens)*sqrt(max(0.,1.-w.x*w.x*(6.+w.z*30.))); }
  float H(vec2 p, out float alb){ alb=.5; float f=fbm(p*6.,6.,6);
#if KIND==0
{ vec2 q=p+vec2(fbm(p*5.,5.,3),fbm(p*5.+9.,5.,3))*.05; vec3 w=wor(q*6.,6.); float e=w.y-w.x; float r=(1.-smoothstep(.0,.16,e)); float c=(1.-smoothstep(.0,.022,e));
      vec3 w2=wor(q*19.,19.); float r2=1.-smoothstep(0.,.13,w2.y-w2.x);
      float g=bil(p*40.,40.,3); alb=.5+r*.20-c*.36+f*.5+(w.z-.5)*.16+r2*.06-g*.07; return r*.34-c*.30+r2*.10+f*.38+g*.10+peb(p,40.,.07)*.14; }
#elif KIND==1
{ float rip=sin((p.y*22.+fbm(p*4.,4.,4)*3.2)*6.2832)*.5+.5; float g=bil(p*48.,48.,3); float s=peb(p,30.,.22), s2=peb(p+.31,11.,.16), s3=peb(p+.7,70.,.3);
      alb=.5+f*.6+s*.10-s2*.14-g*.1+rip*.06; return rip*.10+f*.4+s*.22+s2*.42+s3*.08+g*.06; }
#elif KIND==2
{ vec2 q=vec2(p.x*3.,p.y*9.); float w=fbm(q+vec2(fbm(p*3.,3.,3)*1.2,0.),3.*3.,4); float d=fbm(vec2(p.x*4.,p.y*12.)+f*.7,12.,5); alb=.5+d*.35+f*.15; return d*.8+f*.3+gn(p*90.,90.)*.05; }
#elif KIND==3
{ vec3 w=wor(p*9.+f*.6,9.); float e=w.y-w.x; float c=1.-smoothstep(0.,.05,e); float s=peb(p,26.,.18), s2=peb(p+.4,60.,.25); float g=bil(p*30.,30.,4);
      alb=.5+f*.7-c*.10+s*.22+s2*.10-g*.2; return f*.6-c*.10+s*.3+s2*.12+g*.22; }
#else
    vec2 q=p+vec2(fbm(p*6.,6.,4),fbm(p*6.+4.,6.,4))*.045; vec3 w=wor(q*7.,7.); float e=w.y-w.x; float c=1.-smoothstep(0.,.07,e); float g=bil(p*26.,26.,5);
    alb=.5+f*.5-c*.35+(w.z-.5)*.2-g*.15; return w.z*.22-c*.55+f*.4+g*.35;
#endif
  }
  vec4 bake(vec2 p){ float a; float h=H(p,a); return vec4(h,a,h*.6+.45,1.); }`,
  rock: `float H(vec2 p){ vec2 q=p+vec2(fbm(p*3.,3.,3),fbm(p*3.+5.,3.,3))*.08; vec3 w=wor(vec2(q.x*5.,q.y*8.),40.); vec3 w1=wor(q*8.,8.); vec3 w2=wor(q*21.+3.,21.); float f=fbm(p*5.,5.,7);
    return w1.x*.55+w1.z*.25+w2.x*.22+w2.z*.1+f*.8+bil(p*32.,32.,3)*.16; }
  vec4 bake(vec2 p){ float h=H(p); vec3 w1=wor((p+vec2(fbm(p*3.,3.,3),fbm(p*3.+5.,3.,3))*.08)*8.,8.); return vec4(h,clamp(.5+fbm(p*9.,9.,6)*.7+(w1.z-.5)*.2-(1.-smoothstep(0.,.1,w1.y-w1.x))*.3,0.,1.),h*.6,1.); }`,
  metal: `vec4 bake(vec2 p){ float chips=fbm(p*14.,14.,6)*.9+.5; float grime=fbm(p*vec2(5.,3.)+2.,15.,6)*.8+.5; vec2 s=vec2(p.x*60.,p.y*3.); float scr=smoothstep(.36,.46,gn(vec2(p.x*24.+p.y*3.,p.y*6.),24.*3.)); float streak=fbm(vec2(p.x*32.,p.y*2.),32.,4)*.9+.5;
    return vec4(chips,grime,streak,.5+gn(p*48.,48.)*.4+scr*.3); }`,
  water: `float H(vec2 p){ return fbm(p*5.,5.,6)+ .4*bil(p*7.+3.,7.,4); }
  vec4 bake(vec2 p){ float h=H(p); vec3 w=wor(p*9.+fbm(p*6.,6.,3)*.8,9.); return vec4(h,smoothstep(.12,.0,w.y-w.x),h*.5+.5,1.); }`,
  // 4x4 atlas of puffs: rg normal, b density, a internal detail
  smoke: `vec2 cellId;
  float puff(vec2 q,float s){ float r=length(q); float a=0.; vec2 w=q+vec2(fbm(q*2.+s*7.,97.,4),fbm(q*2.+s*13.+4.,97.,4))*.42; float R=length(w); float b=1.-bil(q*2.3+s*17.,97.,5)*1.05; float lumps=0.;
    for(int i=0;i<7+uZ;i++){ vec2 c=(h2(vec2(float(i),s*3.+1.),97.)-.5)*1.02; float rr=.26+h2(vec2(s,float(i)+9.),97.).x*.24; float d=1.-length(w-c)/rr; lumps=max(lumps,sqrt(max(d,0.))*rr*1.9);} 
    float body=sqrt(max(0.,.66-R*R))*.85; return (max(body,lumps*.85)*.8+b*.24*smoothstep(.95,.2,R))*smoothstep(.98,.55,r); }
  vec4 bake(vec2 p){ vec2 c=floor(p*4.); vec2 q=(fract(p*4.)*2.-1.)*1.04; float s=c.x+c.y*4.+1.; float h=puff(q,s); float edge=smoothstep(1.,.80,max(abs(q.x),abs(q.y))); return vec4(h,clamp(h*1.15-.08,0.,1.)*edge,bil(q*3.+s*5.,97.,5),1.); }`,
};

// Second pass: slopes from the baked height, so the costly noise is evaluated (and compiled) once.
const NRM = { ground: [34, 512], rock: [26, 512], water: [9, 256], smoke: [0, 0] };
const NFRAG = `uniform sampler2D t; uniform float k, e; void main(){ vec4 c=texture2D(t,vUv); vec2 n;
  if(k>0.) n=vec2(c.r-texture2D(t,vUv+vec2(e,0.)).r, c.r-texture2D(t,vUv+vec2(0.,e)).r)*k;
  else { vec2 q=(fract(vUv*4.)*2.-1.)*1.04; float d=1./1024.; n=vec2(texture2D(t,vUv-vec2(d,0.)).r-texture2D(t,vUv+vec2(d,0.)).r, texture2D(t,vUv-vec2(0.,d)).r-texture2D(t,vUv+vec2(0.,d)).r)/(d*16.)*.36+q*.6; }
  n/=sqrt(1.+dot(n,n)); gl_FragColor=vec4(n*.5+.5,clamp(c.g,0.,1.),clamp(c.b,0.,1.)); }`;
const VERT = 'varying vec2 vUv; void main(){ vUv=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }';

const BASE = { depthTest: false, depthWrite: false, blending: THREE.NoBlending, vertexShader: VERT };

export class Textures {
  constructor(renderer, aniso = 4) {
    this.r = renderer; this.t = {};
    this.scene = new THREE.Scene(); this.cam = new THREE.Camera();
    const g = this.geo = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    this.quad = new THREE.Mesh(g); this.quad.frustumCulled = false; this.scene.add(this.quad); this.todo = new Set();
    this.aniso = Math.min(aniso, renderer.capabilities.getMaxAnisotropy());
    this.nm = new THREE.ShaderMaterial({ ...BASE, uniforms: { t: { value: null }, k: { value: 0 }, e: { value: 1 } }, fragmentShader: 'precision highp float; varying vec2 vUv;' + NFRAG });
  }
  // Returns the texture at once and only starts its shader compiling; draw() fills it when the driver is done.
  make(name, size, kind = 0, key = name) {
    let rt = this.t[key];
    if (!rt) {
      rt = this.t[key] = new THREE.WebGLRenderTarget(size, size, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: name === 'smoke' ? 1 : this.aniso });
      rt.userData = { name, kind }; this._start(rt);
    }
    return rt.texture;
  }
  _start(rt) {
    const { name, kind } = rt.userData, r = this.r, old = r.getRenderTarget(), P = r.info.programs, n = P.length;
    const m = rt.userData.m = new THREE.ShaderMaterial({ ...BASE, defines: { KIND: kind }, fragmentShader: 'precision highp float; precision highp int; varying vec2 vUv;' + NOISE + FRAG[name] + 'void main(){ gl_FragColor=bake(vUv); }' });
    r.setRenderTarget(rt); this.quad.material = m; r.compile(this.scene, this.cam); if (!this.np) { this.quad.material = this.nm; r.compile(this.scene, this.cam); } rt.userData.p = P.slice(n); this.np ||= P.at(-1); r.setRenderTarget(old); this.todo.add(rt);
  }
  ready(key) { const f = rt => this.np.isReady() && rt.userData.p.every(p => p.isReady()); if (key) { const rt = this.t[key]; return !this.todo.has(rt) || f(rt); } for (const rt of this.todo) if (!f(rt)) return false; return true; }
  draw(key) { for (const rt of key ? [this.t[key]] : [...this.todo]) if (this.todo.delete(rt)) this._draw(rt); }
  _draw(rt) {
    const { name, m } = rt.userData, two = NRM[name], r = this.r, old = r.getRenderTarget();
    const tmp = two && new THREE.WebGLRenderTarget(rt.width, rt.height, { type: THREE.HalfFloatType, depthBuffer: false, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping });
    this.quad.material = m; r.setRenderTarget(tmp || rt); r.render(this.scene, this.cam);
    if (two) { const n = this.nm; n.uniforms.t.value = tmp.texture; n.uniforms.k.value = two[0]; n.uniforms.e.value = 1 / (two[1] || 1); this.quad.material = n; r.setRenderTarget(rt); r.render(this.scene, this.cam); tmp.dispose(); }
    r.setRenderTarget(old); m.dispose(); rt.userData.m = rt.userData.p = null;
  }
  rebake() { this.np = null; for (const k in this.t) this._start(this.t[k]); this.draw('noise'); }
  dispose() { for (const k in this.t) { this.t[k].userData.m?.dispose(); this.t[k].dispose(); } this.t = {}; this.todo.clear(); this.nm.dispose(); this.geo.dispose(); }
}
