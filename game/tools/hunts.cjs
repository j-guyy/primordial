// Lets a sea run by itself and counts whom its hunters go after, to check that they do not only have eyes for the player.
// Usage: node tools/hunts.cjs chengjiang|cambrian|orsten|ordovician <animal> [stage] [x] [minutes] [walk|hide]: with walk, the player wanders about instead of standing still; with hide, it also hides for a while each time a hunter has noticed it. `next` lists whom that hunter went after next.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
(async () => {
  const [period = 'chengjiang', id = 'haikouichthys', stage = '2', x = '', minutes = '4', walk = ''] = process.argv.slice(2), root = path.join(__dirname, '..', 'dist'), types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
  const srv = http.createServer((q, r) => fs.readFile(path.join(root, path.normalize(q.url.split('?')[0]).replace(/^\/$/, '/index.html')), (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': types[path.extname(q.url.split('?')[0]) || '.html'] || 'application/octet-stream' }); r.end(d); })); await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const b = await chromium.launch({ args: ['--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-vulkan=swiftshader', '--use-angle=swiftshader', '--use-webgpu-adapter=swiftshader', '--disable-vulkan-surface'] });
  try {
    const page = await b.newPage({ viewport: { width: 300, height: 200 } }); page.on('pageerror', (e) => console.log('pageerror', e.stack)); await page.goto(`http://127.0.0.1:${srv.address().port}/?manual&quality=low&period=${period}`); await page.waitForSelector('body.ready, body.failed', { timeout: 120000 });
    await page.evaluate(([id, stage, x]) => {
      const P = window.primordial; P.choose(id); const l = P.play.life; l.stage = stage; l.length = l.now.length; P.play.begin(true); document.body.classList.add('playing'); P.controls.enabled = true; const p = P.animal; if (x !== '') { P.terrain.follow(+x, 0); p.position.set(+x, P.terrain.height(+x, 0) + 6 + l.length * 0.25, 0); }
      window.S = { T: 0, player: 0, others: 0, caught: {}, eaten: 0, clashes: 0, rises: 0, above: 0, flood: 0, tips: [], next: [] }; window.was = {}; window.hide = { t: 0, last: {} };
    }, [id, +stage, x]);
    if (walk === 'hide') await page.evaluate(() => { let own = false; Object.defineProperty(window.primordial.play, 'hidden', { get: () => own || hide.t > 0, set: (v) => { own = v; } }); });
    if (walk) await page.evaluate(() => { window.walks = true; dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW' })); });
    const start = Date.now(); let out;
    do out = await page.evaluate(() => {
      const P = window.primordial, C = P.community, DT = 1 / 30, near = (k, v) => { const w = was[k]; was[k] = v; return v && !w; }, tell = (k, own) => { if (own) { S.player++; hide.t = 45; } else S.others++; if (hide.last[k]) S.next.push(own ? 'player' : 'other'); hide.last[k] = own; };
      for (let n = 0; n < 300; n++) {
        const play = P.play, l = play.life; S.T += DT; hide.t -= DT; if (window.walks) P.controls.yaw += DT * 0.7 * Math.sin(S.T * 0.13); if (!l.alive) { S.eaten++; l.restart(); l.grace = 1; document.body.classList.remove('card'); } l.wound = 0; l.energy = 1; if (play.breath) play.breath.level = 1; l.food = 0;
        P.step(DT, 1); const tip = document.getElementById('tip')?.textContent; if (tip && S.tips.at(-1) !== tip && !S.tips.includes(tip)) S.tips.push(tip);
        if (Array.isArray(play.hunters?.[0]?.meal)) { play.hunters.forEach((h) => { if (near(h.id, h.mind.mood === 'notice')) tell(h.id, !h.after); if (near('m' + h.id, h.meal.length > 0)) S.caught[h.id + ' ' + h.meal[0].id] = (S.caught[h.id + ' ' + h.meal[0].id] ?? 0) + 1; if (near('g' + h.id, !!h.grip)) S.clashes++; if (h.mind.y > C.top && play.present(h.id)) S.above += DT; }); if (near('up', C.lurkers.list.some((o) => o.mind.gape > 0.9))) S.rises++; if (C.top < 1e9) { S.flood += DT; if (P.animal.position.y > C.top) S.above += DT; } }
        // Sidneyia, the hunters in Sweden and the sea scorpions keep one meal at a time.
        const walkers = [...(play.scorpions ?? []).map((s) => ['megalograptus', s.mind, s.hunger ?? {}]), ...(play.hunters ?? []).filter((h) => h.body && h.mind).map((h) => ['sidneyia', h.mind, h.table?.hunger ?? {}]), ...(play.hunters ?? []).filter((h) => h.local && !Array.isArray(h.meal)).map((h) => [h.id, h.mind, h])];
        walkers.forEach(([id, mind, h], i) => { if (near('w' + i, mind.mood === 'notice' || mind.mood === 'chase')) tell('w' + i, !(h.after || h.other)); if (near('wm' + i, !!h.meal)) { const k = id + ' ' + (h.meal.id ?? h.meal.kind ?? (h.meal.bug ? 'flexicalymene' : h.meal.grazer?.kind) ?? '?'); S.caught[k] = (S.caught[k] ?? 0) + 1; } });
        const o = play.overhead; if (o) { if (near('o', o.mind.mood === 'notice')) tell('o', !o.after); if (near('om', !!o.meal)) S.caught[o.meal.id] = (S.caught[o.meal.id] ?? 0) + 1; }
      }
      return { ...S, T: Math.round(S.T), x: Math.round(P.animal.position.x), above: +S.above.toFixed(1), flood: Math.round(S.flood) };
    }); while (out.T < minutes * 60 && Date.now() - start < 60000);
    console.log(period, id, JSON.stringify(out, null, 1));
  } finally { await b.close(); srv.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
