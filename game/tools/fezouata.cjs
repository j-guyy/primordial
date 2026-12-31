// Plays a whole life in the sea over Morocco by itself, to check that it can be finished and is neither too easy nor too hard.
// Usage: node tools/fezouata.cjs aegirocassis|ampyx|carcinosoma [careless|clumsy] [stage] [seconds of real time] [noquest]
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
(async () => {
  const [id = 'aegirocassis', ...rest] = process.argv.slice(2), careless = rest.includes('careless'), clumsy = rest.includes('clumsy'), from = Number(rest.find((x) => /^\d$/.test(x)) ?? 0), max = Number(rest.find((x) => /^\d\d+$/.test(x)) ?? 60) * 1000, root = path.join(__dirname, '..', 'dist'), types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
  const srv = http.createServer((q, r) => fs.readFile(path.join(root, path.normalize(q.url.split('?')[0]).replace(/^\/$/, '/index.html')), (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': types[path.extname(q.url.split('?')[0]) || '.html'] || 'application/octet-stream' }); r.end(d); })); await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const b = await chromium.launch({ args: ['--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-vulkan=swiftshader', '--use-angle=swiftshader', '--use-webgpu-adapter=swiftshader', '--disable-vulkan-surface'] });
  try {
    const page = await b.newPage({ viewport: { width: 500, height: 300 } }); page.on('pageerror', (e) => console.log('pageerror', e.stack)); page.on('console', (m) => m.type() === 'error' && console.log('error', m.text().slice(0, 300))); await page.goto(`http://127.0.0.1:${srv.address().port}/?mode=${process.env.MODE || 'medium'}&manual&quality=low&period=fezouata`); await page.waitForSelector('body.ready, body.failed', { timeout: 120000 });
    await page.evaluate(([id, from]) => {
      const P = window.primordial; P.choose(id); const l = P.play.life; l.stage = from; l.length = l.now.length; P.play.begin(true); document.body.classList.add('playing'); P.controls.enabled = true; window.T = 0; window.down = new Set(); window.log = []; window.last = { stage: from, deaths: 0, quest: 0, low: 1, card: '' }; window.seen = {}; window.near = {};
      window.keys = (want) => { for (const k of down) if (!want.includes(k)) { dispatchEvent(new KeyboardEvent('keyup', { code: k })); down.delete(k); } for (const k of want) if (!down.has(k)) { dispatchEvent(new KeyboardEvent('keydown', { code: k })); down.add(k); } };
      if (id === 'ampyx') { const p = P.play; let s = p.sim; window.told = {}; const hook = () => { if (p.sim.hooked) return; const was = p.sim.onTell; p.sim.hooked = true; p.sim.onTell = (w) => { told[w] = (told[w] ?? 0) + 1; was(w); }; }; hook(); window.hook = hook; }
    }, [id, from]);
    const start = Date.now(); let out;
    do out = await page.evaluate(([id, careless, clumsy]) => {
      const P = window.primordial, C = P.community, S = C.storm, DT = 1 / 30, until = Date.now() + 1500;
      while (Date.now() < until) {
        const play = P.play, l = play.life, a = P.animal, p = a.position, card = document.body.classList.contains('card') ? document.getElementById('cardtitle').textContent : ''; window.hook?.();
        if (!l.alive) { keys([]); if (card) { log.push(`${T.toFixed(0)}s card: ${card}`); document.getElementById('again').click(); } P.step(DT, 1); T += DT; continue; }
        if (card && play.quest === 2) return { done: true, T: Math.round(T), title: card, eaten: l.eaten, deaths: l.deaths, low: +last.low.toFixed(2), told: window.told, near, log: log.splice(0) };
        const want = [], go = (x, z, f = 1) => { P.controls.yaw = Math.atan2(x - p.x, z - p.z) + Math.PI; if (f) want.push('KeyW'); }, level = (y, give = 1.5) => { if (p.y < y - give) want.push('Space'); else if (p.y > y + give) want.push('KeyE'); }, floor = P.terrain.height(p.x, p.z), dist = (o) => Math.hypot(o.x - p.x, (o.y - p.y) || 0, o.z - p.z);
        const h = play.hunters.map((h) => h.mind.mood !== 'roam' && !h.after ? h.mind : null).filter(Boolean)[0]; if (h && !window.wasH) near.hunts = (near.hunts ?? 0) + 1; window.wasH = !!h; window.lag = h && h.mood === 'dart' ? (window.lag ?? 0) + DT : 0;
        const aside = () => { const t = Math.atan2(h.x - p.x, h.z - p.z) + 1.7; go(p.x + Math.sin(t) * 50, p.z + Math.cos(t) * 50); if (lag > 0.15) want.push('ShiftLeft'); };
        if (id === 'aegirocassis') {
          const f = play.feeder, clouds = C.clouds.near(p, C.time); let best = null, d = 1e9;
          for (const c of clouds) if ((!c.silt || careless) && c.rich > 0.5) c.nodes.forEach((n, i) => { const v = Math.hypot(n.x - f.mouth.x, (n.y - p.y) * 1.6, n.z - f.mouth.z) / Math.max(0.1, c.left[i]) * (1 - 0.35 * Math.cos(Math.atan2(n.x - p.x, n.z - p.z) - f.yaw)); if (v < d && c.left[i] > 0.35) { d = v; best = n; } });
          const aim = play.aim, far = best ? Math.hypot(best.x - p.x, best.z - p.z) : 1e9, net = (open) => { if (f.open !== open && (open ? f.shaking <= 0 : true) && T % 0.4 < 0.2) want.push('KeyF'); };
          if (!careless && S.phase === 'surge') level(C.top + l.length * 0.6 + 20, 5);
          if (play.quest === 1 && aim && !(f.fuel < 0.5 && far < 900)) { go(p.x + Math.sin(aim.way) * 99, p.z + Math.cos(aim.way) * 99); net(f.fuel < 0.8 && C.clouds.taste(f.mouth, C.time).food > 0.2); }
          else if (l.stage === 2 && aim && f.fuel > 0.3 && !careless) { go(p.x + Math.sin(aim.way) * 99, p.z + Math.cos(aim.way) * 99); net(false); level(C.clouds.level(1), 40); }
          else if (l.stage === 1 && !careless && !h && f.open && f.clog < 0.6 && f.rate + 0.0 > 0.25) go(p.x + Math.sin(f.yaw + 1.2) * 99, p.z + Math.cos(f.yaw + 1.2) * 99);
          else if (best) { go(best.x, best.z); if (S.phase !== 'surge') level(best.y, 4 * C.clouds.S); if (f.clog > 0.6 && !careless) net(false); else if (!f.open) net(far < l.length * 3 + 60 || f.fuel < 0.1); else if (far > 260 * C.clouds.S && !careless) net(false); } else go(p.x + Math.sin(f.yaw) * 99, p.z + Math.cos(f.yaw) * 99);
          // Swarms: come close with the net shut, then open it and surge.
          const s = play.swarm, sd = s.here ? Math.hypot(s.x - f.mouth.x, s.y - f.mouth.y, s.z - f.mouth.z) / C.clouds.S : 1e9;
          if (!careless && sd < 420 && f.fuel > 0.2 && f.breath > 0.6 && f.shaking <= 0 && S.phase === 'calm' && !(play.quest === 1 && sd > 160 && aim) && (l.stage || l.food >= 3)) window.after = true; else if (sd > 480 || f.breath <= 0.02) window.after = false;
          if (window.after && s.here) { want.length = 0; go(s.x + Math.sin(s.yaw) * s.speed * 0.4, s.z + Math.cos(s.yaw) * s.speed * 0.4); level(s.y, 4 * C.clouds.S); if (sd < 75) { want.push('ShiftLeft'); net(true); } else net(false); }
          else if (h && !play.hidden && !careless) want.push('ShiftLeft');
          if (play.quest === 1 && aim && play.flowing && !(window.after && s.here) && S.phase !== 'surge') { const r = play.flowing.at(p); if (r.part < 0.94) { want.splice(0, want.length, ...want.filter((k) => k !== 'Space' && k !== 'KeyE')); level(r.middle.y, 20); } }
          near.ride = (near.ride ?? 0) + (play.carried > 0.5 ? DT : 0); near.swarms = play.caught; near.row = Math.max(near.row ?? 0, play.row);
          near.hid = (near.hid ?? 0) + (play.hidden ? DT : 0); last.low = Math.min(last.low, f.fuel); near.whirl = (near.whirl ?? 0) + (play.whirl > 0.5 ? DT : 0); near.bloom = (near.bloom ?? 0) + (l.stage === 2 && play.treat.left > 0 && !aim ? DT : 0);
        } else if (id === 'ampyx') {
          const s = play.sim, m = s.me, w = (q, speed) => { const x = q.x - m.x, z = q.z - m.z; go(p.x + x * 10, p.z + z * 10); }; near.line = (near.line ?? 0) + (s.joined >= 0 ? DT : 0); near.most = Math.max(near.most ?? 0, s.joined === 0 ? s.line.length - 1 : 0); near.lead = (near.lead ?? 0) + (s.joined === 0 ? DT : 0); last.low = Math.min(last.low, s.breath);
          const K = s.rake, hd = Math.hypot(s.hunter.x - m.x, s.hunter.z - m.z), danger = s.hunter.target === m && (s.hunter.mood === 'chase' || s.hunter.mood === 'search'); if (danger && !window.wasH2) near.chased = (near.chased ?? 0) + 1; window.wasH2 = danger;
          const patch = s.patches(m).filter((q) => q.left > 0.35).sort((u, v) => Math.hypot(u.x - m.x, u.z - m.z) - Math.hypot(v.x - m.x, v.z - m.z))[0];
          const round = (q) => { let way = Math.atan2(q.x - m.x, q.z - m.z); for (const b of s.bad(m)) { const d = Math.hypot(b.x - m.x, b.z - m.z), t = Math.atan2(b.x - m.x, b.z - m.z), off = Math.atan2(Math.sin(way - t), Math.cos(way - t)); if (d < b.r + 6 && Math.abs(off) < 1.4) way = t + (off >= 0 ? 1.5 : -1.5); } return way; };
          const steer = (way, ease) => { let d = Math.atan2(Math.sin(way - m.yaw), Math.cos(way - m.yaw)); if (ease) d = Math.max(-0.17, Math.min(0.17, d)); const g = m.yaw + d; go(p.x + Math.sin(g) * 9, p.z + Math.cos(g) * 9); };
          if (!careless && K && s.lane(m) < K.wide * 0.6 + 2) { const side = (m.x - K.x) * Math.cos(K.yaw) - (m.z - K.z) * Math.sin(K.yaw) >= 0 ? 1 : -1; steer(Math.atan2(Math.cos(K.yaw) * side, -Math.sin(K.yaw) * side)); want.push('ShiftLeft'); }
          else if (!careless && danger && hd < 14) want.push('Space'); else if (!careless && S.phase === 'surge' && S.push > 0.4 && s.joined >= 0) want.push('Space');
          else if (play.quest === 1) { if (s.joined === 0) steer(round(play.nest), true); }
          else if (s.stale > 0.2) { const b = s.bad(m).sort((u, v) => Math.hypot(u.x - m.x, u.z - m.z) - Math.hypot(v.x - m.x, v.z - m.z))[0]; steer(Math.atan2(m.x - b.x, m.z - b.z)); }
          else if (l.stage > 1 && !careless && s.joined <= 0 && s.line.length < 14 && s.strays.length && T % 60 < 35) { const q = [...s.strays].sort((u, v) => Math.hypot(u.x - m.x, u.z - m.z) - Math.hypot(v.x - m.x, v.z - m.z))[0]; steer(round(q), s.joined === 0); }
          else if (l.stage === 1 && s.joined < 0 && s.line.length > 1 && !careless) { const t = s.line[s.line.length - 1], q = { x: t.x - Math.sin(t.yaw) * 2, z: t.z - Math.cos(t.yaw) * 2 }; steer(round(q)); if (Math.hypot(q.x - m.x, q.z - m.z) > 4) want.push('ShiftLeft'); }
          else if (s.joined > 0) { } else if (patch) { if (Math.hypot(patch.x - m.x, patch.z - m.z) > patch.r * 0.5) steer(round(patch), s.joined === 0); } else go(p.x + Math.sin(m.yaw) * 9, p.z + Math.cos(m.yaw) * 9);
        } else {
          // The clumsy one reacts a third of a second late, aims a little to the side and presses at times that are off.
          const L = l.length, F = play.front, q = window.hand ??= { off: 0, turn: 0, seen: 0, wait: 0, go: 0, away: 0, w: 1 }, late = clumsy ? 0.35 : careless ? 0.1 : 0.05, lurks = l.stage === 1 && !careless; near.hid = (near.hid ?? 0) + (play.hidden ? DT : 0); last.low = Math.min(last.low, l.energy);
          if ((q.turn -= DT) <= 0) { q.turn = 0.7; q.off = clumsy ? (Math.random() - 0.5) * 0.9 : 0; q.w = clumsy ? 0.75 + Math.random() * 0.7 : 1; }
          if (play.held && play.held !== window.wasHeld) { const k = play.held.id + l.stage + (play.sly ? ' ambush' : ''); near[k] = (near[k] ?? 0) + 1; } if (window.wasHeld && !play.held) { const k = l.eaten === window.meals ? 'let go or part' : 'meal'; near[k] = (near[k] ?? 0) + 1; } window.wasHeld = play.held; if (play.lunge && !window.wasL) near.strikes = (near.strikes ?? 0) + 1; window.wasL = play.lunge; window.meals = l.eaten;
          const toward = (x, z, f = 1) => { const d = Math.hypot(x - p.x, z - p.z), w = Math.atan2(x - p.x, z - p.z) + q.off; go(p.x + Math.sin(w) * d, p.z + Math.cos(w) * d, f); };
          const draw = (good) => { if (play.drawn >= 0) { if (play.drawn < Math.min(0.95, q.w) || !(q.go = good ? q.go + DT : 0) || q.go < late) want.push('KeyF'); else q.go = 0; } else if (good && T % 0.3 < 0.2) want.push('KeyF'); }, m = play.mark;
          if (!h) { q.know = 0; q.blunder = undefined; }
          if (l.ready) { if (T % 1 > 0.1) want.push('KeyF'); }
          else if (play.grip && !play.grip.end && (!h || careless || q.blunder)) { q.wait = play.grip.now ? q.wait + DT : clumsy && Math.random() < 0.008 ? 1 : 0; if (q.wait > late) want.push('KeyF'); }
          else if (F && play.quest === 1 && ((play.caught >= play.need && F.gap(p) < 90 + q.off * 60) || F.gap(p) < 6)) { want.push('Space', 'KeyW'); P.controls.yaw = F.angle + Math.PI; near.gap = Math.round(F.gap(p)); }
          else if (!careless && h && !(F && play.quest === 1) && !(q.blunder ??= clumsy && Math.random() < 0.3 ? 1 : 0)) {
            // It lets go of its catch, digs in if there is time, and otherwise swims sideways and turns back when the hunter shoots.
            const id_ = play.hunters.find((o) => o.mind === h).id, far = Math.hypot(h.x - p.x, h.z - p.z); q.know = (q.know ?? 0) + DT;
            if (q.know < late * 1.5) want.push('KeyW'); else if (play.held) { if (T % 0.4 < 0.2) want.push('ShiftLeft'); } else if (play.dug && !play.watched) { } else if (id_ !== 'falciscaris' && l.stage && far > h.how.sight * 0.45 && h.mood === 'notice' && a.altitude < 25) want.push('KeyE');
            else { const back = h.mood === 'dart' && lag > late ? -1 : 1, t = Math.atan2(h.x - p.x, h.z - p.z) + 1.7 * back; go(p.x + Math.sin(t) * 50, p.z + Math.cos(t) * 50); if (h.mood === 'dart' && lag > late) want.push('ShiftLeft'); if (id_ === 'falciscaris') want.push('Space'); if (id_ === 'scorpion') want.push('KeyE'); } }
          else if (!careless && (S.phase === 'surge' || S.phase === 'warning') && !F && !play.dug) level(C.top + L + 12, 2);
          else if (lurks && l.soft < 0.4) { if (play.dug) { if (play.smell > 0 || m) draw(!!m && Math.hypot(m.x - p.x, m.z - p.z) < L * 1.9 + 3); else q.away = 1.6; if (q.away > 0) { q.away -= DT; go(p.x + Math.sin(a.yaw + q.off) * 99, p.z + Math.cos(a.yaw + q.off) * 99); } } else if ((q.away -= DT) > 0) { go(p.x + Math.sin(a.yaw + q.off) * 99, p.z + Math.cos(a.yaw + q.off) * 99); level(floor + 8, 2); } else want.push('KeyE'); }
          else if (!play.held && l.soft < 0.45) {
            const fits = (o) => play.suits(o) && (!F || (F.gap(o) > 70 && F.gap(o) < 330)), t = m && fits(m) ? m : l.stage === 2 && !careless && !F ? play.freshest() ?? play.forage() : F ? C.small.list.filter(fits).sort((u, v) => dist(u) - dist(v))[0] : play.forage();
            if (t) { const up = t.id === 'cephalopod' || t.id === 'drepanoistodus', flat = Math.hypot(t.x - p.x, t.z - p.z), hid = careless || F || play.blind(t), near_ = flat < L * 2.2 + 4;
              if (up && l.stage >= 2 && !careless) { const B = near_ ? 0.4 : 1.6; toward(t.x - Math.sin(t.yaw) * L * B, t.z - Math.cos(t.yaw) * L * B, flat > L * 0.8); level(t.y, L * 0.2); } else { toward(t.x, t.z, flat > L * 0.7); level(careless ? t.y + L * 0.2 : t.y + Math.max(L * 1.3 + 2, flat < 40 ? flat * 0.7 : 0), L * 0.2 + 0.4); }
              draw(m && hid && near_); if (flat > 30 + L * 3) want.push('ShiftLeft'); }
            else { go(p.x + Math.sin(a.yaw + 0.02) * 9, p.z + Math.cos(a.yaw + 0.02) * 9); level(floor + L * 0.6 + 4, 2); } }
          else { go(p.x + Math.sin(a.yaw + 0.02) * 9, p.z + Math.cos(a.yaw + 0.02) * 9); level(floor + L * 0.6 + 6, 2); }
        }
        const wound = l.wound; keys(want); const px = p.x, pz = p.z; P.step(DT, 1); T += DT; if (id === 'ampyx' && l.alive) { const far = Math.hypot(p.x - px, p.z - pz) / l.length; near.jump = Math.max(near.jump ?? 0, +far.toFixed(2)); /* the longest step in one frame, in body lengths */ if (far > 0.5) log.push(`${T.toFixed(0)}s JUMP ${far.toFixed(1)} lengths, storm ${S.phase}`); }
        if (l.stage !== last.stage) { log.push(`${T.toFixed(0)}s ${l.now.name}, ${l.eaten} meals`); last.stage = l.stage; } if (play.quest !== last.quest) { log.push(`${T.toFixed(0)}s quest ${play.quest}`); last.quest = play.quest; } if (l.wound > wound) near.bites = (near.bites ?? 0) + 1; if (l.wound > wound) log.push(`${T.toFixed(0)}s wounded`);
        for (const e of document.querySelectorAll('#tip, #toast')) { const s = e.textContent; if (s && !seen[s] && !/^\d|Caught \d|Feed at the bloom/.test(s)) { seen[s] = 1; log.push(`${T.toFixed(0)}s   "${s.slice(0, 110)}"`); } }
      }
      const l = P.play.life, p = P.animal.position; return { fuel: P.play.feeder?.fuel.toFixed(2), T: Math.round(T), stage: l.stage, eaten: l.eaten, food: l.food, quest: P.play.quest, aim: P.play.aim?.label, x: Math.round(p.x), y: Math.round(p.y), z: Math.round(p.z), deaths: l.deaths, low: +last.low.toFixed(2), near, told: window.told, log: log.splice(0) };
    }, [id, careless, clumsy]); while (!out.done && Date.now() - start < max && (out.log.forEach((x) => console.log(' ', x)), true));
    out.log.forEach((x) => console.log(' ', x)); delete out.log; console.log(id, JSON.stringify(out));
  } finally { await b.close(); srv.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
