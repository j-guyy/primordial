// How long the game's own code takes per frame, without the picture: a CPU profile of each level, on a processor slowed down like a phone's.
// Usage: node tools/cpu.cjs [folder of a build, dist] [levels, or level:animal ...] [top] . For readable names: npx vite build --minify false --outDir dist-trials/cpu
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const words = process.argv.slice(2), top = words.includes('top'), rest = words.filter((w) => w !== 'top'), root = path.resolve(rest[0] && fs.existsSync(rest[0]) ? rest.shift() : 'dist');
const levels = rest.length ? rest : ['cambrian', 'orsten', 'chengjiang', 'fezouata', 'ordovician', 'qujing', 'bertie'], SLOW = 4, STEPS = 240;
const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.json': 'application/json' };
(async () => {
  const server = http.createServer((q, s) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); fs.readFile(f, (e, d) => { s.writeHead(e ? 404 : 200, { 'content-type': TYPE[path.extname(f)] ?? 'application/octet-stream' }); s.end(e ? '' : d); }); }).listen(0);
  const port = await new Promise((r) => server.on('listening', () => r(server.address().port))), browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-precise-memory-info', '--enable-unsafe-swiftshader', '--js-flags=--expose-gc --allow-natives-syntax'] });
  for (const word of levels) {
    const [level, animal] = word.split(':'), page = await browser.newPage({ viewport: { width: 320, height: 180 } }), cdp = await page.context().newCDPSession(page); page.on('pageerror', (e) => console.log('ERROR', e.message));
    // Chance is fixed, so that two builds play the same moments.
    await page.addInitScript(() => { let s = 7; Math.random = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; });
    const t0 = Date.now(); await page.goto(`http://localhost:${port}/?period=${level}&straight&manual&webgl&quality=low${animal ? `&as=${animal}` : ''}`); await page.waitForFunction(() => document.body.classList.contains('ready'), null, { timeout: 180000 }); const load = Date.now() - t0;
    await page.evaluate(() => { const P = window.primordial; P.controls.enabled = true; P.step(1 / 60, 240); P.render(); });
    await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 500 }); await cdp.send('Emulation.setCPUThrottlingRate', { rate: SLOW });
    if (top) await cdp.send('Profiler.start');
    const r = await page.evaluate((n) => { const P = window.primordial, all = []; gc(); const m0 = performance.memory.usedJSHeapSize; for (let i = 0; i < 40; i++) P.step(1 / 60, 1); const m1 = performance.memory.usedJSHeapSize; for (let i = 0; i < n; i++) { const t = performance.now(); P.step(1 / 60, 1); all.push(performance.now() - t); } const mean = all.reduce((a, b) => a + b) / n; all.sort((a, b) => a - b); return { mean, mid: all[n >> 1], p95: all[Math.floor(n * 0.95)], worst: all[n - 1], kb: (m1 - m0) / 40 / 1024 }; }, STEPS);
    const prof = top ? (await cdp.send('Profiler.stop')).profile : null;
    if (top) await cdp.send('Profiler.start');
    const draw = await page.evaluate(() => { const P = window.primordial; const all = []; for (let i = 0; i < 24; i++) { P.step(1 / 60, 1); P.renderer.info.autoReset = false; P.renderer.info.reset(); const t = performance.now(); P.render(); all.push(performance.now() - t); } all.sort((a, b) => a - b); return { d: all[12], calls: P.renderer.info.render.drawCalls, tri: P.renderer.info.render.triangles, geo: P.renderer.info.memory.geometries }; });
    const prof2 = top ? (await cdp.send('Profiler.stop')).profile : null; await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
    console.log(`${word.padEnd(24)} step ${r.mean.toFixed(2)} ms (middle ${r.mid.toFixed(2)}, 95%: ${r.p95.toFixed(1)}, worst ${r.worst.toFixed(1)}), garbage ${r.kb.toFixed(0)} KB, draw ${draw.d.toFixed(1)} ms, ${draw.calls} calls, ${draw.tri} triangles, load ${(load / 1000).toFixed(1)} s`);
    for (const p of [prof, prof2]) if (p) { const self = new Map(), by = new Map(p.nodes.map((n) => [n.id, n])); p.samples.forEach((id, i) => { const n = by.get(id).callFrame, k = `${n.functionName || '(anon)'}:${n.lineNumber + 1} ${n.url.split('/').pop().slice(0, 18)}`; self.set(k, (self.get(k) ?? 0) + p.timeDeltas[i]); }); const sum = [...self.values()].reduce((a, b) => a + b); const up = new Map(); for (const n of p.nodes) for (const c of n.children ?? []) up.set(c, n.id);
      // What each costs together with all that it calls, and who calls the dearest.
      const name = (n) => `${n.callFrame.functionName || '(anon)'}:${n.callFrame.lineNumber + 1}`, all = new Map(), from = new Map(); p.samples.forEach((id, i) => { const seen = new Set(); let n = id; const leaf = name(by.get(id)), par = up.has(id) ? name(by.get(up.get(id))) : ''; const f = from.get(leaf) ?? new Map(); from.set(leaf, f); f.set(par, (f.get(par) ?? 0) + p.timeDeltas[i]); while (n !== undefined) { const k = name(by.get(n)); if (!seen.has(k)) { seen.add(k); all.set(k, (all.get(k) ?? 0) + p.timeDeltas[i]); } n = up.get(n); } });
      const pc = (v) => `${((v / sum) * 100).toFixed(1).padStart(5)}%`, list = (m, n) => [...m].sort((a, b) => b[1] - a[1]).slice(0, n);
      console.log(list(self, 24).map(([k, v]) => `   ${pc(v)} ${k}   from ${list(from.get(k.split(' ')[0]) ?? new Map(), 3).map(([a, b]) => `${a} ${((b / v) * 100).toFixed(0)}%`).join(', ')}`).join('\n')); console.log('   with what they call: ' + list(all, 34).map(([k, v]) => `${k}${pc(v)}`).join(', '), '\n'); }
    await page.close();
  }
  await browser.close(); server.close();
})();
