import { chromium } from 'playwright-core'; import { spawn } from 'node:child_process';
const srv = spawn(process.execPath, ['serve.mjs', '5191'], { stdio: 'ignore' }); await new Promise(r => setTimeout(r, 500));
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
try { const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); p.on('console', m => console.log('C', m.type(), m.text().slice(0, 200))); p.on('pageerror', e => console.log('E', e.message)); p.on('requestfailed', r => console.log('F', r.url()));
const t = Date.now(); const c = await p.context().newCDPSession(p); await c.send('Profiler.enable'); await c.send('Profiler.start'); await p.goto('http://localhost:5191/', { waitUntil: 'commit' });
let ok = 0; await p.waitForFunction(() => window.__game, null, { timeout: 45000 }).then(() => ok = 1).catch(() => {}); console.log('boot', ok, Date.now() - t, 'ms');
console.log(await p.evaluate(() => { const g = document.createElement('canvas').getContext('webgl2'), e = g.getExtension('WEBGL_debug_renderer_info'); return g.getParameter(e.UNMASKED_RENDERER_WEBGL); }));
const { profile } = await c.send('Profiler.stop'); const self = {}; const dt = profile.timeDeltas; profile.samples.forEach((s, i) => self[s] = (self[s] || 0) + dt[i]); const by = {}; for (const n of profile.nodes) { const k = n.callFrame.functionName + ' ' + n.callFrame.url.split('/').pop() + ':' + n.callFrame.lineNumber; by[k] = (by[k] || 0) + (self[n.id] || 0) / 1000; } console.log(Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 14).map(x => x[1].toFixed(0) + ' ' + x[0]).join('\n'));
} finally { await b.close(); srv.kill(); }
