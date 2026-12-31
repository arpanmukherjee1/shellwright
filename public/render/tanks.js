// The machines. Every style is an original design: a salvage rig, a bubble scout, a boiler wagon, a sapper, a needle, a command tower, a counting engine.
import * as THREE from 'three';
import { Kit, kitMaterial, kitMesh, kitUniforms } from './kit.js';
import { U } from './glsl.js';
import { TANK } from '../sim/world.js';

const PI = Math.PI, P = { paint: 1, c: '#bcbcbc', rough: .55 }, STEEL = { c: '#5c5a58', rough: .45, metal: .85 }, DARK = { c: '#2a2827', rough: .6, metal: .6 }, BRASS = { c: '#b98a45', rough: .32, metal: .95 }, WOOD = { c: '#6b4a30', rough: .85 }, CLOTH = { c: '#7d6b4c', rough: .95 }, RUB = { c: '#1c1b1b', rough: .9 }, GLASS = { c: '#0c1418', rough: .08, metal: .2 }, LAMP = { c: '#ffc070', rough: .3, em: 1.3 };

function wheels(k, xs, y, r, z, o = {}) { for (const s of [1, -1]) for (const x of xs) { const zz = z * s, fx = [2, x, y, r]; k.cyl(x, y, zz, r, r, .3, 'z', { ...RUB, fx, ao: .7 }, 14); k.cyl(x, y, zz + .1 * s, r * .72, r * .72, .16, 'z', { ...P, fx, ao: .8, ...o }, 12); k.cyl(x, y, zz + .2 * s, r * .26, r * .2, .12, 'z', { ...STEEL, fx, wear: .5 }, 8);
  for (let a = 0; a < 5; a++) { const t = a / 5 * PI * 2; k.cyl(x + Math.cos(t) * r * .48, y + Math.sin(t) * r * .48, zz + .185 * s, .045 * r / .3, .045 * r / .3, .03, 'z', { ...DARK, fx }, 5); } } }
function trackPair(k, pts, z, w) { for (const s of [1, -1]) k.track(pts, z * s, w, .055); }
function lamp(k, x, y, z, r = .1) { k.cyl(x - .05, y, z, r * .7, r * 1.1, .16, 'x', DARK, 10); k.cyl(x + .035, y, z, r * .9, r * .8, .03, 'x', LAMP, 10); }
function flag(k, x, y, z, h, w = .75, fh = .36) { k.cyl(x, y + h / 2, z, .018, .012, h, 'y', STEEL, 5); const g = new THREE.PlaneGeometry(w, fh, 7, 1); g.translate(x + w / 2, y + h - fh / 2 - .03, z); const b = g.clone(); b.rotateY(PI); b.translate(x * 2 + w, 0, z * 2); for (const q of [g, b]) k.add(q, { paint: 0, c: '#ffffff', rough: .9, fx: 'flag', pole: x }); }
function crate(k, x, y, z, w, h, d, o = WOOD) { k.box(x, y, z, w, h, d, o, .02); k.box(x, y, z, w * 1.02, .05, d * 1.03, STEEL, .01); }
function shellRack(k, x, y, z, n, o = BRASS) { for (let i = 0; i < n; i++) { k.cyl(x + i * .2, y, z, .075, .075, .42, 'y', o, 8); k.cyl(x + i * .2, y + .29, z, .073, .015, .17, 'y', { ...STEEL, c: '#7a3a2a' }, 8); } }
// cheeks either side of the trunnion so the barrel can rise between them
function cheeks(k, pts, z, d, o = P) { for (const s of [1, -1]) k.prof(pts, z * s, d, o, .045); for (const s of [1, -1]) k.cyl(0, 0, (z + d / 2 + .02) * s, .2, .17, .07, 'z', { ...STEEL, wear: .5 }, 12); }
function barrel(k, { r0 = .17, r1 = .11, L = 3.2, brake = 'slot', o = STEEL, sleeve = .45, start = -.35 }) {
  k.cyl(0, 0, 0, .3, .3, .5, 'z', { ...P, wear: .3 }, 14); k.box(start - .1, 0, 0, .5, .36, .32, DARK, .05);
  k.cyl(sleeve * .5 + .1, 0, 0, r0 * 1.7, r0 * 1.45, sleeve + .3, 'x', { ...P, wear: .35 }, 14); const e = L - .36; k.cyl((sleeve + e) / 2, 0, 0, r0, r1, e - sleeve, 'x', { ...o, wear: .25 }, 14); k.cyl(e * .55, 0, 0, r0 * 1.12, r0 * 1.08, .12, 'x', { ...DARK, wear: .6 }, 14);
  if (brake === 'slot') { k.cyl(L - .22, 0, 0, r1 * 1.55, r1 * 1.55, .4, 'x', { ...DARK, wear: .5 }, 12); for (const x of [L - .3, L - .16]) k.box(x, 0, 0, .06, r1 * 1.1, r1 * 3.25, { c: '#050505', rough: 1 }, .005); }
  else if (brake === 'bell') { k.cyl(L - .22, 0, 0, r1 * 1.1, r1 * 2.3, .44, 'x', { ...BRASS, wear: .5 }, 16); k.ring(L, 0, 0, r1 * 2.25, .035, 'x', BRASS); }
  else if (brake === 'fat') { k.cyl(L - .3, 0, 0, r1 * 1.25, r1 * 1.25, .56, 'x', { ...DARK, wear: .5 }, 14); k.ring(L - .04, 0, 0, r1 * 1.2, .04, 'x', STEEL); }
  else if (brake === 'twin') { for (const x of [L - .32, L - .08]) k.box(x, 0, 0, .15, r1 * 2.3, r1 * 4.2, { ...DARK, wear: .6 }, .02); k.cyl(L - .2, 0, 0, r1 * 1.1, r1 * 1.1, .4, 'x', DARK, 10); }
  else k.cyl(L - .2, 0, 0, r1 * 1.15, r1 * 1.05, .4, 'x', { ...DARK, wear: .5 }, 12);
  k.cyl(L + .003, 0, 0, r1 * .78, r1 * .78, .01, 'x', { c: '#020202', rough: 1 }, 12);
}

