// Plays the built game through its real controls, then runs a long random walk and checks that nothing breaks.
// Arguments: careless, trilobite, swimmers, pikaia, anomalocaris; quick leaves out all but the lives, and from=2 starts them at that size.
const FROM = +(process.argv.find((a) => a.startsWith('from=')) || 'from=0').slice(5);
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
(async () => {
  const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' }, dist = path.join(__dirname, '..', 'dist');
  const srv = http.createServer((q, r) => { const f = path.join(dist, path.normalize(q.url.split('?')[0]).replace(/^\/$/, '/index.html')); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': types[path.extname(f)] || 'text/plain' }); r.end(d); }); });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const b = await chromium.launch(), page = await b.newPage({ viewport: { width: 480, height: 270 } }), errors = [];
  page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error' && !/favicon|404/.test(m.text())) errors.push(m.text()); });
  await page.goto(`http://127.0.0.1:${srv.address().port}/?mode=${process.env.MODE || 'medium'}&straight&quality=${process.argv[2] || 'low'}`); await page.waitForSelector('body.ready', { timeout: 40000 });
  await page.click('#start');
  const at = () => page.evaluate(() => [...window.primordial.animal.position.toArray(), window.primordial.animal.altitude, window.primordial.animal.digging]);
  // Software rendering is slow, so advance the game clock by hand while real keys are held down.
  const hold = async (key, seconds) => { await page.keyboard.down(key); await page.evaluate((n) => window.primordial.step(1 / 60, n), seconds * 60); const r = await at(); await page.keyboard.up(key); return r; };
  const a = await at(), c = await hold('KeyW', 3), d = await hold('Space', 2);
  await page.evaluate(() => window.primordial.step(1 / 60, 240)); const e = await hold('KeyE', 1);
  const triangles = await page.evaluate(() => { const P = window.primordial; P.renderer.setAnimationLoop(null); P.renderer.info.autoReset = false; P.renderer.info.reset(); P.render(); return P.renderer.info.render.triangles; });
  const quick = process.argv.includes('quick'), soak = quick ? null : await page.evaluate(() => {
    const P = window.primordial; P.renderer.setAnimationLoop(null); const keys = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyE', 'Space', 'ShiftLeft'], t = performance.now(); let worst = 0, sink = 9;
    for (let i = 0; i < 250; i++) {
      const k = keys[(i * 7 + (i >> 2)) % 7]; dispatchEvent(new KeyboardEvent('keydown', { code: k }));
      const s = performance.now(); P.step(1 / 60, 20); worst = Math.max(worst, (performance.now() - s) / 20);
      if (i % 3 === 2) keys.forEach((x) => dispatchEvent(new KeyboardEvent('keyup', { code: x })));
      const p = P.animal.position; if (![p.x, p.y, p.z, P.animal.yaw, ...P.camera.position.toArray()].every(Number.isFinite)) return 'broke at ' + i;
      if (Math.hypot(p.x, p.z) > 401) return 'left the world'; sink = Math.min(sink, p.y - P.terrain.height(p.x, p.z));
    }
    return { simulatedSeconds: 83, msPerStep: +((performance.now() - t) / 5000).toFixed(2), worst: +worst.toFixed(2), lowestAboveMud: +sink.toFixed(2) };
  });
  // A simple bot lives whole lives through the same keys a person uses: find worms, dig, eat, moult, run from hunters.
  const lives = !process.argv.includes('swimmers') ? await page.evaluate(([careless, from]) => {
    const P = window.primordial, L = P.play.life, C = P.controls, W = P.play.worms, down = new Set(), log = [], t0 = performance.now();
    const key = (k, on) => { if (on === down.has(k)) return; on ? down.add(k) : down.delete(k); dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code: k })); };
    ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyE', 'Space', 'ShiftLeft'].forEach((k) => dispatchEvent(new KeyboardEvent('keyup', { code: k })));
    Object.assign(L, { stage: from, food: 0, deaths: 0, eaten: 0, scar: 0 }); L.restart(); P.play.begin();
    let hid = 0, ticks = 0, t = 0, bites = 0, was = 0, hunts = 0, stage = from, chased = false;
    while (t < 900 && performance.now() - t0 < 30000 && !(L.adult && L.soft === 0)) {
      const p = P.animal.position, near = P.play.hunters.map((h) => ({ m: h.mind.mood, d: Math.hypot(h.body.position.x - p.x, h.body.position.z - p.z), h })).sort((a, b) => a.d - b.d)[0];
      if (!L.alive) { const by = P.play.overheadTook ? "Anomalocaris" : "Sidneyia"; P.step(1 / 60, 150); t += 2.5; document.getElementById("again").click(); log.push(`died ${Math.round(t)}s at ${L.now.length} by ${by}`); continue; }
      const stem = P.play.sea.rocks.filter((r) => Math.hypot(r.x, r.z) < 400).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0]; if (P.play.hidden) hid++; ticks++;
      const flee = !careless && L.hunted && (near.m === 'chase' || near.m === 'notice') && near.d < 34; if (flee && !chased) hunts++; chased = flee;
      const M = P.community.swarms.find((s) => s.id === 'marrella').shoal.list, by = (a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z), fry = L.stage >= 2 && !L.ready ? M.filter((f) => f.alive && !f.held && f.y - p.y < 4).sort(by)[0] : null, chase = fry && Math.hypot(fry.x - p.x, fry.z - p.z) < 45;
      const w = L.stage < 1 ? { ...P.play.scraps.list.filter((c) => c.left > 0).sort(by)[0], state: 'scrap' } : chase ? { x: fry.x, z: fry.z, state: 'fry' } : W.list.filter((x) => x.state !== 'gone').sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0], d = Math.hypot(w.x - p.x, w.z - p.z);
      const cover = !careless && !P.play.hidden && (flee || L.soft > 0), rest = !careless && L.soft > 0 && P.play.hidden, go = cover ? Math.atan2(stem.x - p.x, stem.z - p.z) : flee ? Math.atan2(p.x - near.h.body.position.x, p.z - near.h.body.position.z) : Math.atan2(w.x - p.x, w.z - p.z);
      C.yaw = go + Math.PI; const dig = !flee && !cover && !L.ready && w.state === 'buried' && d < L.length * 0.35 + 0.4;
      key('KeyF', !flee && L.ready); key('KeyE', dig); key('ShiftLeft', flee && !P.play.hidden); key('Space', w.state === 'fry' && !flee && !cover ? d < L.length * 0.35 + 3 && P.animal.stamina > 0.25 : flee && !cover && near.d < 8 && P.animal.stamina > 0.1); key('KeyW', cover || (!P.play.hidden && flee) || (!flee && !rest && !dig && !L.ready && !(w.state === 'scrap' && d < 1))); P.step(1 / 60, 6); t += 0.1;
      if (L.wound > was) bites++; was = L.wound; if (L.stage !== stage) { stage = L.stage; log.push(`moulted ${Math.round(t)}s to ${L.now.length}`); }
      if (![p.x, p.y, p.z].every(Number.isFinite)) return 'broke';
    }
    return { careless, seconds: Math.round(t), hiddenShare: +(hid / ticks).toFixed(2), stage: L.stage, eaten: L.eaten, deaths: L.deaths, bites, hunts, log, journal: P.journal.save(), saved: !!localStorage.getItem('primordial.life') };
  }, [process.argv.includes('careless'), FROM]) : { stage: 1, saved: true };
  // The two swimmers, lived through the same keys: Pikaia grazes and hides, Anomalocaris chases and grabs.
  const swimmer = (id, seconds) => page.evaluate(([id, seconds, careless, from]) => {
    const P = window.primordial, C = P.controls, down = new Set(), log = [], t0 = performance.now(); document.body.classList.remove('card');
    const key = (k, on) => { if (on === down.has(k)) return; on ? down.add(k) : down.delete(k); dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code: k })); };
    P.choose(id); const L = P.play.life; Object.assign(L, { stage: from, food: 0, deaths: 0, eaten: 0 }); P.play.begin(); let t = 0, stage = from, hunts = 0, was = false, bites = 0, hurt = 0, tap = 0, tries = 0;
    while (t < seconds && performance.now() - t0 < 32000 && !L.adult) {
      const p = P.animal.position;
      if (!L.alive) { key('KeyW', false); P.step(1 / 60, 150); t += 2.5; document.getElementById('again').click(); log.push(`died ${Math.round(t)}s at ${L.now.length}`); continue; }
      if (id === 'pikaia') {
        const o = P.play.overhead, m = o.mind.mood, S = P.play.snapper, sn = L.stage < 1 && (S.mood === 'notice' || S.mood === 'dart'), danger = !careless && (sn || m === 'notice' || m === 'stoop' || m === 'strike'), q = sn ? S : o.move.position; if (danger && !was) hunts++; was = danger;
        const c = P.play.food.list.filter((c) => c.left > 0).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0], r = P.play.sea.rocks.filter((r) => Math.hypot(r.x, r.z) < 400).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
        const near = Math.hypot(r.x - p.x, r.z - p.z), inside = near < r.r + 1.6, side = Math.atan2(q.x - p.x, q.z - p.z) + 1.57, go = m === 'strike' || (sn && S.mood === 'dart') ? side : danger ? Math.atan2(r.x - p.x, r.z - p.z) : Math.atan2(c.x - p.x, c.z - p.z), d = Math.hypot(c.x - p.x, c.z - p.z);
        C.yaw = (danger || d > c.r * 0.7 ? go : P.animal.yaw + 0.9) + Math.PI; key('KeyW', !danger || !inside); // it only feeds while it glides on, so it goes round in circles
        const high = c.high ? P.terrain.height(p.x, p.z) + c.high + 1.5 : -99; key('KeyE', high > 0 || c.high ? p.y > high + 1 : P.animal.altitude > 1.6 || (L.stage >= 1 && d < c.r)); if (!danger && c.high) key('Space', p.y < high - 0.5); else key('Space', false); key('ShiftLeft', (sn && S.mood === 'dart') || m === 'strike' || (danger && near < 25));
      } else {
        const f = [...P.play.shoal.list, ...[...P.community.all()].filter((a) => a.id !== 'marrella' && ['waptia', 'metaspriggina', 'opabinia', 'sanctacaris'].includes(a.id)).map((a) => a.fish || Object.assign(a.loner, { alive: true }))].filter((f) => f.alive && !P.play.sea.rocks.some((r) => Math.hypot(r.x - f.x, r.z - f.z) < r.r + 1.5)).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0]; tap -= 0.1; const E = P.play.elder, em = E.mind.mood, hide = !careless && L.stage < 1 && em !== 'cruise' && em !== 'climb';
        if (f) { const d = Math.hypot(f.x - p.x, f.z - p.z), lead = Math.min(0.5, d / 40); C.yaw = Math.atan2(f.x + Math.sin(f.yaw) * f.speed * lead - p.x, f.z + Math.cos(f.yaw) * f.speed * lead - p.z) + Math.PI; const dy = f.y + L.length * 0.05 - p.y; key('Space', dy > 2); key('KeyE', dy < -2); key('ShiftLeft', d < 60 && d > L.length * 0.6); const snap = d < L.length * 0.95 && tap <= 0; if (snap) { tap = 1; tries++; } key('KeyF', L.ready || snap); }
        key('KeyW', !L.ready); if (hide) { if (!was) hunts++; const r = P.play.sea.rocks.filter((r) => Math.hypot(r.x, r.z) < 400).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0], q = E.move.position, dr = Math.hypot(r.x - p.x, r.z - p.z); C.yaw = (em === 'strike' ? Math.atan2(q.x - p.x, q.z - p.z) + 1.57 : Math.atan2(r.x - p.x, r.z - p.z)) + Math.PI; key('KeyW', em === 'strike' || dr > r.r + 1); key('ShiftLeft', em === 'strike' || dr > 12); key('KeyE', p.y > r.top - 2); key('Space', false); } was = hide;
      }
      P.step(1 / 60, 6); t += 0.1; if (L.wound > hurt) { bites++; log.push(`bitten ${Math.round(t)}s`); } hurt = L.wound; if (L.stage !== stage) { stage = L.stage; log.push(`grew ${Math.round(t)}s to ${L.now.length}`); }
      if (![p.x, p.y, p.z, ...P.camera.position.toArray()].every(Number.isFinite)) return 'broke';
    }
    [...down].forEach((k) => key(k, false)); return { id, seconds: Math.round(t), stage: L.stage, eaten: L.eaten, deaths: L.deaths, bites, hunts, tries, msPerStep: +((performance.now() - t0) / (t * 60)).toFixed(2), log };
  }, [id, seconds, process.argv.includes('careless'), FROM]);
  const swimmers = process.argv.includes('trilobite') ? []  : await (async (only) => { const r = []; for (const id of ['pikaia', 'anomalocaris']) if (!only || only === id) r.push(await swimmer(id, 700)); return r; })(process.argv.find((a) => a === 'pikaia' || a === 'anomalocaris')); console.log(JSON.stringify(swimmers, null, 1));
  if (swimmers.some((s) => typeof s === 'string' || s.stage < 1)) process.exitCode = 1;
  if (quick) { console.log(JSON.stringify(process.argv.includes('trilobite') ? { ...lives, journal: 0 } : 0), errors); process.exit(0); }
  const old = await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('primordial.life')); return Object.keys(s.lives); }); console.log('saved lives', old.join(', '));
  // The database pauses the sea and opens on what was found.
  const guide = await page.evaluate(() => { const P = window.primordial; document.body.classList.remove('card'); dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyC' })); const x = P.animal.position.x, open = P.guide.open; P.step(1 / 60, 60); const paused = P.animal.position.x === x, title = document.querySelector('#entry h2').textContent, links = document.querySelectorAll('#entry a').length; dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape' })); return { open, paused, title, links, closed: !P.guide.open }; });
  console.log(JSON.stringify({ lives, guide }, null, 1));
  if (typeof lives === 'string' || lives.stage < 1 || !lives.saved || !guide.open || !guide.paused || !guide.closed) process.exitCode = 1;
  const walked = Math.hypot(c[0] - a[0], c[2] - a[2]);
  console.log({ triangles, walked: +walked.toFixed(2), swamTo: +d[3].toFixed(2), digging: +e[4].toFixed(2), soak, errors });
  await b.close(); srv.close();
  if (walked < 5 || d[3] < 3 || e[4] < 0.3 || typeof soak === 'string' || errors.length) process.exit(1);
})().catch((e) => { console.error(e); process.exit(1); });
