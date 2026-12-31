// Plays a whole life as Proscorpius on the mudflat at Passage Gulf by itself, to check that it can be finished and is neither too easy nor too hard.
// Usage: node tools/proscorpius.cjs [careless|clumsy|lazy] [calm] [stage] [seconds of real time]. A lazy player only holds keys and never steers.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
(async () => {
  const rest = process.argv.slice(2), mode = rest.find((x) => /^(careless|clumsy|lazy)$/.test(x)) ?? '', from = Number(rest.find((x) => /^\d$/.test(x)) ?? 0), max = Number(rest.find((x) => /^\d\d+$/.test(x)) ?? 50) * 1000, root = path.join(__dirname, '..', 'dist'), types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
  const srv = http.createServer((q, r) => fs.readFile(path.join(root, path.normalize(q.url.split('?')[0]).replace(/^\/$/, '/index.html')), (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': types[path.extname(q.url.split('?')[0]) || '.html'] || 'application/octet-stream' }); r.end(d); })); await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  try {
    const page = await b.newPage({ viewport: { width: 500, height: 300 } }); page.on('pageerror', (e) => console.log('pageerror', e.stack)); page.on('console', (m) => m.type() === 'error' && console.log('error', m.text().slice(0, 300))); await page.goto(`http://127.0.0.1:${srv.address().port}/?mode=${process.env.MODE || 'medium'}&straight&manual&webgl&quality=low&period=bertie&as=proscorpius`); await page.waitForSelector('body.ready, body.failed', { timeout: 120000 });
    await page.evaluate(([from, calm]) => {
      const P = window.primordial, l = P.play.life; P.play.sea.calm = calm; l.stage = from; l.length = l.now.length; P.play.begin(true); document.body.classList.add('playing'); P.controls.enabled = true; Object.assign(window, { T: 0, down: new Set(), log: [], was: '', near: { hunted: 0, bites: 0, bolts: 0, wrong: 0 }, stuck: { t: 0, x: 0, z: 0, off: 0 }, queue: [], quietest: 0, soaking: false, lull: 0, tap: 0, seenAt: [] });
      window.keys = (want) => { for (const k of down) if (!want.includes(k)) { dispatchEvent(new KeyboardEvent('keyup', { code: k })); down.delete(k); } for (const k of want) if (!down.has(k)) { dispatchEvent(new KeyboardEvent('keydown', { code: k })); down.add(k); } };
    }, [from, rest.includes('calm')]);
    const start = Date.now(); let out;
    do out = await page.evaluate(([mode]) => { const careless = mode === 'careless', clumsy = mode === 'clumsy', lazy = mode === 'lazy';
      const P = window.primordial, C = P.community, DT = 1 / 30, until = Date.now() + 1500, far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
      while (Date.now() < until) {
        const play = P.play, l = play.life, a = P.animal, p = a.position, card = document.body.classList.contains('card') ? document.getElementById('cardtitle').textContent : '', L = l.length;
        const now = `${l.stage} ${l.food}${l.ready ? ' ready' : ''}`; if (now !== was) { log.push(`${T.toFixed(0)}s ${now}${l.wound ? ' wounded' : ''}`); was = now; }
        if (!l.alive) { keys([]); if (card) { log.push(`${T.toFixed(0)}s card: ${card}`); document.getElementById('again').click(); } P.step(DT, 1); T += DT; continue; }
        if (card) return { done: true, T: Math.round(T), title: card, eaten: l.eaten, deaths: l.deaths, near, log: log.splice(0) };
        let want = []; const face = (x, z) => { P.controls.yaw = Math.atan2(x - p.x, z - p.z) + Math.PI + stuck.off + (clumsy ? 0.35 * Math.sin(T * 1.7) : 0); }, go = (x, z) => { face(x, z); want.push('KeyW'); }, by = (list) => list.reduce((u, v) => (!u || far(v, p) < far(u, p) ? v : u), null), ahead = (o) => Math.abs(Math.atan2(Math.sin(Math.atan2(o.x - p.x, o.z - p.z) - a.yaw), Math.cos(Math.atan2(o.x - p.x, o.z - p.z) - a.yaw)));
        const dry = play.depthHere < 0.1, M = play.moist.wet, bank = play.bank, water = play.pool(), foe = play.lurks.find((o) => ['hunt', 'rear', 'lunge'].includes(o.mood)); if (foe && !window.chased) near.hunted++; window.chased = !!foe; if (l.wound > 0.97 && !window.hurt) { near.bites++; window.hurt = true; } if (!l.wound) window.hurt = false;
        stuck.t += DT; if (stuck.t > 1.5) { const still = far(p, stuck) < 0.3 * L; stuck.off = still && down.has('KeyW') ? (Math.random() < 0.5 ? 1.3 : -1.3) : 0; Object.assign(stuck, { t: 0, x: p.x, z: p.z }); } tap -= DT; const strike = () => { if (tap < 0) { want.push('KeyF'); if (tap < -0.12) tap = clumsy ? 1.1 : 0.5; } };
        if (lazy) { want = ['KeyW', 'ShiftLeft']; if (T % 0.6 < 0.3) want.push('KeyF'); }
        else if (l.ready) { if (play.depthHere > 0.35) want.push('KeyF'); else if (water) go(water.x, water.z); }
        else if (play.trek) { const T_ = play.trek, c = T_.under(p), s = play.shade; if (window.soaking && (!c || c.damp <= 0.02 || M > 0.96)) window.soaking = false; if (soaking) want.push('KeyE'); else if (!careless && M < 0.62 && s) { if (c === s) { soaking = true; } else { const e = { x: Math.sin(s.yaw), z: Math.cos(s.yaw) }, q = (p.x - s.x) * e.x + (p.z - s.z) * e.z, w = Math.abs((p.x - s.x) * e.z - (p.z - s.z) * e.x); if (w > s.r * 0.6 && far(s, p) < s.r * 3) { const k = Math.sign(q || 1) * s.r * 1.9; go(s.x + e.x * k, s.z + e.z * k); } else go(s.x, s.z); } } else go(246, 798); }
        else if (foe && !careless && bank) { if (!dry) { go(bank.x, bank.z); want.push('ShiftLeft'); } }
        else if (play.feast) { /* eats */ }
        else if (play.held) { if (play.depthHere > -0.25 && bank) go(bank.x, bank.z); }
        else if (M < (careless ? 0.12 : 0.4) && water) go(water.x, water.z);
        else if (l.stage === 2) { const b = by(play.shoal.list.filter((o) => o.gone <= 0 && !(o.pool === 6))); if (b) { const d = play.shoal.near(p, 30) === b ? 0 : 1, close = play.shoal.near(p, L * 1.05) === b; if (!careless && (b.mood === 'trembles' || b.mood === 'lashes') && far(b, p) < b.length * 0.62 + L * 0.5 + 2) go(2 * p.x - b.x, 2 * p.z - b.z); else if (close && ahead(b) < 1.2) strike(); else if (b.mood !== 'lashes' || careless || far(b, p) > 14) go(b.x, b.z); void d; } }
        else { const o = by(play.pods.list.filter((o) => o.gone <= 0 && !o.held && play.depth(o.x, o.z) > 0.2)); if (o) { if (far(o, p) < L * 1.15 + 0.4 && ahead(o) < 0.9) strike(); else go(o.x, o.z); } else if (water) go(water.x, water.z); }
        if (l.eaten + l.stage * 100 !== window.count || foe) { window.count = l.eaten + l.stage * 100; lull = 0; } else if ((lull += DT) > quietest) quietest = lull;
        if (clumsy) { queue.push(want); want = queue.length > 8 ? queue.shift() : []; } keys(want); P.step(DT, 1); T += DT;
      }
      const l = P.play.life; return { done: false, T: Math.round(T), stage: [l.stage, l.food, P.animal.position.toArray().map(Math.round), +P.play.moist.wet.toFixed(2), +P.play.depthHere.toFixed(1), l.deaths, JSON.stringify(near)], log: log.splice(0) };
    }, [mode]), out.log.length && console.log(out.log.join('\n')); while (!out.done && Date.now() - start < max);
    console.log(JSON.stringify(out), 'longest lull', await page.evaluate(() => Math.round(quietest)), 's');
  } finally { await b.close(); srv.close(); }
})();
