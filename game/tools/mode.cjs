// Picks a difficulty as a player would, on the title and in the pause menu, and checks that it is remembered. Usage: node tools/mode.cjs [folder for pictures]
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
(async () => {
  const dist = path.join(__dirname, '..', 'dist'), types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp' }, out = process.argv[2];
  const srv = http.createServer((q, r) => { const f = path.join(dist, path.normalize(q.url.split('?')[0]).replace(/^\/$/, '/index.html')); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r)); const b = await chromium.launch(), base = `http://127.0.0.1:${srv.address().port}/?quality=low&webgl`, errors = [];
  const is = (what, ok) => { console.log(ok ? 'ok  ' : 'FAIL', what); if (!ok) process.exitCode = 1; };
  try {
    const page = await b.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: out ? 2 : 1 }); page.on('pageerror', (e) => errors.push(e.message)); const on = () => page.locator('#mode [aria-pressed=true]').textContent();
    await page.goto(`${base}&title&manual`); await page.waitForSelector('body.exploring', { timeout: 60000 }); is('it starts at medium', (await on()) === 'Medium');
    await page.click('#mode button[data-id=hard]'); is('hard can be picked while looking at the Earth', (await on()) === 'Hard' && !(await page.evaluate(() => document.body.classList.contains('ready'))));
    if (out) { fs.mkdirSync(out, { recursive: true }); await page.waitForTimeout(1500); await page.evaluate(() => { const T = window.primordial.title; for (let i = 0; i < 200; i++) T.update(0.05); T.render(); }); await page.waitForTimeout(500); await page.evaluate(() => window.primordial.title.render()); await page.screenshot({ path: path.join(out, 'difficulty.png'), timeout: 60000 }); }
    await page.goto(`${base}&straight&period=cambrian`); await page.waitForSelector('body.ready', { timeout: 90000 }); is('it is remembered in the sea', (await on()) === 'Hard');
    await page.click('#start'); await page.waitForSelector('body.playing', { timeout: 30000 }); await page.waitForTimeout(800); await page.click('#pause'); const menu = () => page.textContent('#harder'); is('the pause menu shows it', (await menu()) === 'Difficulty: hard');
    await page.click('#harder'); is('and changes it', (await menu()) === 'Difficulty: easy'); await page.reload(); await page.waitForSelector('body.ready', { timeout: 90000 }); is('for good', (await on()) === 'Easy'); is(`no errors ${errors.join('; ')}`, !errors.length);
  } finally { await b.close(); srv.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
