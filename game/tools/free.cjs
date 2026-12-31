// Plays the animals of the sandbox through the real page and real keys. `node tools/free.cjs <animal> [folder for pictures] [phone]`; build first.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const SEA = { cambroraster: 'cambrian', sidneyia: 'cambrian', hallucigenia: 'cambrian', omnidens: 'chengjiang', endocerid: 'ordovician' }, PLACE = { cambrian: 'burgess', chengjiang: 'chengjiang', ordovician: 'ohio' };
(async () => {
  const id = process.argv[2], out = process.argv[3], phone = process.argv.includes('phone'), types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' }, dist = path.join(__dirname, '..', 'dist');
  const srv = http.createServer((q, r) => { const f = path.join(dist, path.normalize(q.url.split('?')[0]).replace(/^\/$/, '/index.html')); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': types[path.extname(f)] || 'text/plain' }); r.end(d); }); });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r)); const url = `http://127.0.0.1:${srv.address().port}/`;
  const b = await chromium.launch(), ctx = await b.newContext(phone ? { viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true } : { viewport: { width: 1000, height: 600 } }), page = await ctx.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error' && !/favicon|404/.test(m.text())) errors.push(m.text()); });
  const is = (what, ok) => { console.log(ok ? 'ok  ' : 'FAIL', what); if (!ok) process.exitCode = 1; }, era = SEA[id], open = async (level) => { await page.goto(url + 'nothing.txt'); await page.evaluate(([id, level]) => localStorage.setItem('primordial.life', JSON.stringify({ journal: { [id]: level } })), [id, level]); await page.goto(`${url}?manual&straight&quality=low&period=${era}&as=${id}`); await page.waitForSelector('body.ready', { timeout: 60000 }); };
  const shot = async (name) => { if (!out) return; fs.mkdirSync(out, { recursive: true }); await page.evaluate(() => window.primordial.render()); await page.screenshot({ path: path.join(out, `${id}-${phone ? 'phone-' : ''}${name}.png`) }); };
  try {
    if (!phone) { await open(2); is('it cannot be played before it is understood', (await page.evaluate(() => window.primordial.play.id)) !== id && (await page.locator('#free').isHidden())); await page.evaluate((id) => window.primordial.journal.learn(id, 3), id); is('it opens as soon as it is', (await page.locator(`#free [data-id=${id}]`).isVisible())); }
    await open(3); is('it is chosen from the address', (await page.evaluate(() => window.primordial.play.id)) === id); await shot('title'); await page.click('#start');
    // A plain player: goes to the nearest thing the arrow would show, or waits, and uses the special move.
    const r = await page.evaluate((id) => {
      const P = window.primordial, p = P.play, C = P.controls, down = new Set(), n = () => p.done || p.tops || 0, key = (k, on) => { if (on === down.has(k)) return; on ? down.add(k) : down.delete(k); dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code: k })); }, t0 = performance.now();
      window.key = key; let t = 0, first = 0, worst = 9, snaps = 0; const at = P.animal.position, from = at.clone(); let far = 0;
      const step = (n) => { P.step(1 / 60, n); t += n / 60; };
      if (id === 'omnidens') { step(60); key('KeyE', true); step(6); key('KeyE', false); }
      while (t < 240 && performance.now() - t0 < 32000 && n() < (id === 'hallucigenia' ? 1 : 3)) {
        const m = p.forage && p.forage(), d = m ? Math.hypot(m.x - at.x, m.z - at.z) : 0;
        if (id === 'omnidens') { const L = 130, o = p.mouth(), near = P.community.small.list.filter((s) => s.gone <= 0 && Math.hypot(s.x - o.x, (s.y - o.y) * 0.7, s.z - o.z) < L * 0.13).length; key('KeyF', near > 0); if (near) snaps++; }
        else if (m) { C.yaw = Math.atan2(m.x - at.x, m.z - at.z) + Math.PI; C.pitch = 0.2;
          if (id === 'endocerid') { const y = m.y - p.diver.y; key('KeyW', d > 30 && Math.floor(t * 0.7) % 3 > 0); key('Space', y > 14); key('KeyE', y < -14); key('KeyF', d < 38 && Math.floor(t * 4) % 2 === 0); }
          else if (id === 'cambroraster') { key('KeyW', d > 5 || Math.floor(t) % 2 === 0); key('KeyF', d < 26); }
          else if (id === 'hallucigenia') { key('KeyF', p.climbing ? false : d < 6 && Math.floor(t * 3) % 2 === 0); key('KeyW', true); }
          else { key('KeyW', true); key('ShiftLeft', d < 40 && d > 8); key('KeyF', d < 11 && Math.floor(t * 5) % 2 === 0); } }
        step(6); if (n() && !first) first = +t.toFixed(1); far = Math.max(far, at.distanceTo(from)); worst = Math.min(worst, at.y - P.terrain.height(at.x, at.z)); if (![at.x, at.y, at.z, ...P.camera.position.toArray()].every(Number.isFinite)) return { broke: t };
      }
      return { seconds: Math.round(t), done: n(), first, far: Math.round(far), lowest: +worst.toFixed(1), snaps, ms: +((performance.now() - t0) / t / 60).toFixed(2), state: document.getElementById('state').textContent, stage: document.getElementById('stage').textContent, tip: document.getElementById('tip')?.textContent };
    }, id); console.log(JSON.stringify(r)); is('the special move works for a plain player', r.done > 0); await shot('play');
    is('nothing asks it to grow or end', (await page.locator('#growbar').isHidden()) && (await page.locator('#end').isHidden()));
    const saved = await page.evaluate(() => { document.querySelector('#pause').click(); return JSON.parse(localStorage.getItem('primordial.life')); }); is('nothing of it is saved as a life', !(id in (saved.lives ?? {}))); is('and the next visit starts with a real life', saved.animals[era] !== id);
    // A long random walk: nothing breaks and it stays in the sea.
    const walk = await page.evaluate(() => { document.querySelector('#resume').click(); const P = window.primordial, keys = ['KeyW', 'KeyA', 'KeyF', 'KeyS', 'KeyD', 'KeyE', 'Space', 'ShiftLeft'], t0 = performance.now(); let i = 0; for (; i < 220 && performance.now() - t0 < 14000; i++) { dispatchEvent(new KeyboardEvent('keydown', { code: keys[(i * 7 + (i >> 2)) % 8] })); P.step(1 / 60, 20); if (i % 3 === 2) keys.forEach((x) => dispatchEvent(new KeyboardEvent('keyup', { code: x }))); const p = P.animal.position; if (![p.x, p.y, p.z, ...P.camera.position.toArray()].every(Number.isFinite)) return 'broke at ' + i; if (p.y < P.terrain.height(p.x, p.z) - 12) return 'under the mud at ' + i; } return i; }); is(`a random walk of ${walk} steps holds`, typeof walk === 'number' && walk > 20);
    is(`no errors${errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''}`, !errors.length);
  } catch (e) { console.error(String(e).slice(0, 600), errors.slice(0, 3)); process.exitCode = 1; } finally { await b.close(); srv.close(); }
})();
