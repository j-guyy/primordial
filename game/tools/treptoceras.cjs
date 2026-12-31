// Usage: node tools/treptoceras.cjs low [careful|clumsy|careless|calm|touch]: a whole life that way, or a phone, or without one bumping into things.
// Plays the life of Treptoceras in the built game through its real controls.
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
  // A little player: it steers with the camera, hangs over food, and drops on it. The careful one also gets out of the way.
  const helpers = () => {
    const P = window.primordial, held = {}; let tapped = false, pick = null, since = 0;
    window.press = (keys) => { for (const k of ['KeyW', 'KeyE', 'KeyF', 'ShiftLeft', 'Space']) { const on = keys.includes(k); if (!!held[k] !== on) { dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code: k })); held[k] = on; } } };
    // Like a person who is new to it: looks up now and then, steers past the food, gets the height wrong, drops late, and takes a second or two to notice a hunter.
    const q = { left: 0, still: false, off: 0, up: 0, seen: 0, alarm: 0, slow: 1.5, sure: 0.5, aware: false }; let shot = 0;
    const steer = (food, d, far) => { const G = P.play, S = G.life.stage; if (!G.untried) return food; const q = G.newFood(); if (S === 3 && q && far(q) < 160) return G.loot ? [{ x: q.x, z: q.z, o: G.scorpions[0].hunger.meal }] : far(q) > 45 ? [{ x: q.x, z: q.z, o: 'trail' }] : food; if (S === 2 && q && G.herd.young.body.rolled < 0.3) return [{ x: q.x, z: q.z, o: G.herd.young }]; return S === 1 && q && far(q) > 40 ? [{ x: q.x, z: q.z, o: 'trail' }] : food; }; // follows the arrow to the new food of its size
    window.clumsy = () => {
      const G = P.play, L = G.life, d = G.diver, S = G.sea.community.storm, len = L.length, far = (o) => Math.hypot(o.x - d.x, o.z - d.z), keys = [], s = G.scorpions[0], level = (h) => { if (d.height < h - 2 - len * 0.1) keys.push('Space'); else if (d.height > h + 2 + len * 0.15) keys.push('KeyE'); };
      const giant = !G.aimed && !G.prize && G.giant.hunting, sign = G.giant.mood === 'spread' && giant ? G.giant.lock : G.spring.state === 'crouch' ? s.body.position : null, claws = !s.hunger.other && !s.hunger.meal && ['notice', 'chase'].includes(s.mind.mood) && far(s.body.position) < s.body.size * 13 * 3; shot -= 0.1;
      q.sign = sign ? (q.sign ?? 0) + 0.1 : 0; if (!sign) q.late = 0.3 + Math.random() * 0.7; else if (L.hunted && q.sign > q.late) { P.controls.yaw = Math.atan2(sign.x - d.x, sign.z - d.z) + q.off * 2; const jet = shot <= 0; if (jet) shot = 0.6; return press(['KeyW', ...(jet ? ['ShiftLeft'] : [])]); }
      if (giant || claws || S.phase === 'surge') { if ((q.alarm += 0.1) > q.slow) { if (L.hunted && giant) { P.controls.yaw = Math.atan2(G.giant.x - d.x, G.giant.z - d.z) + q.off; return press(['KeyW', ...(d.height > len * 0.4 ? ['KeyE'] : [])]); } if (L.hunted && claws) { const jet = shot <= 0 && d.breath > 0.5; if (jet) shot = 1; return press(['Space', 'KeyW', ...(jet ? ['ShiftLeft'] : [])]); } if (S.phase === 'surge') { level(len * 1.6 + 16); return press(keys); } } } else { q.alarm = 0; q.slow = 0.9 + Math.random() * 1.4; }
      if (G.meal || d.mode !== 'hang') return press([]);
      if ((q.left -= 0.1) <= 0) { q.still = !q.still && Math.random() < 0.6; q.left = q.still ? 0.4 + Math.random() * 0.9 : 0.6 + Math.random() * 1; q.off = (Math.random() - 0.5) * 1.1; q.up = (Math.random() - 0.4) * (4 + len * 0.6); }
      const u = G.below(); q.seen = u?.sure && !u.shut ? q.seen + 0.1 : 0; if (q.seen > q.sure || Math.random() < 0.004) { q.seen = 0; q.sure = 0.25 + Math.random() * 0.5; out.drops = (out.drops ?? 0) + 1; return press(['KeyF']); }
      let food = [...G.burrows.list.filter((b) => b.state === 'out').map((b) => ({ x: b.wx, z: b.wz, o: b })), ...G.sea.community.small.bugs.filter((b) => b.act < 0.3 && !b.pinned).map((b) => ({ x: b.x, z: b.z, o: b })), ...(L.stage >= 2 && G.herd.young.body.rolled < 0.3 ? [{ x: G.herd.young.body.position.x, z: G.herd.young.body.position.z, o: G.herd.young }] : [])].sort((a, b) => far(a) - far(b)); food = steer(food, d, far);
      since += 0.1; let to = food.find((f) => f.o === pick); if (!to || since > 25) { to = food[since > 25 ? 1 : 0] ?? food[0]; pick = to?.o; since = 0; } if (!to) return press(['KeyW']);
      const near = far(to) < d.reach * 3, off = near ? q.off * 0.8 : q.off * 0.5; P.controls.yaw = Math.atan2(d.x - to.x, d.z - to.z) + off; level(Math.max(2, len * (to.o === G.herd.young ? 1.2 : 0.6) + 4 + q.up)); if (!(q.still && near)) keys.push('KeyW'); press(keys);
    }; window.out = {};
    window.think = (careful) => {
      const G = P.play, L = G.life, d = G.diver, S = G.sea.community.storm, len = L.length, far = (o) => Math.hypot(o.x - d.x, o.z - d.z), go = (o) => { P.controls.yaw = Math.atan2(d.x - o.x, d.z - o.z); }, keys = [];
      const level = (h) => { if (d.height < h - 1) keys.push('Space'); else if (d.height > h + 1 + len * 0.1) keys.push('KeyE'); };
      const s = G.scorpions[0], hunted = L.hunted && careful;
      const cover = () => [...G.sea.community.tall.filter((o) => o.top - d.floor > len * 0.5), ...G.sea.rocks.filter((o) => o.top - d.floor > len * 0.5)].sort((a, b) => far(a) - far(b))[0], dodge = (o) => { P.controls.yaw = Math.atan2(o.x - d.x, o.z - d.z); tapped = !tapped; return press(['KeyW', ...(tapped && d.breath >= 0.5 ? ['ShiftLeft'] : [])]); }, mine = hunted && !G.aimed && !G.prize;
      if (mine && ['spread', 'grab'].includes(G.giant.mood)) return Math.hypot(G.giant.lock.x - d.x, G.giant.lock.z - d.z) < G.giant.grasp + 2 ? dodge(G.giant.lock) : press(['KeyW']);
      if (mine && ['notice', 'reach'].includes(G.giant.mood)) { const o = cover(); if (o && far(o) < 45 + len) { if (G.covered > 0) return press(d.height > 2 ? ['KeyE'] : []); go(o); level(len * 0.3); if (d.height > len * 0.3 + 3) keys.push('KeyE'); return press([...keys, 'KeyW']); } }
      if (hunted && G.spring.state === 'crouch') return dodge(s.body.position);
      if (hunted && ['notice', 'chase'].includes(s.mind.mood) && far(s.body.position) < s.body.size * 30) { P.controls.yaw = Math.atan2(s.body.position.x - d.x, s.body.position.z - d.z); tapped = !tapped; return press(['KeyW', 'Space', ...(d.breath > (far(s.body.position) < s.body.size * 9 ? 0.5 : 0.99) && tapped ? ['ShiftLeft'] : [])]); }
      if (careful && (S.phase === 'surge' || S.phase === 'warning')) { level(len * 2 + 20); return press(keys); }
      if (G.meal || d.mode !== 'hang') return press([]);
      let food = [...G.burrows.list.filter((b) => b.state === 'out').map((b) => ({ x: b.wx, z: b.wz, o: b })), ...G.sea.community.small.bugs.filter((b) => b.act < 0.3).map((b) => ({ x: b.x, z: b.z, o: b })), ...(L.stage >= 2 && G.herd.young.body.rolled < 0.3 ? [{ x: G.herd.young.body.position.x, z: G.herd.young.body.position.z, o: G.herd.young }] : [])].sort((a, b) => far(a) - far(b));
      const loot = L.stage >= 3 && G.scorpions[0].hunger.meal, q = loot && (loot.bug ?? loot.grazer.body.position); if (q && far(q) < 160) food.unshift({ x: q.x, z: q.z, o: pick = loot }); food = steer(food, d, far);
      since += 0.1; let to = food.find((f) => f.o === pick); if (!to || since > 25) { to = food[since > 25 ? 1 : 0] ?? food[0]; pick = to?.o; since = 0; } if (!to) return press(['KeyW']);
      const u = G.below(); if (u?.sure && !u.shut && d.height < len * 1.2 + 6) { tapped = !tapped; return press(tapped ? ['KeyF'] : []); }
      go(to); level(to.o === G.herd.young ? len * 1.18 + 2 : len * 0.5 + 3); if (far(to) > d.reach * 0.6) keys.push('KeyW'); press(keys);
    };
  };
  const enter = async (page) => { await page.evaluate(() => window.primordial.choose('treptoceras')); await page.evaluate(helpers); };
  const life = async (careful, calm, clumsy) => {
    const name = calm ? 'calm sea' : clumsy ? 'clumsy life' : careful ? 'careful life' : 'careless life', page = await open('&period=ordovician&manual'); if (calm) await page.click('#calm'); await page.click('#start'); await enter(page);
    const r = await page.evaluate(([careful, clumsy]) => {
      const P = window.primordial, G = P.play, L = G.life, out = { stages: [], seen: {}, storms: 0, bites: [], by: [], meals: {} }; let last = [], t = 0, hurt = false, was = 'calm', dead = 0, chewing = false, sprang = 'none', closed = '', t0 = performance.now();
      while (t < 1500 && (!L.adult || (!careful && !L.deaths)) && performance.now() - t0 < 160000) {
        if (L.adult && !careful) { L.stage = 0; out.stages.length = 0; G.begin(); }
        if (L.alive) { clumsy ? window.clumsy() : think(careful); dead = 0; } else { press([]); if (!dead) out.by.push(G.taker); dead += 0.1; if (dead > 4) { P.controls.enabled = true; G.begin(); } }
        P.step(1 / 30, 3); t += 0.1; if (L.wound > 0 !== hurt) { hurt = L.wound > 0; if (hurt) out.bites.push([Math.round(t), G.giant.mood === 'leave' ? 'giant' : G.sea.community.storm.push > 0.3 ? 'surge' : 'scorpion', Math.round(G.diver.height)]); } if (out.stages.length < L.stage) out.stages.push(Math.round(t));
        const H = G.scorpions[0].hunger; if (!!H.meal !== !!out.dining) { out.dining = !!H.meal; if (H.meal && L.stage >= 3) { const g = H.meal.bug ?? H.meal.grazer.body.position; (out.catches ??= []).push([Math.round(t), Math.round(Math.hypot(g.x - G.diver.x, g.z - G.diver.z)), H.meal.bug ? 'bug' : 'grazer', Math.round(H.eat)]); } }
        if (!!G.meal !== chewing) { chewing = !!G.meal; if (chewing) { const k = (G.meal.loot ? 'loot' : Object.keys(G.meal)[0]) + L.stage; out.meals[k] = (out.meals[k] ?? 0) + 1; if (!out.first?.[k]) (out.first ??= {})[k] = Math.round(t); } }
        if (G.spring.state !== sprang) { sprang = G.spring.state; if (sprang === 'up') out.leaps = (out.leaps ?? 0) + 1; } if (!G.aimed && !G.prize && G.giant.mood !== closed) { closed = G.giant.mood; if (closed === 'grab') out.grabs = (out.grabs ?? 0) + 1; }
        const wants = [G.aimed || G.prize ? '' : G.giant.mood, G.scorpions[0].hunger.other || G.scorpions[0].hunger.meal ? '' : G.scorpions[0].mind.mood]; if (wants[0] === 'reach' && last[0] !== 'reach') out.giants = (out.giants ?? 0) + 1; if (wants[1] === 'chase' && last[1] !== 'chase') out.chases = (out.chases ?? 0) + 1; last = wants;
        const s = G.sea.community.storm; if (s.phase !== was) { was = s.phase; if (was === 'surge') out.storms++; }
        for (const m of [G.aimed || G.prize ? 'busy' : G.giant.mood, G.scorpions[0].hunger.other || G.scorpions[0].hunger.meal ? 'busy' : G.scorpions[0].mind.mood]) out.seen[m] = (out.seen[m] ?? 0) + 1; if (![G.diver.x, G.diver.y, P.camera.position.y].every(Number.isFinite)) { out.broke = t; break; }
      }
      press([]); P.step(1 / 30, 900); Object.assign(out, { drops: window.out.drops, time: Math.round(t), real: Math.round((performance.now() - t0) / 1000), stage: L.stage, eaten: L.eaten, deaths: L.deaths, hunted: L.hunted, card: document.querySelector('#card')?.textContent.slice(0, 40) });
      out.known = Object.fromEntries(G.sea.journal.entries?.map?.((e) => [e.id, G.sea.journal.of(e.id)]) ?? ['treptoceras', 'endocerid', 'megalograptus', 'isotelus', 'oenonites', 'flexicalymene'].map((k) => [k, G.sea.journal.of(k)])); return out;
    }, [careful, clumsy]);
    console.log(name, JSON.stringify(r)); check(!r.broke, `${name}: nothing breaks`);
    if (careful) { check(r.stage === 4, `${name}: grows up in ${r.time} s`); check(!r.hunted && /Fully grown/.test(r.card ?? ''), `${name}: the hunters leave a grown one alone, and the card says so`); check(r.known.treptoceras === 3 && r.known.oenonites >= 2 && r.known.flexicalymene >= 1, `${name}: the database fills in`); check(r.known.endocerid >= 1 && r.known.megalograptus >= 1, `${name}: both hunters are met`); }
    if (calm) check(r.deaths === 0 && !r.bites.length && !r.seen.chase && !r.seen.reach, 'calm sea: no hunting'); else if (careful) { check(r.storms >= 1, 'a storm passes'); if (!clumsy) check(r.deaths <= 3, `careful life: ${r.deaths} deaths`); } else check(r.deaths >= 1, 'careless life: gets eaten');
    await page.reload(); await page.waitForSelector('body.ready'); const save = await page.evaluate(() => JSON.parse(localStorage.getItem('primordial.life'))); check(save.lives.treptoceras?.stage === r.stage, `${name}: the life is saved`); return page.context().close();
  };
  // A phone: the four buttons with real touches, and changing between the two animals.
  const touch = async () => {
    const c = await b.newContext({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true }), page = await c.newPage(); page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(base + '&period=ordovician&manual'); await page.waitForSelector('body.ready', { timeout: 60000 }); await page.click('#start'); await page.waitForTimeout(1200); await enter(page);
    await page.evaluate(() => { const G = window.primordial.play; G.life.grace = 1e9; G.sea.community.storm.wait = 1e9; });
    const mid = async (id, n) => { const r = await page.locator(id).boundingBox(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, id: n }; }, cdp = await c.newCDPSession(page), send = (type, ...touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
    const step = (n) => page.evaluate((n) => { const P = window.primordial, d = P.play.diver; P.step(1 / 60, n); return { h: d.height, x: d.x, z: d.z, mode: d.mode, breath: d.breath }; }, n), v = {};
    v.names = await page.evaluate(() => ['#swim', '#dig', '#moult', '#dash'].map((q) => document.querySelector(q).textContent.trim())); const a = await step(1);
    const hold = async (id, n) => { await send('touchStart', await mid(id, 2)); await page.waitForTimeout(60); const r = await step(n); await send('touchEnd', await mid(id, 2)).catch(() => cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })); return r; };
    v.up = (await hold('#swim', 90)).h - a.h; const top = (await step(60)).h; v.down = (await hold('#dig', 60)).h - top; const low = await step(60); v.jet = (await hold('#dash', 40)).h - low.h; const before = await step(120); const drop = await hold('#moult', 25); v.drop = drop.h - before.h; await step(200);
    const rest = await mid('#stick', 1), s0 = await step(1); await send('touchStart', rest); await send('touchMove', { ...rest, y: rest.y - 60 }); const s1 = await step(120); await send('touchEnd', rest).catch(() => {}); v.moved = Math.hypot(s1.x - s0.x, s1.z - s0.z);
    v.swap = await page.evaluate(() => { const P = window.primordial, out = []; for (const k of ['isotelus', 'treptoceras', 'isotelus']) { P.choose(k); P.step(1 / 60, 30); out.push(P.play.id, document.querySelector('#dash').textContent.trim()); } P.play.sea.community.storm.wait = 0; return out; }); console.log(v);
    check(v.names.join() === 'Rise,Sink,Drop,Jet', 'touch: the buttons carry its own names'); check(v.up > 3 && v.down < -2, 'touch: Rise and Sink work'); check(v.jet > 5, 'touch: Jet shoots it up'); check(v.drop < -4, 'touch: Drop lets it fall'); check(v.moved > 3, 'touch: the stick moves it'); check(v.swap[0] === 'isotelus' && v.swap[2] === 'treptoceras' && v.swap[3] === 'Jet' && v.swap[1] !== 'Jet', 'changing animals changes the buttons');
    return c.close();
  };
  // Solid things: it comes to rest against them and is never thrown back or left inside.
  const solid = async () => {
    const page = await open('&period=ordovician&manual'); await page.click('#start'); await enter(page);
    const r = await page.evaluate(() => {
      const P = window.primordial, G = P.play, d = G.diver, L = G.life, out = { back: 0, sunk: -99, far: 0, n: 0 }; L.grace = 1e9; G.sea.community.storm.wait = 1e9;
      for (const stage of [0, 2, 4]) { L.stage = stage; L.length = L.now.length; d.length = L.length; for (const o of G.sea.rocks.filter((o) => Math.hypot(o.x, o.z) < 700 && o.h > 5).slice(0, 14)) { const a = out.n++ * 2.4, D = o.wide + L.length * 0.3 + 6, x = o.x - Math.sin(a) * D, z = o.z - Math.cos(a) * D; P.terrain.follow(x, z); d.place(x, z, a, 1); let most = -1e9; press(['KeyW']); for (let i = 0; i < 200; i++) { P.controls.yaw = a + Math.PI; P.step(1 / 60, 1); const on = (d.x - x) * Math.sin(a) + (d.z - z) * Math.cos(a); most = Math.max(most, on); out.back = Math.max(out.back, most - on); out.sunk = Math.max(out.sunk, P.terrain.height(P.camera.position.x, P.camera.position.z) - P.camera.position.y); } } }
      P.terrain.follow(1440, 0); d.place(1440, 0, Math.PI / 2, 5); P.controls.yaw = -Math.PI / 2; P.step(1 / 60, 900); out.edge = Math.hypot(d.x, d.z); press([]); return out;
    });
    console.log(r); check(r.back < 1, 'nothing solid throws it back'); check(r.sunk < 0, 'the camera stays above the mud'); check(r.edge < 1520, 'the current holds it inside the level'); return page.context().close();
  };
  const only = process.argv[3]; await (only === 'careful' ? life(true) : only === 'clumsy' ? life(true, false, true) : only === 'careless' ? life(false) : only === 'calm' ? life(true, true) : only === 'touch' ? touch() : solid());
  check(!errors.length, `no errors ${errors.join('; ')}`); await b.close(); srv.close(); if (fail.length) process.exit(1);
})().catch((e) => { console.error(e); process.exit(1); });