const B = {
  wren(k, t, b) { // salvaged tender: open rear rack of shells, crane hook, big round nose lamp
    trackPair(k, [[-2.1, .12], [1.7, .1], [2.35, .55], [2.05, 1.0], [-1.9, 1.05], [-2.45, .6]], 1.18, .5); wheels(k, [-1.55, -.75, .05, .85, 1.55], .38, .29, 1.2); wheels(k, [-2.05, 2.0], .68, .27, 1.2, STEEL);
    k.prof([[-2.2, .55], [1.9, .55], [2.35, .95], [2.0, 1.32], [.95, 1.5], [-2.3, 1.42]], 0, 1.85, P); k.prof([[-2.45, 1.12], [2.35, 1.1], [2.5, 1.02], [2.45, 1.18], [1.9, 1.24], [-2.5, 1.24]], 1.18, .62, P); k.prof([[-2.45, 1.12], [2.35, 1.1], [2.5, 1.02], [2.45, 1.18], [1.9, 1.24], [-2.5, 1.24]], -1.18, .62, P);
    k.box(-1.75, 1.62, 0, 1.0, .1, 1.7, DARK); for (const z of [-.72, .72]) k.box(-1.75, 1.95, z, 1.0, .05, .05, STEEL, .01); shellRack(k, -2.1, 1.86, .5, 4); shellRack(k, -2.1, 1.86, .1, 4, { c: '#4f6b70', rough: .4, metal: .7 }); shellRack(k, -2.1, 1.86, -.35, 4); for (const x of [-2.24, -1.26]) for (const z of [-.75, .75]) k.box(x, 1.85, z, .06, .5, .06, STEEL, .01);
    crate(k, .95, 1.42, 1.15, .7, .32, .42); k.cyl(1.55, 1.36, 1.15, .1, .1, .5, 'x', CLOTH, 8); k.ring(-.9, 1.4, 1.2, .16, .045, 'y', { c: '#b39a68', rough: .95 }); k.ring(-.9, 1.47, 1.2, .15, .045, 'y', { c: '#b39a68', rough: .95 });
    lamp(k, 2.12, 1.38, .55, .15); lamp(k, 2.12, 1.38, -.55, .15); k.pipe([[-.6, 1.4, -1.1], [-.6, 1.9, -1.1], [-.75, 2.15, -1.1], [-1.0, 2.2, -1.1]], .075, { ...DARK }); k.rivets(-1.9, .82, 1.6, .82, .93, 13); flag(k, -2.3, 1.45, -.75, 2.5);
    cheeks(t, [[-1.05, -.7], [.55, -.7], [.72, -.25], [.38, .32], [-.55, .5], [-1.15, .2]], .52, .5); t.box(-.75, -.1, 0, .75, 1.0, .75, P); t.cyl(0, -.78, 0, .95, .9, .16, 'y', DARK, 20); t.cyl(-.55, .56, .45, .27, .25, .16, 'y', { ...P, wear: .4 }, 14); t.cyl(-.55, .66, .45, .14, .1, .06, 'y', STEEL, 8); t.box(.05, .5, -.5, .26, .16, .22, DARK); t.box(.19, .5, -.5, .02, .09, .16, GLASS, .003);
    t.pipe([[-1.0, .1, -.55], [-1.25, .7, -.55], [-.95, 1.05, -.55], [-.35, 1.08, -.55]], .045, { ...BRASS }); t.ring(-.33, .93, -.55, .08, .022, 'z', STEEL, 10); t.rivets(-.9, -.5, .45, -.5, .78, 7); t.rivets(-.9, .12, .3, .16, .78, 5);
    barrel(b, { brake: 'slot' });
  },
  pip(k, t, b) { // small tall scout: three big wheels, dome cab like a borrowed helmet
    trackPair(k, [[-1.6, .1], [1.55, .1], [2.0, .62], [1.5, 1.12], [-1.55, 1.12], [-2.0, .62]], 1.05, .42); wheels(k, [-1.3, 0, 1.3], .6, .48, 1.07);
    k.prof([[-1.75, .7], [1.7, .7], [1.95, 1.0], [1.45, 1.52], [-1.5, 1.55], [-1.95, 1.2]], 0, 1.7, P); for (const s of [1, -1]) k.prof([[-1.95, 1.2], [1.9, 1.2], [2.05, 1.12], [2.0, 1.28], [-1.95, 1.3]], 1.05 * s, .5, P);
    crate(k, -1.5, 1.5, 1.0, .5, .36, .4); k.cyl(1.0, 1.42, 1.05, .13, .13, .6, 'x', CLOTH, 8); lamp(k, 1.85, 1.35, .45, .13); lamp(k, 1.85, 1.35, -.45, .13); k.cyl(-1.75, 1.2, .5, .09, .09, .5, 'x', DARK); k.rivets(-1.4, 1.0, 1.3, 1.0, .86, 9); flag(k, -1.65, 1.5, -.6, 2.7, .9, .4);
    cheeks(t, [[-.8, -.65], [.6, -.65], [.75, -.1], [.45, .38], [-.4, .5], [-.95, .2]], .48, .42); t.ball(-.42, .02, 0, .82, { ...P, half: true, wear: .12 }, 1, 1.0, .98, 16); t.cyl(-.42, -.05, 0, .84, .84, .14, 'y', { ...P, wear: .5 }, 18); t.box(-.42, -.35, 0, 1.0, .6, 1.2, P); t.cyl(0, -.72, 0, .8, .78, .14, 'y', DARK, 18); t.box(.27, .3, .42, .1, .15, .36, GLASS, .02); t.cyl(-.5, .84, 0, .16, .13, .1, 'y', STEEL, 10); for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28; t.ball(-.42 + Math.cos(a) * .83, .03, Math.sin(a) * .83, .035, STEEL, 1, 1, 1, 5); }
    barrel(b, { r0: .13, r1: .09, brake: 'plain', sleeve: .35 });
  },
  brasso(k, t, b) { // low boiler wagon: riveted brass boiler, fuel drums, chimney, bell-mouthed gun
    trackPair(k, [[-2.3, .1], [2.0, .1], [2.5, .5], [2.2, .88], [-2.2, .9], [-2.6, .5]], 1.22, .56); wheels(k, [-1.9, -1.15, -.4, .35, 1.1, 1.8], .36, .26, 1.24, STEEL);
    k.prof([[-2.4, .5], [2.1, .5], [2.55, .85], [2.0, 1.2], [-2.4, 1.15]], 0, 1.9, P); for (const s of [1, -1]) k.prof([[-2.6, .98], [2.45, .96], [2.6, .86], [2.55, 1.04], [-2.6, 1.1]], 1.22 * s, .66, P);
    k.cyl(-1.45, 1.6, 0, .55, .55, 1.7, 'x', { ...BRASS, wear: .4 }, 18); for (const x of [-2.2, -1.65, -1.1, -.68]) k.ring(x, 1.6, 0, .56, .035, 'x', DARK, 18); k.ball(-2.3, 1.6, 0, .5, BRASS, .35, 1, 1, 12); k.cyl(-2.05, 2.35, .2, .15, .13, .8, 'y', DARK, 10); k.cyl(-2.05, 2.8, .2, .13, .2, .16, 'y', DARK, 10);
    for (const [x, c] of [[-1.9, '#8a2f1f'], [-1.25, '#7a6a3a']]) { k.cyl(x, 1.38, 1.22, .27, .27, .56, 'y', { c, rough: .55, metal: .3, wear: .4 }, 12); k.ring(x, 1.4, 1.22, .275, .02, 'y', DARK, 12); } k.pipe([[-.7, 1.75, .4], [-.3, 1.7, .75], [.3, 1.3, .95], [.9, 1.22, .95]], .055, BRASS); k.pipe([[-.7, 1.85, -.3], [-.1, 1.8, -.8], [.8, 1.25, -.95]], .055, BRASS); k.cyl(-1.2, 2.2, -.1, .05, .05, .3, 'y', BRASS, 6); k.cyl(-1.2, 2.38, -.1, .12, .12, .05, 'z', { c: '#e8dfc8', rough: .3 }, 12);
    lamp(k, 2.3, 1.18, .7, .13); lamp(k, 2.3, 1.18, -.7, .13); k.rivets(-2.1, .75, 1.8, .75, .955, 15); flag(k, -2.4, 1.1, -.85, 2.9); k.box(.95, 1.28, 1.2, .8, .22, .4, DARK);
    cheeks(t, [[-.85, -.95], [.7, -.95], [.95, -.45], [.5, .25], [-.5, .35], [-.95, -.1]], .5, .46); t.box(-.6, -.42, 0, .6, .85, .8, P); t.cyl(0, -1.0, 0, 1.0, .95, .2, 'y', DARK, 20); t.pipe([[-.8, -.2, .6], [-1.15, .15, .5], [-.75, .5, .35], [-.2, .38, .3]], .05, BRASS); t.cyl(-.5, .42, -.4, .25, .22, .14, 'y', BRASS, 12); t.rivets(-.75, -.72, .7, -.72, .74, 8);
    barrel(b, { r0: .2, r1: .15, brake: 'bell', o: { ...BRASS, c: '#8f6d3c' } });
  },
  moss(k, t, b) { // sapper: dozer blade, sandbags, timber and nets
    trackPair(k, [[-2.1, .1], [1.75, .1], [2.2, .55], [1.85, 1.12], [-2.0, 1.12], [-2.45, .6]], 1.2, .62); wheels(k, [-1.7, -.85, 0, .85, 1.6], .42, .33, 1.22, DARK);
    k.prof([[-2.2, .6], [1.75, .6], [2.1, .95], [1.9, 1.6], [-2.15, 1.65], [-2.35, 1.2]], 0, 1.95, P); for (const s of [1, -1]) { k.prof([[-2.45, 1.18], [2.1, 1.18], [2.2, 1.3], [-2.45, 1.36]], 1.2 * s, .74, P); k.prof([[-2.2, .62], [1.8, .62], [1.8, 1.16], [-2.2, 1.18]], 1.56 * s, .06, P, .015); }
    k.prof([[2.55, .05], [2.95, .12], [2.74, .5], [2.72, .95], [2.98, 1.42], [2.62, 1.38], [2.5, .8]], 0, 3.3, { ...STEEL, c: '#6a655d', wear: .5 }, .04); for (const s of [1, -1]) k.box(2.2, .62, .8 * s, .9, .16, .16, DARK, .02, .05);
    for (let r = 0; r < 2; r++) for (let i = 0; i < 6 - r; i++) k.ball(-1.9 + i * .56 + r * .28, 1.5 + r * .24, 1.22, .3, CLOTH, 1, .5, .62, 8); k.cyl(-.2, 1.44, -1.2, .12, .12, 3.4, 'x', WOOD, 8); k.cyl(-.2, 1.44, -1.46, .11, .11, 3.2, 'x', { ...WOOD, c: '#59402c' }, 8); k.cyl(-.15, 1.64, -1.32, .11, .11, 3.3, 'x', WOOD, 8);
    k.box(-1.9, 1.85, -.2, .5, .4, 1.1, { ...CLOTH, c: '#5d6142' }, .08); lamp(k, 1.98, 1.72, .7, .12); flag(k, -2.2, 1.6, -.8, 2.4); k.rivets(-2.0, .9, 1.6, .9, 1.6, 12); k.box(.4, 1.0, 1.62, 1.3, .06, .1, WOOD, .01); k.box(1.1, 1.0, 1.63, .28, .24, .03, STEEL, .01);
    cheeks(t, [[-1.1, -.6], [.8, -.6], [.95, -.2], [.7, .42], [-.9, .5], [-1.2, 0]], .56, .56); t.box(-.8, -.05, 0, .8, 1.0, .8, P); t.cyl(0, -.66, 0, 1.0, 1.0, .14, 'y', DARK, 18); t.cyl(-.45, .56, .5, .3, .3, .14, 'y', P, 14); t.ball(-.8, .62, -.25, .3, { ...CLOTH, c: '#565b3c' }, 1.4, .5, 1.5, 8); t.box(.35, .5, .55, .3, .14, .4, DARK); t.rivets(-.95, -.4, .7, -.4, .85, 7);
    barrel(b, { r0: .25, r1: .2, brake: 'fat', sleeve: .6 });
  },
  vesper(k, t, b) { // the needle: raked wedge, tail fins, a lens instead of a sight, very long thin gun
    trackPair(k, [[-2.0, .1], [1.9, .08], [2.55, .38], [1.6, .78], [-2.05, .92], [-2.45, .5]], 1.12, .44); wheels(k, [-1.7, -1.0, -.3, .4, 1.1, 1.75], .34, .25, 1.14, { ...DARK });
    k.prof([[-2.35, .55], [1.8, .5], [2.75, .72], [1.2, 1.12], [-.6, 1.3], [-2.5, 1.42]], 0, 1.75, P, .05); for (const s of [1, -1]) { k.prof([[-2.7, 1.05], [1.6, .9], [2.6, .66], [1.6, .98], [-2.6, 1.2]], 1.12 * s, .56, P, .02); k.prof([[-2.75, 1.15], [-1.4, 1.2], [-2.35, 2.05], [-2.95, 2.15]], .82 * s, .07, P, .02); k.box(-2.6, 1.0, .5 * s, .3, .22, .36, { c: '#0a0a0a', rough: .5 }); k.box(-2.75, 1.0, .5 * s, .02, .14, .28, { c: '#7fb8ff', em: .7 }, .003); }
    k.box(-.9, 1.33, 0, 1.4, .06, .9, DARK); for (let i = 0; i < 6; i++) k.box(-1.45 + i * .22, 1.38, 0, .06, .05, .8, STEEL, .01); lamp(k, 1.75, 1.0, .5, .07); flag(k, -2.35, 1.4, -.5, 2.3, .7, .3); k.rivets(-2.0, .78, 1.6, .74, .88, 11);
    cheeks(t, [[-1.35, -.8], [.45, -.8], [1.05, -.35], [.3, .2], [-1.0, .32], [-1.55, .05]], .42, .38); t.prof([[-1.6, -.75], [-.4, -.75], [-.4, .15], [-1.1, .28], [-1.8, .1]], 0, .7, P); t.cyl(0, -.85, 0, .85, .8, .14, 'y', DARK, 18); t.cyl(-.55, .5, 0, .06, .06, .4, 'y', STEEL, 6); t.cyl(-.42, .78, 0, .2, .26, .16, 'x', BRASS, 14); t.cyl(-.33, .78, 0, .21, .21, .02, 'x', { c: '#9fd6ff', rough: .05, em: .35 }, 14); t.box(-1.3, .32, 0, .5, .1, .4, DARK);
    barrel(b, { r0: .12, r1: .07, L: 3.2, brake: 'twin', sleeve: .6 });
  },
  corvane(k, t, b) { // command wagon: stepped superstructure, rails, twin masts, slab armour
    trackPair(k, [[-2.3, .1], [2.1, .1], [2.6, .6], [2.25, 1.12], [-2.3, 1.12], [-2.65, .6]], 1.26, .6); wheels(k, [-2.0, -1.33, -.66, 0, .66, 1.33, 2.0], .38, .29, 1.28, STEEL);
    k.prof([[-2.4, .6], [2.1, .6], [2.6, 1.0], [2.1, 1.48], [-2.4, 1.5]], 0, 2.0, P); for (const s of [1, -1]) { k.prof([[-2.7, 1.18], [2.6, 1.18], [2.7, 1.1], [2.65, 1.3], [-2.7, 1.32]], 1.26 * s, .74, P); for (let i = 0; i < 5; i++) k.prof([[-2.15 + i * .88, .6], [-1.33 + i * .88, .6], [-1.33 + i * .88, 1.2], [-2.15 + i * .88, 1.2]], 1.62 * s, .07, P, .02); }
    k.prof([[-2.4, 1.45], [-.95, 1.45], [-1.05, 2.0], [-2.35, 2.0]], 0, 1.7, P); k.box(-1.6, 1.78, .86, .7, .14, .03, GLASS, .005); for (const z of [-.8, .8]) { k.box(-1.7, 2.3, z, 1.2, .035, .035, BRASS, .005); for (const x of [-2.25, -1.7, -1.15]) k.box(x, 2.15, z, .035, .32, .035, BRASS, .005); } k.cyl(-2.2, 2.9, .55, .02, .012, 1.9, 'y', STEEL, 5); k.box(-2.2, 3.3, .55, .5, .025, .025, STEEL, .004); k.box(-2.2, 3.55, .55, .32, .025, .025, STEEL, .004); flag(k, -2.2, 1.95, -.6, 2.4, 1.0, .5);
    lamp(k, 2.35, 1.42, .7, .15); lamp(k, 2.35, 1.42, -.7, .15); k.rivets(-2.2, .82, 1.9, .82, 1.66, 16); crate(k, .9, 1.5, 1.25, .9, .34, .5, { c: '#59573f', rough: .7, metal: .3 }); k.box(1.9, 1.52, 0, .3, .1, 1.2, BRASS);
    cheeks(t, [[-1.2, -.7], [.75, -.7], [1.1, -.3], [.85, .3], [-1.0, .45], [-1.35, 0]], .56, .52); t.box(-.85, -.1, 0, .9, 1.05, .8, P); t.cyl(0, -.74, 0, 1.08, 1.05, .12, 'y', DARK, 20); t.prof([[-1.1, .42], [-.2, .42], [-.3, .85], [-1.05, .85]], 0, .9, P); t.box(-.2, .66, 0, .03, .1, .6, GLASS, .004); t.cyl(-.65, .92, 0, .28, .26, .12, 'y', { ...P, wear: .5 }, 14); t.ball(-.65, 1.02, 0, .1, BRASS, 1, 1, 1, 8); t.rivets(-1.0, -.45, .8, -.45, .83, 9);
    barrel(b, { r0: .19, r1: .14, brake: 'twin', sleeve: .7 });
  },
  abacus(k, t, b) { // counting engine: a tall frame of glowing beads on rods, dials, creeping on four short crawlers
    const IR = { c: '#3a3433', rough: .5, metal: .75 }, HOT = { c: '#ff9a4c', rough: .3, em: .9 }, BONE = { c: '#d8c8a4', rough: .4 };
    for (const [x0, x1] of [[-2.5, -.75], [.75, 2.5]]) for (const s of [1, -1]) k.track([[x0 + .3, .08], [x1 - .3, .08], [x1, .5], [x1 - .4, .95], [x0 + .4, .95], [x0, .5]], 1.2 * s, .5, .05); wheels(k, [-2.1, -1.63, -1.15, 1.15, 1.63, 2.1], .42, .27, 1.22, BRASS);
    k.prof([[-2.5, .85], [2.5, .85], [2.2, 1.35], [-2.2, 1.35]], 0, 2.3, { ...P, c: '#8a8a8a' }); k.prof([[-1.5, 1.3], [1.5, 1.3], [1.25, 1.55], [-1.25, 1.55]], 0, 1.9, IR);
    for (const x of [-2.25, -.85]) for (const z of [-.85, .85]) k.prof([[x - .09, 1.3], [x + .09, 1.3], [x + .07 + (x < -1.5 ? .12 : -.05), 4.6], [x - .07 + (x < -1.5 ? .12 : -.05), 4.6]], z, .16, IR, .02); k.box(-1.52, 4.66, 0, 1.6, .16, 2.0, IR); k.box(-1.52, 4.82, 0, 1.1, .16, 1.4, { ...P, c: '#8a8a8a' }); k.cyl(-1.52, 5.05, 0, .34, .1, .34, 'y', BRASS, 10); k.ball(-1.52, 5.3, 0, .13, { ...HOT, em: 1.6 }, 1, 1, 1, 10);
    for (let r = 0; r < 6; r++) { const y = 1.95 + r * .46; for (const x of [-1.95, -1.15]) { k.cyl(x, y, 0, .022, .022, 1.75, 'z', BRASS, 6); const n = 3 + (r * 7 + (x < -1.5 ? 1 : 3)) % 3; for (let i = 0; i < n; i++) k.ball(x, y, -.42 + i * .19, .115, r % 3 === 1 && i === 0 ? BONE : i === n - 1 ? HOT : { c: '#7a2d1c', rough: .3 }, 1, 1, .72, 8), k.parts.at(-1)[1].fx = [3, .22, .35 + r * .13, r * 1.7 + (x < -1.5 ? 0 : 2)]; } }
    for (const [x, y, R, s] of [[.1, 1.95, .34, 1.1], [.85, 1.8, .22, -2.3], [-1.52, 3.0, .0, 0]]) if (R) { k.cyl(x, y, .92, R, R, .1, 'z', BRASS, 20); k.cyl(x, y, .98, R * .86, R * .86, .02, 'z', { c: '#eadfc4', rough: .4, em: .12 }, 20); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; k.box(x + Math.cos(a) * R * .72, y + Math.sin(a) * R * .72, .995, R * .16, .018, .01, { c: '#1a1210', rough: .6 }, .001, a); } k.box(x + R * .3, y, 1.005, R * .72, .035, .012, { c: '#8c1c10', rough: .4, fx: [5, x, y, s] }, .001); k.box(x, y - R, .8, .16, .5, .2, IR); }
    k.pipe([[-.8, 1.5, -.9], [-.3, 2.2, -1.0], [.5, 1.9, -.9], [1.4, 1.35, -.8]], .06, BRASS); k.pipe([[-2.3, 1.4, .6], [-2.65, 2.4, .7], [-2.4, 3.6, .5], [-2.1, 4.6, .3]], .05, BRASS); k.rivets(-2.1, 1.05, 2.1, 1.05, 1.16, 15); lamp(k, 2.3, 1.45, .6, .14); lamp(k, 2.3, 1.45, -.6, .14);
    cheeks(t, [[-.55, -.75], [.6, -.75], [.85, -.2], [.45, .35], [-.35, .4], [-.7, 0]], .5, .34, { ...P, c: '#8a8a8a' }); t.cyl(0, -.72, 0, .85, .8, .2, 'y', BRASS, 20); t.cyl(0, 0, .72, .26, .26, .08, 'z', { ...HOT, em: .7 }, 14); t.cyl(0, 0, -.72, .26, .26, .08, 'z', { ...HOT, em: .7 }, 14);
    barrel(b, { r0: .2, r1: .13, brake: 'slot', o: IR }); for (let i = 0; i < 6; i++) b.ring(.85 + i * .32, 0, 0, .19 - i * .008, .028, 'x', i % 2 ? BRASS : { ...HOT, em: .5 }, 14);
  },
};

