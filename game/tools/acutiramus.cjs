// Plays a whole life as Acutiramus in the lagoon at Passage Gulf by itself, to check that it can be finished and is neither too easy nor too hard.
// Usage: node tools/acutiramus.cjs [careless|clumsy|lazy] [calm] [stage] [seconds of real time]. A lazy player only holds keys and never steers.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
(async () => {
  const rest = process.argv.slice(2), mode = rest.find((x) => /^(careless|clumsy|lazy)$/.test(x)) ?? '', from = Number(rest.find((x) => /^\d$/.test(x)) ?? 0), max = Number(rest.find((x) => /^\d\d+$/.test(x)) ?? 50) * 1000, root = path.join(__dirname, '..', 'dist'), types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
  const srv = http.createServer((q, r) => fs.readFile(path.join(root, path.normalize(q.url.split('?')[0]).replace(/^\/$/, '/index.html')), (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': types[path.extname(q.url.split('?')[0]) || '.html'] || 'application/octet-stream' }); r.end(d); })); await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  try {
    const page = await b.newPage({ viewport: { width: 500, height: 300 } }); page.on('pageerror', (e) => console.log('pageerror', e.stack)); page.on('console', (m) => m.type() === 'error' && console.log('error', m.text().slice(0, 300))); await page.goto(`http://127.0.0.1:${srv.address().port}/?mode=${process.env.MODE || 'medium'}&straight&manual&webgl&quality=low&period=bertie&as=acutiramus`); await page.waitForSelector('body.ready, body.failed', { timeout: 120000 });
    await page.evaluate(([from, calm]) => {
      const P = window.primordial, l = P.play.life; P.play.sea.calm = calm; l.stage = from; l.length = l.now.length; P.play.begin(true); document.body.classList.add('playing'); P.controls.enabled = true; Object.assign(window, { T: 0, down: new Set(), log: [], was: '', near: { hunted: 0, bites: 0, bolts: 0, wrong: 0 }, stuck: { t: 0, x: 0, z: 0, off: 0 }, queue: [], quietest: 0, lull: 0, tap: 0, seenAt: [] });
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
        const h = C.giant.onMe && C.giant.raider.after ? C.giant.raider : null; if (h && !window.chased) near.hunted++; window.chased = !!h; if (l.wound > 0.97 && !window.hurt) { near.bites++; window.hurt = true; } if (!l.wound) window.hurt = false;
        stuck.t += DT; if (stuck.t > 1.2) { const still = far(p, stuck) < 0.1 * L; stuck.off = still && down.has('KeyW') ? (Math.random() < 0.5 ? 1.3 : -1.3) : 0; Object.assign(stuck, { t: 0, x: p.x, z: p.z }); } tap -= DT; const strike = () => { if (tap < 0) { want.push('KeyF'); if (tap < -0.12) tap = 0.4; } };
        if (lazy) { want = ['KeyW', 'ShiftLeft']; if (T % 0.6 < 0.3) want.push('KeyF'); }
        else if (h && !careless && h.mood === 'rear') { P.controls.yaw = Math.atan2(p.x - h.x, p.z - h.z) + Math.PI / 2 + Math.PI; want.push('KeyW', 'ShiftLeft'); }
        else if (h && !careless && far(h, p) < 260) { const m = by(C.lagoon.mounds.filter((o) => o.h > L * 0.25)); if (m && far(m, p) - m.r < 110) { const w = Math.atan2(m.x - h.x, m.z - h.z), t = { x: m.x + Math.sin(w) * (m.r + L * 0.5), z: m.z + Math.cos(w) * (m.r + L * 0.5) }; if (far(t, p) > L * 0.4) go(t.x, t.z); } else { go(2 * p.x - h.x, 2 * p.z - h.z); want.push('ShiftLeft'); } }
        else if (l.ready) { if (C.ground, !play.home) { go(Math.max(-120, Math.min(120, p.x)), -300); want.push('ShiftLeft'); } else want.push('KeyF'); }
        else if (play.meal) { if (l.stage === 3) go(p.x + 20, p.z + 20); }
        else if (l.stage === 0) { const g = by(play.grazers.list.filter((o) => o.gone <= 0)), G = g && play.grazers.groups[g.group]; if (g) { if (far(g, p) < L * 1.55) { if (ahead(g) < 0.35) strike(); else go(g.x, g.z); } else if (careless || G.mood === 'feed' || G.mood === 'flee' || far(g, p) > 135) go(g.x, g.z); } }
        else if (l.stage === 1 || (l.stage === 3 && play.ebb.phase !== 'high')) { const f = by(play.pale.filter((o) => o.soft > 0.3)); if (l.stage === 3 && !careless && play.deep < 36) go(p.x, -300), want.push('ShiftLeft'); else if (f) { const d = far(f, p); if (d < L * 1.3) { if (ahead(f) < 0.4) strike(); else go(f.x, f.z); } else { go(f.x, f.z); if (careless || (d > 130 && play.moulters.nerves < 0.5)) want.push('ShiftLeft'); } } else if (far(play.crowd, p) > 160) go(play.crowd.x, play.crowd.z); }
        else if (l.stage === 3) { go(-120, 330); if (p.z < 120) want.push('ShiftLeft'); }
        else if (l.stage === 2) { const H = play.hideout; if (!H.list.length) { const f = play.field; if (far(f, p) > 150) go(f.x, f.z); } else if (careless || H.settled) { const y = H.list.find((o) => !o.gone); if (H !== window.H_ || window.R_ !== H.round + '/' + play.wrong) { window.R_ = H.round + '/' + play.wrong; window.pick = (careless ? Math.random() < 0.7 : clumsy ? Math.random() < 0.35 : false) ? H.field[Math.floor(Math.random() * H.field.length)] : null; } const t = pick ?? y.at; if (play.within === t && !play.lifting) strike(); else if (!play.lifting) go(t.x, t.z); } }
        if (l.eaten + l.stage * 100 !== window.count || h) { window.count = l.eaten + l.stage * 100; lull = 0; } else if ((lull += DT) > quietest) quietest = lull;
        if (clumsy) { queue.push(want); want = queue.length > 8 ? queue.shift() : []; } keys(want); P.step(DT, 1); T += DT;
      }
      const l = P.play.life; return { done: false, T: Math.round(T), stage: [l.stage, l.food, P.animal.position.toArray().map(Math.round), P.play.ebb.phase, +P.play.ebb.low.toFixed(2), P.play.hideout.left, P.play.pale.length, l.deaths, JSON.stringify(near)], log: log.splice(0) };
    }, [mode]), out.log.length && console.log(out.log.join('\n')); while (!out.done && Date.now() - start < max);
    console.log(JSON.stringify(out), 'longest lull', await page.evaluate(() => Math.round(quietest)), 's');
  } finally { await b.close(); srv.close(); }
})();
