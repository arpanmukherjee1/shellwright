// One instanced draw for every puff, flame, spark, ring and drop. Motion is closed-form in the vertex shader,
// so the CPU only writes a particle once, when it is born. Premultiplied blending mixes smoke and fire in one call.
import * as THREE from 'three';
import { U, ATMOS, FIELD, shaderMat } from './glsl.js';
import { clodMaterial } from './kit.js';

export const T = { SMOKE: 0, SPARK: 1, GLOW: 2, RING: 3, DROP: 4, DIRT: 5, FLAME: 6 };
const S = 20;
export class Particles {
  constructor(tex, cap) {
    this.cap = cap; this.a = new Float32Array(cap * S); for (let i = 0; i < cap; i++) { this.a[i * S + 3] = -1e4; this.a[i * S + 7] = .01; } this.i = 0; this.lo = cap; this.hi = -1; this.wrap = false; this.density = 1;
    const g = this.g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.b = new THREE.InstancedInterleavedBuffer(this.a, S); this.b.setUsage(THREE.DynamicDrawUsage); for (let k = 0; k < 5; k++) g.setAttribute('p' + k, new THREE.InterleavedBufferAttribute(this.b, 4, k * 4)); g.instanceCount = cap;
    this.mat = shaderMat({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { ...U, tSmoke: { value: tex.make('smoke', 1024) } },
      vertexShader: ATMOS + FIELD + /* glsl */`
      attribute vec4 p0,p1,p2,p3,p4; varying vec2 vQ, vC; varying vec4 vCol; varying vec4 vK; varying vec3 vW; varying float vG; varying vec2 vR;
      void main(){
        float t = uTime - p0.w, age = t/p1.w; vQ = position.xy; vK = vec4(age, p4.x, p4.z, p4.y);
        if(age < 0. || age >= 1.){ gl_Position = vec4(0.,0.,-9.,1.); vC=vec2(0.); vCol=vec4(0.); vW=vec3(0.); vG=0.; vR=vec2(1.,0.); return; }
        float k = max(p2.w, .02), g = p2.z, d = (1.-exp(-k*t))/k; float ty = floor(p4.x+.5);
        vec3 vt = vec3(uWind*(ty<.5||ty>5.5?.55:.18), -g/k, 0.); vec3 c = p0.xyz + (p1.xyz - vt)*d + vt*t;
        vec3 vel = (p1.xyz - vt)*exp(-k*t) + vt;
        if(ty < .5) c += vec3(sin(t*1.3+p4.y*40.), .35*sin(t*1.1+p4.y*70.), 0.)*.35*age*p2.y*.35;
        float gy = groundY(c.xz); float sz = mix(p2.x, p2.y, 1.-pow(1.-age, ty<.5||ty>4.5 ? 2.4 : 1.));
        if((ty>.5&&ty<1.5) || ty==4.) c.y = max(c.y, gy+.05);
        vec3 R = vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]), Up = vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);
        vec3 toC = normalize(cameraPosition - c); vec3 w; float rot = p4.y*6.2832 + (p4.y-.5)*t*.7*exp(-age*2.); vR = vec2(cos(rot), sin(rot));
        if(ty==1.||ty==4.){ vec3 dir = vel; float l = length(dir); dir/=max(l,1e-3); vec3 side = normalize(cross(dir,toC)); float len = max(sz, l*(ty==1.?.045:.028)); w = c + side*position.x*sz + dir*position.y*len; vR=vec2(1.,0.); }
        else if(ty==3.){ w = c + vec3(position.x*sz, 0., -position.y*sz*.9); w.y = mix(c.y, groundY(w.xz), .85) + .25; }
        else if(ty==5.){ vec3 dir=vel-toC*dot(vel,toC); float l=length(dir); dir=l>.01?dir/l:Up; vec3 side=normalize(cross(dir,toC)); float st=1.+min(l*.13,2.); w=c+(side*position.x+dir*position.y*st)*sz+toC*sz*.6; float s0=dot(side,R), c0=dot(dir,R); vR=vec2(s0,dot(side,Up)); }
        else { vec2 q = mat2(vR.x,vR.y,-vR.y,vR.x)*position.xy; w = c + (R*q.x + Up*q.y)*sz + toC*sz*(ty==2.? .9 : .55); }
        vW = w; vG = ty==3.||ty==1.||ty==4. ? 0. : (gy - min(0.,0.)); float cell = floor(fract(p4.y*7.31)*16.); vC = (vec2(mod(cell,4.), floor(cell/4.)) + position.xy*.48+.5)/4.;
        vCol = p3; gl_Position = projectionMatrix*viewMatrix*vec4(w,1.); vK.w = p4.w;
      }`,
      fragmentShader: ATMOS + /* glsl */`
      uniform sampler2D tSmoke, tNoise; varying vec2 vQ, vC; varying vec4 vCol, vK; varying vec3 vW; varying float vG; varying vec2 vR;
      vec3 fire(float x){ return vec3(9.,2.5,.45)*pow(x,1.5) + vec3(5.,4.6,3.2)*pow(max(x-.45,0.)*1.8,3.) + vec3(.7,.04,.0)*smoothstep(0.,.3,x); }
      void main(){
        float age=vK.x, ty=floor(vK.y+.5), heat=vK.z, r=length(vQ); vec3 col=vec3(0.); float a=0.;
        if(ty<.5 || ty>4.5){
          vec4 s = texture2D(tSmoke, vC); float er = ty>5.5 ? smoothstep(.1,1.,age)*.75 : smoothstep(.25,1.,age)*.55;
          float den = smoothstep(er, er+.52, s.b - s.a*er*.4); float fin = smoothstep(0.,ty>5.5?.12:.05,age);
          float soft = smoothstep(-.05, 1., (vW.y - vG)/1.3 + .15);
          if(ty>5.5){ float f = max(den*(1.-age)*(.40+.62*s.b)*heat - s.a*(.22+.5*age), 0.); f*=soft; col = fire(clamp(f,0.,1.3))*vCol.rgb*fin; a = f*.35*vCol.a; if(f<.01) discard; gl_FragColor=vec4(col,a); return; }
          vec2 n = s.rg*2.-1.; n = mat2(vR.x,vR.y,-vR.y,vR.x)*n; vec3 N = normalize(vec3(n, .75));
          vec3 L = normalize((viewMatrix*vec4(uKey,0.)).xyz); float lit = dot(N,L)*.5+.5; lit = lit*lit*mix(1.25,.7,s.b); float top = N.y*.5+.5;
          vec3 smoke = vCol.rgb*(uKeyCol*lit*.40 + uAmb*mix(.45,1.35,top)*.95 + uGnd*(1.-top)*.18 + hazeColor(normalize(vW-cameraPosition))*.10 + flashLight(vW, vec3(0.,.7,.7))*.8);
          a = den*vCol.a*fin*(1.-smoothstep(.55,1.,age))*soft; if(a<.004 && heat<=0.) discard;
          smoke = applyFog(smoke, vW); float h = heat*(1.-smoothstep(.0,.55,age)); 
          float hot = clamp(h*(s.b*1.25 + .25) - (s.a*.9)*(1.-h*.8) - .05, 0., 1.25); col = smoke*a + fire(hot)*den*fin*soft; 
        } else if(ty<1.5){ float c = max(0.,1.-abs(vQ.x)); float l = smoothstep(-1.,.7,vQ.y)*smoothstep(1.,.8,vQ.y); a = c*c*l; float f=(1.-age); f*=.7+.3*sin(age*90.+vK.w*50.); col = vCol.rgb*a*f*vCol.a; a = 0.; }
        else if(ty<2.5){ float g = max(0.,1.-r); g = g*g*(.5+g*g*2.); float f = (1.-age)*(1.-age); col = vCol.rgb*g*f*vCol.a; a = 0.; }
        else if(ty<3.5){ float nz = texture2D(tNoise, vQ*.7+vK.w).r; float d = abs(r-.80 - (nz-.5)*.16); a = smoothstep(.17,.0,d)*(1.-age)*(1.-age)*vCol.a*smoothstep(1.,.93,r); col = vCol.rgb*(uKeyCol*.4+uAmb)*a; col += vCol.rgb*heat*a; }
        else { float c = max(0.,1.-vQ.x*vQ.x)*(1.-smoothstep(.2,1.,abs(vQ.y))); a = c*vCol.a*(1.-age*age); col = vCol.rgb*(uAmb*1.2+uKeyCol*.35)*a; }
        gl_FragColor = vec4(col, a);
      }` });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 80;
  }
  emit(ty, x, y, z, vx, vy, vz, life, s0, s1, r, g, b, a, grav, drag, heat = 0, delay = 0) {
    const A = this.a, i = this.i, o = i * S; A[o] = x; A[o + 1] = y; A[o + 2] = z; A[o + 3] = U.uTime.value + delay; A[o + 4] = vx; A[o + 5] = vy; A[o + 6] = vz; A[o + 7] = life; A[o + 8] = s0; A[o + 9] = s1; A[o + 10] = grav; A[o + 11] = drag; A[o + 12] = r; A[o + 13] = g; A[o + 14] = b; A[o + 15] = a; A[o + 16] = ty; A[o + 17] = Math.random(); A[o + 18] = heat; A[o + 19] = Math.random();
    if (i < this.lo) this.lo = i; if (i > this.hi) this.hi = i; if (++this.i >= this.cap) { this.i = 0; this.wrap = true; }
    const e = U.uTime.value + delay + life; if (e > (this.until || 0)) this.until = e;
  }
  flush() { this.mesh.visible = (this.until || 0) > U.uTime.value; if (this.hi < 0) return; this.b.clearUpdateRanges(); if (this.wrap) this.b.addUpdateRange(0, this.cap * S); else this.b.addUpdateRange(this.lo * S, (this.hi - this.lo + 1) * S); this.b.needsUpdate = true; this.lo = this.cap; this.hi = -1; this.wrap = false; }
  clear() { for (let i = 0; i < this.cap; i++) this.a[i * S + 3] = -1e4; this.until = 0; this.i = 0; this.lo = 0; this.hi = this.cap - 1; }
  dispose() { this.g.dispose(); this.mat.dispose(); }
}

