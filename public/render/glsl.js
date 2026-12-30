// Shared uniforms and shader chunks: atmosphere, height-field lookup, flash lights.
import * as THREE from 'three';

export const TW = 640, TH = 128, IL = 80, IR = 560, JB = 84;   // height-field texture layout; row JB is z = 0
const solve = (n, a, Z) => { let lo = 1e-4, hi = 1; for (let i = 0; i < 60; i++) { const k = (lo + hi) / 2; if (a * Math.sinh(n * k) / k > Z) hi = k; else lo = k; } return lo; };
export const MAP = { W: 240, d: 0.5, kx: solve(IL, 0.5, 640), a: 0.6, kb: solve(JB, 0.6, 270), kf: solve(TH - 1 - JB, 0.6, 480) };
export const colX = i => i < IL ? -MAP.d * Math.sinh((IL - i) * MAP.kx) / MAP.kx : i > IR ? MAP.W + MAP.d * Math.sinh((i - IR) * MAP.kx) / MAP.kx : (i - IL) * MAP.d;
export const rowZ = j => j < JB ? -MAP.a * Math.sinh((JB - j) * MAP.kb) / MAP.kb : MAP.a * Math.sinh((j - JB) * MAP.kf) / MAP.kf;
export const xCol = x => x < 0 ? IL - Math.asinh(-x * MAP.kx / MAP.d) / MAP.kx : x > MAP.W ? IR + Math.asinh((x - MAP.W) * MAP.kx / MAP.d) / MAP.kx : IL + x / MAP.d;
export const zRow = z => z < 0 ? JB - Math.asinh(-z * MAP.kb / MAP.a) / MAP.kb : JB + Math.asinh(z * MAP.kf / MAP.a) / MAP.kf;

const v3 = () => ({ value: new THREE.Vector3() }), c3 = () => ({ value: new THREE.Color() });
export const U = {
  uTime: { value: 0 }, uWind: { value: 0 }, uTide: { value: -999 }, uLava: { value: 0 },
  uKey: v3(), uKeyCol: c3(), uSunVis: v3(), uHaze: c3(), uHazeSun: c3(), uMid: c3(), uZen: c3(), uAmb: c3(), uGnd: c3(),
  uFog: { value: new THREE.Vector4(0.003, 0.02, 0, 60) },
  uFlash: { value: [new THREE.Vector4(), new THREE.Vector4()] }, uFlashCol: { value: [new THREE.Color(0, 0, 0), new THREE.Color(0, 0, 0)] },
  tField: { value: null }, tFieldN: { value: null }, tNoise: { value: null }, tEnvAvg: { value: null },
  uMapX: { value: new THREE.Vector4() }, uMapZ: { value: new THREE.Vector4() },
  uSkyFlash: { value: 0 },
};
export function setMap(W) { MAP.W = W; MAP.d = W / (IR - IL); MAP.kx = solve(IL, MAP.d, 640); U.uMapX.value.set(W, MAP.d, MAP.kx, 0); U.uMapZ.value.set(MAP.a, MAP.kb, MAP.kf, 0); }

export const ATMOS = /* glsl */`
uniform float uTime, uWind, uTide, uLava, uSkyFlash;
uniform vec3 uKey, uKeyCol, uSunVis, uHaze, uHazeSun, uMid, uZen, uAmb, uGnd;
uniform vec4 uFog;
uniform vec4 uFlash[2]; uniform vec3 uFlashCol[2];
vec3 hazeColor(vec3 rd){
  float s = max(dot(normalize(vec3(rd.x, rd.y*.6, rd.z)), uSunVis), 0.);
  return mix(uHaze, uHazeSun, clamp(pow(s, 5.)*.45 + pow(s, 28.)*.5, 0., 1.)) + uHaze*uSkyFlash;
}
vec3 skyBase(vec3 rd){
  float e = max(rd.y, 0.);
  vec3 c = mix(hazeColor(rd), uMid*(1.+uSkyFlash), smoothstep(.0, .22, e));
  return mix(c, uZen*(1.+uSkyFlash), smoothstep(.14, .85, e));
}
vec3 applyFog(vec3 c, vec3 wp){
  vec3 v = wp - cameraPosition; float d = length(v); vec3 rd = v/d;
  float dd = max(d - uFog.w, 0.);
  float h = exp(-max(wp.y - uFog.z, 0.)*uFog.y);
  float f = 1. - exp(-dd*uFog.x*mix(.35, 1.25, h));
  return mix(c, hazeColor(rd), f);
}
vec3 flashLight(vec3 wp, vec3 n){
  vec3 s = vec3(0.);
  for(int i=0;i<2;i++){ vec3 l = uFlash[i].xyz - wp; float d2 = dot(l,l); float r = uFlash[i].w;
    s += uFlashCol[i] * (max(dot(n, l*inversesqrt(d2+.01)),0.)*.8+.2) * r*r/(d2 + r*r*.35); }
  return s;
}`;
export const FIELD = /* glsl */`
uniform sampler2D tField; uniform vec4 uMapX, uMapZ;
float ash(float x){ return log(x + sqrt(x*x+1.)); }
vec2 fieldUV(vec2 p){
  float i = p.x < 0. ? ${IL}. - ash(-p.x*uMapX.z/uMapX.y)/uMapX.z : p.x > uMapX.x ? ${IR}. + ash((p.x-uMapX.x)*uMapX.z/uMapX.y)/uMapX.z : ${IL}. + p.x/uMapX.y;
  float j = p.y < 0. ? ${JB}. - ash(-p.y*uMapZ.y/uMapZ.x)/uMapZ.y : ${JB}. + ash(p.y*uMapZ.z/uMapZ.x)/uMapZ.z;
  return vec2((i+.5)/${TW}., (j+.5)/${TH}.);
}
float groundY(vec2 p){ return texture2D(tField, fieldUV(p)).r; }`;

