// Usage: node tools/ohio.cjs low [careful|careless|calm|touch|new]: a whole life that way, a phone and bumping into things, or without one the basics and the older saves.
// Plays the Ordovician level of the built game through its real controls, and checks that older saved games survive the split into periods.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
(async () => {
  const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' }, dist = path.join(__dirname, '..', 'dist');
  const srv = http.createServer((q, r) => { const f = path.join(dist, path.normalize(q.url.split('?')[0]).replace(/^\/$/, '/index.html')); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': types[path.extname(f)] || 'text/plain' }); r.end(d); }); });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const b = await chromium.launch(), errors = [], base = `http://127.0.0.1:${srv.address().port}/?mode=${process.env.MODE || 'medium'}&straight&quality=${process.argv[2] || 'low'}`, fail = [], check = (ok, what) => { console.log(ok ? 'ok  ' : 'FAIL', what); if (!ok) fail.push(what); };
  // Each game gets a storage of its own, which may start with an older save.
  const open = async (query, save) => {
    const c = await b.newContext({ viewport: { width: 480, height: 270 } }), page = await c.newPage();
    page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error' && !/favicon|404/.test(m.text())) errors.push(m.text()); });
    if (save) await page.addInitScript((s) => { if (!localStorage.getItem('primordial.life')) localStorage.setItem('primordial.life', s); }, JSON.stringify(save));
    await page.goto(base + query); await page.waitForSelector('body.ready', { timeout: 60000 }); return page;
  };
  // Everything a player can do goes through the keys. `P.step` only saves waiting for the clock.
  const helpers = () => {
    const P = window.primordial, key = (k, on) => dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code: k })), held = {};
    window.press = (keys) => { for (const k of ['KeyW', 'KeyE', 'KeyF', 'ShiftLeft', 'Space']) { const on = keys.includes(k); if (!!held[k] !== on) { key(k, on); held[k] = on; } } };
    const along = (b, s) => { const k = b.bend / b.long, a = b.yaw + k * s; return Math.abs(k) < 1e-5 ? { x: b.x + Math.sin(b.yaw) * s, z: b.z + Math.cos(b.yaw) * s } : { x: b.x + (Math.cos(b.yaw) - Math.cos(a)) / k, z: b.z + (Math.sin(a) - Math.sin(b.yaw)) / k }; };
    // One moment of a sensible player, or of a careless one who only ever eats.
    let pick = null, t1 = 0;
    window.got = {}; { const G = P.play, fed = G.fed; G.fed = function (what, worth) { const k = what + this.life.stage + (worth > 1 ? 'x' + worth : '') + (this.herd.grown.body.position.distanceTo(this.player.position) < 75 ? ' by the grown one' : ''); got[k] = (got[k] ?? 0) + 1; return fed.call(this, what, worth); }; } // what it ate at each size
    window.think = (careful) => {
      const G = P.play, L = G.life, p = P.animal.position, S = P.play.sea.community.storm, len = L.length, d = (o) => Math.hypot(o.x - p.x, o.z - p.z), go = (o) => { P.controls.yaw = Math.atan2(p.x - o.x, p.z - o.z); }; // the camera's yaw points back at the player
      if (careful) {
        if (G.hangers.some((h) => ['notice', 'drop', 'grope'].includes(h.mind.mood) && d(h.mind) < h.mind.length + len)) return press(['Space']);
        const s = G.scorpions.find((s) => ['notice', 'chase', 'search'].includes(s.mind.mood) && L.hunted);
        if (s) { const b = s.body.position; if (s.mind.mood === 'chase' && !G.hidden) { P.controls.yaw = Math.atan2(b.x - p.x, b.z - p.z); return press(['KeyW', 'ShiftLeft']); } return press(['KeyE']); }
        if (S.phase === 'surge' || (S.phase === 'warning' && S.clock > 5) || L.wound > 0) return press(['KeyE']);
      }
      if (L.ready) return press(['KeyF']);
      if (G.meal) return press([]);
      const list = G.burrows.list.filter((b) => b.state !== 'gone'), at = (b) => (b.state === 'out' ? { x: b.wx, z: b.wz } : along(b, b.tip)), out = list.filter((b) => b.state === 'out' && d(at(b)) < 30 + len * 3).sort((a, b) => d(at(a)) - d(at(b)))[0];
      const g = G.herd.grown.body.position; if (L.stage === 1 && (!out || d(g) > 60) && t1++ % 600 < 400) { go(g); return press(d(g) < 26 ? [] : ['KeyW']); }
      const bug = L.stage === 3 && G.sea.community.small.bugs.filter((b) => b.act < 0.2 && !b.pinned && d(b) < 150).sort((a, b) => d(a) - d(b))[0]; if (bug) { go(bug); return press(d(bug) < 45 ? ['KeyW', 'ShiftLeft'] : ['KeyW']); }
      if (out) { pick = null; go(at(out)); return press(['KeyW']); }
      if (!pick || pick.b.state !== 'in' || pick.t > 40 || d(at(pick.b)) > 400) pick = { b: list.sort((a, b) => d(at(a)) - d(at(b)))[pick && pick.t > 40 ? 1 : 0], t: 0 }; if (!pick.b) return press(['KeyW']); pick.t += 0.1;
      const q = at(pick.b); go(q); if (L.stage >= 2 && d(q) < len * 0.3) return press(['KeyE']); press(d(q) < len * 0.9 + 3 ? ['KeyW', 'KeyE'] : ['KeyW']);
    };
  };
  const sea = async () => {
    const page = await open('&period=ordovician&manual'); await page.click('#start'); await page.evaluate(helpers);
    const r = await page.evaluate(() => {
      const P = window.primordial, C = P.controls, G = P.play, L = G.life, A = P.animal, p = A.position, out = {}, at = () => [p.x, p.z], far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
      // A full-grown one with nothing after it: walking, hurrying, ploughing, rolling up.
      L.stage = 4; L.length = 37; L.soft = 0; G.finish = -1; P.step(1 / 60, 2); G.sea.community.storm.wait = 1e9;
      const a = at(); press(['KeyW']); P.step(1 / 60, 180); out.walked = far(a, at()); press(['KeyW', 'ShiftLeft']); const h = at(); P.step(1 / 60, 180); out.hurried = far(h, at());
      press(['KeyW', 'KeyE']); const q = at(); P.step(1 / 60, 300); out.ploughed = far(q, at()); out.digging = A.digging; press(['Space', 'KeyW']); P.step(1 / 60, 60); const c = at(); P.step(1 / 60, 60); out.rolled = A.rolled; out.crept = far(c, at()); press([]); P.step(1 / 60, 90); out.opened = A.rolled;
      let worst = 0, t0 = performance.now(), n = 0, most = 0; const solids = G.sea.solids;
      while (performance.now() - t0 < 18000 && n < 400) {
        n++; C.yaw = n < 90 ? 0.4 : Math.sin(n * 12.9898) * 3.1; press(['KeyW', ...(n < 90 || n % 3 === 0 ? ['ShiftLeft'] : []), ...(n > 90 && n % 4 === 0 ? ['KeyE'] : [])]); P.step(1 / 60, 30);
        if (![p.x, p.y, p.z, ...P.camera.position.toArray()].every(Number.isFinite)) { out.broke = n; break; }
        most = Math.max(most, Math.hypot(p.x, p.z)); const q = { x: p.x, z: p.z }, S = A.size; solids.brace(q, A.yaw, A.anatomy.half * S, A.anatomy.width * S, p.y - 0.6 * S, p.y + 1.1 * S, [], false, G.sea.community.low); worst = Math.max(worst, Math.hypot(q.x - p.x, q.z - p.z));
        out.sunk = Math.max(out.sunk ?? -99, P.terrain.height(P.camera.position.x, P.camera.position.z) - P.camera.position.y);
      }
      out.steps = n; out.farthest = most; out.inside = worst; out.ms = (performance.now() - t0) / (n * 30); press([]);
      out.edge = 0; for (const a of [0, 2, 4]) { P.terrain.follow(Math.sin(a) * 1440, Math.cos(a) * 1440); A.place(Math.sin(a) * 1440, Math.cos(a) * 1440, a); C.yaw = a + Math.PI; press(['KeyW', 'ShiftLeft']); P.step(1 / 60, 420); out.edge = Math.max(out.edge, Math.hypot(p.x, p.z)); } press([]); return out;
    });
    console.log(r);
    check(r.walked > 5, 'walks'); check(r.hurried > r.walked, 'hurries'); check(r.digging > 0.3 && r.ploughed > 3 && r.ploughed < r.walked * 5 / 3, 'ploughs, and more slowly than it walks'); check(r.rolled > 0.95 && r.crept < 0.5 && r.opened < 0.1, 'rolls up, stays put and opens again');
    check(r.farthest > 400, 'never gets stuck'); check(!r.broke, 'nothing breaks on a long walk'); check(r.sunk < 0, 'the camera stays above the mud'); check(r.inside < 1, 'solid things are not walked through');
    return page.context().close();
  };
  // Whole lives from 4 cm on, played by the little player above.
  const life = async (careful, calm) => {
    const name = calm ? 'calm sea' : careful ? 'careful life' : 'careless life', page = await open('&period=ordovician&manual'); if (calm) await page.click('#calm'); await page.click('#start'); await page.evaluate(helpers);
    const r = await page.evaluate(([careful]) => {
      const P = window.primordial, G = P.play, L = G.life, out = { stages: [], seen: {}, storms: 0, bites: 0 }; let t = 0, hurt = false, was = 'calm', dead = 0, t0 = performance.now();
      const go = document.querySelector('#again');
      while (t < 1500 && (!L.adult || (!careful && !L.deaths)) && performance.now() - t0 < 70000) {
        // A careless one that grew up unharmed has to try again.
        if (L.adult && !careful) { L.stage = 0; out.stages.length = 0; G.begin(); }
        if (L.alive) { think(careful); dead = 0; } else { press([]); dead += 0.1; out.by ??= G.taker?.body ? 'megalograptus' : 'treptoceras'; if (dead > 4) { P.controls.enabled = true; G.begin(); } }
        P.step(1 / 30, 3); t += 0.1; if (L.wound > 0 !== hurt) { hurt = L.wound > 0; if (hurt) out.bites++; } if (out.stages.length < L.stage) out.stages.push(Math.round(t));
        const s = G.sea.community.storm; if (s.phase !== was) { was = s.phase; if (was === 'surge') out.storms++; }
        for (const m of [...G.hangers, ...G.scorpions].map((h) => { const t = h.hunger ?? G.table.get(h.mind); return t?.other || t?.after || t?.meal ? 'busy' : h.mind.mood; })) out.seen[m] = (out.seen[m] ?? 0) + 1; if (![P.animal.position.x, P.animal.position.y, P.camera.position.y].every(Number.isFinite)) { out.broke = t; break; }
      }
      out.got = window.got; press([]); P.step(1 / 30, 900); out.time = Math.round(t); out.real = Math.round((performance.now() - t0) / 1000); out.stage = L.stage; out.eaten = L.eaten; out.deaths = L.deaths; out.scar = L.scar; out.hunted = L.hunted;
      out.known = Object.fromEntries(['isotelus', 'megalograptus', 'treptoceras', 'oenonites', 'flexicalymene', 'promopalaeaster', 'cyclonema', 'rafinesquina', 'ambonychia', 'carneyella', 'graptolites', 'amorphognathus'].map((k) => [k, G.sea.journal.of(k)])); out.foiled = G.hangers.map((h) => [h.mind.foiled, h.mind.missed]); out.card = document.querySelector('#card')?.textContent.slice(0, 40); return out;
    }, [careful]);
    console.log(name, JSON.stringify(r)); check(!r.broke, `${name}: nothing breaks`);
    if (careful || calm) { check(r.stage === 4, `${name}: grows up in ${r.time} s`); check(!r.hunted && /Fully grown/.test(r.card ?? ''), `${name}: the hunters leave a grown one alone, and the card says so`); check(r.known.isotelus === 3 && r.known.oenonites === 3, `${name}: the database fills in`); }
    if (careful || calm) /* which ones is chance: a life lasts only a few minutes */ check(['flexicalymene', 'promopalaeaster', 'cyclonema', 'rafinesquina', 'ambonychia', 'carneyella', 'graptolites', 'amorphognathus'].filter((k) => r.known[k] >= 1).length >= 3, `${name}: several of the small neighbours are met along the way`);
    if (calm) check(r.known.treptoceras >= 1 && r.known.megalograptus >= 1, 'calm sea: both hunters come by to be looked at'); if (calm) check(r.deaths === 0 && !r.seen.chase && !r.seen.drop, 'calm sea: no hunting'); else if (careful) { check(r.storms >= 1, 'a storm passes'); check(r.known.megalograptus >= 1 && r.known.treptoceras >= 1, 'both hunters are met'); check(r.deaths <= 3, `careful life: ${r.deaths} deaths`); } else check(r.deaths >= 1, 'careless life: gets eaten');
    await page.reload(); await page.waitForSelector('body.ready'); const save = await page.evaluate(() => JSON.parse(localStorage.getItem('primordial.life')));
    check(save.period === 'ordovician' && save.lives.isotelus?.stage === r.stage, `${name}: the life is saved`); return page.context().close();
  };
  // A phone: what the stick and the Hurry button do, with real touches. Then walks into solid things at several sizes.
  const touch = async () => {
    const c = await b.newContext({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true }), page = await c.newPage(); page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(base + '&period=ordovician&manual'); await page.waitForSelector('body.ready', { timeout: 60000 }); await page.click('#start'); await page.waitForTimeout(1200);
    await page.evaluate(() => { const G = window.primordial.play; G.life.grace = 1e9; G.life.stage = 2; G.life.length = 15; G.sea.community.storm.wait = 1e9; });
    const mid = async (id, n) => { const r = await page.locator(id).boundingBox(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, id: n }; }, cdp = await c.newCDPSession(page), send = (type, ...touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
    const rest = await mid('#stick', 1), full = { ...rest, y: rest.y - 82 }, hurry = await mid('#dash', 2), wait = (ms) => page.waitForTimeout(ms);
    const speed = () => page.evaluate(() => { const P = window.primordial, p = P.animal.position; P.step(1 / 60, 60); const x = p.x, z = p.z; P.step(1 / 60, 20); return Math.hypot(p.x - x, p.z - z) * 3; }), v = {};
    await send('touchStart', rest); await send('touchMove', full); v.stick = await speed(); await send('touchStart', full, hurry); await wait(400); v.held = await speed(); await send('touchEnd', hurry); v.let = await speed();
    await send('touchStart', full, hurry); await wait(50); await send('touchEnd', hurry); v.tapped = await speed(); await send('touchEnd', full); v.stopped = await speed(); v.on = await page.evaluate(() => window.primordial.controls.dash); await send('touchStart', hurry); await wait(400); v.alone = await speed(); await send('touchEnd', hurry); console.log(v);
    const fast = (x) => x > v.stick * 1.5; check(v.stick > 3 && fast(v.held) && !fast(v.let), 'touch: Hurry is faster than the stick pushed all the way, while it is held'); check(fast(v.tapped) && v.stopped < 0.5 && !v.on, 'touch: a tap on Hurry lasts until the stick is let go'); check(fast(v.alone), 'touch: Hurry on its own goes straight ahead');
    const bumps = await page.evaluate(() => {
      const P = window.primordial, G = P.play, L = G.life, A = P.animal, p = A.position, key = (code, on) => dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code })), all = {};
      for (const [stage, run] of [[0, true], [2, true], [4, false], [4, true]]) for (const tall of [false, true]) {
        L.stage = stage; L.length = L.now.length; const r = { met: 0, back: 0, turned: 0, over: 0, stopped: 0, slid: 0 };
        for (const o of G.sea.rocks.filter((o) => Math.hypot(o.x, o.z) < 900 && (tall ? o.h > 9 : o.h < L.length * 0.13 + 1)).slice(0, 14)) {
          const a = r.met * 2.4, off = ((r.met % 5) - 2) * 0.2 * o.wide, D = o.wide + L.length * 0.5 + 6, s = Math.sin(a), c = Math.cos(a), x = o.x - s * D + c * off, z = o.z - c * D - s * off; let most = -1e9, on = 0;
          P.terrain.follow(x, z); A.place(x, z, a); G.scorpions[0].body.place(x + 900, z, 0); key('KeyW', true); if (run) key('ShiftLeft', true);
          for (let i = 0; i < 240; i++) { P.controls.yaw = a + Math.PI; P.step(1 / 60, 1); on = (p.x - x) * s + (p.z - z) * c; most = Math.max(most, on); r.back = Math.max(r.back, most - on); r.turned = Math.max(r.turned, Math.abs(Math.atan2(Math.sin(A.yaw - a), Math.cos(A.yaw - a)))); }
          key('KeyW', false); key('ShiftLeft', false); r.met++; if (on <= D + 2) r.stopped++; else if (Math.abs((p.x - o.x) * c - (p.z - o.z) * s) < o.wide * 0.7) r.over++; else r.slid++;
        }
        all[`${L.length} cm ${run ? 'hurrying' : 'walking'}, ${tall ? 'tall' : 'low'} things`] = r;
      } return all;
    });
    console.log(bumps); const met = Object.values(bumps).filter((r) => r.met); check(met.length >= 5 && met.every((r) => r.back < 0.5 && r.turned < 0.05), 'nothing solid throws the animal back or turns it');
    const all = Object.entries(bumps), some = (w, k) => all.filter(([n]) => n.includes(w)).reduce((a, [, r]) => a + r[k], 0); for (const r of [all.find(([n]) => n.startsWith('4 cm') && n.includes('tall'))[1]]) r.over = r.met = 0; /* the smallest fits between the branches */ check(some('tall', 'over') <= some('tall', 'met') * 0.1, 'tall things are not walked through'); check(some('37 cm hurrying, low', 'over') >= some('37 cm hurrying, low', 'met') * 0.7, 'a grown one walks over low things');
    return c.close();
  };
  // The clam, the discs and the drifting colonies, met on foot, then the cards about animals from elsewhere, all through real keys and clicks.
  const newest = async () => {
    const page = await open('&period=ordovician&manual'); await page.click('#start'); await page.evaluate(helpers);
    const r = await page.evaluate(() => {
      const P = window.primordial, G = P.play, L = G.life, A = P.animal, p = A.position, J = G.sea.journal, B = P.community.small.settlers, out = {}, of = () => ['ambonychia', 'carneyella', 'graptolites', 'amorphognathus'].map((k) => J.of(k)); L.stage = 2; L.length = 15; L.grace = 1e9; G.sea.community.storm.wait = 1e9;
      const go = (o, sec, from = 45) => { const h = Math.atan2(-o.x, -o.z), x = o.x + Math.sin(h) * from, z = o.z + Math.cos(h) * from; P.terrain.follow(x, z); A.place(x, z, h + Math.PI); P.controls.yaw = h; press([]); P.step(1 / 30, 30); press(['KeyW']); for (let i = 0; i < sec * 30; i++) { P.controls.yaw = Math.atan2(p.x - o.x, p.z - o.z); P.step(1 / 30, 1); } press([]); P.step(1 / 30, 60); };
      const guests = B.held.filter((h) => h.guest && Math.hypot(h.x, h.z) < 1200); go(guests[0], 7); out.clam = of(); out.held = B.held.length; out.stuck = B.stuck.length; for (const s of B.stuck.slice(0, 7)) go(s, 5); out.discs = of(); for (let i = 0; i < 6 && J.of('graptolites') < 3; i++) { const s = B.swarms.find((s) => !s.met) ?? B.swarms[0]; go(s, 5); } out.all = of(); out.fine = [p.x, p.y, p.z].every(Number.isFinite); return out;
    });
    console.log(r); check(r.fine && r.clam[0] >= 2, 'a clam shuts and is written down'); check(r.discs[1] >= 2, 'discs are found on shells'); check(r.all[2] >= 2, 'drifting colonies are met');
    await page.click('#book'); await page.click('#shelf [data-away]'); const seen = []; for (const id of ['isotelusrex', 'farPentecopterus', 'farAegirocassis', 'astraspis', 'sacabambaspis', 'promissum']) { await page.click(`#shelf [data-id=${id}]`); await page.waitForTimeout(150); seen.push(await page.evaluate((id) => window.primordial.studio.shown === id && document.querySelectorAll('#entry li').length >= 3 && !!document.querySelector('#entry svg') && document.activeElement?.dataset.id === id, id)); }
    check(seen.every(Boolean), `every card from far away opens with its animal: ${seen}`); await page.click('#shelf .far'); check(await page.locator('#shelf [data-away]').count() === 1 && await page.locator('#shelf button').count() === 13, 'and back to the animals of this sea'); await page.click('#closebook'); check(!(await page.evaluate(() => document.body.classList.contains('reading'))), 'the database closes');
    return page.context().close();
  };
  const older = async (save, name, test) => { const page = await open('', save); const got = await page.evaluate(() => ({ id: window.primordial.play.id, stage: window.primordial.play.life.stage })); check(test(got), `${name}: ${JSON.stringify(got)}`); await page.context().close(); };
  const only = process.argv[3]; await Promise.all(only === 'careful' ? [life(true)] : only === 'careless' ? [life(false)] : only === 'calm' ? [life(true, true)] : only === 'touch' ? [touch()] : only === 'new' ? [newest()] : [sea(), older({ life: { stage: 2, eaten: 5 } }, 'a save from the first version', (g) => g.id === 'olenoides' && g.stage === 2), older({ lives: { pikaia: { stage: 1 }, olenoides: { stage: 3 } }, animal: 'pikaia', journal: {} }, 'a save from the last version', (g) => g.id === 'pikaia' && g.stage === 1)]);
  check(!errors.length, `no errors ${errors.join('; ')}`); await b.close(); srv.close(); if (fail.length) process.exit(1);
})().catch((e) => { console.error(e); process.exit(1); });
