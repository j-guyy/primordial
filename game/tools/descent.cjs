// Saves pictures of the opening flight. Usage: node tools/descent.cjs <outdir> [phone] [low] [webgl] [x2] [sink] [check] [nilpena|burgess|ohio|chengjiang|fezouata|iowa|herefordshire|qujing|bertie|greenland|gogo|cairo|cleveland|rhynie|beargulch|joggins|garnett|texas|madagascar|karoo|zapla|southchina] [seconds...]
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
(async () => {
  const [out = '/tmp/shots', ...rest] = process.argv.slice(2), has = (w) => rest.includes(w), id = rest.find((x) => /^(nilpena|burgess|ohio|chengjiang|fezouata|iowa|herefordshire|qujing|bertie|greenland|gogo|cairo|cleveland|rhynie|beargulch|joggins|garnett|texas|madagascar|karoo|zapla|southchina)$/.test(x)) || 'burgess', times = rest.filter((x) => /^[\d.]+$/.test(x)).map(Number), root = path.join(__dirname, '..', 'dist');
  const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png' };
  const srv = http.createServer((q, r) => { const f = path.join(root, path.normalize(q.url.split('?')[0]).replace(/^\/$/, '/index.html')); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r)); fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch({ args: ['--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-vulkan=swiftshader', '--use-angle=swiftshader', '--use-webgpu-adapter=swiftshader', '--disable-vulkan-surface'] });
  try {
    const page = await b.newPage({ viewport: has('phone') ? { width: 390, height: 780 } : has('small') || has('check') ? { width: 640, height: 400 } : { width: 1200, height: 700 }, deviceScaleFactor: has('x2') ? 2 : 1, hasTouch: has('phone'), isMobile: has('phone') });
    page.on('console', (m) => { if (m.type() !== 'log') console.log(m.type(), m.text().slice(0, 900)); }); page.on('pageerror', (e) => console.log('pageerror', String(e.stack || e.message).slice(0, 500)));
    await page.goto(`http://127.0.0.1:${srv.address().port}/?${has('check') ? '' : 'manual&'}period=${id === 'ohio' ? 'ordovician' : id === 'burgess' ? 'cambrian' : id}&quality=${has('low') ? 'low' : 'high'}${has('webgl') ? '&webgl' : ''}`); await page.waitForSelector('body.ready, body.failed', { timeout: 280000 });
    console.log('backend', await page.evaluate(() => window.primordial?.backend));
    // The opening as a player meets it: `check` plays it in real time and tries the ways out of it.
    if (has('check')) {
      const is = (what, ok) => { console.log(ok ? 'ok  ' : 'FAIL', what); if (!ok) process.exitCode = 1; }, on = (c) => page.evaluate((c) => document.body.classList.contains(c), c);
      await page.click('#start'); await page.waitForSelector('body.falling'); is('Start opens with the flight', !(await on('playing')) && (await page.evaluate(() => document.activeElement.id)) === 'dive');
      await page.waitForTimeout(800); await page.keyboard.press('Escape'); await page.waitForSelector('body.playing:not(.descent)', { timeout: 20000 }); is('Escape goes straight to the sea', !(await on('falling')) && (await page.evaluate(() => window.primordial.controls.enabled)));
      await page.click('#pause'); await page.click('#change'); await page.waitForTimeout(1000); await page.click('#start'); await page.waitForTimeout(300); is('it does not play twice in a visit', (await on('playing')) && !(await on('descent')));
      await page.click('#pause'); await page.click('#change'); await page.waitForTimeout(1000); await page.click('#journey'); await page.waitForSelector('body.falling'); await page.waitForTimeout(500); await page.click('#dive'); await page.waitForSelector('body:not(.descent)'); is('watching it from the title comes back to the title', !(await on('playing')));
      await page.click('#journey'); await page.waitForSelector('body.falling'); const t0 = Date.now(); await page.waitForSelector('body:not(.falling)', { timeout: 150000 }); is(`left alone it ends by itself (${Math.round((Date.now() - t0) / 1000)} s here)`, true);
      await page.reload(); await page.waitForSelector('body.ready', { timeout: 60000 }); is('the game remembers that it was seen', await page.evaluate(() => JSON.parse(localStorage.getItem('primordial.life')).seen.length === 1)); return;
    }
    await page.evaluate(async (id) => { const D = window.primordial.descent; await D.prepare(id); window.flight = D.play(id); await new Promise((r) => setTimeout(r, 300)); }, id);
    for (const t of times.length ? times : [2, 6, 8, 9.5, 11, 12.5, 14, 15.5, 16.5]) {
      await page.evaluate(async (t) => { const P = window.primordial, D = P.descent; D.set(t); D.update(0); P.render(); await new Promise((r) => setTimeout(r, 200)); P.render(); }, t);
      await page.waitForTimeout(400); await page.screenshot({ path: path.join(out, `${id}-${t}.png`), timeout: 120000 }); console.log(t);
    }
    // Then the sinking, through the game's own Start button.
    if (has('sink')) {
      await page.evaluate(() => { const D = window.primordial.descent; D.skip(); }); await page.waitForTimeout(1500); await page.evaluate(() => { document.getElementById('start').click(); }); await page.waitForTimeout(500); await page.evaluate(() => { document.getElementById('dive').click(); }); await page.waitForTimeout(1500);
      for (const [n, step] of [[1, 0.9], [2, 1.1], [3, 1.3], [4, 2.6]]) { await page.evaluate(async (s) => { const P = window.primordial; P.step(1 / 30, Math.round(s * 30)); P.render(); await new Promise((r) => setTimeout(r, 200)); P.render(); }, step); await page.waitForTimeout(400); await page.screenshot({ path: path.join(out, `${id}-sink${n}.png`), timeout: 120000 }); console.log('sink', n); }
    }
  } finally { await b.close(); srv.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
