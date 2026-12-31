// Plays a whole life in the sea over Sweden by itself, to check that it can be finished and is neither too easy nor too hard.
// Usage: node tools/orsten.cjs low|high henningsmoenicaris|rehbachiella|agnostus [careless|average] [stage]: careless never reacts to danger, average misses it about half of the time
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
(async () => {
  const [quality = 'low', id = 'rehbachiella', ...rest] = process.argv.slice(2), mode = rest.includes('careless') ? 'careless' : rest.includes('average') ? 'average' : '', from = Number(rest.find((x) => /^\d$/.test(x)) ?? 0), root = path.join(__dirname, '..', 'dist'), types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
  const srv = http.createServer((q, r) => fs.readFile(path.join(root, path.normalize(q.url.split('?')[0]).replace(/^\/$/, '/index.html')), (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': types[path.extname(q.url.split('?')[0]) || '.html'] || 'application/octet-stream' }); r.end(d); })); await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const b = await chromium.launch({ args: ['--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-vulkan=swiftshader', '--use-angle=swiftshader', '--use-webgpu-adapter=swiftshader', '--disable-vulkan-surface'] });
  try {
    const page = await b.newPage({ viewport: { width: 500, height: 300 } }); page.on('pageerror', (e) => console.log('pageerror', e.stack)); await page.goto(`http://127.0.0.1:${srv.address().port}/?manual&quality=${quality}&period=orsten`); await page.waitForSelector('body.ready, body.failed', { timeout: 120000 });
    await page.evaluate(([id, from]) => {
      const P = window.primordial; P.choose(id); const l = P.play.life; l.stage = from; l.length = l.now.length; P.play.begin(true); document.body.classList.add('playing'); P.controls.enabled = true; window.T = 0; window.down = new Set(); window.log = []; window.got = {}; { const D = P.community.small, take = D.take.bind(D); D.take = (t) => { got[P.play.life.stage + t.id] = (got[P.play.life.stage + t.id] ?? 0) + 1; take(t); }; } window.last = { stage: from, deaths: 0, wound: 0, low: 1 };
      window.keys = (want) => { for (const k of down) if (!want.includes(k)) { dispatchEvent(new KeyboardEvent('keyup', { code: k })); down.delete(k); } for (const k of want) if (!down.has(k)) { dispatchEvent(new KeyboardEvent('keydown', { code: k })); down.add(k); } };
    }, [id, from]);
    const start = Date.now(); let out;
    do out = await page.evaluate(([id, mode]) => {
      const P = window.primordial, C = P.community, S = C.storm, DT = 1 / 30;
      for (let n = 0; n < 300; n++) { if (T % 8 < DT) window.dozing = Math.random() < 0.5; const careless = mode === 'careless' || (mode === 'average' && !!window.dozing);
        const play = P.play, l = play.life, a = P.animal, p = a.position; if (!l.alive) { if (document.body.classList.contains('card')) { document.getElementById('again').click(); } P.step(DT, 1); T += DT; continue; } if (l.adult && document.body.classList.contains('card')) break;
        const want = [], go = (x, z) => { P.controls.yaw = Math.atan2(x - p.x, z - p.z) + Math.PI; want.push('KeyW'); }, level = (y, give = 3) => { if (p.y < y - give) want.push('Space'); else if (p.y > y + give) want.push('KeyE'); }, floor = P.terrain.height(p.x, p.z), near = (list) => list.filter((c) => c.left > 0).sort((u, v) => Math.hypot(u.x - p.x, u.z - p.z) - Math.hypot(v.x - p.x, v.z - p.z))[0];
        const hunter = play.hunters.map((h) => h.mind).filter((m) => m.mood === 'dart' || m.mood === 'notice').sort((u, v) => v.level - u.level)[0], storm = S.phase === 'warning' || S.phase === 'surge';
        if (!careless && hunter && id === 'agnostus') want.push('KeyF');
        else if (!careless && hunter) { const t = Math.atan2(hunter.x - p.x, hunter.z - p.z) + 1.7; go(p.x + Math.sin(t) * 9, p.z + Math.cos(t) * 9); window.lag = hunter.mood === 'dart' ? (window.lag ?? 0) + DT : 0; if (lag > 0.2) want.push('ShiftLeft'); }
        else if (!careless && play.air.level < 0.4 && play.air.falling) { level(floor + 60); const o = near(C.stale.pools); if (o) go(2 * p.x - o.x, 2 * p.z - o.z); }
        else if (!careless && storm && id !== 'agnostus') level(floor + 75);
        else if (!careless && S.phase === 'surge') want.push('KeyF');
        else if (id === 'rehbachiella') { const F = play.sieves ? play.low : l.stage === 2 ? play.bright : play.high, c = near(l.stage === 4 ? F.list.filter((c) => play.moved.has(c)) : F.list) ?? near(F.list); if (play.eating > 0) got['s' + l.stage] = +((got['s' + l.stage] ?? 0) + DT).toFixed(3); if (c) { const inside = F.inside(p) === c; if (!inside || !play.sieves) { if (inside) go(c.x + Math.cos(T * 1.3) * c.r * 0.6, c.z + Math.sin(T * 1.3) * c.r * 0.6); else go(c.x, c.z); } level(F.height(c), 2); } }
        else if (id === 'agnostus') { const F = l.stage === 2 ? play.lofty : l.stage === 3 && near(play.dark.list) && (play.air.level > 0.75 || play.eating > 0) ? play.dark : play.food, c = l.stage === 1 && play.trail && play.food.list[0].left > 0 ? play.food.list[0] : near(F.list); if (play.eating > 0) { const k = `${l.stage}${play.dark.inside(play.mouth) ? 'dark' : play.lofty.inside(play.mouth) ? 'high' : play.trail && play.food.inside(play.mouth) === play.food.list[0] ? 'trail' : 'fluff'}`; got[k] = (got[k] ?? 0) + 1; } if (c) go(c.x + Math.cos(T * 0.8) * c.r * 0.5, c.z + Math.sin(T * 0.8) * c.r * 0.5); if (c && l.stage === 2) { if (Math.hypot(c.x - p.x, c.z - p.z) < 60) level(F.height(c), 4); } else if (a.altitude > 5 + l.length * 0.17) want.push('KeyE'); }
        else { const t = C.small.list.filter((t) => t.gone <= 0 && t.y > -900 && (t.length < l.length * 0.7 || (l.stage === 2 && play.fits(t) && t.act < 0.3))).sort((u, v) => Math.hypot(u.x - p.x, u.y - p.y, u.z - p.z) - Math.hypot(v.x - p.x, v.y - p.y, v.z - p.z))[0]; if (play.inReach) want.push('KeyF'); else if (t && play.grab <= 0) { const d = Math.hypot(t.x - p.x, t.z - p.z); if (d > play.reach * 0.7) go(t.x, t.z); level(Math.max(floor + 25, t.y), 8); } }
        keys(want); P.step(DT, 1); T += DT;
        if (l.stage !== last.stage) { log.push(`${T.toFixed(0)}s ${l.now.name}`); last.stage = l.stage; } if (l.deaths !== last.deaths) { log.push(`${T.toFixed(0)}s died: ${play.air.level <= 0 ? 'no oxygen' : 'caught'}`); last.deaths = l.deaths; } if (l.wound > last.wound) log.push(`${T.toFixed(0)}s wounded`); last.wound = l.wound; last.low = Math.min(last.low, play.air.level);
      }
      return { T: Math.round(T), stage: P.play.life.stage, adult: P.play.life.adult, eaten: P.play.life.eaten, food: P.play.life.food, escaped: P.play.hunters.map((h) => h.mind.escaped), air: +last.low.toFixed(2), storms: S.passed, got, log: log.splice(0) };
    }, [id, mode]); while (!out.adult && Date.now() - start < 60000 && (out.log.forEach((x) => console.log(' ', x)), true));
    out.log.forEach((x) => console.log(' ', x)); delete out.log; console.log(id, JSON.stringify(out));
  } finally { await b.close(); srv.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
