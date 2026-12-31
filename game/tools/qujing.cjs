// Plays a whole life in the bay at Qujing by itself, to check that it can be finished and is neither too easy nor too hard.
// Usage: node tools/qujing.cjs entelognathus [careless|clumsy] [stage] [seconds of real time]
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
(async () => {
  const [id = 'entelognathus', ...rest] = process.argv.slice(2), mode = rest.includes('careless') ? 'careless' : rest.includes('clumsy') ? 'clumsy' : '', from = Number(rest.find((x) => /^\d$/.test(x)) ?? 0), max = Number(rest.find((x) => /^\d\d+$/.test(x)) ?? 50) * 1000, root = path.join(__dirname, '..', 'dist'), types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
  const srv = http.createServer((q, r) => fs.readFile(path.join(root, path.normalize(q.url.split('?')[0]).replace(/^\/$/, '/index.html')), (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': types[path.extname(q.url.split('?')[0]) || '.html'] || 'application/octet-stream' }); r.end(d); })); await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  try {
    const page = await b.newPage({ viewport: { width: 500, height: 300 } }); page.on('pageerror', (e) => console.log('pageerror', e.stack)); page.on('console', (m) => m.type() === 'error' && console.log('error', m.text().slice(0, 300))); await page.goto(`http://127.0.0.1:${srv.address().port}/?manual&webgl&quality=low&period=qujing`); await page.waitForSelector('body.ready, body.failed', { timeout: 120000 });
    await page.evaluate(([id, from]) => {
      const P = window.primordial; P.choose(id); const l = P.play.life; l.stage = from; l.length = l.now.length; P.play.begin(true); document.body.classList.add('playing'); P.controls.enabled = true; window.T = 0; window.down = new Set(); window.log = []; window.seen = {}; window.last = l.stage; window.near = { hunted: 0, bites: 0, inside: 0, ms: 0, frames: 0, meals: 0 }; window.stuck = { t: 0, x: 0, z: 0, off: 0 };
      window.keys = (want) => { for (const k of down) if (!want.includes(k)) { dispatchEvent(new KeyboardEvent('keyup', { code: k })); down.delete(k); } for (const k of want) if (!down.has(k)) { dispatchEvent(new KeyboardEvent('keydown', { code: k })); down.add(k); } };
    }, [id, from]);
    const start = Date.now(); let out;
    do out = await page.evaluate((mode) => { const careless = mode === 'careless', clumsy = mode === 'clumsy';
      const P = window.primordial, C = P.community, DT = 1 / 30, until = Date.now() + 1500;
      while (Date.now() < until) {
        const play = P.play, l = play.life, a = P.animal, p = a.position, card = document.body.classList.contains('card') ? document.getElementById('cardtitle').textContent : '';
        if (!l.alive) { keys([]); if (card) { log.push(`${T.toFixed(0)}s card: ${card}`); document.getElementById('again').click(); } P.step(DT, 1); T += DT; continue; }
        if (card) return { done: true, T: Math.round(T), title: card, eaten: l.eaten, deaths: l.deaths, near, log: log.splice(0) };
        const want = [], L = l.length, go = (x, z) => { P.controls.yaw = Math.atan2(x - p.x, z - p.z) + Math.PI + stuck.off; want.push('KeyW'); }, level = (y, give = 0.8) => { if (p.y < y - give) want.push('Space'); else if (p.y > y + give) want.push('KeyE'); }, floor = P.terrain.height(p.x, p.z), h = C.hunters.find((h) => h.onMe && h.mind.after), r = play.rival;
        if (h && !window.was) near.hunted++; window.was = !!h; for (const k of C.hunters) { const w = k.id + ' ' + (k.meal ? 'eats' : k.full > 0 ? 'full' : k.onMe ? 'me' : k.prey || k.other ? 'other' : k.keen ? 'looks' : 'off'); near[w] = (near[w] ?? 0) + DT; } if (r.here) { const k = 'rival ' + r.mood; near[k] = (near[k] ?? 0) + DT; } near.inside += play.cover > 0 ? DT : 0;
        // Swims round whatever it is stuck behind.
        stuck.t += DT; if (stuck.t > 1) { const still = Math.hypot(p.x - stuck.x, p.z - stuck.z) < 0.4 * L; stuck.off = still && down.has('KeyW') ? (Math.random() < 0.5 ? 1.3 : -1.3) : 0; Object.assign(stuck, { t: 0, x: p.x, z: p.z }); }
        const home = C.bay.thickets.filter((t) => t.ways === (L < 9 ? 'tight' : L < 18 ? 'middling' : 'wide')).sort((u, v) => Math.hypot(u.x - p.x, u.z - p.z) - u.r - Math.hypot(v.x - p.x, v.z - p.z) + v.r)[0], reach = h ? h.mind.how.reach : 13;
        if (h && !careless) { if (play.cover < reach + 6) { go(home.x, home.z); want.push('ShiftLeft'); } level(P.terrain.height(p.x, p.z) + L * 0.4 + 3, 2); }
        else if (l.stage === 0) { const f = play.forage(); if (play.dry && play.errand) go(play.errand.x, play.errand.z); else if (f) { go(f.x, f.z); level(f.y, 0.4); } else go(home.x, home.z); }
        else if ((l.stage === 1 || (play.bruises > 0 && !r.here)) && C.nests.loose.length) { const b = C.nests.loose.slice().sort((u, v) => Math.hypot(u.x - p.x, u.z - p.z) - Math.hypot(v.x - p.x, v.z - p.z))[0], d = Math.hypot(b.x - p.x, b.z - p.z); go(b.x, b.z); level(b.y, 1); if (d > 14) want.push('ShiftLeft'); }
        else if (l.stage === 1 || (play.bruises > 0 && !r.here)) { const s = C.scraps.filter((s) => s.left > 4 && !play.dire(s))[0], f = play.forage(), d = f ? Math.hypot(f.x - p.x, f.z - p.z) : 1e9; if (s && Math.hypot(s.x - p.x, s.z - p.z) < 250) { go(s.x, s.z); level(s.y, 0.5); } else if (f) { const nest = C.nests.list.some((n) => n.many && Math.hypot(n.x - f.x, n.z - f.z) < 1); if (nest) { if (d > L * 0.45) go(f.x, f.z); level(f.y + 3, 1.5); if (d < L) want.splice(0, 9, 'KeyE', ...(d > L * 0.55 ? ['KeyW'] : [])); } else { go(f.x, f.z); level(f.y + 1, 0.5); if (d < 40) want.push('ShiftLeft'); } } else go(home.x, home.z); }
        else if (r.here && r.mood !== 'flee') { const d = Math.hypot(r.x - p.x, r.z - p.z), t = Math.atan2(r.x - p.x, r.z - p.z); level(r.y, 1.5); if ((r.mood === 'rear' || r.mood === 'lunge') && !careless) { { go(p.x + Math.sin(t + 1.6) * 9, p.z + Math.cos(t + 1.6) * 9); want.push('ShiftLeft'); } } else if (d > 45) go(r.x, r.z); else if (r.mood === 'spent' || careless) { go(r.x, r.z); want.push('ShiftLeft'); } }
        else { const m = play.den ?? home; if (Math.hypot(m.x - p.x, m.z - p.z) > m.r * 0.75) go(m.x, m.z); level(floor + L * 0.5 + 4, 2); }
        // A clumsy one aims badly and does everything half a second late.
        if (clumsy) { const q = window.late ??= { list: [], off: 0, t: 0 }; if ((q.t -= DT) < 0) { q.t = 0.5 + Math.random() * 0.6; q.off = (Math.random() - 0.5) * 1.1; } q.list.push([P.controls.yaw + q.off, want.slice()]); if (q.list.length > 16) q.list.shift(); P.controls.yaw = q.list[0][0]; want.splice(0, 9, ...q.list[0][1]); }
        const wound = l.wound, t0 = performance.now(); keys(want); P.step(DT, 1); near.ms += performance.now() - t0; near.frames++; T += DT; if (l.wound > wound) { near.bites++; log.push(`${T.toFixed(0)}s bitten`); }
        if (l.stage !== last) { log.push(`${T.toFixed(0)}s ${l.now.name}, ${l.eaten} meals`); last = l.stage; } for (const e of document.querySelectorAll('#tip, #toast')) { const s = e.textContent; if (s && !seen[s]) { seen[s] = 1; log.push(`${T.toFixed(0)}s   "${s.slice(0, 130)}"`); } }
      }
      const l = P.play.life, p = P.animal.position; return { T: Math.round(T), stage: l.stage, food: l.food, deaths: l.deaths, x: Math.round(p.x), z: Math.round(p.z), near, log: log.splice(0) };
    }, mode); while (!out.done && Date.now() - start < max && (out.log.forEach((x) => console.log(' ', x)), true));
    out.log.forEach((x) => console.log(' ', x)); delete out.log; out.near.ms = +(out.near.ms / out.near.frames).toFixed(2); for (const k in out.near) out.near[k] = Math.round(out.near[k] * 10) / 10; console.log(id, JSON.stringify(out));
  } finally { await b.close(); srv.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
