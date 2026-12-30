// Brine (or lava) surface at world.tide.
import * as THREE from 'three';
import { U, ATMOS, FIELD, shaderMat } from './glsl.js';

export class Water {
  constructor(world, b, tex) {
    const g = new THREE.PlaneGeometry(1700, 760, 1, 1); g.rotateX(-Math.PI / 2); g.translate(world.W / 2, 0, 110);
    this.mat = shaderMat({ transparent: true, depthWrite: false, uniforms: { ...U, tW: { value: tex.make('water', 256) }, uC0: { value: new THREE.Color(b.water[0]) }, uC1: { value: new THREE.Color(b.water[1]) }, uRain: { value: b.weather === 'rain' ? 1 : 0 } },
      vertexShader: 'varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
      fragmentShader: ATMOS + FIELD + /* glsl */`
      varying vec3 vW; uniform sampler2D tW, tNoise; uniform vec3 uC0, uC1; uniform float uRain;
      void main(){
        float dep = vW.y - groundY(vW.xz); if(dep < -.25) discard;
        vec2 p = vW.xz; float t = uTime; vec3 V = normalize(cameraPosition - vW); float dist = length(cameraPosition - vW);
        vec4 a = texture2D(tW, p*.043 + vec2(t*.012, t*.006)), b = texture2D(tW, p*.11 + vec2(-t*.017, t*.011)), c = texture2D(tW, p*.012 + vec2(t*.003,0.));
        vec2 nn = (a.xy-.5)*.7 + (b.xy-.5)*.55 + (c.xy-.5)*.5;
        vec3 col; float al; if(uLava > .5){
          vec2 q = p*.035 + (c.xy-.5)*.35 + vec2(t*.004, 0.); vec4 l = texture2D(tW, q), l2 = texture2D(tW, q*2.7 + .3);
          float crust = smoothstep(.22,.44, texture2D(tNoise, q*1.4).r + (l.a-.5)*.3); float crack = max(l.b*.9, l2.b*.35);
          vec3 hot = mix(vec3(.75,.07,.005), vec3(2.6,.46,.035), smoothstep(.45,.8,l.a)); col = mix(hot, vec3(.03,.02,.02)+hot*crack*.6, crust*.94);
          col += vec3(3.,.62,.05)*smoothstep(.9,.0,dep)*.55; al = smoothstep(-.2,.15,dep); } else {
        nn *= mix(1., .35, smoothstep(40.,300.,dist))*(1.+abs(uWind)*.12);
        if(uRain > .5){ vec2 rp = p*1.1; vec2 id = floor(rp); float r0 = fract(sin(dot(id, vec2(127.1,311.7)))*43758.5); float tt = fract(t*1.3 + r0); vec2 f = fract(rp)-.5; float rr = length(f); nn += normalize(f+1e-3)*sin((rr-tt*.5)*40.)*smoothstep(.08,.0,abs(rr-tt*.5))*(1.-tt)*.5*smoothstep(140.,40.,dist); }
        vec3 N = normalize(vec3(-nn.x*.55, 1., -nn.y*.55));
        float fz = .02 + .98*pow(1.-max(dot(N,V),0.), 5.);
        vec3 R = reflect(-V, N); R.y = abs(R.y)+.02; vec3 sky = skyBase(normalize(R));
        float sp = pow(max(dot(N, normalize(V+uKey)),0.), 420.)*6. + pow(max(dot(normalize(R), uSunVis),0.), 160.)*1.6;
        float ab = 1.-exp(-max(dep,0.)*.42);
        vec3 body = mix(uC0, uC1, ab)*(uAmb*1.3 + uKeyCol*.10) ; body += uC0*flashLight(vW, vec3(0.,1.,0.))*.6;
        col = mix(body, sky, fz) + uKeyCol*sp*.14 + flashLight(vW, vec3(0.,1.,0.))*fz*.6;
        float n = texture2D(tNoise, p*.09 + t*.01).r, lap = sin(dep*7. - t*1.6 + n*9.)*.5+.5;
        float foam = smoothstep(.75,.0,dep)*smoothstep(.42,.75, n*.6+lap*.45)*.85 + smoothstep(.10,.0,dep)*.45;
        col = mix(col, (uAmb*1.1+uKeyCol*.22)*.85, clamp(foam,0.,1.)*.75);
        al = clamp(max(ab*1.15+.18, fz), 0., 1.)*smoothstep(-.02,.10,dep); al = max(al, foam*.7*smoothstep(-.05,.05,dep)); }
        gl_FragColor = vec4(applyFog(col, vW), al);
      }` });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 60; this.y = world.tide;
  }
  update(world, dt, low) { this.y += (world.tide - this.y) * (1 - Math.exp(-dt * 1.2)); U.uTide.value = this.y; this.mesh.position.y = this.y; this.mesh.visible = this.y > low - 26; }
  dispose() { this.mesh.geometry.dispose(); this.mat.dispose(); }
}
