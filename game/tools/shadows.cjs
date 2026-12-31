// Pictures for judging shadows, from the same spots in every sea. Usage: node tools/shadows.cjs <outdir> [dist=folder] [more=text for the address] [shots=near,wide] [low] [webgl] [levels...]
// For each level: `near` is the player's own view, `wide` looks over the sea floor, `turn` is `near` with the view turned, `step` is `wide` after 0.4 cm of movement.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const LEVELS = { cambrian: ['olenoides', 3], anomalocaris: ['anomalocaris', 2, 'cambrian'], pikaia: ['pikaia', 2, 'cambrian'], ordovician: ['isotelus', 2], orsten: ['rehbachiella', 3], chengjiang: ['fuxianhuia', 2], fezouata: ['carcinosoma', 2], ampyx: ['ampyx', 2, 'fezouata'], qujing: ['entelognathus', 1], bertie: ['eurypterus', 2], herefordshire: ['pauline', 2] };
(async () => {
  const [out, ...rest] = process.argv.slice(2), dist = rest.find((x) => x.startsWith('dist='))?.slice(5) ?? path.join(__dirname, '../dist'), flag = (x) => rest.includes(x), types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
  fs.mkdirSync(out, { recursive: true });
  const srv = http.createServer((q, r) => fs.readFile(path.join(dist, path.normalize(q.url.split('?')[0]).replace(/^\/$/, '/index.html')), (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': types[path.extname(q.url.split('?')[0])] || (q.url.length < 3 || q.url[1] === '?' ? 'text/html' : 'application/octet-stream') }); r.end(d); }));
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const b = await chromium.launch({ args: ['--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-vulkan=swiftshader', '--use-angle=swiftshader', '--use-webgpu-adapter=swiftshader', '--disable-vulkan-surface'] });
  try {
    const asked = Object.keys(LEVELS).filter(flag);
    for (const n of asked.length ? asked : Object.keys(LEVELS)) {
      const [id, stage, period = n] = LEVELS[n], page = await b.newPage({ viewport: { width: 1200, height: 700 } }), t = Date.now();
      page.on('pageerror', (e) => console.log('pageerror', e.message.slice(0, 300))); page.on('console', (m) => { if (m.type() === 'error') console.log(m.text().slice(0, 500)); });
      await page.addInitScript(() => { let s = 7; Math.random = () => (s = (s * 16807) % 2147483647) / 2147483647; });
      await page.goto(`http://127.0.0.1:${srv.address().port}/?manual&straight&quality=${flag('low') ? 'low' : 'high'}${flag('webgl') ? '&webgl' : ''}&period=${period}${rest.find((x) => x.startsWith('more='))?.slice(5) ?? ''}`);
      await page.waitForSelector('body.ready, body.failed', { timeout: 280000 });
      await page.addStyleTag({ content: 'body > *:not(canvas) { opacity: 0 !important }' });
      const shots = [['near', [2.3, 0.22, 14]], ['wide', [2.3, 0.62, 46]], ['step', [2.3, 0.62, 46], 0.4], ['turn', [0.5, 0.22, 14]]];
      const only = rest.find((x) => x.startsWith('shots='))?.slice(6).split(',');
      for (const [name, cam, move] of shots.filter((x) => !only || only.includes(x[0]))) {
        await page.evaluate(async ([id, stage, cam, move]) => {
          const P = window.primordial, c = P.controls;
          if (window.Y === undefined) { document.body.classList.add('playing'); c.enabled = true; P.choose(id); const l = P.play.life; if (l.now) { l.stage = Math.min(stage, 3); l.length = l.now.length; } P.play.begin(); l.grace = 99; P.step(1 / 60, 60); }
          const S = P.play.view.scale, a = P.animal; c.yaw = (window.Y ??= a.yaw) + cam[0]; c.pitch = cam[1]; c.far = cam[2]; c.distance = cam[2] * S; c.idle = 0;
          if (!move) { P.step(1 / 60, 30); } else { const d = move * S; a.position.x += d; P.camera.position.x += d; P.camera.updateMatrixWorld(); }
          for (let i = 0; i < 40; i++) P.water.update(0.1, a.position, P.camera, S);
          P.render(); await new Promise((r) => setTimeout(r, 200)); P.render();
        }, [id, stage, cam, move]);
        await page.waitForTimeout(300); await page.screenshot({ path: path.join(out, `${n}-${name}.png`), timeout: 120000 });
      }
      console.log(n, await page.evaluate(() => [window.primordial.backend, window.primordial.play.view.scale].join(' ')), Date.now() - t + 'ms'); await page.close();
    }
  } finally { await b.close(); srv.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