// Tumbling clods and metal scraps: instanced, simulated on the CPU so they land and rest on the ground.
export class Debris {
  constructor(cap, colour) {
    this.cap = cap; const g = new THREE.IcosahedronGeometry(.5, 0), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = .75 + .5 * Math.abs(Math.sin(p.getX(i) * 9 + p.getY(i) * 5 + p.getZ(i) * 13)); p.setXYZ(i, p.getX(i) * k * 1.2, p.getY(i) * k * .8, p.getZ(i) * k); } g.computeVertexNormals();
    this.mat = clodMaterial(.95);
    this.mesh = new THREE.InstancedMesh(g, this.mat, cap); this.mesh.frustumCulled = false; this.mesh.count = cap; this.mesh.castShadow = false; this.mesh.receiveShadow = true;
    this.P = Array.from({ length: cap }, () => ({ l: 0, x: 0, y: -99, z: 0, vx: 0, vy: 0, vz: 0, s: 1, ax: 0, ay: 0, wx: 0, wy: 0, rest: 0 })); this.i = 0; this.m = new THREE.Matrix4(); this.e = new THREE.Euler(); this.q = new THREE.Quaternion(); this.v = new THREE.Vector3(); this.sv = new THREE.Vector3(); this.c = new THREE.Color(colour); this.tc = new THREE.Color(); this.m.makeScale(0, 0, 0); for (let i = 0; i < cap; i++) { this.mesh.setMatrixAt(i, this.m); this.mesh.setColorAt(i, this.c); } this.live = 0;
  }
  spawn(x, y, z, vx, vy, vz, s, life, col) { const p = this.P[this.i]; p.l = life; p.x = x; p.y = y; p.z = z; p.vx = vx; p.vy = vy; p.vz = vz; p.s = s; p.ax = Math.random() * 6; p.ay = Math.random() * 6; p.wx = (Math.random() - .5) * 18; p.wy = (Math.random() - .5) * 18; p.rest = 0; this.tc.copy(col || this.c).multiplyScalar(.5 + Math.random() * .8); this.mesh.setColorAt(this.i, this.tc); this.mesh.instanceColor.needsUpdate = true; this.i = (this.i + 1) % this.cap; this.live = 1; }
  update(dt, terrain) {
    this.mesh.visible = this.live > 0; if (!this.live) return; let live = 0;
    for (let i = 0; i < this.cap; i++) { const p = this.P[i]; if (p.l <= 0) continue; p.l -= dt; live++;
      if (!p.rest) { p.vy -= 13 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.ax += p.wx * dt; p.ay += p.wy * dt; const g = terrain.groundAt(p.x, p.z) + p.s * .25; if (p.y < g && p.vy < 0) { p.y = g; p.vy *= -.28; p.vx *= .55; p.vz *= .55; p.wx *= .5; p.wy *= .5; if (Math.abs(p.vy) < 1.2) p.rest = 1; } }
      else p.y = terrain.groundAt(p.x, p.z) + p.s * .2;
      const s = p.l <= 0 ? 0 : p.s * Math.min(1, p.l * 1.5); this.e.set(p.ax, p.ay, 0); this.q.setFromEuler(this.e); this.v.set(p.x, p.y, p.z); this.sv.set(s, s, s); this.m.compose(this.v, this.q, this.sv); this.mesh.setMatrixAt(i, this.m); }
    this.live = live; this.mesh.instanceMatrix.needsUpdate = true;
  }
  dispose() { this.mesh.geometry.dispose(); this.mat.dispose(); this.mesh.dispose(); }
}

