// Boulders and one landmark family per region, kept off the play line and re-seated when the ground moves.
import * as THREE from 'three';
import { share, AMB } from './glsl.js';
import { Kit, kitMaterial, kitMesh, kitUniforms } from './kit.js';
import { hash, vnoise } from './terrain.js';

const PI = Math.PI, W = { c: '#5b4636', rough: .95 }, I = { c: '#4a3a32', rough: .75, metal: .6, wear: .4 };
const MAKE = {
  salt(k) { // ribs of a stranded hull
    k.pipe([[-6, .1, 0], [-2, -.2, 0], [3, -.1, 0], [6.4, .9, 0], [7.6, 3.2, 0]], .26, W, 14, 6);
    for (let i = 0; i < 9; i++) { const x = -5 + i * 1.35, h = 3.1 + Math.sin(i * .4) * 1.2 - (i === 3 || i === 6 ? 1.7 : 0); for (const s of [1, -1]) k.pipe([[x, 0, 0], [x + .05, .5, s * 1.3], [x + .1, h * .55, s * 2.2], [x + .12, h, s * (h > 2.6 ? 2.0 : 2.3)]], .13, W, 7, 5); }
    for (const [y, z] of [[1.1, 1.95], [1.7, 2.2]]) k.box(-1.5, y, z, 5.6, .28, .09, { ...W, c: '#6d5745' }, .02); k.box(-3.2, .7, -1.7, 3.5, .3, .1, W, .02);
  },
  rust(k) { // toppled brine pump and pipeline
    k.pipe([[-9, .6, 0], [-4, .7, .2], [0, .55, 0], [4, .8, -.2]], .55, I, 12, 10); for (const x of [-7.6, -4.4, -1.2, 2.2]) k.ring(x, .68, 0, .6, .1, 'x', I, 12); k.cyl(4.1, .8, -.2, .56, .56, .3, 'x', { ...I, c: '#120c0a' }, 12);
    for (const s of [1, -1]) { k.box(-3.0, 3.0, s * 1.1, .28, 6.4, .28, I, .03, .10); k.box(.2, 3.0, s * 1.1, .28, 6.4, .28, I, .03, -.12); } for (let i = 0; i < 3; i++) for (const s of [1, -1]) k.box(-1.4, 1.5 + i * 1.7, s * 1.1, 3.3 - i * .6, .14, .12, I, .02, i % 2 ? .4 : -.4); k.cyl(-1.35, 6.3, 0, 1.05, 1.05, .3, 'z', I, 16); k.box(-.1, 6.7, 0, 6.8, .42, .4, I, .05, .16); k.box(3.2, 6.6, 0, .7, 1.5, .5, I, .1);
  },
  rime(k) { for (let i = 0; i < 8; i++) { const a = hash(i, 3) * 6.3, d = hash(i, 4) * 2.4, h = 1.6 + hash(i, 5) * 4.4, r = .4 + hash(i, 6) * .6; const g = new THREE.CylinderGeometry(r * .12, r, h, 5, 1); g.rotateZ((hash(i, 7) - .5) * .9); g.rotateX((hash(i, 8) - .5) * .7); g.translate(Math.cos(a) * d, h * .36, Math.sin(a) * d); k.add(g, { c: i % 3 ? '#9cc4dc' : '#6f9fc0', rough: .16, wear: 0 }); } },
  drown(k) { // dead coral tree
    const br = (x, y, z, a, b, l, r, n) => { const x1 = x + Math.cos(a) * Math.cos(b) * l, y1 = y + Math.sin(a) * l, z1 = z + Math.cos(a) * Math.sin(b) * l; k.pipe([[x, y, z], [(x + x1) / 2 + (hash(n, r * 99) - .5) * l * .25, (y + y1) / 2, (z + z1) / 2], [x1, y1, z1]], r, { c: '#7d7768', rough: .95 }, n > 1 ? 4 : 2, n > 1 ? 6 : 4); k.ball(x1, y1, z1, r * 1.05, { c: '#7d7768', rough: .95 }, 1, 1, 1, 5); if (n > 0) { const m = n > 2 ? 3 : 2; for (let i = 0; i < m; i++) br(x1, y1, z1, PI / 2 + (hash(n * 7 + i, x1 * 13) - .5) * 1.9, b + (i / m) * 6.3 + hash(n, i) * 1.4, l * .7, r * .62, n - 1); } else k.ball(x1, y1, z1, r * 1.5, { c: '#8f8876', rough: .95 }, 1, 1, 1, 4); };
    br(0, -.4, 0, PI / 2 + .1, 0, 2.7, .48, 3); br(.3, -.2, .2, 1.15, 1.2, 1.6, .24, 1);
  },
  caul(k) { for (let i = 0; i < 19; i++) { const q = i % 5 - 2, s = (i / 5 | 0) - 1.5, x = q * .95 + (s & 1 ? .48 : 0), z = s * .82, h = 1.2 + hash(i, 21) * 4.6 * Math.max(.2, 1 - Math.hypot(x, z) / 3.2); k.cyl(x, h / 2 - .4, z, .53, .52, h, 'y', { c: i % 4 ? '#2f2b2c' : '#3b3432', rough: .85, smooth: false }, 6); } },
};
const NUM = { salt: 5, rust: 5, rime: 16, drown: 15, caul: 14 }, SIZE = { salt: [1.3, 2.2], rust: [1.2, 2.2], rime: [.7, 2.0], drown: [1.0, 2.3], caul: [.9, 2.4] };

