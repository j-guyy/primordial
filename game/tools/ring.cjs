// Pictures of the way from the Cambrian to Ohio, around the asteroid and its ring. Usage: node tools/ring.cjs <outdir> [phone] [low] [x2] [seconds into the way...]
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
(async () => {
  const [out = '/tmp/ring', ...rest] = process.argv.slice(2), has = (w) => rest.includes(w), times = rest.filter((x) => /^[\d.]+$/.test(x)).map(Number), root = path.join(__dirname, '..', 'dist'), types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp' };
  const srv = http.createServer((q, r) => { const f = path.join(root, path.normalize(q.url.split('?')[0]).replace(/^\/$/, '/index.html')); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); }); await new Promise((r) => srv.listen(0, '127.0.0.1', r)); fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch({ args: ['--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-vulkan=swiftshader', '--use-angle=swiftshader', '--use-webgpu-adapter=swiftshader', '--disable-vulkan-surface'] });
  try {
    const page = await b.newPage({ viewport: has('phone') ? { width: 390, height: 780 } : { width: 1200, height: 700 }, deviceScaleFactor: has('x2') ? 2 : 1 }); page.on('pageerror', (e) => { console.log('pageerror', e.message); process.exitCode = 1; }); page.on('console', (m) => { if (m.type() === 'error' && !/favicon|404/.test(m.text())) { console.log(m.text().slice(0, 900)); process.exitCode = 1; } });
    await page.goto(`http://127.0.0.1:${srv.address().port}/?title&manual&place=ohio&from=burgess&quality=${has('low') ? 'low' : 'high'}`); await page.waitForSelector('body.ready', { timeout: 120000 }); await page.evaluate(() => document.getElementById('start').click()); await page.waitForSelector('body.touring', { timeout: 60000 });
    let now = 0; for (const t of times.length ? times : [15, 19, 22, 26, 31]) {
      await page.evaluate(async (n) => { for (let i = 0; i < n; i++) { window.primordial.step(1 / 30, 1); if (i % 30 === 29) await new Promise((r) => setTimeout(r, 40)); } }, Math.round((t - now) * 30)); now = t; await page.waitForTimeout(1500);
      await page.evaluate(() => window.primordial.title.render()); await page.screenshot({ path: path.join(out, `${t}.png`) }); console.log(t, await page.textContent('#tourwhen'), '|', await page.textContent('#tourwords'));
    }
  } finally { await b.close(); srv.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