// Region weather: rain, snow, embers or blown dust wrapped in a box around the camera.
export class Weather {
  constructor(kind, n) {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const s = new Float32Array(n * 4); for (let i = 0; i < s.length; i++) s[i] = Math.random(); g.setAttribute('sd', new THREE.InstancedBufferAttribute(s, 4)); g.instanceCount = n;
    const K = { rain: 0, snow: 1, ember: 2, dust: 3 }[kind];
    this.u = { uK: { value: K }, uBox: { value: new THREE.Vector4() }, uSizeK: { value: 1 } };
    this.mat = shaderMat({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { ...U, ...this.u },
      vertexShader: ATMOS + `attribute vec4 sd; uniform int uK; uniform vec4 uBox; uniform float uSizeK; varying vec2 vQ; varying float vA; varying vec3 vW;
      void main(){ vec3 B=vec3(uBox.w*2.4, uBox.w*1.7, uBox.w*1.3); vec3 v; float sz, len;
        if(uK==0){
          v=vec3(uWind*1.6,-26.-sd.w*8.,0.); sz=.021; len=.85; }
        else if(uK==1){
          v=vec3(uWind*1.3+1.,-2.2-sd.w*1.6,.4); sz=.05+sd.w*.05; len=0.; }
        else if(uK==2){
          v=vec3(uWind*.8+.6,1.1+sd.w*2.,.2); sz=.028+sd.w*.04; len=0.; }
        else {
          v=vec3(uWind*1.8+2.,.12-sd.w*.3,.3); sz=.03+sd.w*.04; len=0.; }
        vec3 c=sd.xyz*B+v*uTime; c.xy+=vec3(sin(uTime*(.7+sd.w)+sd.x*40.),cos(uTime*(.6+sd.y)+sd.z*40.),0.).xy*(uK==0?0.:.9); vec3 o=uBox.xyz-B*.5; c=o+mod(c-o,B); vW=c; vQ=position.xy; vec3 e=(c-uBox.xyz)/(B*.5); vA=(1.-smoothstep(.7,1.,abs(e.x)))*(1.-smoothstep(.7,1.,abs(e.y)))*(1.-smoothstep(.6,1.,abs(e.z)));
        sz*=uSizeK; vec3 toC=normalize(cameraPosition-c); vec3 w;
        if(uK==0){ vec3 d=normalize(v); vec3 s=normalize(cross(d,toC)); w=c+s*position.x*sz+d*position.y*len*uSizeK; }
        else { vec3 R=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),Up=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]); w=c+(R*position.x+Up*position.y)*sz; }
        vA*=mix(.35,1.,sd.w); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
      fragmentShader: ATMOS + `uniform int uK; varying vec2 vQ; varying float vA; varying vec3 vW; void main(){ float a; vec3 c; vec3 l=uAmb*1.3+uKeyCol*.3;
        if(uK==0){
          a=max(0.,1.-abs(vQ.x))*max(0.,1.-vQ.y*vQ.y)*.34*max(vA,0.); c=l*.9; }
        else if(uK==1){
          a=smoothstep(1.,.2,length(vQ))*.75*vA; c=l*.95; }
        else if(uK==2){
          a=smoothstep(1.,.1,length(vQ))*vA; c=vec3(5.,1.1,.15)*(.5+.5*sin(uTime*7.+vW.x*9.)); gl_FragColor=vec4(c*a,a*.2); return; }
        else {
          a=smoothstep(1.,.1,length(vQ))*.42*vA; c=uHazeSun*.9+uKeyCol*.12; }
        gl_FragColor=vec4(c*a,a); }` });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 90; this.n = n;
  }
  update(tx, ty, tz, half) { this.u.uBox.value.set(tx, ty + half * .3, tz, half); this.u.uSizeK.value = half / 26; }
  dispose() { this.mesh.geometry.dispose(); this.mat.dispose(); }
}
