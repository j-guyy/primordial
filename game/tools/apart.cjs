// Lets a sea run by itself, with and without the pass that keeps animals apart, and counts how often one is inside another.
// Usage: node tools/apart.cjs cambrian|orsten|chengjiang|ordovician <animal> [stage] [minutes] [both|on|off]
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
(async () => {
  const [period = 'cambrian', id = 'olenoides', stage = '2', minutes = '2', which = 'both'] = process.argv.slice(2), root = path.join(__dirname, '..', 'dist'), types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
  const srv = http.createServer((q, r) => fs.readFile(path.join(root, path.normalize(q.url.split('?')[0]).replace(/^\/$/, '/index.html')), (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': types[path.extname(q.url.split('?')[0]) || '.html'] || 'application/octet-stream' }); r.end(d); })); await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const b = await chromium.launch({ args: ['--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-vulkan=swiftshader', '--use-angle=swiftshader', '--use-webgpu-adapter=swiftshader', '--disable-vulkan-surface'] });
  try {
    for (const on of which === 'both' ? [false, true] : [which === 'on']) {
      const page = await b.newPage({ viewport: { width: 300, height: 200 } }); page.on('pageerror', (e) => console.log('pageerror', e.stack)); await page.goto(`http://127.0.0.1:${srv.address().port}/?manual&quality=low&period=${period}`); await page.waitForSelector('body.ready, body.failed', { timeout: 120000 });
      await page.evaluate(([id, stage, on]) => {
        const P = window.primordial; P.apart.on = on; P.choose(id); const l = P.play.life; l.stage = stage; l.length = l.now.length; P.play.begin(true); document.body.classList.add('playing'); P.controls.enabled = true;
        window.names = new WeakMap(); window.S = { T: 0, n: 0, bodies: 0, meets: 0, inside: 0, deepest: 0, crossed: 0, jitter: 0, ms: 0, kinds: {}, shy: {}, stay: {} }; window.was = new Map(); window.deepIn = new Map();
      }, [id, +stage, on]);
      const start = Date.now(); let out;
      do out = await page.evaluate(() => {
        const P = window.primordial, DT = 1 / 60, key = P.controls.keys, ids = new Map();
        for (let n = 0; n < 200; n++) {
          const play = P.play, l = play.life; S.T += DT; if (!l.alive) { l.restart(); l.grace = 1; document.body.classList.remove('card'); } l.wound = 0; l.energy = 1; if (play.breath) play.breath.level = 1; l.food = 0;
          const t = performance.now(); P.step(DT, 1); S.ms += performance.now() - t; S.n++;
          const all = [...P.bodies()], over = P.apart.overlaps(all); S.bodies += all.length; for (const a of P.community.all()) { ids.set(a, a.id); if (a.fish) ids.set(a.fish, a.id); if (a.loner) ids.set(a.loner, a.id); } const now = new Set(), name = (q) => q.at.id ?? ids.get(q.at) ?? (q.player ? 'player' : `${(q.front + q.back).toFixed(0)}long`);
          for (const o of over) { if (o.deep < 0.15) continue; const k = [name(o.a), name(o.b)].sort().join(' + '); S.inside += 1; S.stay[k] = (S.stay[k] ?? 0) + 1 / 60; S.deepest = Math.max(S.deepest, o.deep); const id = names.get(o.a.at) ?? (names.set(o.a.at, Math.random()), names.get(o.a.at)), id2 = names.get(o.b.at) ?? (names.set(o.b.at, Math.random()), names.get(o.b.at)), pair = id < id2 ? id + '|' + id2 : id2 + '|' + id; now.add(pair); if (!deepIn.has(pair)) { S.meets++; S.kinds[k] = (S.kinds[k] ?? 0) + 1; } deepIn.set(pair, Math.max(deepIn.get(pair) ?? 0, o.deep)); }
          for (const [pair, deep] of deepIn) if (!now.has(pair)) { if (deep > 0.5) S.crossed++; deepIn.delete(pair); }
          // Jitter: an animal whose step turns right round from one frame to the next.
          for (const q of all) { const w = was.get(q.at), dx = w ? q.x - w.x : 0, dz = w ? q.z - w.z : 0, L = q.front + q.back; if (w && w.dx !== undefined && dx * w.dx + dz * w.dz < 0 && Math.hypot(dx, dz) > L * 0.004 && Math.hypot(w.dx, w.dz) > L * 0.004 && Math.hypot(dx, dz) < L) { S.jitter++; const k = name(q); S.shy[k] = (S.shy[k] ?? 0) + 1; } was.set(q.at, { x: q.x, z: q.z, dx: w ? dx : undefined, dz }); }
        }
        return S;
      }); while (out.T < minutes * 60 && Date.now() - start < 240000);
      const M = out.T / 60, list = (o) => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, n]) => `${k}: ${Math.round(n)}`).join(', ');
      console.log(`${period} ${id} ${on ? 'ON ' : 'OFF'} ${Math.round(out.T)}s, ${(out.bodies / out.n).toFixed(0)} animals, per minute: ${(out.meets / M).toFixed(1)} times inside each other, ${(out.crossed / M).toFixed(1)} of them right through; on average ${(out.inside / out.n).toFixed(2)} pairs overlap; jitter ${(out.jitter / M).toFixed(1)}; ${(out.ms / out.n).toFixed(2)} ms a step\n   meet: ${list(out.kinds)}\n   seconds inside: ${list(out.stay)}\n   jitter: ${list(out.shy)}`); await page.close();
    }
  } finally { await b.close(); srv.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
