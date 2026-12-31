// Sky dome, distant ridges, clouds, and the light set-up derived from the same colours.
import * as THREE from 'three';
import { U, ATMOS } from './glsl.js';

// Shadows fade out toward the edge of the shadow map; without this its border shows on the ground as a hard straight line.
THREE.ShaderChunk.shadowmap_pars_fragment = THREE.ShaderChunk.shadowmap_pars_fragment.replace('return mix( 1.0, shadow, shadowIntensity );', 'vec2 sEd = smoothstep( vec2( .5 ), vec2( .42 ), abs( shadowCoord.xy - .5 ) ); return mix( 1.0, shadow, shadowIntensity * sEd.x * sEd.y );');

const lin = h => new THREE.Color(h);
export class Sky {
  constructor(renderer, tex) {
    this.r = renderer; this.group = new THREE.Group();
    this.u = { uCl: { value: new THREE.Vector4() }, uClA: { value: new THREE.Color() }, uClB: { value: new THREE.Color() }, uSunC: { value: new THREE.Color() }, uSunS: { value: 1 }, uRidge: { value: new THREE.Vector4() }, uRC: { value: new THREE.Color() }, uCamX: { value: 0 }, uStars: { value: 0 } };
    this.mat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { ...U, ...this.u },
      vertexShader: 'varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position=p.xyww; }',
      fragmentShader: ATMOS + /* glsl */`
      varying vec3 vD; uniform int uZ; uniform sampler2D tNoise; uniform vec4 uCl, uRidge; uniform vec3 uClA, uClB, uSunC, uRC; uniform float uSunS, uCamX, uStars;
      float ridgeH(float a, float l){ float f = 1.6 + l*.9; vec2 q = vec2(a*f*.16 + l*.37, l*.31+.13); float n = textureLod(tNoise, q, 0.).r, m = textureLod(tNoise, q*vec2(3.1,1.), 0.).g;
        if(uRidge.x < .5) return (n*.8 + m*.25 - .25);
        if(uRidge.x < 1.5) { float w=textureLod(tNoise, q*vec2(9.,1.)+.21, 1.).b, v=n*.86+m*.09+w*.05*(2.-l)*.5; w=mix(w,.5,l*.5); return .22 + smoothstep(.36,.54,v)*.30 + smoothstep(.48,.66,v)*.20 + (v-.5)*.55 + m*.09 + w*.08; }
        if(uRidge.x < 2.5) return 1.05 - abs(n-.5)*3.6 - abs(m-.5)*1.1;
        float c = abs(a - .42); return max((1.-abs(n-.5)*3.)*.5 - m*.15, l > 1.5 ? 1.25*exp(-c*5.5) - .06*step(c,.03) : 0.); }
      void main(){
        vec3 rd = normalize(vD); vec3 c = skyBase(rd); float sd = max(dot(rd, uSunVis), 0.);
        // clouds on a flat deck
        float e = max(rd.y, 0.); vec2 p = rd.xz/(e + .16);
        vec2 w = vec2(uTime*.0025 + uTime*uWind*.0006, uTime*.0006);
        float n1 = texture2D(tNoise, p*.055 + w).r, n2 = texture2D(tNoise, p*.19 + w*2.1 + .3).g, n3 = texture2D(tNoise, p*.52 + w*3. + .7).r;
        float d = n1*.62 + n2*.27 + n3*.11; float cov = smoothstep(uCl.x, uCl.x+.17, d);
        vec2 sdv = normalize(uSunVis.xz)*.03; float toward = texture2D(tNoise, (p*.055 + w) + sdv).r*.62 + n2*.27 + n3*.11;
        float lit = clamp(.5 + (d - toward)*4.5, 0., 1.) * (1.-smoothstep(uCl.x+.06, uCl.x+.36, d)*.6);
        vec3 cl = mix(uClB, uClA, lit) * (1. + uSkyFlash*5.); cl += uHazeSun*pow(sd, 10.)*(1.-cov*.55)*.8;
        cl = mix(hazeColor(rd), cl, smoothstep(.015, .20, e));
        c = mix(c, cl, cov*uCl.y*smoothstep(.0, .07, e)*.92);
        if(uStars > 0.){ vec2 sp = rd.xy/(abs(rd.z)+.2)*9.; float st = texture2D(tNoise, sp).a; c += vec3(.8,.85,1.)*smoothstep(.965,.99, st)*smoothstep(.12,.5,e)*(1.-cov)*uStars; }
        // sun and glow
        c += uSunC*uSunS*(pow(sd, 1800.)*.8 + pow(sd, 90.)*.16 + pow(sd, 9.)*.08)*(1.-cov*.7);
        c = min(c, vec3(3.6));   // only the disc itself goes brighter: edges against the sky stay smooth
        c += uSunC*uSunS*smoothstep(.99984,.99991, sd)*14.*(1.-cov*.85);
        float el = rd.y/length(rd.xz);
        if(el < uRidge.y*2.2){ // far ridges, three depths
          float az = atan(rd.x, -rd.z);
          for(int i=0;i<3+uZ;i++){ float l = 2.-float(i); float a = az + uCamX*.00006*(3.-l) + l*1.7; float ra = l>1.5 && uRidge.x>2.5 ? az : a; float h = ridgeH(ra, l)*uRidge.y*(.55+l*.35) + .004*l; 
            float far = uRidge.x > .5 && uRidge.x < 1.5 && l > 1.5 ? 1. : 0., eg = mix(.0022, .009, far), m = smoothstep(-eg, eg, h - el);   // the farthest mesas are only a tone in the haze: no hard outline against the sky
            float s = (ridgeH(ra+.017, l)*uRidge.y*(.55+l*.35) + .004*l - h)/(uRidge.y*(.55+l*.35))*1.4;
            float tx = textureLod(tNoise, vec2(a*1.5, el*6.+l), 1.).r;
            vec3 rc = uRC*uKeyCol*.16*(.55 + clamp(s*2.6,-.5,.8)*-sign(uKey.x)*-1. + (tx-.5)*.7) + uAmb*uRC*.8;
            if(uRidge.x > 1.5 && uRidge.x < 2.5) rc = mix(rc, uAmb*.75+uKeyCol*.12, smoothstep(.4,.6, tx*.5 + el/uRidge.y*.45));
            if(uRidge.x > 2.5 && l > 1.5){ float cc = abs(az-.42); float vein = smoothstep(.10,.0, abs(tx-.5))*smoothstep(.09,.0,cc)*smoothstep(0.,.1,el); rc += vec3(2.2,.3,.03)*vein; c += vec3(1.8,.32,.05)*exp(-cc*16.)*exp(-abs(el-uRidge.y*1.55)*22.)*.55*(1.-m); }
            c = mix(c, mix(rc, hazeColor(rd), .87+.05*l-.12*far), m*(1.-far*.55));
          }
        }
        c = mix(c, hazeColor(rd), smoothstep(0., -.02, rd.y));
        gl_FragColor = vec4(c, 1.);
      }` });
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(10, 24, 16), this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 50; this.group.add(this.mesh);
    this.sun = new THREE.DirectionalLight(0xffffff, 1); this.sun.castShadow = true; this.group.add(this.sun, this.sun.target);
    const s = this.sun.shadow; s.camera.near = 1; s.camera.far = 420; s.bias = -0.0006; s.normalBias = 0.12; s.radius = 1.6;
  }
  load(b) {
    this.b = b; const u = this.u;
    U.uKey.value.fromArray(b.keyDir).normalize(); U.uKeyCol.value.copy(lin(b.key)).multiplyScalar(b.keyI); U.uSunVis.value.fromArray(b.sunVis).normalize();
    U.uHaze.value.copy(lin(b.haze)); U.uHazeSun.value.copy(lin(b.hazeSun)).multiplyScalar(b.lava ? 1 : 1.25); U.uMid.value.copy(lin(b.mid)); U.uZen.value.copy(lin(b.zen));
    U.uAmb.value.copy(U.uMid.value).lerp(U.uZen.value, .4).lerp(U.uHaze.value, .3).multiplyScalar(b.env); U.uGnd.value.copy(lin(b.bounce)); U.uLava.value = b.lava ? 1 : 0;
    u.uCl.value.set(b.clouds[0], b.clouds[1], 0, 0); u.uClA.value.copy(lin(b.clouds[2])).multiplyScalar(1.15); u.uClB.value.copy(lin(b.clouds[3])); u.uSunC.value.copy(lin(b.sun)); u.uSunS.value = b.sunSize; u.uStars.value = b.lava ? .5 : 0;
    u.uRidge.value.set(b.ridge.kind, b.ridge.h, 0, 0); u.uRC.value.copy(lin(b.ridge.col));
    this.sun.color.copy(lin(b.key)); this.sun.intensity = b.keyI;
  }
  setShadow(size) { const s = this.sun.shadow; if (s.mapSize.x !== size) { s.mapSize.set(size, size); s.map?.dispose(); s.map = null; } }
  aim(x, y, R) {
    const s = this.sun.shadow, c = s.camera, t = 2 * R / s.mapSize.x, k = U.uKey.value;
    // snap to shadow texels so edges do not crawl
    if (Math.abs(c.right - R) > .01) { c.left = -R; c.right = R; c.top = R; c.bottom = -R; c.updateProjectionMatrix(); }
    const rx = this._rx ||= new THREE.Vector3(), ry = this._ry ||= new THREE.Vector3(); rx.set(0, 1, 0).cross(k).normalize(); ry.copy(k).cross(rx);
    const a = x * rx.x + y * rx.y, d = x * ry.x + y * ry.y, da = Math.round(a / t) * t - a, dd = Math.round(d / t) * t - d;
    this.sun.target.position.set(x, y, 8).addScaledVector(rx, da).addScaledVector(ry, dd); this.sun.position.copy(this.sun.target.position).addScaledVector(k, 200);
    s.normalBias = Math.max(.05, t * 1.1);
  }
  dispose() { this.mesh.geometry.dispose(); this.mat.dispose(); this.sun.dispose(); }
}
