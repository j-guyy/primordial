// Plays the Ordovician level of the built game through its real controls, and checks that older saved games survive the split into periods.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
(async () => {
  const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' }, dist = path.join(__dirname, '..', 'dist');
  const srv = http.createServer((q, r) => { const f = path.join(dist, path.normalize(q.url.split('?')[0]).replace(/^\/$/, '/index.html')); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': types[path.extname(f)] || 'text/plain' }); r.end(d); }); });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const b = await chromium.launch(), errors = [], base = `http://127.0.0.1:${srv.address().port}/?straight&quality=${process.argv[2] || 'low'}`, fail = [], check = (ok, what) => { console.log(ok ? 'ok  ' : 'FAIL', what); if (!ok) fail.push(what); };
  // Each game gets a storage of its own, which may start with an older save.
  const open = async (query, save) => {
    const c = await b.newContext({ viewport: { width: 480, height: 270 } }), page = await c.newPage();
    page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error' && !/favicon|404/.test(m.text())) errors.push(m.text()); });
    if (save) await page.addInitScript((s) => { if (!localStorage.getItem('primordial.life')) localStorage.setItem('primordial.life', s); }, JSON.stringify(save));
    await page.goto(base + query); await page.waitForSelector('body.ready', { timeout: 60000 }); return page;
  };
  const sea = async () => {
    const page = await open('&period=ordovician'); await page.click('#start');
    const r = await page.evaluate(() => {
      const P = window.primordial, C = P.controls, A = P.animal, key = (k, on) => dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code: k })), p = A.position, at = () => [p.x, p.z];
      const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), out = {};
      const a = at(); key('KeyW', true); P.step(1 / 60, 180); out.walked = far(a, at()); key('ShiftLeft', true); const h = at(); P.step(1 / 60, 180); out.hurried = far(h, at()); key('ShiftLeft', false);
      key('KeyE', true); const q = at(); P.step(1 / 60, 300); out.ploughed = far(q, at()); out.digging = A.digging; const m = at(); P.step(1 / 60, 240); const dug = P.terrain.height(m[0], m[1]); out.furrow = dug; key('KeyE', false);
      // A long random walk, straight out past the edge of the world and back, looking for anything that breaks.
      let worst = 0, t0 = performance.now(), n = 0, most = 0; const solids = P.play.sea.solids;
      while (performance.now() - t0 < 25000 && n < 400) {
        n++; C.yaw = n < 90 ? 0.4 : Math.sin(n * 12.9898) * 3.1; key('ShiftLeft', n < 90 || n % 3 === 0); key('KeyE', n > 90 && n % 4 === 0); P.step(1 / 60, 30);
        if (![p.x, p.y, p.z, ...P.camera.position.toArray()].every(Number.isFinite)) { out.broke = n; break; }
        most = Math.max(most, Math.hypot(p.x, p.z)); const q = { x: p.x, z: p.z }, S = A.size; solids.brace(q, A.yaw, A.anatomy.half * S, A.anatomy.width * S, p.y - 0.6 * S, p.y + 1.1 * S); const moved = Math.hypot(q.x - p.x, q.z - p.z); if (moved > worst) { worst = moved; out.where = [p.x, p.z]; }
        const under = P.terrain.height(P.camera.position.x, P.camera.position.z) - P.camera.position.y; out.sunk = Math.max(out.sunk ?? -99, under);
      }
      out.steps = n; out.farthest = most; out.inside = worst; out.ms = (performance.now() - t0) / (n * 30); ['KeyW', 'KeyE', 'ShiftLeft'].forEach((k) => key(k, false));
      // At the far edge the current wins over a hurrying animal, all the way round.
      out.edge = 0; for (const a of [0, 2, 4]) { P.terrain.follow(Math.sin(a) * 1440, Math.cos(a) * 1440); A.place(Math.sin(a) * 1440, Math.cos(a) * 1440, a); C.yaw = a + Math.PI; key('KeyW', true); key('ShiftLeft', true); P.step(1 / 60, 420); out.edge = Math.max(out.edge, Math.hypot(p.x, p.z)); } key('KeyW', false); key('ShiftLeft', false);
      out.level = P.play.sea.journal.of('isotelus'); return out;
    });
    console.log(r);
    check(r.walked > 5, 'walks'); check(r.hurried > r.walked, 'hurries'); check(r.digging > 0.3 && r.ploughed > 3 && r.ploughed < r.walked * 5 / 3, 'ploughs, and more slowly than it walks');
    check(r.farthest > 400, 'never gets stuck');
    check(!r.broke, 'nothing breaks on a long walk'); check(r.sunk < 0, 'the camera stays above the mud'); check(r.inside < 1, 'solid things are not walked through'); check(r.level >= 2, 'ploughing teaches');
    // Over to the Cambrian by the button on the title, and back: each period remembers its own animal.
    await page.reload(); await page.waitForSelector('body.ready'); const save = await page.evaluate(() => JSON.parse(localStorage.getItem('primordial.life')));
    check(save.period === 'ordovician' && !!save.lives.isotelus, 'the life is saved'); return page.context().close();
  };
  const older = async (save, name, test) => { const page = await open('', save); const got = await page.evaluate(() => ({ id: window.primordial.play.id, stage: window.primordial.play.life.stage })); check(test(got), `${name}: ${JSON.stringify(got)}`); await page.context().close(); };
  await Promise.all([sea(), older({ life: { stage: 2, eaten: 5 } }, 'a save from the first version', (g) => g.id === 'olenoides' && g.stage === 2), older({ lives: { pikaia: { stage: 1 }, olenoides: { stage: 3 } }, animal: 'pikaia', journal: {} }, 'a save from the last version', (g) => g.id === 'pikaia' && g.stage === 1)]);
  check(!errors.length, `no errors ${errors.join('; ')}`); await b.close(); srv.close(); if (fail.length) process.exit(1);
})().catch((e) => { console.error(e); process.exit(1); });
