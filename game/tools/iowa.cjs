// Plays a whole life in the Iowa crater by itself, to check that it can be finished and is neither too easy nor too hard.
// Usage: node tools/iowa.cjs iowagnathus|pentecopterus [careless|clumsy|idle|holds] [stage] [seconds of real time]
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
(async () => {
  const [id = 'iowagnathus', ...rest] = process.argv.slice(2), mode = ['careless', 'clumsy', 'idle', 'holds'].find((m) => rest.includes(m)) ?? '', from = Number(rest.find((x) => /^\d$/.test(x)) ?? 0), max = Number(rest.find((x) => /^\d\d+$/.test(x)) ?? 60) * 1000, root = path.join(__dirname, '..', 'dist'), types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
  const srv = http.createServer((q, r) => fs.readFile(path.join(root, path.normalize(q.url.split('?')[0]).replace(/^\/$/, '/index.html')), (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': types[path.extname(q.url.split('?')[0]) || '.html'] || 'application/octet-stream' }); r.end(d); })); await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  try {
    const page = await b.newPage({ viewport: { width: 500, height: 300 } }); page.on('pageerror', (e) => console.log('pageerror', e.stack)); page.on('console', (m) => m.type() === 'error' && console.log('error', m.text().slice(0, 300))); await page.goto(`http://127.0.0.1:${srv.address().port}/?mode=${process.env.MODE || 'medium'}&manual&webgl&quality=low&period=iowa`); await page.waitForSelector('body.ready, body.failed', { timeout: 200000 });
    await page.evaluate(([id, from]) => {
      const P = window.primordial; P.choose(id); const l = P.play.life; l.stage = from; l.length = l.now.length; P.play.begin(true); document.body.classList.add('playing'); P.controls.enabled = true; Object.assign(window, { T: 0, down: new Set(), log: [], seen: {}, last: l.stage, since: 0, near: { seen: 0, bites: 0, dark: 0, stuck: 0, longest: 0 }, stuck: { t: 0, x: 0, y: 0, z: 0, off: 0 }, meal: 0, ate: 0 });
      window.keys = (want) => { for (const k of down) if (!want.includes(k)) { dispatchEvent(new KeyboardEvent('keyup', { code: k })); down.delete(k); } for (const k of want) if (!down.has(k)) { dispatchEvent(new KeyboardEvent('keydown', { code: k })); down.add(k); } };
    }, [id, from]);
    const start = Date.now(); let out;
    do out = await page.evaluate(([mode, id]) => {
      const careless = mode === 'careless', clumsy = mode === 'clumsy', P = window.primordial, C = P.community, DT = 1 / 30, until = Date.now() + 1500;
      while (Date.now() < until) {
        const play = P.play, l = play.life, a = P.animal, p = a.position, card = document.body.classList.contains('card') ? document.getElementById('cardtitle').textContent : ''; if (!l.alive) { keys([]); if (card) { log.push(`${T.toFixed(0)}s card: ${card}`); document.getElementById('again').click(); meal = T; } P.step(DT, 1); T += DT; continue; }
        if (card) return { done: true, T: Math.round(T), title: card, eaten: l.eaten, deaths: l.deaths, near, log: log.splice(0) };
        const want = [], L = l.length, go = (x, z) => { P.controls.yaw = Math.atan2(x - p.x, z - p.z) + Math.PI + stuck.off; want.push('KeyW'); }, level = (y, give = 1) => { if (p.y < y - give) want.push('Space'); else if (p.y > y + give) want.push('KeyE'); }, h = C.hunters.find((h) => !h.away && h.onMe), lid = C.tide.lid, off = (t) => Math.atan2(Math.sin(Math.atan2(t.x - p.x, t.z - p.z) - a.yaw), Math.cos(Math.atan2(t.x - p.x, t.z - p.z) - a.yaw));
        if (h && !window.was) near.seen++; window.was = !!h; if (p.y < lid) near.dark += DT; stuck.t += DT; if (stuck.t > 1) { const still = Math.hypot(p.x - stuck.x, p.y - stuck.y, p.z - stuck.z) < 0.3 * L; if (still && down.has('KeyW')) near.stuck++; stuck.off = still && down.has('KeyW') ? (Math.random() < 0.5 ? 1.3 : -1.3) : 0; Object.assign(stuck, { t: 0, x: p.x, y: p.y, z: p.z }); }
        window.beat = (window.beat ?? 0) + 1; const bot = window.bots?.[id];
        if (mode === 'idle') { /* does nothing */ } else if (mode === 'holds') { want.push('KeyW', 'KeyF'); }
        else if (id === 'iowagnathus') {
          const B = play.breath, G = play.duel;
          if (l.stage === 3 && G) { const g = G.hunter, d = Math.hypot(g.x - p.x, g.y - p.y, g.z - p.z), aw = Math.atan2(p.x - g.x, p.z - g.z); window.duel = [G.phase, G.round, Math.round(d), Math.round(B.left * 100)];
            if (g.mood === 'rear' || g.mood === 'spring') { go(p.x + Math.sin(aw + 1.5) * 50, p.z + Math.cos(aw + 1.5) * 50); want.push('ShiftLeft'); }
            else if (B.left < 0.28 && B.under && G.phase !== 'race') { want.push('Space'); if (d < 200) go(p.x + Math.sin(aw) * 50, p.z + Math.cos(aw) * 50); }
            else if (G.phase === 'lure') { if (d > 150) { go(g.x, g.z); level(g.y); } else { if (g.mood === 'rear' || g.mood === 'spring') { go(p.x + Math.sin(aw + 1.4) * 50, p.z + Math.cos(aw + 1.4) * 50); want.push('ShiftLeft'); } else { go(p.x + Math.max(20, 1) , p.z + Math.cos(aw) * 30); } level(lid - 70, 4); } }
            else if (G.phase === 'lose') { level(lid - 70, 14); if (d < 70 && B.left > 0.3) go(p.x + Math.sin(aw) * 50, p.z + Math.cos(aw) * 50); }
            else { want.push('Space'); if (d > 120) go(g.x, g.z); else { go(p.x + Math.sin(aw + 1.3) * 50, p.z + Math.cos(aw + 1.3) * 50); want.push('ShiftLeft'); } } }
          else if (B.under && B.left < (careless ? 0.12 : 0.3)) { want.push('Space'); }
          else if (h && !careless && l.stage === 0) { const k = C.crater.piles.map((o) => ({ o, d: Math.hypot(o.x - p.x, o.z - p.z) - o.r })).sort((u, v) => u.d - v.d)[0].o; go(k.x, k.z); level(k.top - 14); want.push('ShiftLeft'); }
          else if (h && !careless) { if (B.left > 0.35 && !(B.under && B.left < 0.35)) { go(p.x + 40, p.z + Math.sin(T) * 20); level(lid - 40, 3); want.push('ShiftLeft'); } else { go(p.x + Math.cos(T) * 50, p.z + 50); want.push('ShiftLeft', 'Space'); } }
          else if (B.left < 0.6 && !B.under && l.stage === 1 && window.rest) { level(lid + 40, 4); go(p.x - 20, p.z + 10); if (B.left > 0.57) window.rest = 0; }
          else { const f = play.forage(); if (B.left < 0.35) window.rest = 1; if (f) { const m = play.mouth, d = Math.hypot(f.x - m.x, f.y - m.y, f.z - m.z); if (l.stage === 2 && !play.torn) { const flat = Math.hypot(f.x - p.x, f.z - p.z); if (flat > 60) { go(f.x, f.z); level(f.y - 45, 5); } else { go(f.x, f.z); level(f.y - L * 0.05, 2); want.push('ShiftLeft'); } } else { if (Math.hypot(f.x - p.x, f.z - p.z) > L * 0.25 || Math.abs(off(f)) < 0.8) go(f.x, f.z); level(f.y, L * 0.08); if (d > L * 3 && l.stage) want.push('ShiftLeft'); } if (play.target(L * (L < 9 ? 1.6 : 0.8)) && beat % 2) want.push('KeyF'); } else go(0, 0); }
        }
        else { // The sea scorpion: rakes, lies in wait on ledges, and holds on.
          const B = play.breath, W = play.body, K = play.rake, f = play.forage(), T0 = play.tow, S = (window.lie ??= { spot: null, t: 0 }), slope = (x, z) => C.crags.height(x, z);
          if (B.under && B.left < (careless ? 0.15 : 0.4) && T0?.phase !== 'held') { want.push('Space'); go(p.x - 40, p.z); }
          else if (l.ready && l.stage < 3) want.push('KeyE');
          else if (h && !careless) { const k = C.crater.blocks.filter((o) => o.h > L * 0.3).map((o) => ({ o, d: Math.hypot(o.x - p.x, o.z - p.z) - Math.max(o.a, o.b) })).sort((u, v) => u.d - v.d)[0]; if (k && k.d > L * 0.3 + 2) { go(k.o.x, k.o.z); want.push('ShiftLeft'); } else want.push('KeyE'); }
          else if (l.stage === 0) { const loose = K.loose[0], t = play.target(4 + L * 0.35); if (t) { if (beat % 4 < 2) want.push('KeyF'); if (Math.abs(off(t)) > 0.3) go(t.x, t.z); } else if (loose && Math.hypot(loose.x - p.x, loose.z - p.z) < 40) go(loose.x, loose.z); else if (K.near(play.mouth, 5 + L * 0.2)) { if (!K.stuck) want.push('KeyF'); } else if (f) go(f.x, f.z); }
          else if (T0?.phase === 'held') { const w = T0.way; if (clumsy || !T0.bends) { P.controls.yaw = w; want.push('KeyW'); } if (B.left < 0.75 || p.y < lid + 40) want.push('Space'); if (B.left < 0.12) want.push('KeyE'); }
          else if (T0?.phase === 'spent' && T0.ledge) { go(T0.ledge.x, T0.ledge.z); if (p.y < T0.ledge.y + 12) want.push('Space'); }
          else { S.t -= DT; if (!S.spot || S.t < 0) { const near = f ?? p; const o = C.crater.piles.filter((o) => o.top > lid + 12 && o.top < 95).map((o) => ({ o, d: Math.hypot(o.x - near.x, o.z - near.z) + 0.6 * Math.hypot(o.x - p.x, o.z - p.z) + Math.random() * 60 })).sort((u, v) => u.d - v.d)[0]?.o; S.spot = o ? o.perch : null; S.t = 26; }
            const s = S.spot, d = s ? Math.hypot(s.x - p.x, s.z - p.z) : 0, t = play.target(play.range * 0.95, 2.6); if (W.crouch > 0.7 && t && Math.abs(off(t)) < 1.2) want.push('KeyE', beat % 6 < 3 ? 'KeyF' : 'KeyE'); else if (t && d < 40) { want.push('KeyE'); if (Math.abs(off(t)) > 0.8) go(t.x, t.z); } else if (d > 10 + L * 0.15) { go(s.x, s.z); if (p.y < s.y - 10 && d < 60) want.push('Space'); } else want.push('KeyE'); }
        }
        if (clumsy) { const q = window.late ??= { list: [], off: 0, t: 0 }; if ((q.t -= DT) < 0) { q.t = 0.5 + Math.random() * 0.6; q.off = (Math.random() - 0.5) * 1.0; } q.list.push([P.controls.yaw + q.off, want.slice()]); if (q.list.length > 10) q.list.shift(); P.controls.yaw = q.list[0][0]; want.splice(0, 9, ...q.list[0][1]); }
        const wound = l.wound; keys(want); P.step(DT, 1); T += DT; if (l.eaten > ate) { ate = l.eaten; near.longest = Math.max(near.longest, Math.round(T - meal)); meal = T; } if (l.wound > wound) { near.bites++; log.push(`${T.toFixed(0)}s bitten ${JSON.stringify(window.duel ?? '')} ${play.duel ? [play.duel.hunter.y - lid, p.y - lid, a.speed, a.stamina, play.duel.hunter.speed, window.rears].map((v) => typeof v === 'number' ? Math.round(v * 10) / 10 : v) : ''}`); } if (play.duel?.hunter.mood === 'rear' && window.wasMood !== 'rear') window.rears = [Math.hypot(play.duel.hunter.x - p.x, play.duel.hunter.z - p.z), a.speed, a.stamina, p.y - lid].map((v) => Math.round(v * 10) / 10).join('/'); window.wasMood = play.duel?.hunter.mood;
        if (l.stage !== last) { log.push(`${T.toFixed(0)}s ${l.now.name}, ${l.eaten} meals, ${(T - since).toFixed(0)} s for the last size`); last = l.stage; since = T; } for (const e of document.querySelectorAll('#tip, #toast')) { const s = e.textContent; if (s && !seen[s]) { seen[s] = 1; log.push(`${T.toFixed(0)}s   "${s.slice(0, 130)}"`); } }
      }
      const l = P.play.life, p = P.animal.position; return { T: Math.round(T), stage: l.stage, food: l.food, deaths: l.deaths, x: Math.round(p.x), y: Math.round(p.y), z: Math.round(p.z), state: document.getElementById('state').textContent, duel: window.duel, near, log: log.splice(0) };
    }, [mode, id]); while (!out.done && Date.now() - start < max && (out.log.forEach((x) => console.log(' ', x)), true));
    out.log.forEach((x) => console.log(' ', x)); delete out.log; console.log(id, mode, JSON.stringify(out));
  } finally { await b.close(); srv.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
