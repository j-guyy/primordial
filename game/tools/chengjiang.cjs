// Plays a whole life in the sea off Chengjiang by itself, to check that it can be finished and is neither too easy nor too hard.
// Usage: node tools/chengjiang.cjs low|high haikouichthys|fuxianhuia|amplectobelua [careless|average] [stage]: careless never reacts to danger, average misses it about half of the time
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
(async () => {
  const [quality = 'low', id = 'haikouichthys', ...rest] = process.argv.slice(2), mode = rest.includes('careless') ? 'careless' : rest.includes('average') ? 'average' : '', from = Number(rest.find((x) => /^\d$/.test(x)) ?? 0), root = path.join(__dirname, '..', 'dist'), types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
  const srv = http.createServer((q, r) => fs.readFile(path.join(root, path.normalize(q.url.split('?')[0]).replace(/^\/$/, '/index.html')), (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': types[path.extname(q.url.split('?')[0]) || '.html'] || 'application/octet-stream' }); r.end(d); })); await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const b = await chromium.launch({ args: ['--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-vulkan=swiftshader', '--use-angle=swiftshader', '--use-webgpu-adapter=swiftshader', '--disable-vulkan-surface'] });
  try {
    const page = await b.newPage({ viewport: { width: 500, height: 300 } }); page.on('pageerror', (e) => console.log('pageerror', e.stack)); await page.goto(`http://127.0.0.1:${srv.address().port}/?manual&quality=${quality}&period=chengjiang`); await page.waitForSelector('body.ready, body.failed', { timeout: 120000 });
    await page.evaluate(([id, from]) => {
      const P = window.primordial; P.choose(id); const l = P.play.life; l.stage = from; l.length = l.now.length; P.play.begin(true); document.body.classList.add('playing'); P.controls.enabled = true; window.T = 0; window.down = new Set(); window.log = []; window.last = { stage: from, deaths: 0, wound: 0, low: 1 };
      window.keys = (want) => { for (const k of down) if (!want.includes(k)) { dispatchEvent(new KeyboardEvent('keyup', { code: k })); down.delete(k); } for (const k of want) if (!down.has(k)) { dispatchEvent(new KeyboardEvent('keydown', { code: k })); down.add(k); } };
    }, [id, from]);
    const start = Date.now(); let out;
    do out = await page.evaluate(([id, mode]) => {
      const P = window.primordial, C = P.community, F = C.flood, DT = 1 / 30;
      for (let n = 0; n < 300; n++) { if (T % 8 < DT) window.dozing = Math.random() < 0.5; const careless = mode === 'careless' || (mode === 'average' && !!window.dozing);
        const play = P.play, l = play.life, a = P.animal, p = a.position; if (!l.alive) { keys([]); if (document.body.classList.contains('card')) document.getElementById('again').click(); P.step(DT, 1); T += DT; continue; } if (l.adult && document.body.classList.contains('card')) return { done: true, T: Math.round(T), title: document.getElementById('cardtitle').textContent, eaten: l.eaten, floods: F.passed, low: +last.low.toFixed(2), log: log.splice(0) };
        const want = [], go = (x, z) => { P.controls.yaw = Math.atan2(x - p.x, z - p.z) + Math.PI; want.push('KeyW'); }, level = (y, give = 1.5) => { if (p.y < y - give) want.push('Space'); else if (p.y > y + give) want.push('KeyE'); }, floor = P.terrain.height(p.x, p.z), dist = (o) => Math.hypot(o.x - p.x, (o.y - p.y) || 0, o.z - p.z);
        const h = play.hunters.map((h) => h.mind).filter((m) => m.mood === 'dart' || m.mood === 'notice').sort((u, v) => v.level - u.level)[0], flood = F.phase === 'rain' || (F.phase === 'ceiling' && F.clock > 7), level01 = play.breath.level;
        const omni = C.lurkers.list.find((o) => { const m = C.lurkers.mouth(o); return Math.hypot(m.x - p.x, m.z - p.z) < o.length * 0.6; });
        window.lag = h && h.mood === 'dart' ? (window.lag ?? 0) + DT : 0; const aside = () => { const t = Math.atan2(h.x - p.x, h.z - p.z) + 1.7; go(p.x + Math.sin(t) * 9, p.z + Math.cos(t) * 9); if (lag > 0.12) want.push('ShiftLeft'); };
        if (!careless && omni && l.length < 40) { const m = C.lurkers.mouth(omni); go(2 * p.x - m.x, 2 * p.z - m.z); }
        else if (id === 'haikouichthys') {
          const c = play.food.list.filter((c) => c.left > 0).sort((u, v) => dist(u) - dist(v))[0];
          if (!careless && h) aside(); else if (!careless && flood && p.x < 230) { go(p.x + 50, p.z); level(floor + 4); } else if (!careless && level01 < 0.4) { go(p.x > 280 ? p.x - 50 : p.x + 50, p.z); } else if (p.x > 60 && F.phase === 'calm' && !careless) go(p.x - 50, p.z); else if (c) { go(c.x + Math.cos(T) * c.r * 0.4, c.z + Math.sin(T) * c.r * 0.4); level(play.food.height(c), 1); }
        } else if (id === 'fuxianhuia') {
          const R = play.brood && play.raider.mood !== 'roam';
          if (l.ready) want.push('KeyF'); else if (!careless && R) want.push('Space'); else if (!careless && (h || (flood && p.x < 150))) want.push('KeyE'); else { window.dir ??= 0; if (T % 9 < DT) dir += 1.2; if (play.barren > 0.8) dir += DT * 1.5; if (p.x > 0) dir = -1.57; if (p.x < -520) dir = 1.57; go(p.x + Math.sin(dir) * 20, p.z + Math.cos(dir) * 20); want.push('KeyE'); }
        } else {
          const t = play.nearest(), any = t ?? C.small.list.filter((t) => ['yunnanozoon', 'haikouichthys', 'isoxys', 'leanchoilia'].includes(t.id) && t.gone <= 0 && !(l.stage > 1 && t.x < -30)).sort((u, v) => dist(u) - dist(v))[0];
          if (l.ready) { if (T % 1 > 0.1) want.push('KeyF'); } else if (!careless && h) aside(); else if (any && !play.held.length) { const flat = Math.hypot(any.x - p.x, any.z - p.z); go(any.x, any.z); level(any.y + l.length * 0.06, l.length * 0.04); if (flat < 24 + l.length * 1.6 && a.stamina > 0.3 && !(flat < l.length * 0.5)) want.push('ShiftLeft'); if (flat < l.length * 1.1 && T % 0.4 < 0.2) want.push('KeyF'); } else go(p.x + Math.sin(a.yaw) * 9, p.z + Math.cos(a.yaw) * 9);
        }
        const wound = l.wound; keys(want); P.step(DT, 1); T += DT;
        if (l.stage !== last.stage) { log.push(`${T.toFixed(0)}s ${l.now.name}`); last.stage = l.stage; } if (l.deaths !== last.deaths) { log.push(`${T.toFixed(0)}s died: ${level01 <= 0.02 ? 'water' : l.energy <= 0.01 ? 'hunger' : 'caught'} at x ${p.x.toFixed(0)}`); last.deaths = l.deaths; } if (l.wound > wound) log.push(`${T.toFixed(0)}s wounded`); last.low = Math.min(last.low, id === 'amplectobelua' ? l.energy : play.breath.level);
      }
      const l = P.play.life; return { T: Math.round(T), stage: l.stage, eaten: l.eaten, food: l.food, x: Math.round(P.animal.position.x), escaped: P.play.hunters.map((h) => h.mind.escaped), low: +last.low.toFixed(2), floods: F.passed, young: P.play.brood?.young.map((y) => y.state + ' ' + y.food.toFixed(1)), log: log.splice(0) };
    }, [id, mode]); while (!out.done && Date.now() - start < 90000 && (out.log.forEach((x) => console.log(' ', x)), true));
    out.log.forEach((x) => console.log(' ', x)); delete out.log; console.log(id, JSON.stringify(out));
  } finally { await b.close(); srv.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
