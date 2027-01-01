// Does the pause menu fit, and does nothing in it cover anything else? For one life at five screen sizes. Usage, after a build: node tools/pause.cjs <folder for pictures> [level] [animal]
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const [out, level = 'fezouata', animal = 'ampyx'] = process.argv.slice(2), root = path.join(__dirname, '..', 'dist'), types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' }; fs.mkdirSync(out, { recursive: true });
(async () => {
  const srv = http.createServer((q, r) => fs.readFile(path.join(root, path.normalize(q.url.split('?')[0]).replace(/^\/$/, '/index.html')), (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': types[path.extname(q.url.split('?')[0]) || '.html'] || 'application/octet-stream' }); r.end(d); })); await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const b = await chromium.launch({ args: ['--use-angle=swiftshader'] }); let bad = 0;
  try {
    const p = await b.newPage({ viewport: { width: 1440, height: 900 } }); p.on('pageerror', (e) => { bad++; console.log('pageerror', e.message); });
    await p.goto(`http://127.0.0.1:${srv.address().port}/?webgl&manual&straight&quality=low&period=${level}&as=${animal}`); await p.waitForSelector('body.ready, body.failed', { timeout: 180000 }); p.setDefaultTimeout(8000); await p.click('#start'); await p.waitForSelector('body.playing', { timeout: 8000 });
    await p.click('#pause'); await p.waitForSelector('body.paused');
    for (const [w, h] of [[1440, 900], [1024, 768], [390, 844], [844, 390], [360, 640]]) {
      await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(300);
      const r = await p.evaluate(() => { const seen = [...document.querySelectorAll('#menutitle, #howto, #menuways button, #harderis, #menukeys > *')].map((e) => [e.id || e.textContent.trim().slice(0, 20), e.getBoundingClientRect()]).filter(([, q]) => q.width), hits = [], wide = seen.filter(([, q]) => q.left < 0 || q.right > innerWidth + 0.5).map(([n]) => n);
        for (let i = 0; i < seen.length; i++) for (let j = 0; j < i; j++) { const [m, a] = seen[i], [n, c] = seen[j]; if (Math.min(a.right, c.right) - Math.max(a.left, c.left) > 2 && Math.min(a.bottom, c.bottom) - Math.max(a.top, c.top) > 2) hits.push(`${m} over ${n}`); }
        const back = document.getElementById('resume').getBoundingClientRect(); return { hits, wide, back: back.top >= 0 && back.bottom <= innerHeight }; });
      const ok = !r.hits.length && !r.wide.length && r.back; if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', `${w}x${h}`, JSON.stringify(r)); await p.screenshot({ path: path.join(out, `pause-${w}x${h}.png`) });
    }
  } finally { await b.close(); srv.close(); } process.exitCode = bad ? 1 : 0;
})();
