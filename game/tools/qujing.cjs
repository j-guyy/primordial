// Plays a whole life in the bay at Qujing by itself, to check that it can be finished and is neither too easy nor too hard.
// Usage: node tools/qujing.cjs entelognathus|dunyu|megamastax [careless|clumsy|hints|holder] [stage] [seconds of real time]
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
(async () => {
  const [id = 'entelognathus', ...rest] = process.argv.slice(2), mode = rest.includes('careless') ? 'careless' : rest.includes('clumsy') ? 'clumsy' : rest.includes('hints') ? 'hints' : rest.includes('holder') ? 'holder' : '', from = Number(rest.find((x) => /^\d$/.test(x)) ?? 0), max = Number(rest.find((x) => /^\d\d+$/.test(x)) ?? 50) * 1000, root = path.join(__dirname, '..', 'dist'), types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
  const srv = http.createServer((q, r) => fs.readFile(path.join(root, path.normalize(q.url.split('?')[0]).replace(/^\/$/, '/index.html')), (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': types[path.extname(q.url.split('?')[0]) || '.html'] || 'application/octet-stream' }); r.end(d); })); await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  try {
    const page = await b.newPage({ viewport: { width: 500, height: 300 } }); page.on('pageerror', (e) => console.log('pageerror', e.stack)); page.on('console', (m) => m.type() === 'error' && console.log('error', m.text().slice(0, 300))); await page.goto(`http://127.0.0.1:${srv.address().port}/?mode=${process.env.MODE || 'medium'}&manual&webgl&quality=low&period=qujing`); await page.waitForSelector('body.ready, body.failed', { timeout: 120000 });
    await page.evaluate(([id, from]) => {
      const P = window.primordial; P.choose(id); const l = P.play.life; l.stage = from; l.length = l.now.length; P.play.begin(true); document.body.classList.add('playing'); P.controls.enabled = true; window.T = 0; window.down = new Set(); window.log = []; window.seen = {}; window.last = l.stage; window.near = { hunted: 0, bites: 0, inside: 0, ms: 0, frames: 0, meals: 0 }; window.stuck = { t: 0, x: 0, z: 0, off: 0 };
      window.keys = (want) => { for (const k of down) if (!want.includes(k)) { dispatchEvent(new KeyboardEvent('keyup', { code: k })); down.delete(k); } for (const k of want) if (!down.has(k)) { dispatchEvent(new KeyboardEvent('keydown', { code: k })); down.add(k); } };
    }, [id, from]);
    const start = Date.now(); let out;
    do out = await page.evaluate(([mode, id]) => { const careless = mode === 'careless', clumsy = mode === 'clumsy';
      const P = window.primordial, C = P.community, DT = 1 / 30, until = Date.now() + 1500;
      while (Date.now() < until) {
        const play = P.play, l = play.life, a = P.animal, p = a.position, card = document.body.classList.contains('card') ? document.getElementById('cardtitle').textContent : '';
        if (!l.alive) { keys([]); if (card) { log.push(`${T.toFixed(0)}s card: ${card}`); document.getElementById('again').click(); } P.step(DT, 1); T += DT; continue; }
        if (card) return { done: true, T: Math.round(T), title: card, eaten: l.eaten, deaths: l.deaths, near, log: log.splice(0) };
        const want = [], L = l.length, go = (x, z) => { P.controls.yaw = Math.atan2(x - p.x, z - p.z) + Math.PI + stuck.off; want.push('KeyW'); }, level = (y, give = 0.8) => { if (p.y < y - give) want.push('Space'); else if (p.y > y + give) want.push('KeyE'); }, floor = P.terrain.height(p.x, p.z), h = C.hunters.find((h) => h.onMe && h.mind.after), r = play.rival;
        if (h && !window.was) near.hunted++; window.was = !!h; for (const k of C.hunters) { const w = k.id + ' ' + (k.meal ? 'eats' : k.full > 0 ? 'full' : k.onMe ? 'me' : k.prey || k.other ? 'other' : k.keen ? 'looks' : 'off'); near[w] = (near[w] ?? 0) + DT; } if (r?.here) { const k = 'rival ' + r.mood; near[k] = (near[k] ?? 0) + DT; } near.inside += play.cover > 0 ? DT : 0;
        // Swims round whatever it is stuck behind.
        stuck.t += DT; if (stuck.t > 1) { const still = Math.hypot(p.x - stuck.x, p.z - stuck.z) < 0.4 * L; stuck.off = still && down.has('KeyW') ? (Math.random() < 0.5 ? 1.3 : -1.3) : 0; Object.assign(stuck, { t: 0, x: p.x, z: p.z }); }
        const home = C.bay.thickets.filter((t) => t.ways === (L < 9 ? 'tight' : L < 18 ? 'middling' : 'wide')).sort((u, v) => Math.hypot(u.x - p.x, u.z - p.z) - u.r - Math.hypot(v.x - p.x, v.z - p.z) + v.r)[0], reach = h ? h.mind.how.reach : 13;
        if (id === 'dunyu') {
          // Keeps its distance until it is lined up with a ribbon, gathers speed, holds still and steers along it.
          const q = window.fly ??= { d: null, t: 0, i: 0, legs: 0 }, D = C.drifts, turn = (x, z) => { const o = Math.atan2(Math.sin(Math.atan2(x - p.x, z - p.z) - a.yaw), Math.cos(Math.atan2(x - p.x, z - p.z) - a.yaw)); P.controls.yaw = a.yaw + Math.PI; if (o > 0.08) want.push('KeyA'); if (o < -0.08) want.push('KeyD'); return Math.abs(o); }, alt = p.y - floor;
          if (mode === 'holder') { const f = play.stop ?? play.forage(); if (f) go(f.x, f.z); }
          else if (mode === 'hints') {
            // Knows only what the screen says and shows: the arrow, the hint, the food it can see, and the red edge of danger. Reacts a third of a second late and aims a little off.
            const u = window.human ??= { until: 0, coast: false, gap: 0 }, tip = document.getElementById('tip'), say = tip.classList.contains('show') ? tip.textContent : '', f = play.stop ?? play.forage(), d = f ? Math.hypot(f.x - p.x, f.z - p.z) : 99; u.gap = l.eaten === u.eaten ? u.gap + DT : 0; u.eaten = l.eaten; if (l.stage < 2 && u.gap > (near.gap ?? 0)) near.gap = u.gap;
            if (/hold E and lie flat/.test(say) || (u.scared && P.play.sea?.hud?.danger > 0.3)) { u.scared = true; u.until = T + 1; want.push('KeyE'); }
            else if (T < u.until) want.push('KeyE'); else if (/Rise with/.test(say) && a.settled > 0.2) want.push('Space');
            else if (play.stop) { const x = 390 + 95 * Math.sin(p.z / 270) + 45 * Math.sin(p.z / 118 + 1.4); if (Math.abs(p.x - x) < 90 && a.speed > 14) turn(f.x, f.z); else { go(f.x, f.z); if (Math.abs(p.x - x) < 170 && a.speed > 25) want.push('KeyE'); } }
            else if (f) { if (a.speed < L * 0.8 + 2) u.coast = false; else if (d < L * 1.6 + 7) u.coast = true; else if (d > 30 + L * 3) u.coast = false; if (!u.coast) { go(f.x, f.z); P.controls.yaw += 0.12 * Math.sin(T * 1.7); } else { const q = D.list.flatMap((r) => r.crumbs).filter((c) => c.here && Math.hypot(c.x - p.x, c.z - p.z) < L * 3 + 10 && Math.cos(Math.atan2(c.x - p.x, c.z - p.z) - a.yaw) > 0.4).sort((v, w) => Math.hypot(v.x - p.x, v.z - p.z) - Math.hypot(w.x - p.x, w.z - p.z))[0]; if (q) { const o = Math.atan2(Math.sin(Math.atan2(q.x - p.x, q.z - p.z) - a.yaw), Math.cos(Math.atan2(q.x - p.x, q.z - p.z) - a.yaw)); if (o > 0.2) want.push('KeyA'); if (o < -0.2) want.push('KeyD'); } else u.coast = false; if (!a.low) want.push('KeyE'); } }
            const w = u.list ??= []; w.push([P.controls.yaw, want.slice()]); if (w.length > 10) { const o = w.shift(); if (want.includes('KeyW')) P.controls.yaw = o[0]; want.splice(0, 9, ...o[1]); }
          }
          else if (h && !careless && Math.hypot(h.mind.x - p.x, h.mind.z - p.z) < h.mind.how.length * 3.5) { want.push('KeyE'); if (a.speed > 6) want.push('KeyS'); q.d = null; }
          else if (a.settled > 0.2 && h) { /* waits in the mud */ }
          else if (l.stage === 2 && play.stop) { const near = Math.abs(p.x - (390 + 95 * Math.sin(p.z / 270) + 45 * Math.sin(p.z / 118 + 1.4))); if (near < 150 && !careless && a.speed > 20) { turn(play.stop.x, play.stop.z); if (near > 60 && Math.sign(p.x - 400) !== Math.sign(play.stop.x - 400)) want.push('KeyE'); } else { go(play.stop.x, play.stop.z); if (alt < 25) want.push('Space'); } }
          else if (l.stage < 2) {
            if (!q.d || !q.d.crumbs.some((c) => c.here) || (q.t += DT) > 22) { q.t = 0; q.phase = 'away'; q.d = D.list.filter((d) => d.crumbs.filter((c) => c.here).length > 3).sort((u, v) => Math.hypot(u.crumbs[0].x - p.x, u.crumbs[0].z - p.z) - Math.hypot(v.crumbs[0].x - p.x, v.crumbs[0].z - p.z))[0]; if (q.d) { const c = q.d.crumbs.filter((o) => o.here), e = c[c.length - 1]; q.line = Math.hypot(c[0].x - p.x, c[0].z - p.z) < Math.hypot(e.x - p.x, e.z - p.z) ? c : c.reverse(); } }
            if (q.d) { const c = q.line, s = c[0], n = c[1], w = Math.atan2(n.x - s.x, n.z - s.z), run = L * 5 + 14, ax = s.x - Math.sin(w) * run, az = s.z - Math.cos(w) * run, d = Math.hypot(s.x - p.x, s.z - p.z);
              if (q.phase === 'away') { go(ax, az); level(floor + L * 1.6, 2); if (Math.hypot(ax - p.x, az - p.z) < L * 1.2 + 4) q.phase = 'run'; } else if (q.phase === 'run') { go(s.x, s.z); if (d < L * 2.4 + 9) { q.phase = 'glide'; want.length = 0; } else if (d < L * 4 && !a.low) want.push('KeyE'); }
              if (q.phase === 'glide') { const next = c.find((o) => o.here && Math.cos(Math.atan2(o.x - p.x, o.z - p.z) - a.yaw) > 0.2); if (next && a.speed > 4) { turn(next.x, next.z); if (!a.low) want.push('KeyE'); } else q.d = null; } } else go(0, 0);
          }
        }
        else if (id === 'megamastax') {
          // Creeps up from behind, rushes when close, and lets go of the key while its catch pulls.
          const H = play.hold ?? play.lock, foe = play.foe, m = play.mouth, q = window.big ??= { f: 0 };
          if (H) { if (H.rhythm.phase === 'rest' || (careless && Math.random() < 0.5)) want.push('KeyF'); if (h && !careless && play.hold && play.hold.down < 0.6 && Math.hypot(h.mind.x - p.x, h.mind.z - p.z) < 190) want.push('KeyE'); }
          else if (h && !careless && l.stage === 0) { if (C.covered(p) < 20) go(home.x, home.z); level(floor + L * 0.3 + 3, 2); }
          else if (foe.here && foe.mood !== 'flee') { const d = Math.hypot(foe.x - p.x, foe.z - p.z), o = Math.atan2(Math.sin(Math.atan2(foe.x - p.x, foe.z - p.z) - a.yaw), Math.cos(Math.atan2(foe.x - p.x, foe.z - p.z) - a.yaw)); level(foe.y, 5); go(foe.x, foe.z); if (d < L * 2 && Math.abs(o) < 0.4 && !careless) want.push('KeyF'); }
          else { const t = play.target(L * 1.45), g = play.forage(); if (g) { const d = Math.hypot(g.x - p.x, g.z - p.z); go(g.x, g.z); level(g.y - L * 0.05, 2 + L * 0.03); if (d < L * 3.4) want.push('ShiftLeft'); if (t && (q.f = 1 - q.f)) want.push('KeyF'); } else go(0, 0); }
        }
        else if (h && !careless) { if (play.cover < reach + 6) { go(home.x, home.z); want.push('ShiftLeft'); } level(P.terrain.height(p.x, p.z) + L * 0.4 + 3, 2); }
        else if (l.stage === 0) { const f = play.forage(); if (play.dry && play.errand) go(play.errand.x, play.errand.z); else if (f) { go(f.x, f.z); level(f.y, 0.4); } else go(home.x, home.z); }
        else if ((l.stage === 1 || (play.bruises > 0 && !r?.here)) && C.nests.loose.length) { const b = C.nests.loose.slice().sort((u, v) => Math.hypot(u.x - p.x, u.z - p.z) - Math.hypot(v.x - p.x, v.z - p.z))[0], d = Math.hypot(b.x - p.x, b.z - p.z); go(b.x, b.z); level(b.y, 1); if (d > 14) want.push('ShiftLeft'); }
        else if (l.stage === 1 || (play.bruises > 0 && !r?.here)) { const s = C.scraps.filter((s) => s.left > 4 && !play.dire(s))[0], f = play.forage(), d = f ? Math.hypot(f.x - p.x, f.z - p.z) : 1e9; if (s && Math.hypot(s.x - p.x, s.z - p.z) < 250) { go(s.x, s.z); level(s.y, 0.5); } else if (f) { const nest = C.nests.list.some((n) => n.many && Math.hypot(n.x - f.x, n.z - f.z) < 1); if (nest) { if (d > L * 0.45) go(f.x, f.z); level(f.y + 3, 1.5); if (d < L) want.splice(0, 9, 'KeyE', ...(d > L * 0.55 ? ['KeyW'] : [])); } else { go(f.x, f.z); level(f.y + 1, 0.5); if (d < 40) want.push('ShiftLeft'); } } else go(home.x, home.z); }
        else if (r.here && r.mood !== 'flee') { const d = Math.hypot(r.x - p.x, r.z - p.z), t = Math.atan2(r.x - p.x, r.z - p.z); level(r.y, 1.5); if ((r.mood === 'rear' || r.mood === 'lunge') && !careless) { { go(p.x + Math.sin(t + 1.6) * 9, p.z + Math.cos(t + 1.6) * 9); want.push('ShiftLeft'); } } else if (d > 45) go(r.x, r.z); else if (r.mood === 'spent' || careless) { go(r.x, r.z); want.push('ShiftLeft'); } }
        else { const m = play.den ?? home; if (Math.hypot(m.x - p.x, m.z - p.z) > m.r * 0.75) go(m.x, m.z); level(floor + L * 0.5 + 4, 2); }
        // A clumsy one aims badly and does everything half a second late.
        if (clumsy) { const q = window.late ??= { list: [], off: 0, t: 0 }; if ((q.t -= DT) < 0) { q.t = 0.5 + Math.random() * 0.6; q.off = (Math.random() - 0.5) * 1.1; } q.list.push([P.controls.yaw + q.off, want.slice()]); if (q.list.length > (id === 'entelognathus' ? 16 : 8)) q.list.shift(); P.controls.yaw = q.list[0][0]; want.splice(0, 9, ...q.list[0][1]); }
        const wound = l.wound, t0 = performance.now(); keys(want); P.step(DT, 1); near.ms += performance.now() - t0; near.frames++; T += DT; if (l.wound > wound) { near.bites++; log.push(`${T.toFixed(0)}s bitten`); }
        if (l.stage !== last) { log.push(`${T.toFixed(0)}s ${l.now.name}, ${l.eaten} meals`); last = l.stage; } for (const e of document.querySelectorAll('#tip, #toast')) { const s = e.textContent; if (s && !seen[s]) { seen[s] = 1; log.push(`${T.toFixed(0)}s   "${s.slice(0, 130)}"`); } }
      }
      const l = P.play.life, p = P.animal.position; return { T: Math.round(T), stage: l.stage, food: l.food, deaths: l.deaths, x: Math.round(p.x), z: Math.round(p.z), near, log: log.splice(0) };
    }, [mode, id]); while (!out.done && Date.now() - start < max && (out.log.forEach((x) => console.log(' ', x)), true));
    out.log.forEach((x) => console.log(' ', x)); delete out.log; out.near.ms = +(out.near.ms / out.near.frames).toFixed(2); for (const k in out.near) out.near[k] = Math.round(out.near[k] * 10) / 10; console.log(id, JSON.stringify(out));
  } finally { await b.close(); srv.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
