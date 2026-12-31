// Plays a whole life in the lagoon at Passage Gulf by itself, to check that it can be finished and is neither too easy nor too hard.
// Usage: node tools/bertie.cjs [careless|clumsy|lazy] [calm] [stage] [seconds of real time]. A lazy player only holds keys and never steers.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
(async () => {
  const rest = process.argv.slice(2), mode = rest.find((x) => /^(careless|clumsy|lazy)$/.test(x)) ?? '', from = Number(rest.find((x) => /^\d$/.test(x)) ?? 0), max = Number(rest.find((x) => /^\d\d+$/.test(x)) ?? 50) * 1000, root = path.join(__dirname, '..', 'dist'), types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
  const srv = http.createServer((q, r) => fs.readFile(path.join(root, path.normalize(q.url.split('?')[0]).replace(/^\/$/, '/index.html')), (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': types[path.extname(q.url.split('?')[0]) || '.html'] || 'application/octet-stream' }); r.end(d); })); await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  try {
    const page = await b.newPage({ viewport: { width: 500, height: 300 } }); page.on('pageerror', (e) => console.log('pageerror', e.stack)); page.on('console', (m) => m.type() === 'error' && console.log('error', m.text().slice(0, 300))); await page.goto(`http://127.0.0.1:${srv.address().port}/?mode=${process.env.MODE || 'medium'}&straight&manual&webgl&quality=low&period=bertie`); await page.waitForSelector('body.ready, body.failed', { timeout: 120000 });
    await page.evaluate(([from, calm]) => {
      const P = window.primordial, l = P.play.life; P.play.sea.calm = calm; l.stage = from; l.length = l.now.length; P.play.begin(true); document.body.classList.add('playing'); P.controls.enabled = true; Object.assign(window, { T: 0, down: new Set(), log: [], last: -1, was: '', near: { hunted: 0, bites: 0, hidden: 0 }, stuck: { t: 0, x: 0, z: 0, off: 0 }, queue: [], quietest: 0, lull: 0 });
      window.keys = (want) => { for (const k of down) if (!want.includes(k)) { dispatchEvent(new KeyboardEvent('keyup', { code: k })); down.delete(k); } for (const k of want) if (!down.has(k)) { dispatchEvent(new KeyboardEvent('keydown', { code: k })); down.add(k); } };
    }, [from, rest.includes('calm')]);
    const start = Date.now(); let out;
    do out = await page.evaluate(([mode]) => { const careless = mode === 'careless', clumsy = mode === 'clumsy', lazy = mode === 'lazy';
      const P = window.primordial, C = P.community, DT = 1 / 30, until = Date.now() + 1500, far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
      while (Date.now() < until) {
        const play = P.play, l = play.life, a = P.animal, p = a.position, card = document.body.classList.contains('card') ? document.getElementById('cardtitle').textContent : '', D = C.day.hour;
        const now = `${l.stage}${l.ready ? ' ready' : ''}${play.night ? ' night' : ''}`; if (now !== was) { log.push(`${T.toFixed(0)}s ${now}${l.wound ? ' wounded' : ''}`); was = now; }
        if (!l.alive) { keys([]); if (card) { log.push(`${T.toFixed(0)}s card: ${card}`); document.getElementById('again').click(); } P.step(DT, 1); T += DT; continue; }
        if (card) return { done: true, T: Math.round(T), title: card, eaten: l.eaten, deaths: l.deaths, near, log: log.splice(0) };
        let want = [], L = l.length; const go = (x, z) => { P.controls.yaw = Math.atan2(x - p.x, z - p.z) + Math.PI + stuck.off + (clumsy ? 0.5 * Math.sin(T * 1.7) : 0); want.push('KeyW'); }, h = C.hunters.find((o) => o.onMe && o.raider.after), n = play.nook, by = (list) => list.reduce((u, v) => (!u || far(v, p) < far(u, p) ? v : u), null), roof = (skip) => by(C.husks.filter((o) => o.length >= L * 1.1 && o !== skip));
        if (h && !window.chased) near.hunted++; window.chased = !!h; near.hidden += play.hidden ? DT : 0; if (l.wound > 0.97 && !window.hurt) { near.bites++; window.hurt = true; } if (!l.wound) window.hurt = false;
        stuck.t += DT; if (stuck.t > 1) { const still = far(p, stuck) < 0.4 * L; stuck.off = still && down.has('KeyW') ? (Math.random() < 0.5 ? 1.3 : -1.3) : 0; Object.assign(stuck, { t: 0, x: p.x, z: p.z }); }
        if (lazy) want = ['KeyW', 'ShiftLeft', 'KeyF'];
        else if (h && !careless && h.raider.mood === 'rear' && !n) { P.controls.yaw = Math.atan2(p.x - h.raider.x, p.z - h.raider.z) + Math.PI / 2 + Math.PI; want.push('KeyW', 'ShiftLeft'); }
        else if (h && !careless && !(play.night && l.stage === 3)) { const r = roof(), m = by(C.lagoon.mounds); if (n && n.kind !== 'flat') { /* lies still */ } else if (r && far(r, p) < 90) { go(r.x, r.z); want.push('ShiftLeft'); if (far(r, p) < 5 + L * 1.2) want.push('KeyE'); } else if (m && far(m, p) - m.r < 70) { const w = Math.atan2(m.x - h.raider.x, m.z - h.raider.z); go(m.x + Math.sin(w) * (m.r + 6), m.z + Math.cos(w) * (m.r + 6)); } else { go(2 * p.x - h.raider.x, 2 * p.z - h.raider.z); want.push('ShiftLeft'); } }
        else if (play.night) {
          const g = C.giant.raider; if (careless) { if (Math.sin(T) > 0) go(p.x + 50 * Math.sin(T * 0.4), p.z + 50 * Math.cos(T * 0.4)); }
          else if (l.stage === 3) { const m = play.mounds(600); if (m) { const w = Math.atan2(m.x - g.x, m.z - g.z), t = { x: m.x + Math.sin(w) * (m.r + 5), z: m.z + Math.cos(w) * (m.r + 5) }; if (far(t, p) > 5) go(t.x, t.z); } }
          else if (n?.kind === 'husk') { if (l.stage === 2 && g.mood === 'lift' && far(g, p) > 30 && C.vigil.next !== n.husk && !window.moved) { window.moved = true; window.left_ = n.husk; const r = roof(n.husk); go(r.x, r.z); } }
          else { if (C.vigil.phase === 'wait') window.moved = false; const r = roof(window.moved ? window.left_ : null); if (r) { go(r.x, r.z); if (far(r, p) < 5 + L * 0.7) { want.length = 0; want.push("KeyE"); } } }
        }
        else if (l.stage === 3) { const c = C.mode === 'mass' ? C.herd.middle : C.herd.to; if (l.ready) want.push('KeyF'); else if (careless ? far(c, p) > 90 : far(c, p) > 14) { go(c.x, c.z); if (C.mode === 'mass') want.push('ShiftLeft'); } }
        else if (l.ready) { const c = C.herd.to; if (far(c, p) > 70) go(c.x, c.z); else if (D > 18) want.push('KeyF'); }
        else if (n && T % 2 < 0.1) go(p.x + 20, p.z);
        else if (l.stage === 0) { const c = by(C.crumbs), f = by(C.herd.list.filter((o) => !o.gone && o.mood === 'rake')); if (c && far(c, p) < 60) go(c.x, c.z); else if (f) { if (far(f, p) > 14) go(f.x, f.z); } else go(C.herd.at.x, C.herd.at.z); }
        else if (l.stage === 1) { const r = by(C.lodgers.loose), s = by(C.husks.filter((o) => (careless || clumsy ? true : o.lodger) && o.tip < 0.1 && !(window.tried ??= new Map()).has(o))); if (r && far(r, p) < 70) { go(r.x + Math.sin(r.yaw) * 5, r.z + Math.cos(r.yaw) * 5); want.push('ShiftLeft'); } else if (s) { go(s.x, s.z); if (far(s, p) < 9) { tried.set(s, T); if (tried.size > 25) tried.clear(); } } }
        else if (l.stage === 2) { const S = C.stranded ? by(C.strand.list.filter((o) => o.gone <= 0)) : null, home = { x: Math.max(-150, Math.min(150, p.x)), z: -300 }, need = careless ? 0.2 : 0.18 + Math.max(0, p.z + 90) / 260; if (C.day.salt > 0.3 && play.strength < need) window.down_ = true; if (play.strength > 0.98) window.down_ = false; if (window.down_) { go(home.x, home.z); if (play.strength < 0.4) want.push('ShiftLeft'); } else if (S && C.day.salt > 0.3) { go(S.x, S.z); if (far(S, p) < 30) want.push('ShiftLeft'); } else if (p.z > -60) go(0, -90); }
        // The longest stretch with nothing eaten, nobody after it and nowhere to be.
        if (l.eaten + l.stage * 100 !== window.count || h || play.night || l.ready || l.stage === 3) { window.count = l.eaten + l.stage * 100; lull = 0; } else if ((lull += DT) > quietest) quietest = lull;
        if (clumsy) { queue.push(want); want = queue.length > 10 ? queue.shift() : []; } keys(want); P.step(DT, 1); T += DT;
      }
      return { done: false, T: Math.round(T), stage: play_(), log: log.splice(0) }; function play_() { const l = P.play.life; return [l.stage, l.food, +P.play.strength.toFixed(2), +C.day.hour.toFixed(1), C.mode, C.watch, C.vigil.phase, C.siege.phase, l.deaths, JSON.stringify(near)]; }
    }, [mode]), out.log.length && console.log(out.log.join('\n')); while (!out.done && Date.now() - start < max);
    console.log(JSON.stringify(out), 'longest lull', await page.evaluate(() => Math.round(quietest)), 's');
  } finally { await b.close(); srv.close(); }
})();
