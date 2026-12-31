// Plays Ampyx like a person new to it, who knows only what the screen says: late, badly aimed, and running from danger until told otherwise. Measures the empty stretches.
// Usage: node tools/ampyx.cjs <folder for pictures or -> [careful|clumsy|careless] [phone] [stage] [seconds of real time] [seed]
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
(async () => {
  const [out = '-', ...rest] = process.argv.slice(2), careless = rest.includes('careless'), clumsy = !rest.includes('careful'), phone = rest.includes('phone'), nums = rest.filter((x) => /^\d+$/.test(x)).map(Number), from = nums[0] ?? 0, max = (nums[1] ?? 120) * 1000, seed = nums[2] ?? 1, root = path.join(__dirname, '..', 'dist'), types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' }; if (out !== '-') fs.mkdirSync(out, { recursive: true });
  const srv = http.createServer((q, r) => fs.readFile(path.join(root, path.normalize(q.url.split('?')[0]).replace(/^\/$/, '/index.html')), (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': types[path.extname(q.url.split('?')[0]) || '.html'] || 'application/octet-stream' }); r.end(d); })); await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const b = await chromium.launch({ args: ['--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-vulkan=swiftshader', '--use-angle=swiftshader', '--use-webgpu-adapter=swiftshader', '--disable-vulkan-surface'] });
  try {
    const page = await b.newPage(phone ? { viewport: { width: 780, height: 390 }, hasTouch: true, isMobile: true } : { viewport: { width: 760, height: 460 } }); page.on('pageerror', (e) => console.log('pageerror', e.stack)); await page.goto(`http://127.0.0.1:${srv.address().port}/?mode=${process.env.MODE || 'medium'}&manual&quality=low&period=fezouata`); await page.waitForSelector('body.ready, body.failed', { timeout: 120000 });
    await page.evaluate(([from, seed, clumsy, careless]) => {
      let q = seed * 7919; Math.random = () => ((q = (q * 16807) % 2147483647) - 1) / 2147483646;
      const P = window.primordial; P.choose('ampyx'); const l = P.play.life; l.stage = from; l.length = l.now.length; P.play.begin(true); document.body.classList.add('playing'); P.controls.enabled = true;
      const W = window.W = { T: 0, down: new Set(), log: [], stage: from, quest: 0, told: {}, tips: [], since: 0, gaps: [], off: 0, turn: 0, scare: 0, stop: 0, n: {}, last: '', shot: null, face: 0 };
      W.keys = (want) => { for (const k of W.down) if (!want.includes(k)) { dispatchEvent(new KeyboardEvent('keyup', { code: k })); W.down.delete(k); } for (const k of want) if (!W.down.has(k)) { dispatchEvent(new KeyboardEvent('keydown', { code: k })); W.down.add(k); } };
      W.hook = () => { const s = P.play.sim; if (s.hooked) return; s.hooked = true; const was = s.onTell; s.onTell = (w) => { W.told[w] = (W.told[w] ?? 0) + 1; if (['chased', 'rake', 'joined', 'lead', 'foul', 'caught', 'raked', 'stray', 'broke', 'finished'].includes(w) && W.told[w] < 3) W.shot = w + W.told[w]; if (w !== 'finished') W.log.push(`${W.T.toFixed(0)}s [${w}]`); was(w); }; };
      W.step = () => {
        const D = 1 / 30, play = P.play, l = play.life, s = play.sim, m = s.me, p = P.animal.position; W.hook(); const card = document.body.classList.contains('card') ? document.getElementById('cardtitle').textContent : '';
        if (!l.alive) { W.keys([]); if (card) { W.log.push(`${W.T.toFixed(0)}s CARD ${card}`); document.getElementById('again').click(); } P.step(D, 1); W.T += D; return; }
        if (card && play.quest === 2) return true;
        const want = [], far = (o) => Math.hypot(o.x - m.x, o.z - m.z), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), steer = (way, f = 1) => { const t = way + W.off + Math.PI; P.controls.yaw += wrap(t - P.controls.yaw) * (clumsy ? 0.06 : 0.12); if (f) want.push('KeyW'); };
        if ((W.turn -= D) <= 0) { W.turn = 0.8; W.off = clumsy ? (Math.random() - 0.5) * 0.9 : 0; }
        const food = play.forage(), text = document.getElementById('tip').textContent, K = s.rake, threat = /Stop dead|Stay still|do not move|sideways/.test(text), low = s.stale > 0.25;
        W.scare = threat || low ? W.scare + D : 0; const knows = !careless && W.scare > (clumsy ? 1.1 : 0.25), count = (k, v = D) => (W.n[k] = (W.n[k] ?? 0) + v);
        if (knows && /sideways/.test(text) && K) { const side = (m.x - K.x) * Math.cos(K.yaw) - (m.z - K.z) * Math.sin(K.yaw) >= 0 ? 1 : -1; steer(Math.atan2(Math.cos(K.yaw) * side, -Math.sin(K.yaw) * side)); if (!clumsy) want.push('ShiftLeft'); }
        else if (knows && threat) want.push('Space');
        else if (knows && low) { const g = s.bad(m).sort((u, v) => far(u) - far(v))[0]; steer(Math.atan2(m.x - g.x, m.z - g.z)); }
        else if (play.quest === 1 && play.aim) steer(play.aim.way);
        else if (s.joined > 0) { count('ledS'); const c = [...s.crumbs].filter((c) => (c.x - m.x) * Math.sin(m.yaw) + (c.z - m.z) * Math.cos(m.yaw) > -0.5).sort((u, v) => far(u) - far(v))[0], a = s.line[s.joined - 1]; W.seen = c ? (W.seen ?? 0) + D : 0; if (c && W.seen > (clumsy ? 0.5 : 0.1) && far(c) < 6 && !(clumsy && Math.floor(W.T / 7) % 3 === 0)) { const side = (c.x - a.x) * Math.cos(a.yaw) - (c.z - a.z) * Math.sin(a.yaw), way = a.yaw + Math.sign(side) * 1.45; P.controls.yaw = m.yaw + Math.PI; if (wrap(way - m.yaw) * -1 > 0) want.push('KeyD'); else want.push('KeyA'); } }
        else if (l.stage === 1 && s.line.length && s.joined < 0 && far(s.line[s.line.length - 1]) < 90 && W.T % 60 < 40) { const t = s.line[s.line.length - 1]; steer(Math.atan2(t.x - Math.sin(t.yaw) * 2 - m.x, t.z - Math.cos(t.yaw) * 2 - m.z)); if (far(t) > 6) want.push('ShiftLeft'); }
        else if (l.stage === 2 && s.strays.length && s.line.length < 12 && W.T % 40 < 22) { const t = [...s.strays].sort((u, v) => far(u) - far(v))[0]; steer(Math.atan2(t.x - m.x, t.z - m.z)); }
        else if (s.crumbs.length && s.joined <= 0 && far(s.crumbs[0]) < 14 && !s.eating && s.crumbs.some((c) => Math.abs(wrap(Math.atan2(c.x - m.x, c.z - m.z) - m.yaw)) < 0.7)) { const c = s.crumbs.filter((c) => Math.abs(wrap(Math.atan2(c.x - m.x, c.z - m.z) - m.yaw)) < 0.7).sort((u, v) => far(u) - far(v))[0]; steer(Math.atan2(c.x - m.x, c.z - m.z)); }
        else if (food) { const on = Math.hypot(food.x - p.x, food.z - p.z) < play.k * (clumsy ? 2.5 : 1.5); steer(Math.atan2(food.x - p.x, food.z - p.z), on ? 0 : 1); }
        const eat = s.food, wound = l.wound; W.keys(want); P.step(D, 1); W.T += D; count(s.joined > 0 ? 'inLine' : s.joined === 0 ? 'leading' : 'alone');
        // An empty stretch: nothing eaten, nobody touched, no danger, nothing joined.
        const busy = s.food > eat || s.joined > 0 || threat || low || l.adult && play.quest === 1; if (busy) { if (W.since > 8) W.gaps.push([l.stage, Math.round(W.since)]); W.since = 0; } else { W.since += D; count('empty' + l.stage); } count('time' + l.stage);
        if (l.wound > wound) W.log.push(`${W.T.toFixed(0)}s WOUNDED, warned ${W.scare.toFixed(1)} s`);
        if (l.stage !== W.stage) { W.log.push(`${W.T.toFixed(0)}s --- ${l.now.name}`); W.stage = l.stage; W.shot = 'stage' + l.stage; } if (play.quest !== W.quest) { W.log.push(`${W.T.toFixed(0)}s quest ${play.quest}`); W.quest = play.quest; }
        const line = document.getElementById('tip').textContent; if (line !== W.last) { W.last = line; if (line) W.log.push(`${W.T.toFixed(1)}s  "${line.slice(0, 170)}"`); }
        return false;
      };
    }, [from, seed, clumsy, careless]);
    const start = Date.now(); let end = false, next = 0, i = 0;
    const snap = async (name) => { if (out === '-') return; await page.evaluate(() => window.primordial.view.render()); await page.waitForTimeout(200); await page.screenshot({ path: path.join(out, `${String(i++).padStart(2, '0')}-${name}.png`) }); };
    while (!end && Date.now() - start < max) {
      const r = await page.evaluate(() => { const until = Date.now() + 1500; let done = false; while (!done && Date.now() < until && !W.shot) done = W.step(); if (W.shot && !done) for (let k = 0; k < 40; k++) done ||= W.step(); const shot = W.shot; W.shot = null; return { done, shot, T: W.T, log: W.log.splice(0) }; });
      r.log.forEach((x) => console.log(' ', x)); end = r.done; if (r.shot) await snap(r.shot + '-' + Math.round(r.T)); else if (r.T > next) { next = r.T + 45; await snap('t' + Math.round(r.T)); }
    }
    console.log(JSON.stringify(await page.evaluate(([c, ph]) => { const l = window.primordial.play.life; return { player: c ? 'clumsy' : 'careful', phone: ph, done: window.primordial.play.quest === 2, T: Math.round(W.T), stage: l.stage, food: l.food, deaths: l.deaths, told: W.told, spent: Object.fromEntries(Object.entries(W.n).map(([k, v]) => [k, Math.round(v)])), gaps: W.gaps.map((g) => g.join(':')).join(' ') }; }, [clumsy, phone])));
  } finally { await b.close(); srv.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
