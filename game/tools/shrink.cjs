// Pictures of the fall past a finger and a grain of sand. Usage: node tools/shrink.cjs <outdir> [phone] [still]
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
(async () => {
  const [out, ...rest] = process.argv.slice(2), root = path.join(__dirname, '..', 'dist'), types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
  const srv = http.createServer((q, r) => fs.readFile(path.join(root, path.normalize(q.url.split('?')[0]).replace(/^\/$/, '/index.html')), (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': types[path.extname(q.url.split('?')[0]) || '.html'] || 'application/octet-stream' }); r.end(d); })); await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const b = await chromium.launch({ args: ['--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-vulkan=swiftshader', '--use-angle=swiftshader', '--use-webgpu-adapter=swiftshader', '--disable-vulkan-surface'] });
  try {
    const phone = rest.includes('phone'), page = await b.newPage({ viewport: phone ? { width: 390, height: 780 } : { width: 1200, height: 700 }, reducedMotion: rest.includes('still') ? 'reduce' : 'no-preference' }); page.on('pageerror', (e) => console.log('pageerror', e.stack)); await page.goto(`http://127.0.0.1:${srv.address().port}/?manual&quality=low&period=orsten`); await page.waitForSelector('body.ready, body.failed', { timeout: 60000 });
    // Start, then straight past the globe: the fall itself does not draw by itself in this mode.
    const id = rest.find((x) => /^(henn|rehb|agno)/.test(x)); if (id) await page.evaluate((id) => window.primordial.choose(id), id);
    await page.click('#start'); await page.waitForFunction(() => window.primordial.descent.running, null, { timeout: 60000 }); await page.evaluate(() => window.primordial.descent.skip()); await page.waitForFunction(() => window.primordial.shrink.running, null, { timeout: 30000 });
    for (const at of [1, 4, 5.6, 7, 10]) { await page.evaluate((at) => { const P = window.primordial; while (P.shrink.time < at) P.step(1 / 20, 1); P.render(); }, at); await page.waitForTimeout(300); await page.screenshot({ path: path.join(out, `shrink${at}${phone ? 'p' : ''}.png`) }); console.log(at, await page.textContent('#past-words')); }
    await page.evaluate(() => window.primordial.step(1 / 20, 90)); await page.waitForTimeout(1500); console.log('playing', await page.evaluate(() => document.body.className));
  } finally { await b.close(); srv.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
