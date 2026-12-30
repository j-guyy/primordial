// Saves pictures of the opening flight. Usage: node tools/descent.cjs <outdir> [phone] [low] [webgl] [x2] [place] [seconds...]
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
(async () => {
  const [out = '/tmp/shots', ...rest] = process.argv.slice(2), has = (w) => rest.includes(w), id = rest.find((x) => /^(burgess|ohio)$/.test(x)) || 'burgess', times = rest.filter((x) => /^[\d.]+$/.test(x)).map(Number), root = path.join(__dirname, '..', 'dist');
  const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png' };
  const srv = http.createServer((q, r) => { const f = path.join(root, path.normalize(q.url.split('?')[0]).replace(/^\/$/, '/index.html')); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r)); fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch({ args: ['--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-vulkan=swiftshader', '--use-angle=swiftshader', '--use-webgpu-adapter=swiftshader', '--disable-vulkan-surface'] });
  try {
    const page = await b.newPage({ viewport: has('phone') ? { width: 390, height: 780 } : { width: 1200, height: 700 }, deviceScaleFactor: has('x2') ? 2 : 1, hasTouch: has('phone'), isMobile: has('phone') });
    page.on('console', (m) => { if (m.type() !== 'log') console.log(m.type(), m.text().slice(0, 900)); }); page.on('pageerror', (e) => console.log('pageerror', String(e.stack || e.message).slice(0, 500)));
    await page.goto(`http://127.0.0.1:${srv.address().port}/?manual&quality=${has('low') ? 'low' : 'high'}${has('webgl') ? '&webgl' : ''}`); await page.waitForSelector('body.ready, body.failed', { timeout: 280000 });
    console.log('backend', await page.evaluate(() => window.primordial?.backend));
    await page.evaluate(async (id) => { const D = window.primordial.descent; await D.prepare(id); window.flight = D.play(id); await new Promise((r) => setTimeout(r, 300)); }, id);
    for (const t of times.length ? times : [2, 5, 9, 11, 12.5, 14, 15, 16, 16.8]) {
      await page.evaluate(async (t) => { const P = window.primordial, D = P.descent; D.set(t); D.update(0); P.render(); await new Promise((r) => setTimeout(r, 200)); P.render(); }, t);
      await page.waitForTimeout(1300); await page.screenshot({ path: path.join(out, `${id}-${t}.png`), timeout: 120000 }); console.log(t);
    }
  } finally { await b.close(); srv.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
