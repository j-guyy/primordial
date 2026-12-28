// Plays the built game through its real controls, then runs a long random walk and checks that nothing breaks.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
(async () => {
  const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' }, dist = path.join(__dirname, '..', 'dist');
  const srv = http.createServer((q, r) => { const f = path.join(dist, path.normalize(q.url.split('?')[0]).replace(/^\/$/, '/index.html')); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': types[path.extname(f)] || 'text/plain' }); r.end(d); }); });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const b = await chromium.launch(), page = await b.newPage({ viewport: { width: 480, height: 270 } }), errors = [];
  page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error' && !/favicon|404/.test(m.text())) errors.push(m.text()); });
  await page.goto(`http://127.0.0.1:${srv.address().port}/?quality=${process.argv[2] || 'low'}`); await page.waitForSelector('body.ready', { timeout: 40000 });
  await page.click('#start');
  const at = () => page.evaluate(() => [...window.primordial.animal.position.toArray(), window.primordial.animal.altitude, window.primordial.animal.digging]);
  // Software rendering is slow, so advance the game clock by hand while real keys are held down.
  const hold = async (key, seconds) => { await page.keyboard.down(key); await page.evaluate((n) => window.primordial.step(1 / 60, n), seconds * 60); const r = await at(); await page.keyboard.up(key); return r; };
  const a = await at(), c = await hold('KeyW', 3), d = await hold('Space', 2);
  await page.evaluate(() => window.primordial.step(1 / 60, 240)); const e = await hold('KeyE', 1);
  const triangles = await page.evaluate(() => { const P = window.primordial; P.renderer.setAnimationLoop(null); P.renderer.info.autoReset = false; P.renderer.info.reset(); P.render(); return P.renderer.info.render.triangles; });
  const soak = await page.evaluate(() => {
    const P = window.primordial; P.renderer.setAnimationLoop(null); const keys = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyE', 'Space', 'ShiftLeft'], t = performance.now(); let worst = 0, sink = 9;
    for (let i = 0; i < 400; i++) {
      const k = keys[(i * 7 + (i >> 2)) % 7]; dispatchEvent(new KeyboardEvent('keydown', { code: k }));
      const s = performance.now(); P.step(1 / 60, 20); worst = Math.max(worst, (performance.now() - s) / 20);
      if (i % 3 === 2) keys.forEach((x) => dispatchEvent(new KeyboardEvent('keyup', { code: x })));
      const p = P.animal.position; if (![p.x, p.y, p.z, P.animal.yaw, ...P.camera.position.toArray()].every(Number.isFinite)) return 'broke at ' + i;
      if (Math.hypot(p.x, p.z) > 112) return 'left the world'; sink = Math.min(sink, p.y - P.terrain.height(p.x, p.z));
    }
    return { simulatedSeconds: 133, msPerStep: +((performance.now() - t) / 8000).toFixed(2), worst: +worst.toFixed(2), lowestAboveMud: +sink.toFixed(2) };
  });
  const walked = Math.hypot(c[0] - a[0], c[2] - a[2]);
  console.log({ triangles, walked: +walked.toFixed(2), swamTo: +d[3].toFixed(2), digging: +e[4].toFixed(2), soak, errors });
  await b.close(); srv.close();
  if (walked < 5 || d[3] < 3 || e[4] < 0.3 || typeof soak === 'string' || errors.length) process.exit(1);
})().catch((e) => { console.error(e); process.exit(1); });
