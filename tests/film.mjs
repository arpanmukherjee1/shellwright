// Films one animation frame by frame on a fake 60 Hz clock: node tests/film.mjs <clip|all> [WxH] [every] [url]
// Output in .film/<clip>-<WxH>/: sheet-NN.jpg (contact sheets, frame numbers printed), full-NNN.jpg (full size, sparse), log.jsonl (every frame), plus flagged jumps on stdout.
import { chromium } from 'playwright-core'; import { spawn } from 'node:child_process'; import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
const [clip = 'all', size = '1280x720', every = '2', url0] = process.argv.slice(2), [W, H] = size.split('x').map(Number), phone = Math.min(W, H) < 500, N = +every;
const act = (n, d = {}) => `__game.act(${JSON.stringify(n)},${JSON.stringify(d)});`;
const duel = (o = {}) => act('start', { mode: 'duel', opts: { gunner: 'brasso', skill: 1, biome: 'rust', ...o } }) + act('pick', { id: 1 });
const range = w => act('start', { mode: 'range', opts: { weapon: w } });
const aimed = `(async()=>{const {Gunner}=await import('./sim/ai.js'),{GUNNERS}=await import('./sim/content.js');const m=__game.match,g=new Gunner(GUNNERS[4],1,7),w=m.player(0).weapon,it=g.think(m.world,0,[{id:w,n:9}]);let s;do s=it.next();while(!s.done);const t=m.tank(0);t.aim=s.value.aim;t.power=s.value.power;__game.act('nudge',{});})()`;
const hurt = `(()=>{for(const t of __game.match.world.tanks)if(t.team)t.hp=1})()`, sure = `(()=>{const m=__game.match,a=m.tank(0),w=m.world;for(let p=30;p<=100;p++)for(let d=25;d<80;d+=3){const r=w.trace(0,d*Math.PI/180,p,m.WD||__game.WEAPONS.find(q=>q.id==='ramrod').shot,{every:5,max:1200});if(Math.hypot(r.x-m.tank(1).x,r.y-m.tank(1).y-2)<3){a.aim=d*Math.PI/180;a.power=p;__game.act('nudge',{});return}}console.error('no line')})()`, go = act('fire');
// clip: [before film (real time), frames, {frame: script}]
const shell = w => [range(w), 300, { 4: aimed, 12: go }];
const CLIPS = {
  title: [act('nav', { to: 'title' }), 120, { 60: act('nav', { to: 'duel' }), 90: act('nav', { to: 'title' }) }],
  menus: [act('nav', { to: 'title' }), 200, { 5: act('nav', { to: 'campaign' }), 40: act('nav', { to: 'crossfire' }), 75: act('nav', { to: 'arsenal' }), 115: act('nav', { to: 'settings' }), 155: act('nav', { to: 'gauntlet' }) }],
  intro: ['', 270, { 1: duel() }],
  zoom: [duel(), 330, { 1: act('fire') + act('fire'), 130: '__game.view.zoomBy(.6)', 170: '__game.view.zoomBy(3)', 230: '__game.view.zoomBy(.3)', 280: '__game.view.zoomBy(1.8)' }, 5200],
  aim: [duel(), 200, { 1: act('aim', { angle: 20, power: 40 }), 30: act('aim', { angle: 75, power: 90 }), 70: act('aim', { angle: 45, power: 60 }), 100: act('move', { dir: 1 }), 150: act('move', { dir: 0 }), 155: act('move', { dir: -1 }), 190: act('move', { dir: 0 }) }, 5200],
  turn: [duel(), 900, { 1: aimed, 8: go }, 5200],
  kill: [duel(), 560, { 1: sure, 4: hurt, 8: go }, 5200],
  story: ['', 420, { 1: act('mission', { i: 0 }) }],
  result: [duel(), 620, { 1: sure, 4: hurt, 8: go + act('ff', { on: true }) }, 5200],
  crossfire: [act('start', { mode: 'crossfire', opts: { gunner: 'vesper', skill: 1, biome: 'drown' } }) + act('pick', { id: 1 }), 520, { 1: aimed, 8: go }, 5200],
};
const names = clip === 'all' ? Object.keys(CLIPS) : clip.split(',');
let srv, url = url0; if (!url) { const port = 5900 + (Math.random() * 90 | 0); srv = spawn(process.execPath, ['serve.mjs', String(port)], { stdio: 'ignore' }); url = `http://localhost:${port}/`; await new Promise(r => setTimeout(r, 500)); }
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio', '--force-color-profile=srgb'] });
const clock = () => { // real clock until __film(), then only __adv(ms) moves time
  const pn = performance.now.bind(performance), raf = requestAnimationFrame.bind(window), st = setTimeout.bind(window), ct = clearTimeout.bind(window); let on = false, now = 0, q = [], T = [], id = 1e9;
  let s = 12345; Math.random = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;
  performance.now = () => on ? now : pn(); window.requestAnimationFrame = f => on ? (q.push(f), ++id) : raf(t => on ? q.push(f) : f(t));
  window.setTimeout = (f, ms = 0, ...a) => on ? (T.push({ id: ++id, at: now + ms, f: () => f(...a) }), id) : st(f, ms, ...a); window.clearTimeout = i => { T = T.filter(t => t.id !== i); ct(i); };
  const anims = d => { for (const a of document.getAnimations()) { if (a.playState !== 'paused') { a.pause(); a.__t = +a.currentTime || 0; } a.__t += d; const e = a.effect?.getComputedTiming().endTime; if (e != null && e !== Infinity && a.__t >= e) { try { a.finish(); } catch { a.cancel(); } } else a.currentTime = a.__t; } };
  window.__film = () => { now = pn(); on = true; }; window.__real = st;
  window.__adv = ms => { now += ms; for (const t of T.filter(t => t.at <= now)) { T.splice(T.indexOf(t), 1); t.f(); } const r = q; q = []; for (const f of r) f(now); anims(ms);
    const g = window.__game, v = g.view, m = g.match, o = { scr: g.screen, ph: m?.phase, mode: v.mode, d: +v.cam.d.toFixed(2), x: +v.cam.x.toFixed(2), y: +v.cam.y.toFixed(2), p: +v.cam.p.toFixed(3), yaw: +v.cam.yaw.toFixed(3), res: v.stats.scale, tanks: [...v.tanks.values()].map(t => { const s = v.toScreen(t.x, t.y); return [Math.round(s.x), Math.round(s.y), +t.scale.toFixed(3), +t.x.toFixed(2), +t.y.toFixed(2), +(t.el || 0).toFixed(3)]; }), shots: (m?.world.shots || []).slice(0, 4).map(q => { const s = v.toScreen(q.x, q.y); return [Math.round(s.x), Math.round(s.y)]; }) }; return o; };
};
const errs = [];
for (const name of names) {
  const [pre, n, cues, settle = 1500] = CLIPS[name] || shell(name), dir = `.film/${name}-${size}`; rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true });
  const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: phone ? 2 : 1, hasTouch: phone, isMobile: phone }), p = await ctx.newPage(); p.on('pageerror', e => errs.push(name + ' ' + e.message));
  await p.addInitScript(clock); await p.goto(url); await p.waitForFunction(() => window.__game?.view.ready, null, { timeout: 60000 }); await p.waitForTimeout(900); if (pre) await p.evaluate(pre); await p.waitForTimeout(pre ? settle : 600);
  await p.evaluate(() => { window.__game.view.adaptive = false; __film(); }); await p.waitForTimeout(120);
  const cols = W > H ? 4 : 8, rows = W > H ? 5 : 2, cw = W > H ? 480 : 240, ch = Math.round(cw * H / W), sheet = await ctx.newPage(), log = []; let buf = [], k = 0, prev = null, prev2 = null; const flags = [];
  const flush = async () => { if (!buf.length) return; await sheet.setViewportSize({ width: Math.round(cols * cw / (phone ? 2 : 1)), height: Math.round(rows * ch / (phone ? 2 : 1)) }); const z = phone ? 2 : 1; await sheet.setContent(`<style>*{margin:0}body{background:#000;display:grid;grid-template-columns:repeat(${cols},${cw / z}px)}div{position:relative;height:${ch / z}px}img{width:100%;height:100%;display:block}b{position:absolute;left:0;bottom:0;background:#000;color:#ff0;font:${12 / z + 2}px monospace;padding:0 3px}</style>` + buf.map(([i, d]) => `<div><img src="data:image/jpeg;base64,${d}"><b>${i}</b></div>`).join('')); await sheet.screenshot({ path: `${dir}/sheet-${String(k++).padStart(2, '0')}.jpg`, type: 'jpeg', quality: 82 }); buf = []; };
  for (let i = 1; i <= n; i++) {
    if (cues[i]) await p.evaluate(cues[i]); const o = await p.evaluate(() => __adv(1000 / 60)); o.f = i; log.push(o);
    const near = Object.keys(cues).some(c => i >= +c && i < +c + 12) || (log.length > 12 && log.at(-12).shots.length !== o.shots.length);
    if (near || i % N === 0) { const s = await p.screenshot({ type: 'jpeg', quality: 88 }); buf.push([i, s.toString('base64')]); if (i % 30 === 0) writeFileSync(`${dir}/full-${String(i).padStart(3, '0')}.jpg`, s); if (buf.length === cols * rows) await flush(); }
    if (prev && prev2 && prev.mode === o.mode) { const j = q => Math.abs(o[q] - 2 * prev[q] + prev2[q]); if (j('x') > o.d * .012 || j('y') > o.d * .012 || j('d') > o.d * .02) flags.push(`${i}:cam jerk dx${j('x').toFixed(2)} dy${j('y').toFixed(2)} dd${j('d').toFixed(2)}`); o.tanks.forEach((t, a) => { const u = prev.tanks[a]; if (u && u[2] !== t[2]) flags.push(`${i}:tank${a} SCALE ${u[2]}>${t[2]}`); }); } prev2 = prev; prev = o;
  }
  await flush(); writeFileSync(`${dir}/log.jsonl`, log.map(o => JSON.stringify(o)).join('\n')); console.log(name, size, n, 'frames', k, 'sheets', flags.length ? 'FLAGS ' + flags.slice(0, 14).join(' | ') : 'smooth'); await ctx.close();
}
await b.close(); srv?.kill(); if (errs.length) console.log('ERRORS', [...new Set(errs)].join('\n')); process.exitCode = errs.length ? 1 : 0;
