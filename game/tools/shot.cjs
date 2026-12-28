// Renders fixed moments of the game in software and saves pictures. Usage: node tools/shot.cjs <outdir> [webgl] [names...]
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs');
const path = require('path');
const scenes = {
  title: { cam: [2.2, 0.3, 14] },
  side: { cam: [2.1, 0.22, 13], walk: 1.2 },
  top: { cam: [0.6, 1.15, 14] },
  front: { cam: [0.55, 0.12, 9], walk: 0.6 },
  dig: { cam: [2.4, 0.4, 15], dig: 2.2 },
  swim: { cam: [2.0, 0.05, 17], swim: 1.6 },
  wide: { cam: [0.2, 0.16, 32] },
};
(async () => {
  const [out = '/tmp/shots', ...rest] = process.argv.slice(2), gl = rest.includes('webgl');
  const names = rest.filter((x) => !['webgl', 'low', 'phone'].includes(x)), root = path.join(__dirname, '..');
  // A tiny static server for the built game, so several runs can go side by side.
  const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
  const srv = http.createServer((q, r) => {
    const f = path.join(root, 'dist', path.normalize(q.url.split('?')[0]).replace(/^\/$/, '/index.html'));
    fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); });
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const port = srv.address().port;
  const b = await chromium.launch({ args: ['--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-vulkan=swiftshader', '--use-angle=swiftshader', '--use-webgpu-adapter=swiftshader', '--disable-vulkan-surface'] });
  try {
    const page = await b.newPage({ viewport: rest.includes('phone') ? { width: 390, height: 780 } : { width: 1200, height: 700 }, hasTouch: rest.includes('phone'), isMobile: rest.includes('phone') });
    page.on('console', (m) => { if (m.type() !== "log") console.log(m.type(), m.text().slice(0, 700)); });
    page.on('pageerror', (e) => console.log('pageerror', (e.stack||e.message).slice(0, 300)));
    await page.goto(`http://127.0.0.1:${port}/?manual&quality=${rest.includes('low') ? 'low' : 'high'}${gl ? '&webgl' : ''}`);
    await page.waitForSelector('body.ready, body.failed', { timeout: 280000 });
    console.log('backend', await page.evaluate(() => window.primordial?.backend));
    for (const n of names.length ? names : Object.keys(scenes)) {
      const s = scenes[n], t = Date.now();
      const info = await page.evaluate(async ([s, title]) => {
        const P = window.primordial, c = P.controls;
        if (!title) document.body.classList.add('playing');
        c.enabled = !title;
        const run = (codes, sec) => { codes.forEach((k) => dispatchEvent(new KeyboardEvent('keydown', { code: k }))); P.step(1 / 60, Math.round(sec * 60)); };
        if (s.walk) run(['KeyW'], s.walk); if (s.dig) run(['KeyE'], s.dig); if (s.swim) run(['Space', 'KeyW'], s.swim);
        if (s.cam) { c.yaw = P.animal.yaw + s.cam[0]; c.pitch = s.cam[1]; c.distance = c.far = s.cam[2]; c.idle = 0; }
        P.step(1 / 60, 50);
        for (let i = 0; i < 40; i++) P.water.update(1 / 10, P.animal.position, P.camera);
        P.render(); await new Promise((r) => setTimeout(r, 200)); P.render();
        ['KeyW', 'KeyE', 'Space'].forEach((k) => dispatchEvent(new KeyboardEvent('keyup', { code: k })));
        return { pos: P.animal.position.toArray().map((v) => +v.toFixed(2)), alt: +P.animal.altitude.toFixed(2) };
      }, [s, n === 'title']);
      await page.waitForTimeout(400);
      await page.screenshot({ path: path.join(out, n + '.png'), timeout: 120000 }); console.log(n, JSON.stringify(info), Date.now() - t + 'ms');
      if (s.swim) await page.evaluate(() => window.primordial.step(1 / 60, 300));
    }
  } finally { await b.close(); srv.close();; }
})().catch((e) => { console.error(e); process.exit(1); });
