// Procedural hard-surface modelling kit: parts are merged into one buffer with per-vertex material data.
import * as THREE from 'three';
import { U, share, AMB } from './glsl.js';

const _c = new THREE.Color(), _n = new THREE.Vector3();
// fx types: 1 tread(path s), 2 wheel(cx,cy,r), 3 bead(amp,speed,phase), 4 flag(dist), 5 needle(cx,cy,speed), 6 sway(cx,cy,amp)
export class Kit {
  constructor() { this.parts = []; this.base = { c: '#777777', rough: .6, metal: 0, paint: 0, em: 0, ao: 1 }; }
  add(g, o = {}, m) { if (m) g.applyMatrix4(m); if (g.index) g = g.toNonIndexed(); if (o.smooth !== true && !g.userData.keep) g.computeVertexNormals(); this.parts.push([g, { ...this.base, ...o }]); return this; }
  // side profile [[x,y],...] extruded across z with a chamfer
  prof(pts, z, depth, o = {}, bev = .035) {
    let a = 0; for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length]; a += p[0] * q[1] - q[0] * p[1]; } if (a < 0) pts = [...pts].reverse();
    const s = new THREE.Shape(pts.map(p => new THREE.Vector2(...p))); const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(depth - bev * 2, .001), bevelEnabled: bev > 0, bevelSegments: 1, bevelThickness: bev, bevelSize: bev, bevelOffset: -bev, steps: 1 });
    g.translate(0, 0, z - depth / 2 + bev); return this.add(g, { ...o, bevz: true });
  }
  box(x, y, z, w, h, d, o = {}, bev = .025, rz = 0) { const c = Math.cos(rz), s = Math.sin(rz), P = (a, b) => [x + a * c - b * s, y + a * s + b * c]; return this.prof([P(-w / 2, -h / 2), P(w / 2, -h / 2), P(w / 2, h / 2), P(-w / 2, h / 2)], z, d, o, Math.min(bev, w * .3, h * .3, d * .3)); }
  // plan profile [[x,z],...] extruded upward
  plan(pts, y, h, o = {}, bev = .04) { const k = new Kit(); k.prof(pts.map(p => [p[0], -p[1]]), 0, h, o, bev); const g = k.parts[0][0]; g.rotateX(-Math.PI / 2); g.translate(0, y + h / 2, 0); return this.add(g, { ...o, bevy: true }); }
  cyl(x, y, z, r0, r1, len, axis = 'y', o = {}, seg = 12) {
    const g = new THREE.CylinderGeometry(r1, r0, len, seg, 1, !!o.open); if (axis === 'x') g.rotateZ(-Math.PI / 2); else if (axis === 'z') g.rotateX(Math.PI / 2); if (o.rot) g.rotateZ(o.rot); g.translate(x, y, z); return this.add(g, { smooth: true, ...o });
  }
  ball(x, y, z, r, o = {}, sx = 1, sy = 1, sz = 1, seg = 10) { const g = new THREE.SphereGeometry(r, seg, Math.max(6, seg * .7 | 0), 0, 6.2832, 0, o.half ? Math.PI / 2 : Math.PI); g.scale(sx, sy, sz); g.translate(x, y, z); g.computeVertexNormals(); return this.add(g, { smooth: true, ...o }); }
  ring(x, y, z, r, t, axis = 'z', o = {}, seg = 16) { const g = new THREE.TorusGeometry(r, t, 5, seg); if (axis === 'x') g.rotateY(Math.PI / 2); else if (axis === 'y') g.rotateX(Math.PI / 2); g.translate(x, y, z); return this.add(g, { smooth: true, ...o }); }
  pipe(pts, r, o = {}, n = 10, rs = 6) { const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), n, r, rs); return this.add(g, { smooth: true, ...o }); }
  rivets(x0, y0, x1, y1, z, n, o = {}) { for (let i = 0; i < n; i++) { const t = n > 1 ? i / (n - 1) : 0, g = new THREE.CylinderGeometry(.022, .03, .022, 5); g.rotateX(z > 0 ? Math.PI / 2 : -Math.PI / 2); g.translate(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, z); this.add(g, { rough: .5, wear: .6, ...o }); } return this; }
  // rubber/steel belt around a closed outline
  track(pts, z, w, th, o = {}) {
    const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], p[1], 0)), true, 'catmullrom', .25), N = 44, L = c.getLength(), P = c.getSpacedPoints(N), pos = [], fx = [], n = Math.round(L / .24), step = L / n;
    const nor = i => { const a = P[(i + N - 1) % N], b = P[(i + 1) % N]; _n.set(b.y - a.y, a.x - b.x, 0).normalize(); return [_n.x, _n.y]; };
    let cw = 0; for (let i = 0; i < N; i++) { const a = P[i], b = P[(i + 1) % N]; cw += a.x * b.y - b.x * a.y; } const sgn = cw > 0 ? 1 : -1;
    for (let i = 0; i < N; i++) { const a = P[i], b = P[(i + 1) % N], na = nor(i % N), nb = nor((i + 1) % N), s0 = i / N * n, s1 = (i + 1) / N * n;
      const O0 = [a.x + na[0] * th * sgn, a.y + na[1] * th * sgn], O1 = [b.x + nb[0] * th * sgn, b.y + nb[1] * th * sgn], q = (A, B, C, D, sa, sb, k) => { pos.push(...A, ...B, ...C, ...A, ...C, ...D); fx.push(1, sa, k, 0, 1, sb, k, 0, 1, sb, -k, 0, 1, sa, k, 0, 1, sb, -k, 0, 1, sa, -k, 0); };
      const h = w / 2; q([...O0, z + h], [...O0, z - h], [...O1, z - h], [...O1, z + h], s0, s0, 1); fx.splice(-24, 24, 1, s0, 1, 0, 1, s0, -1, 0, 1, s1, -1, 0, 1, s0, 1, 0, 1, s1, -1, 0, 1, s1, 1, 0);
      for (const e of [1, -1]) { const A = [...O0, z + h * e], B = [...O1, z + h * e], C = [b.x, b.y, z + h * e], D = [a.x, a.y, z + h * e]; const f = e > 0 ? [A, B, C, D] : [A, D, C, B], ss = e > 0 ? [s0, s1, s1, s0] : [s0, s0, s1, s1]; for (const m of [0, 1, 2, 0, 2, 3]) { pos.push(...f[m]); fx.push(1, ss[m], 2, 0); } }
      const h2 = h; pos.push(a.x, a.y, z + h2, b.x, b.y, z + h2, b.x, b.y, z - h2, a.x, a.y, z + h2, b.x, b.y, z - h2, a.x, a.y, z - h2); for (let m = 0; m < 6; m++) fx.push(1, s0, 0, 0);
    }
    if (sgn < 0) for (let i = 0; i < pos.length; i += 9) { for (let m = 0; m < 3; m++) { const t = pos[i + m]; pos[i + m] = pos[i + 3 + m]; pos[i + 3 + m] = t; } const f = i / 9 * 12; for (let m = 0; m < 4; m++) { const t = fx[f + m]; fx[f + m] = fx[f + 4 + m]; fx[f + 4 + m] = t; } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(pos.length), 3)); g.userData.fx = fx; return this.add(g, { c: '#2b2826', rough: .75, metal: .55, wear: .1, ao: .8, ...o });
  }
  build() {
    let n = 0; for (const [g] of this.parts) n += g.attributes.position.count;
    const P = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Uint8Array(n * 4), M = new Uint8Array(n * 4), F = new Float32Array(n * 4); let k = 0;
    for (const [g, o] of this.parts) { const p = g.attributes.position.array, q = g.attributes.normal.array, c = g.attributes.position.count; P.set(p, k * 3); N.set(q, k * 3); _c.set(o.c);
      for (let i = 0; i < c; i++) { const j = (k + i) * 4, nz = Math.abs(q[i * 3 + 2]), ny = Math.abs(q[i * 3 + 1]); let w = o.wear ?? 0; if (o.bevz && nz > .2 && nz < .95) w = 1; if (o.bevy && ny > .2 && ny < .95) w = 1;
        const f = o.fx; let col = _c; C[j] = Math.sqrt(col.r) * 255; C[j + 1] = Math.sqrt(col.g) * 255; C[j + 2] = Math.sqrt(col.b) * 255; C[j + 3] = Math.min(1, o.ao) * 255; M[j] = o.rough * 255; M[j + 1] = o.metal * 255; M[j + 2] = Math.min(1, w) * 200 + (o.paint ? 55 : 0) * 0; M[j + 3] = o.em * 51;
        // paint flag lives in the sign bit of wear: 0..100 unpainted, 128..228 painted
        M[j + 2] = Math.round(Math.min(1, w) * 100) + (o.paint ? 128 : 0);
        if (g.userData.fx) for (let m = 0; m < 4; m++) F[j + m] = g.userData.fx[i * 4 + m]; else if (f) for (let m = 0; m < 4; m++) F[j + m] = f === 'flag' ? [4, Math.abs(p[i * 3] - o.pole), o.pole, 0][m] : f[m] || 0; }
      k += c; g.dispose(); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('aCol', new THREE.BufferAttribute(C, 4, true)); g.setAttribute('aMat', new THREE.BufferAttribute(M, 4, true)); g.setAttribute('aFx', new THREE.BufferAttribute(F, 4)); this.parts = []; g.computeBoundingSphere(); return g;
  }
}

