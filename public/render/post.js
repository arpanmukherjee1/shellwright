// HDR target, one reduced-resolution bloom chain, one final pass (shock warp, edge filter, tone map, grade, vignette, grain).
import * as THREE from 'three';

const VS = 'varying vec2 vUv; void main(){ vUv=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }';
export class Post {
  constructor(renderer) {
    this.r = renderer; const gl = renderer.getContext(); this.half = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float')); this.type = this.half ? THREE.HalfFloatType : THREE.UnsignedByteType;
    this.scene = new THREE.Scene(); this.cam = new THREE.Camera(); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); this.quad = new THREE.Mesh(g); this.quad.frustumCulled = false; this.scene.add(this.quad);
    const M = (f, u, add) => new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, blending: add ? THREE.CustomBlending : THREE.NoBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: !!add, uniforms: u, vertexShader: VS, fragmentShader: 'varying vec2 vUv;' + f });
    this.down = M(`uniform sampler2D t; uniform vec2 px; uniform float first; vec3 s(vec2 o){ vec3 c=min(texture2D(t,vUv+o*px).rgb,vec3(40.)); if(first>.5){ float l=max(c.r,max(c.g,c.b)); c*=smoothstep(.95,2.6,l); c/=1.+l*.18; } return c; }
      void main(){ vec3 c=s(vec2(0.))*.25; c+=(s(vec2(-1.,-1.))+s(vec2(1.,-1.))+s(vec2(-1.,1.))+s(vec2(1.,1.)))*.125; c+=(s(vec2(-2.,0.))+s(vec2(2.,0.))+s(vec2(0.,-2.))+s(vec2(0.,2.)))*.0625; gl_FragColor=vec4(c,1.); }`, { t: { value: null }, px: { value: new THREE.Vector2() }, first: { value: 0 } });
    this.up = M(`uniform sampler2D t; uniform vec2 px; uniform float k; void main(){ vec3 c=texture2D(t,vUv).rgb*.25; c+=(texture2D(t,vUv+px*vec2(-1.,0.)).rgb+texture2D(t,vUv+px*vec2(1.,0.)).rgb+texture2D(t,vUv+px*vec2(0.,-1.)).rgb+texture2D(t,vUv+px*vec2(0.,1.)).rgb)*.125; c+=(texture2D(t,vUv+px*vec2(-1.,-1.)).rgb+texture2D(t,vUv+px*vec2(1.,-1.)).rgb+texture2D(t,vUv+px*vec2(-1.,1.)).rgb+texture2D(t,vUv+px*vec2(1.,1.)).rgb)*.0625; gl_FragColor=vec4(c*k,1.); }`, { t: { value: null }, px: { value: new THREE.Vector2() }, k: { value: 1 } }, true);
    this.fu = { t: { value: null }, tB: { value: null }, uB: { value: .5 }, uExp: { value: 1 }, uSat: { value: 1 }, uCon: { value: 1 }, uLift: { value: new THREE.Vector3() }, uGain: { value: new THREE.Vector3(1, 1, 1) }, uT: { value: 0 }, uAsp: { value: 1 }, uShock: { value: [new THREE.Vector4(0, 0, 0, 0), new THREE.Vector4(0, 0, 0, 0)] }, uFlashK: { value: 0 }, uSharp: { value: new THREE.Vector3() } };
    this.final = M(`uniform sampler2D t,tB; uniform float uB,uExp,uSat,uCon,uT,uAsp,uFlashK; uniform vec3 uLift,uGain,uSharp; uniform vec4 uShock[2];
      vec3 aces(vec3 c){ c=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*c; vec3 a=c*(c+.0245786)-.000090537, b=c*(.983729*c+.4329510)+.238081; c=a/b; return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*c,0.,1.); }
      float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
      vec3 S(vec2 p){ return textureLod(t,p,0.).rgb; } float W(vec3 c){ return 1./(1.+dot(c,vec3(.3,.6,.1))*1.35*uExp); } float T(vec3 c){ return 1.-W(c); }
      void main(){ vec2 uv=vUv; for(int i=0;i<2;i++){ vec4 s=uShock[i]; if(s.w>0.){ vec2 d=(uv-s.xy)*vec2(uAsp,1.); float r=length(d); float x=(r-s.z)/.035; uv-=d/max(r,1e-3)*exp(-x*x)*s.w*vec2(1./uAsp,1.); } }
        // The multisampled target is averaged before tone mapping, so a dark hull against bright sky keeps hard steps. Where contrast (as seen after
        // tone mapping) is high, average along the edge with weights 1/(1+light); elsewhere sharpen a little.
        vec3 c=S(uv); { vec3 n=S(uv+vec2(0.,uSharp.y)), s=S(uv-vec2(0.,uSharp.y)), e=S(uv+vec2(uSharp.x,0.)), w=S(uv-vec2(uSharp.x,0.));
        float lc=T(c), ln=T(n), ls=T(s), le=T(e), lw=T(w), hi=max(lc,max(max(ln,ls),max(le,lw))), lo=min(lc,min(min(ln,ls),min(le,lw))), ed=smoothstep(.09,.20,hi-lo);
        vec3 m=min(c,vec3(2.)), sh=max(c+clamp((m-min((n+s+e+w)*.25,vec3(2.)))*uSharp.z,-.12,.12),0.);
        if(ed>0.){ vec2 g=vec2(-(ln-ls),le-lw); float gl=length(g); if(gl<.02) g=vec2(0.); else g/=max(abs(g.x),abs(g.y)); g*=uSharp.xy;
          vec3 a=S(uv+g*.5), b=S(uv-g*.5), p=S(uv+g*1.5), q=S(uv-g*1.5), o=(n+s+e+w)*.25; float wa=W(a), wb=W(b), wp=W(p)*.7, wq=W(q)*.7, wc=W(c)*.6;
          vec3 k=(a*wa+b*wb+p*wp+q*wq+c*wc)/(wa+wb+wp+wq+wc); float lk=T(k); if(lk<lo-.02||lk>hi+.02) k=(a*wa+b*wb+c*wc)/(wa+wb+wc); sh=mix(sh,k,ed); }
        c=sh; }
        c+=texture2D(tB,uv).rgb*uB; c*=uExp*(1.+uFlashK); vec2 q=vUv-.5; q.x*=mix(1.,uAsp,.35); float v=1.-smoothstep(.28,1.05,length(q))*.52; c*=v;
        c=aces(c*1.35); c=pow(c,vec3(1./2.2)); c=c*uGain+uLift*(1.-c); c=mix(c, c*c*(3.-2.*c), (uCon-1.)*2.2); float l=dot(c,vec3(.2126,.7152,.0722)); c=mix(vec3(l),c,uSat);
        float n=h(gl_FragCoord.xy+fract(uT)*vec2(311.,173.))+h(gl_FragCoord.xy*1.37+fract(uT*1.7)*vec2(97.,221.))-1.; c+=n*mix(.016,.006,l); gl_FragColor=vec4(c,1.); }`, this.fu);
    this.mips = []; this.levels = 5; this.w = this.h = 0;
  }
  size(w, h, outW, outH, samples, first, levels) {
    if (this.w === w && this.h === h && this.s === samples && this.first === first && this.levels === levels) return; this.w = w; this.h = h; this.s = samples; this.first = first; this.levels = levels; this.free();
    this.rt = new THREE.WebGLRenderTarget(w, h, { type: this.type, samples, depthBuffer: true, stencilBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false });
    let a = Math.max(2, w >> first), b = Math.max(2, h >> first); for (let i = 0; i < levels; i++) { this.mips.push(new THREE.WebGLRenderTarget(a, b, { type: this.type, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter })); a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); }
    this.fu.uAsp.value = w / h; this.fu.uSharp.value.set(1 / w, 1 / h, .22);
  }
  compile() { const r = this.r, P = r.info.programs, n = P.length; for (const [m, t] of [[this.down, this.mips[0]], [this.up, this.mips[0]], [this.final, null]]) { this.quad.material = m; r.setRenderTarget(t); r.compile(this.scene, this.cam); } r.setRenderTarget(null); return P.slice(n); }
  grade(g) { const f = this.fu; f.uExp.value = g.exp; f.uSat.value = g.sat; f.uCon.value = g.con; f.uLift.value.fromArray(g.lift); f.uGain.value.fromArray(g.gain); }
  pass(m, target) { this.quad.material = m; this.r.setRenderTarget(target); this.r.render(this.scene, this.cam); }
  render(scene, camera, bloom) {
    const r = this.r, D = this.down.uniforms, V = this.up.uniforms, m = this.mips; r.setRenderTarget(this.rt); r.render(scene, camera);
    const ac = r.autoClear; r.autoClear = false; let src = this.rt;
    for (let i = 0; i < m.length; i++) { D.t.value = src.texture; D.px.value.set((i ? 1 : m[0].width < this.w / 3 ? 1.6 : 1) / src.width, (i ? 1 : m[0].width < this.w / 3 ? 1.6 : 1) / src.height); D.first.value = i ? 0 : 1; this.pass(this.down, m[i]); src = m[i]; }
    for (let i = m.length - 1; i > 0; i--) { V.t.value = m[i].texture; V.px.value.set(1 / m[i].width, 1 / m[i].height); V.k.value = .82; this.pass(this.up, m[i - 1]); }
    this.fu.t.value = this.rt.texture; this.fu.tB.value = m[0].texture; this.fu.uB.value = bloom; this.pass(this.final, null); r.autoClear = ac;
  }
  free() { this.rt?.dispose(); for (const m of this.mips) m.dispose(); this.mips = []; }
  dispose() { this.free(); this.down.dispose(); this.up.dispose(); this.final.dispose(); this.quad.geometry.dispose(); }
}