const cache = {};
export function styleGeo(style) { if (!cache[style]) { const k = new Kit(), t = new Kit(), b = new Kit(); (B[style] || B.wren)(k, t, b); cache[style] = { hull: k.build(), turret: t.build(), barrel: b.build() }; } return cache[style]; }

const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export class TankView {
  constructor(t, world, tex, dust) {
    this.id = t.id; this.u = kitUniforms(tex, dust); this.u.uSeed.value = (t.id * .37 + .11) % 1; this.u.uDustK.value = .38; this.u.uRim.value = 1; this.mat = kitMaterial(this.u); this.style = t.style;
    const g = styleGeo(t.style), M = geo => { const m = kitMesh(geo, this.mat); m.castShadow = m.receiveShadow = true; return m; };
    this.root = new THREE.Group(); this.hull = M(g.hull); this.turret = new THREE.Group(); this.tm = M(g.turret); this.barrel = M(g.barrel); this.turret.add(this.tm, this.barrel); this.body = new THREE.Group(); this.body.add(this.hull, this.turret); this.root.add(this.body); this.turret.position.y = 2.2; this.elv = 0; this.jump = 0; this.tY = null; this.tx = null; this.ty = 0;
    const c = new THREE.Color(t.color), hsl = {}; c.getHSL(hsl); c.setHSL(hsl.h, Math.min(.86, hsl.s * 1.2), THREE.MathUtils.clamp(hsl.l * .98, .34, .52)); this.u.uTeam.value.copy(c); this.color = new THREE.Color(t.color).getHSL(hsl) && new THREE.Color().setHSL(hsl.h, Math.min(1, hsl.s * 1.25), Math.max(.55, hsl.l));
    let ex = 0, en = 0; for (const o of world.tanks) if (o.team !== t.team) { ex += o.x; en++; } this.face = en ? (ex / en >= t.x ? 1 : -1) : Math.cos(t.aim) >= 0 ? 1 : -1;
    this.x = t.x; this.y = t.y; this.tilt = t.tilt; this.yaw = Math.cos(t.aim) >= 0 ? 0 : PI; this.el = .5; this.rec = 0; this.kick = 0; this.kv = 0; this.state = [0, 0, 0, 0]; this.dead = false; this.fly = null; this.heat = 0; this.acc = 0; this.scale = TANK; this.sink = 0;
    if (t.dead) this.die(true);
  }
  // The turret leaves the hull: from here on it lives in world metres and comes to rest on the ground beside the wreck, on its ring or on its roof.
  die(quiet) {
    this.dead = true; this.heat = quiet ? 0 : 1; const s = this.scale, h = 2.2 * s, dir = this.face, x = this.x - Math.sin(this.tilt) * h, y = this.y + Math.cos(this.tilt) * h, k = Math.random();
    this.root.add(this.turret); this.turret.scale.setScalar(s); this.tm.position.y = 0; this.fly = { x, y, z: 0, a: this.yaw > 1.57 ? -this.tilt : this.tilt, b: 0, vx: dir * (3.7 + k * .8), vy: 11 + Math.random() * 2, vz: .9 + Math.random() * .5, w: (k < .5 ? -1 : 1) * (2.6 + Math.random() * 1.6), wb: (Math.random() - .5) * 3, down: 0 };
    if (quiet) Object.assign(this.fly, { x: this.x + dir * 6.6, y: -1e9, z: 2, vx: 0, vy: 0, vz: 0, w: 0, wb: 0, a: .1, down: 9 });
  }
  _toss(dt, T) {
    const f = this.fly, s = this.scale, g = T.groundAt(f.x, f.z), flip = this.yaw > 1.57 ? -1 : 1, slope = Math.atan2(T.groundAt(f.x + 1.5, f.z) - T.groundAt(f.x - 1.5, f.z), 3) * flip, turn = Math.round((f.a - slope) / PI), up = turn % 2 === 0, rest = g + (up ? .74 : .62) * s;
    if (f.down < 2) { f.vy -= 15 * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.z = Math.min(2.6, f.z + f.vz * dt); f.a += f.w * dt; f.b += f.wb * dt;
      if (f.y < rest && f.vy < 0) { f.y = rest; f.down++; f.vy = f.down < 2 ? -f.vy * .26 : 0; f.vx *= .45; f.vz *= .4; f.w *= .5; f.wb *= .3; } }
    else { const k = 1 - Math.exp(-6 * dt); f.x += f.vx * dt; f.vx *= Math.exp(-5 * dt); f.w *= Math.exp(-7 * dt); f.a += f.w * dt + (slope + turn * PI - f.a) * k; f.b += (Math.round(f.b / (2 * PI)) * 2 * PI - f.b) * k; if (f.y < rest) f.y = f.y < -1e8 ? rest : f.y + (rest - f.y) * (1 - Math.exp(-14 * dt)); else { f.vy -= 15 * dt; f.y = Math.max(rest, f.y + f.vy * dt); } if (f.y <= rest) f.vy = 0; f.still = Math.abs(f.vx) + Math.abs(f.w) + Math.abs(slope + turn * PI - f.a) < .02; }
    this.turret.position.set(f.x, f.y, f.z); this.turret.rotation.set(f.b, this.yaw, f.a); this.barrel.position.set(0, 0, 0); this.barrel.rotation.z = damp(this.barrel.rotation.z, up ? .02 : -.02, 3, dt); this.tx = f.x; this.ty = g;
  }
  fire() { this.rec = 1; this.kv += 1.5; }
  hit(m = 1) { this.kv += (Math.random() < .5 ? -1 : 1) * 1.6 * m; }
  // Root height at which the tracks rest on the land: held up by the highest contact, pressed a little into soft ground so hollows close.
  _seat(T) { const s = this.scale, c = Math.cos(this.tilt), n = Math.sin(this.tilt); let m = -1e9, a = 0; for (let i = -4; i <= 4; i++) { const l = i * .57 * s, y = T.hv(this.x + l * c) - l * n; if (y > m) m = y; a += y; } a /= 9; const k = Math.max(0, Math.min(1, (m - a - .8) / .8)); this.want = k * k * (3 - 2 * k); m -= Math.min((m - a) * .55, .42); return m + (a - m) * (this.sit || 0); }   // sit: on a face too steep to stand on, the hull is dug in halfway and the land is drawn as a ledge under it
  update(t, dt, wind, T) {
    const s = this.scale, dx = t.x - this.x; if (Math.abs(dx) > 12) { this.x = t.x; this.tY = null; } else { const k = 1 - Math.exp(-22 * dt); this.x += dx * k; this.u.uTread.value += dx * k * this.face / s; }
    const turn = Math.max(-1.6 * dt, Math.min(1.6 * dt, (t.tilt - this.tilt) * (1 - Math.exp(-12 * dt)))); this.tilt = this.tY === null ? t.tilt : this.tilt + turn;
    // height above ground comes from the rules, the ground contact from the drawn land; a sudden step in the land is eased out
    // on a rising wall the hull stays on its highest contact, however steep the edge, and lets go of that slowly afterwards
    this.lift = T.gk > 0 ? 12 : 2.2 + ((this.lift ?? 2.2) - 2.2) * Math.exp(-2 * dt);
    this.sit = (this.sit || 0) + (((T.gk > 0 || Math.abs(t.vx || 0) > .5 || t.y > T.h(t.x) + .3 ? 0 : this.want || 0)) - (this.sit || 0)) * (1 - Math.exp(-5 * dt)); if (this.sit < .005) this.sit = 0;
    const g = T.hv(this.x), air = Math.max(0, t.y - T.h(t.x)), Y = g + air + Math.max(-.5, Math.min(this.lift, this._seat(T) - g)) * Math.max(0, 1 - air / 1.5); if (this.tY !== null) { const d = Y - this.tY; if (!(T.gk > 0) && (d > .45 || d < -1.2)) this.jump -= d; } this.tY = Y; this.jump *= Math.exp(-13 * dt); if (Math.abs(this.jump) > 14) this.jump = 0; this.y = Y + this.jump;
    this.kv += (-this.kick * 90 - this.kv * 9) * dt; this.kick += this.kv * dt; this.rec = damp(this.rec, 0, 5, dt); if (this.rec < .002) this.rec = 0;
    const r = this.body; r.position.set(this.x, this.y - .05 * s, 0); r.scale.setScalar(s); r.rotation.z = this.tilt;
    this.hull.rotation.set(0, (this.face > 0 ? 0 : PI) - .17, -this.kick * .10 * (this.face > 0 ? -1 : 1));
    if (this.dead) this._toss(dt, T);
    else {
      const right = Math.cos(t.aim) >= 0, ty = right ? 0 : PI; this.yaw = damp(this.yaw, ty, 9, dt); const el = right ? Math.atan2(Math.sin(t.aim), Math.cos(t.aim)) - this.tilt : PI - Math.atan2(Math.sin(t.aim), Math.cos(t.aim)) + this.tilt, e2 = right || t.aim >= 0 ? el : el - PI * 2;
      const w = 19, q = this.el - e2, m = (this.elv + w * q) * dt, e = Math.exp(-w * dt); this.elv = (this.elv - w * m) * e; this.el = e2 + (q + m) * e;   // critically damped: the gun gathers speed and slows, never jerks
      this.turret.position.set(-this.rec * .05, 2.2, 0); this.turret.rotation.set(0, this.yaw, this.kick * .03); this.barrel.rotation.z = this.el; const k = this.rec * this.rec * .75; this.barrel.position.set(-Math.cos(this.el) * k, -Math.sin(this.el) * k, 0);
    }
    const st = t.status || {}, S = this.state, tg = [this.dead ? 1 : Math.min(.62, (1 - t.hp / Math.max(t.maxHp, 1)) * .26 + (st.burn ? .3 : 0)), st.wet ? 1 : 0, st.chill ? 1 : 0, st.oil ? 1 : 0]; for (let i = 0; i < 4; i++) S[i] = damp(S[i], tg[i], 2.6, dt); this.heat = damp(this.heat, 0, .25, dt);
    this.u.uState.value.set(S[0] + (this.dead && this.heat > .05 ? this.heat * .5 : 0), S[1], S[2], S[3]); this.u.uMud.value = damp(this.u.uMud.value, st.stuck ? 1 : 0, 3, dt); this.u.uGlow.value = this.dead ? 0 : damp(this.u.uGlow.value, 1, 3, dt); this.u.uFlag.value = wind * this.face * 1.01 + .001;
  }
  muzzle(out, d = 3.2) { const s = this.scale, a = this.yaw > 1.57 ? PI - this.el + this.tilt : this.el + this.tilt, h = 2.2 * s; out.x = this.x - Math.sin(this.tilt) * h + Math.cos(a) * d * s; out.y = this.y + Math.cos(this.tilt) * h + Math.sin(a) * d * s; out.a = a; return out; }
  dispose() { for (const m of [this.hull, this.tm, this.barrel]) m.dispose(); this.mat.userData.depth.dispose(); this.mat.dispose(); }
}