export function kitUniforms(tex, dust) {
  return { tMetal: { value: tex.make('metal', 512) }, uTeam: { value: new THREE.Color('#888') }, uDust: { value: new THREE.Color(dust) }, uDustK: { value: .7 }, uState: { value: new THREE.Vector4() }, uMud: { value: 0 }, uTread: { value: 0 }, uGlow: { value: 1 }, uFlag: { value: 0 }, uSeed: { value: 0 }, uDetail: { value: .42 }, uRim: { value: 0 } };
}
const VP = 'attribute vec4 aCol, aMat, aFx; varying vec4 vCol, vMat; varying vec3 vFx, vOp, vOn; uniform float uTread, uFlag; uniform float uTimeK;\n';
const VPOS = `vec3 transformed = position; { float ty = aFx.x;
  if(ty>1.5&&ty<2.5){ float a=-uTread/max(aFx.w,.05); float c=cos(a),s=sin(a); vec2 q=position.xy-aFx.yz; transformed.xy=aFx.yz+mat2(c,s,-s,c)*q; }
  else if(ty>2.5&&ty<3.5){ transformed.z += aFx.y*clamp(sin(uTimeK*aFx.z+aFx.w)*1.8,-1.,1.); }
  else if(ty>3.5&&ty<4.5){ float d=aFx.y; float w=uFlag; float st=clamp(abs(w)*.22+.12,0.,1.); transformed.x=aFx.z+(w<0.?-1.:1.)*d*st; transformed.y-=d*(1.-st)*.8; transformed.z+=sin(uTimeK*(5.+abs(w)*1.4)-d*7.)*.13*d*(.4+st); transformed.y+=sin(uTimeK*6.-d*5.+1.)*.04*d; }
  else if(ty>4.5&&ty<5.5){ float a=sin(uTimeK*aFx.w)*2.2+uTimeK*aFx.w*.2; float c=cos(a),s=sin(a); vec2 q=position.xy-aFx.yz; transformed.xy=aFx.yz+mat2(c,s,-s,c)*q; }
  else if(ty>5.5){ float a=sin(uTimeK*3.2)*aFx.w; float c=cos(a),s=sin(a); vec2 q=position.xy-aFx.yz; transformed.xy=aFx.yz+mat2(c,s,-s,c)*q; } }`;