// Built-in materials: replace three's fog with ours, so every lit object shares the sky's haze.
THREE.ShaderChunk.fog_pars_vertex = '#ifdef USE_FOG\n varying vec3 vFogW;\n#endif';
THREE.ShaderChunk.fog_vertex = '#ifdef USE_FOG\n vFogW = cameraPosition + transpose(mat3(viewMatrix))*mvPosition.xyz;\n#endif';
// Sky light for lit materials, from the same colours as the dome. It replaces an environment map: no PMREM blur to compile, no cube fetches.
const ENV = `void envLight(vec3 n, float ro, inout vec3 irr, inout vec3 rad){ vec3 h=hazeColor(normalize(vec3(n.x,.12,n.z+1e-3)));
  irr += 3.14159*(mix(uGnd*.55, uAmb*1.15, smoothstep(.05,.5,n.y*.5+.5)) + h*.22*(1.-abs(n.y)));
  vec3 r=reflect(normalize(vFogW-cameraPosition),n); float up=smoothstep(-.10-ro*.5,.06+ro*.4,r.y); r.y=abs(r.y)+.02;
  rad += mix(uGnd*.5+uAmb*.12, mix(skyBase(normalize(r)), uAmb, smoothstep(.15,.7,ro)), up); }`;
export const AMB = n => `envLight(${n}, material.roughness, iblIrradiance, radiance);`;
THREE.ShaderChunk.fog_pars_fragment = '#ifdef USE_FOG\n varying vec3 vFogW;\n' + ATMOS + ENV + '\n#endif';
THREE.ShaderChunk.fog_fragment = '#ifdef USE_FOG\n gl_FragColor.rgb = applyFog(gl_FragColor.rgb, vFogW);\n#endif';
export const share = shader => Object.assign(shader.uniforms, U);

// uZ is always 0: a loop bound the compiler cannot know keeps D3D's fxc from unrolling (that alone cost seconds at boot).
export const NOISE = /* glsl */`
uniform int uZ;
vec2 h2(vec2 p, float per){ p = mod(p, per); uvec2 q = uvec2(ivec2(p) + 7919); q = q*uvec2(1597334673u, 3812015801u); uint n = (q.x^q.y)*1597334673u; uint m = n*48271u; return vec2(float(n>>8), float(m>>8))/16777215.; }
float gn(vec2 p, float per){ vec2 i = floor(p), f = p-i, u = f*f*f*(f*(f*6.-15.)+10.);
  #define G(o) dot(normalize(h2(i+o,per)*2.-1.+1e-4), f-o)
  return mix(mix(G(vec2(0,0)),G(vec2(1,0)),u.x), mix(G(vec2(0,1)),G(vec2(1,1)),u.x), u.y); }
float fbm(vec2 p, float per, int o){ float s=0.,a=.5; for(int i=0;i<o+uZ;i++){ s+=a*gn(p,per); p=p*2.+vec2(37.,17.); per*=2.; a*=.5; } return s; }
float bil(vec2 p, float per, int o){ float s=0.,a=.5; for(int i=0;i<o+uZ;i++){ s+=a*abs(gn(p,per))*2.; p=p*2.+vec2(11.,5.); per*=2.; a*=.5; } return s; }
vec3 wor(vec2 p, float per){ vec2 i=floor(p), f=p-i; float a=9.,b=9.; float id=0.;
  for(int k=0;k<9+uZ;k++){ vec2 o=vec2(k%3-1,k/3-1); vec2 h=h2(i+o,per); vec2 d=o+h*.85+.07-f; float l=dot(d,d); if(l<a){b=a;a=l;id=h.x;} else if(l<b)b=l; }
  return vec3(sqrt(a),sqrt(b),id); }`;

// three forgets a custom shader when its last material goes, and would compile it again on every fight.
// The first material of each source is therefore never disposed; it holds the program for the page's life.
export const HELD = new Set();
export function shaderMat(params) { const m = new THREE.ShaderMaterial(params), k = m.vertexShader + m.fragmentShader; if (!HELD.has(k)) { HELD.add(k); m.dispose = () => {}; } return m; }
