// Checks the calm sea: a hunter beside the player leaves it alone, and a big hunter never starves. Then the same with the calm switched off.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
(async () => {
  const dist = path.join(__dirname, '..', 'dist'), srv = http.createServer((q, r) => { const f = path.join(dist, path.normalize(q.url.split('?')[0]).replace(/^\/$/, '/index.html')); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' }[path.extname(f)] || 'text/plain' }); r.end(d); }); });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r)); const b = await chromium.launch(), page = await b.newPage({ viewport: { width: 640, height: 400 } }), errors = []; page.on('pageerror', (e) => errors.push(e.message));
  const open = async () => { await page.goto(`http://127.0.0.1:${srv.address().port}/?straight&quality=low&manual`); await page.waitForSelector('body.ready', { timeout: 40000 }); }; await open();
  const live = () => page.evaluate(() => {
    const P = window.primordial, out = {}; document.body.classList.add('playing'); P.controls.enabled = true;
    P.choose('olenoides'); let L = P.play.life; L.grace = 0; const p = P.animal.position; P.play.hunters.forEach((h, i) => h.body.place(p.x + 14 + i * 4, p.z, 0)); let chased = false; for (let i = 0; i < 80 && L.alive; i++) { P.step(1 / 30, 30); chased ||= P.play.hunters.some((h) => h.mind.mood === 'chase' && !h.table?.hunger.other); } out.trilobite = { alive: L.alive, chased, wound: L.wound > 0 };
    P.choose('anomalocaris'); L = P.play.life; for (let i = 0; i < 115 && L.alive; i++) P.step(1 / 20, 20); out.hunter = { alive: L.alive, energy: +L.energy.toFixed(2) }; return out;
  });
  await page.click('#calm'); const calm = await live(); await open(); const kept = await page.getAttribute('#calm', 'aria-pressed'); await page.click('#calm'); const wild = await live();
  console.log(JSON.stringify({ calm, kept, wild, errors })); const ok = calm.trilobite.alive && !calm.trilobite.chased && calm.hunter.alive && calm.hunter.energy === 1 && kept === 'true' && (wild.trilobite.chased || !wild.trilobite.alive) && !wild.hunter.alive && !errors.length; console.log(ok ? 'ok' : 'FAIL'); process.exitCode = ok ? 0 : 1; await b.close(); srv.close();
})().catch((e) => { console.error(e); process.exit(1); });