// Always drawn as an InstancedMesh, so machines, shells, devices and landmarks share one program.
const ONE = new THREE.Matrix4();
export function kitMesh(geo, mat, n = 1) { const o = new THREE.InstancedMesh(geo, mat, n); for (let i = 0; i < n; i++) o.setMatrixAt(i, ONE); o.customDepthMaterial = mat.userData.depth; o.frustumCulled = false; return o; }
export function kitMaterial(ku) {
  const m = new THREE.MeshStandardMaterial(); m.userData.u = ku; m.customProgramCacheKey = () => 'kit'; ku.uTimeK = U.uTime;
  const vert = s => s.replace('#include <common>', '#include <common>\n' + VP).replace('#include <begin_vertex>', VPOS + '\n vCol=vec4(aCol.rgb*aCol.rgb,aCol.a); vMat=aMat; vFx=vec3(aFx.xyz); vOp=position; vOn=normal;');
  m.onBeforeCompile = s => { share(s); Object.assign(s.uniforms, ku); s.vertexShader = vert(s.vertexShader);
    s.fragmentShader = s.fragmentShader.replace('#include <clipping_planes_pars_fragment>', /* glsl */`
      uniform sampler2D tMetal, tNoise; uniform vec3 uTeam, uDust; uniform vec4 uState; uniform float uMud, uGlow, uSeed, uTread, uDetail, uDustK, uRim; varying vec4 vCol, vMat; varying vec3 vFx, vOp, vOn;
      vec3 bump(vec3 sp, vec3 n, float h, float k){ vec3 sx=dFdx(sp), sy=dFdy(sp); vec3 r1=cross(sy,n), r2=cross(n,sx); float det=dot(sx,r1); vec3 g=sign(det)*(dFdx(h)*r1+dFdy(h)*r2); return normalize(abs(det)*n - g*k); }`)
      .replace('#include <map_fragment>', /* glsl */`
      vec3 an=abs(vOn); vec2 tuv = an.z>.5 ? vOp.xy : an.y>.6 ? vOp.xz : vOp.zy; vec4 mt=texture2D(tMetal, tuv*uDetail+uSeed), mt2=texture2D(tMetal, tuv*uDetail*3.1+uSeed*1.7);
      float paint=step(.45,vMat.z), wear=(vMat.z-paint*.502)*2.55; vec3 wpk=vFogW; vec3 upN=inverseTransformDirection(normalize(vNormal), viewMatrix); float up=upN.y;
      vec3 alb=vCol.rgb; float rgh=vMat.x, met=vMat.y; float kH=0., chipK=0.;
      if(paint>.5){ alb = uTeam*vCol.rgb*2.*mix(.80,1.16,mt.g); float chip=smoothstep(.60,.66, mt.r*.60+mt2.r*.40+wear*.24-.02); float rim=smoothstep(.55,.61, mt.r*.60+mt2.r*.40+wear*.24-.02);
        vec3 faded=mix(alb, vec3(dot(alb,vec3(.33)))*1.25+.02, smoothstep(.35,.75,mt.g)*.45); alb=mix(faded, alb*.5, smoothstep(.55,.35,mt2.g)*.5); alb=mix(alb, alb*.45+vec3(.03), rim*(1.-chip)); alb=mix(alb, mix(vec3(.17,.15,.14), vec3(.20,.085,.04), smoothstep(.45,.65,mt2.g)), chip); chipK=chip; met=mix(met,.75,chip); rgh=mix(rgh+(mt.a-.5)*.25, .5, chip); kH=-chip*.5; }
      else { alb*=mix(.72,1.2,mt.g); alb=mix(alb, mix(alb*1.5+.05, vec3(.62), met*.5), wear*smoothstep(.45,.7,mt2.r)*met); float rust=smoothstep(.58,.72,mt.r)*met*(1.-wear*.6)*.8; alb=mix(alb, vec3(.20,.075,.03)*mix(.6,1.3,mt2.g), rust); rgh=mix(rgh+(mt.a-.5)*.25,.9,rust); met*=1.-rust*.8; }
      // grime: rain streaks on vertical faces, dust on ledges and lower parts
      float streak=smoothstep(.5,.72, mt.b)*(1.-abs(up)); alb*=1.-streak*.5; if(vFx.x>3.5&&vFx.x<4.5) alb=uTeam*mix(.8,1.3,mt.g);
      float low=smoothstep(1.5,.1,vOp.y); float dst=clamp(smoothstep(.25,.95,up)*.62 + low*.75*smoothstep(.25,.65,mt.g) + (mt2.g-.5)*.25, 0., .85)*uDustK*(1.-uState.y*.7);
      alb=mix(alb, uDust*mix(.7,1.1,mt2.g), dst); rgh=mix(rgh,.95,dst); met*=1.-dst;
      float mud=clamp(uMud*smoothstep(1.7,.9,vOp.y+mt.r*.7),0.,1.); alb=mix(alb,uDust*.35,mud); rgh=mix(rgh,.9,mud); met*=1.-mud;
      if(vFx.x>.5&&vFx.x<1.5){ float s=fract(vFx.y+uTread/.24); float shoe=smoothstep(.02,.12,s)*smoothstep(.98,.86,s); float g=vFx.z<1.5 ? smoothstep(.40,.44,s)*smoothstep(.60,.56,s) : 0.; alb=mix(vec3(.008), alb, shoe)*(1.+g*.7); alb=mix(alb,vec3(.34,.32,.30),g*.55*(1.-dst)); kH=shoe*.8+g; }
      // state: x char/burn, y wet, z frost, w oil
      float ch=min(uState.x,1.)*smoothstep(.15,.6,mt.g*.6+mt2.r*.4+uState.x*.35); alb=mix(alb, vec3(.034,.026,.021)*mix(.6,1.7,mt.g*.6+mt2.g*.4), ch*.96); rgh=mix(rgh,.95,ch*.9); met*=1.-ch*.7;
      float oilK=uState.w*smoothstep(.62,.42,mt.b*.6+mt.g*.4); alb=mix(alb,vec3(.01,.009,.008),oilK*.93); rgh=mix(rgh,.12,oilK);
      alb*=1.-uState.y*.32; rgh=mix(rgh,rgh*.32,uState.y);
      float fz=uState.z*clamp(smoothstep(.62,.34,mt.r-up*.22+.06)+.12,0.,1.); alb=mix(alb,vec3(.66,.78,.90),fz*.88); rgh=mix(rgh,.38,fz); met*=1.-fz; kH+=fz*.7*mt2.a;
      if(uRim>0.) alb=mix(alb, uTeam*vCol.rgb*1.7, paint*.45*(1.-min(uState.x,1.))*(1.-fz)*(1.-oilK));   // paint stays readable under the weathering
      diffuseColor.rgb=alb;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(rgh,.07,1.);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=met;')
      .replace('#include <normal_fragment_maps>', 'normal=bump(-vViewPosition, normal, kH*.030+mt.a*.006, 1.);')
      .replace('#include <lights_fragment_maps>', AMB('inverseTransformDirection(normal, viewMatrix)'))
      .replace('#include <aomap_fragment>', `float kAO=vCol.a*mix(.45,1.,smoothstep(-.1,1.0,vOp.y))*mix(.62,1.,smoothstep(-.9,.2,up)); reflectedLight.indirectDiffuse*=kAO*(1.+.55*uRim*(1.-min(uState.x,1.))); reflectedLight.indirectSpecular*=kAO*mix(.32,1.,met); reflectedLight.directDiffuse+=diffuseColor.rgb*(1.-met*.5)*flashLight(vFogW, upN);
        if(uRim>0.){ // warm edge from the sun's side, cool edge from the sky, so machines separate from land of the same colour
          vec3 rn=normalize(vNormal); float rf=pow(1.-saturate(dot(rn,normalize(vViewPosition))),2.4); float sg=sign(uKey.x); float warm=saturate(upN.x*sg*.75+upN.y*mix(.55,.2,paint)+.1), cool=saturate(-upN.x*sg*.8+.25);
          vec3 kc=uKeyCol/max(max(uKeyCol.r,uKeyCol.g),max(uKeyCol.b,.01)), cc=mix(uMid/max(max(uMid.r,uMid.g),max(uMid.b,.01)),vec3(.35,.62,1.),.5); float lum=dot(uKeyCol,vec3(.33));
          totalEmissiveRadiance+=(kc*warm*(.46*rf+.07*wear)+cc*cool*.20*rf)*mix(mix(alb*2.6,vec3(1.),.24+.3*met), uTeam*vCol.rgb*4., paint*(1.-chipK))*lum*uRim*(vFx.x>3.5&&vFx.x<4.5?.1:1.)*(1.-.9*min(uState.x,1.)); }
        if(uRim>0.&&paint>.5){ // paint keeps its hue: less white glare, and bright faces are held back as a whole instead of bleaching channel by channel
          float pk=paint*(1.-min(uState.x,1.))*(1.-uState.y*.6)*(1.-fz)*(1.-oilK); reflectedLight.directSpecular*=1.-.65*pk; reflectedLight.indirectSpecular*=1.-.6*pk;
          vec3 pd=reflectedLight.directDiffuse+reflectedLight.indirectDiffuse; float pm=max(pd.r,max(pd.g,pd.b)), pl=.42; if(pm>pl){ float ps=mix(1.,(pl+(pm-pl)*.35)/pm,pk); reflectedLight.directDiffuse*=ps; reflectedLight.indirectDiffuse*=ps; } }
        totalEmissiveRadiance+=mix(alb,uTeam*vCol.rgb*1.7,.6)*dot(uKeyCol,vec3(.33))*.085*uRim*paint*(1.-min(uState.x,1.));   // a little fill, so paint does not sink into dark rock
        if(vFx.x>3.5&&vFx.x<4.5) totalEmissiveRadiance+=uTeam*dot(uKeyCol,vec3(.33))*.16*(1.-min(uState.x,1.)*.8);
        totalEmissiveRadiance+=vCol.rgb*vMat.w*5.*uGlow*3.; { float em=smoothstep(.50,.74,mt.r*.65+mt2.r*.35)*max(uState.x-1.,0.)*(1.-smoothstep(1.4,2.4,vOp.y)*.6); totalEmissiveRadiance+=vec3(1.9,.30,.03)*em*em*5.; }`); };
  const dm = new THREE.MeshDepthMaterial({ side: THREE.BackSide }); dm.customProgramCacheKey = () => 'kitD'; dm.onBeforeCompile = s => { Object.assign(s.uniforms, ku); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aFx; uniform float uTread, uFlag, uTimeK;').replace('#include <begin_vertex>', VPOS); };
  m.userData.depth = dm; return m;
}

// Clods and round shots: plain instanced colour; values above 1 glow.
export function clodMaterial(roughness) {
  const m = new THREE.MeshStandardMaterial({ roughness }); m.customProgramCacheKey = () => 'clod';
  m.onBeforeCompile = s => { share(s); s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_maps>', AMB('inverseTransformDirection(normal, viewMatrix)'))
    .replace('#include <aomap_fragment>', 'reflectedLight.directDiffuse += min(diffuseColor.rgb,1.)*flashLight(vFogW, vec3(0.,1.,0.)); totalEmissiveRadiance += max(diffuseColor.rgb-1.,0.)*1.2;'); }; return m;
}