export class Scenery {
  constructor(world, terrain, tex, b, tier) {
    this.t = terrain; this.group = new THREE.Group(); const seed = terrain.seed, hi = tier === 'high', NR = tier === 'low' ? 90 : hi ? 260 : 130, Wd = world.W;
    const g = new THREE.SphereGeometry(1, hi ? 14 : 8, hi ? 10 : 5), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = 1 + vnoise(x * 1.3 + 5, y * 1.3 + z * 1.7, 4) * .38 + vnoise(x * 3 + z * 2.1, y * 3, 8) * .16; const q = v => Math.sign(v) * Math.pow(Math.abs(v), .8); p.setXYZ(i, q(x) * n * 1.15, q(y) * n * .72, q(z) * n * .95); } g.computeVertexNormals();
    const C = h => ({ value: new THREE.Color(h) }), m = this.rm = new THREE.MeshStandardMaterial({ roughness: .9 });
    m.onBeforeCompile = s => { share(s); Object.assign(s.uniforms, { tRock: terrain.u.tRock, uA: C(b.a), uRock: C(b.rock), uS: C(b.strata[1]), uWetB: { value: b.wet } }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOp,vWn; varying float vS;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOp=position; vS=fract(instanceMatrix[3].x*7.31); vWn=normalize(mat3(modelMatrix)*mat3(instanceMatrix)*normal);');
      s.fragmentShader = s.fragmentShader.replace('#include <clipping_planes_pars_fragment>', 'varying vec3 vOp,vWn; varying float vS; uniform sampler2D tRock,tNoise; uniform vec3 uA,uRock,uS; uniform float uWetB;')
        .replace('#include <map_fragment>', 'vec3 wn=normalize(vWn), an=pow(abs(wn),vec3(3.)); an/=an.x+an.y+an.z; vec3 q=vFogW*.33+vS; vec4 r=texture2D(tRock,q.zy)*an.x+texture2D(tRock,q.xz)*an.y+texture2D(tRock,q.xy)*an.z; float top=smoothstep(.45,.85,wn.y+(r.b-.5)*.7); diffuseColor.rgb=mix(uRock,uS,vS)*mix(.4,1.5,r.b)*mix(.75,1.15,fract(vS*13.)); diffuseColor.rgb=mix(diffuseColor.rgb,uA*mix(.7,1.1,r.b),top*.75); diffuseColor.rgb*=1.-uWetB*.4; vec3 bn=normalize(wn+vec3(r.x-.5,r.y-.5,(r.x-.5)*.5)*1.1);')
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.92,.35,uWetB*r.a);').replace('#include <normal_fragment_begin>', 'vec3 normal=normalize((viewMatrix*vec4(bn,0.)).xyz); vec3 nonPerturbedNormal=normal;').replace('#include <normal_fragment_maps>', '')
        .replace('#include <lights_fragment_maps>', AMB('bn')).replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse*=mix(.35,1.,smoothstep(-.6,.5,wn.y)); reflectedLight.directDiffuse+=diffuseColor.rgb*flashLight(vFogW,wn);'); };
    this.rocks = new THREE.InstancedMesh(g, m, NR); this.items = []; const add = (mesh, i, x, z, s, sink, ry) => this.items.push({ mesh, i, x, z, s, sink, ry, y: terrain.groundAt(x, z), gone: false, sx: s * (.8 + hash(i, 61) * .5), sz: s * (.8 + hash(i, 62) * .5) });
    for (let i = 0; i < NR; i++) { const cl = i % 5, base = i - cl, r1 = hash(base, 11, seed), r2 = hash(base, 12, seed), front = r2 < .42; let x = -50 + r1 * (Wd + 100) + (cl ? (hash(i, 13, seed) - .5) * 9 : 0), z = front ? 4.5 + r2 / .42 * 30 : -6 - Math.pow((r2 - .42) / .58, 1.5) * 85; z += cl ? (hash(i, 14, seed) - .5) * 6 : 0; if (z > -4 && z < 4) z = z < 0 ? -4.5 : 4.5; const far = Math.abs(z) / 60, s = (cl ? .16 + hash(i, 15) * .4 : .45 + hash(i, 16) * .9) * (1 + far * 1.4) * (front ? .8 : 1.1); add(this.rocks, i, x, z, s, .28, hash(i, 17) * 6.3); }
    const k = new Kit(); MAKE[world.biome](k); const n = Math.ceil(NUM[world.biome] * (hi ? 1 : .7)), [s0, s1] = SIZE[world.biome]; this.ku = kitUniforms(tex, b.dust); this.ku.uDustK.value = world.biome === 'rime' ? .5 : .65; this.ku.uDetail.value = .22; this.fm = kitMaterial(this.ku); this.feat = kitMesh(k.build(), this.fm, n);
    for (let i = 0; i < n; i++) { const x = (i + .2 + hash(i, 31, seed) * .7) / n * (Wd + 60) - 30, z = -13 - hash(i, 32, seed) * 52 - (world.biome === 'salt' || world.biome === 'rust' ? 12 : 0); add(this.feat, i, x, z, s0 + hash(i, 33, seed) * (s1 - s0), .12, world.biome === 'rust' ? (hash(i, 34, seed) - .5) * 1.4 : hash(i, 34, seed) * 6.3); }
    for (const o of [this.rocks, this.feat]) { o.frustumCulled = false; o.receiveShadow = true; o.castShadow = hi || (o === this.feat && NUM[world.biome] < 6); this.group.add(o); }
    this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.e = new THREE.Euler(); this.v = new THREE.Vector3(); this.sv = new THREE.Vector3(); this.seat(-1e9, 1e9);
  }
  seat(x0, x1, blast) { let a = 0, b = 0; for (const o of this.items) { if (o.x < x0 || o.x > x1) continue; const y = this.t.groundAt(o.x, o.z); if (blast && Math.abs(y - o.y) > .9) o.gone = true; o.y = y; const s = o.gone ? 0 : 1; this.e.set(0, o.ry, (hash(o.i, 71) - .5) * .3); this.q.setFromEuler(this.e); this.v.set(o.x, y - o.s * o.sink, o.z); const f = o.mesh === this.feat; this.sv.set((f ? o.s : o.sx) * s, o.s * s, (f ? o.s : o.sz) * s); o.mesh.setMatrixAt(o.i, this.m.compose(this.v, this.q, this.sv)); if (f) b = 1; else a = 1; } if (a) this.rocks.instanceMatrix.needsUpdate = true; if (b) this.feat.instanceMatrix.needsUpdate = true; }
  dispose() { for (const o of [this.rocks, this.feat]) { o.geometry.dispose(); o.dispose(); } this.rm.dispose(); this.fm.userData.depth.dispose(); this.fm.dispose(); }
}
