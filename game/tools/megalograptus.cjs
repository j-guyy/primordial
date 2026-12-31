// Usage: node tools/megalograptus.cjs low [careful|careless|calm|touch|strike]: a whole life that way, or a phone, or striking back at a hunter, or without one bumping into things.
// Plays the life of Megalograptus in the built game through its real controls.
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
  // A little player: it steers with the camera, walks up to food and lunges. The careful one also hides, holds on in storms and strikes back.
  const helpers = () => {
    const P = window.primordial, held = {}; let tapped = false, pick = null, since = 0, avoid = new Map(), clock = 0;
    window.press = (keys) => { for (const k of ['KeyW', 'KeyE', 'KeyF', 'ShiftLeft', 'Space']) { const on = keys.includes(k); if (!!held[k] !== on) { dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code: k })); held[k] = on; } } };
    window.think = (careful) => {
      const G = P.play, L = G.life, a = G.player, S = G.sea.community.storm, len = L.length, p = a.position, far = (o) => Math.hypot(o.x - p.x, o.z - p.z), go = (o) => { P.controls.yaw = Math.atan2(p.x - o.x, p.z - o.z); }; clock += 0.1; tapped = !tapped;
      const s = G.scorpions[0], b = s.body.position, near = far(b), angry = ['notice', 'chase'].includes(s.mind.mood), refuge = () => G.sea.rocks.filter((o) => o.h > len * 0.14 && far(o) < 160 + len * 2).sort((x, y) => far(x) - x.wide - (far(y) - y.wide))[0], hide = () => { const r = refuge(); if (!r || G.hidden) return press([]); go(r); if (far(r) < r.wide + len * 0.45) return press([]); press(['KeyW', ...(far(r) > r.wide + len * 1.2 ? ['ShiftLeft'] : [])]); };
      if (careful && (S.phase === 'surge' || (S.phase === 'warning' && S.push > 0.02))) return press(['KeyE']); if (G.meal) return press([]);
      if (careful && L.soft > 0.02 && L.hunted) return hide();
      if (careful && angry && G.sea.calm === false && L.hunted && near < len * 5) { go(b); if (near < len * 1.1) return press(tapped ? ['KeyF'] : []); return press([]); }
      if (L.ready) { const r = refuge(); if (careful && r && !G.hidden && L.moulting === 0) return hide(); return press(['KeyF']); }
      const food = [...G.finds()].filter((f) => !f.shut && !(avoid.get(f.bug ?? f.worm ?? f.grazer ?? f.hanger ?? f.eel ?? f.star) > clock)).map((f) => ({ ...f, o: f.bug ?? f.worm ?? f.grazer ?? f.hanger ?? f.eel ?? f.star, cost: far(f) * (f.hanger ? 0.5 : f.kind === 'feast' ? 0.6 : f.kind === 'soft' || f.kind === 'kin' ? 0.55 : f.kind === 'trilobite' ? 0.9 : len > 30 ? (L.energy < 0.5 ? 1.4 : 4) : 1) })).sort((x, y) => x.cost - y.cost);
      since += 0.1; let to = food.find((f) => f.o === pick); if (!to || since > 14) { if (to) avoid.set(pick, clock + 15); to = food.find((f) => f !== to); pick = to?.o; since = 0; }
      const t = G.target; if (t && !t.shut) return press(tapped ? ['KeyF'] : ['KeyW']); if (!to) return press(['KeyW']);
      go(to); const d = far(to); if (to.hanger) return press(d > len * 2 ? ['KeyW', 'ShiftLeft'] : d > len * 0.8 || !t ? ['KeyW', ...(d < len * 1.4 && to.hanger.h > len * 0.3 ? ['Space'] : [])] : []); if (to.eel) return press(['KeyW', ...(d < len * 3 && to.high > a.altitude + len * 0.12 ? ['Space'] : [])]); const chase = to.o.alarm > 0.3; press(['KeyW', ...(d > len * 2.2 || chase ? ['ShiftLeft'] : []), ...(chase && d < len * 2.4 && a.stamina > 0.3 && d > len ? ['Space'] : [])]);
    };
  };
  const enter = async (page) => { await page.evaluate(() => window.primordial.choose('megalograptus')); await page.evaluate(helpers); };
  const life = async (careful, calm) => {
    const name = calm ? 'calm sea' : careful ? 'careful life' : 'careless life', page = await open('&period=ordovician&manual'); if (calm) await page.click('#calm'); await page.click('#start'); await enter(page);
    const r = await page.evaluate(([careful]) => {
      const P = window.primordial, G = P.play, L = G.life, out = { stages: [], seen: {}, storms: 0, bites: [], by: [], meals: {} }; let t = 0, hurt = false, was = 'calm', dead = 0, chewing = false, t0 = performance.now();
      while (t < 1500 && (!L.adult || (!careful && !L.deaths)) && performance.now() - t0 < 130000) {
        if (L.adult && !careful) { L.stage = 0; out.stages.length = 0; G.begin(); }
        if (L.alive) { think(careful); dead = 0; } else { press([]); if (!dead) out.by.push([Math.round(t), L.stage, G.dead ? 'rival' : 'hunger', L.soft > 0.15 ? 'soft' : '']); dead += 0.1; if (dead > 4) { P.controls.enabled = true; G.begin(); } }
        P.step(1 / 30, 3); t += 0.1; if (L.wound > 0 !== hurt) { hurt = L.wound > 0; if (hurt) out.bites.push([Math.round(t), G.sea.community.storm.push > 0.3 ? 'surge' : 'rival']); } if (out.stages.length < L.stage) out.stages.push(Math.round(t));
        if (!!G.meal !== chewing) { chewing = !!G.meal; if (chewing) { const k = G.meal.kind + L.stage; out.meals[k] = (out.meals[k] ?? 0) + 1; } }
        const s = G.sea.community.storm; if (s.phase !== was) { was = s.phase; if (was === 'surge') out.storms++; }
        out.low = Math.min(out.low ?? 1, L.energy); for (const m of [G.scorpions[0].hunger.other || G.scorpions[0].hunger.meal ? 'busy' : G.scorpions[0].mind.mood]) out.seen[m] = (out.seen[m] ?? 0) + 1; if (![G.player.position.x, G.player.position.y, P.camera.position.y].every(Number.isFinite)) { out.broke = t; break; }
      }
      press([]); P.step(1 / 30, 900); Object.assign(out, { time: Math.round(t), real: Math.round((performance.now() - t0) / 1000), stage: L.stage, eaten: L.eaten, deaths: L.deaths, hunted: L.hunted, card: document.querySelector('#card')?.textContent.slice(0, 40) });
      out.known = Object.fromEntries(['treptoceras', 'megalograptus', 'isotelus', 'oenonites', 'flexicalymene'].map((k) => [k, G.sea.journal.of(k)])); return out;
    }, [careful]);
    console.log(name, JSON.stringify(r)); check(!r.broke, `${name}: nothing breaks`);
    if (careful) { check(r.stage === 4, `${name}: grows up in ${r.time} s`); check(!r.hunted && /Fully grown/.test(r.card ?? ''), `${name}: a grown one is left alone, and the card says so`); check(r.known.megalograptus === 3 && r.known.isotelus >= 2 && r.known.flexicalymene >= 2, `${name}: the database fills in`); }
    if (calm) check(r.deaths === 0 && !r.bites.length && !r.seen.chase, 'calm sea: no hunting'); else if (careful) { check(r.storms >= 1, 'a storm passes'); check(r.deaths <= 3, `careful life: ${r.deaths} deaths`); } else check(r.deaths >= 1, 'careless life: gets eaten');
    await page.reload(); await page.waitForSelector('body.ready'); const save = await page.evaluate(() => JSON.parse(localStorage.getItem('primordial.life'))); check(save.lives.megalograptus?.stage === r.stage, `${name}: the life is saved`); return page.context().close();
  };
  // A phone: the four buttons with real touches, and changing between the two animals.
  const touch = async () => {
    const c = await b.newContext({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true }), page = await c.newPage(); page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(base + '&period=ordovician&manual'); await page.waitForSelector('body.ready', { timeout: 60000 }); await page.click('#start'); await page.waitForTimeout(1200); await enter(page);
    await page.evaluate(() => { const G = window.primordial.play; G.life.grace = 1e9; G.sea.community.storm.wait = 1e9; });
    const mid = async (id, n) => { const r = await page.locator(id).boundingBox(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, id: n }; }, cdp = await c.newCDPSession(page), send = (type, ...touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
    const step = (n) => page.evaluate((n) => { const P = window.primordial, a = P.play.player; P.step(1 / 60, n); return { h: a.altitude, x: a.position.x, z: a.position.z, dig: a.digging, breath: a.stamina, reach: P.play.claws.time }; }, n), v = {};
    v.names = await page.evaluate(() => ['#swim', '#dig', '#moult', '#dash'].map((q) => document.querySelector(q).textContent.trim())); await step(1);
    const hold = async (id, n) => { await send('touchStart', await mid(id, 2)); await page.waitForTimeout(60); const r = await step(n); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); return r; };
    v.up = (await hold('#swim', 60)).h; await step(240); v.dig = (await hold('#dig', 60)).dig; await step(60); v.reach = (await hold('#moult', 10)).reach; await step(120);
    const rest = await mid('#stick', 1), s0 = await step(1); await send('touchStart', rest); await send('touchMove', { ...rest, y: rest.y - 60 }); const s1 = await step(120); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); v.moved = Math.hypot(s1.x - s0.x, s1.z - s0.z); await step(60);
    const d0 = await step(1), d1 = await hold('#dash', 120); v.dashed = Math.hypot(d1.x - d0.x, d1.z - d0.z);
    v.swap = await page.evaluate(() => { const P = window.primordial, out = []; for (const k of ['isotelus', 'megalograptus', 'treptoceras', 'megalograptus']) { P.choose(k); P.step(1 / 60, 30); out.push(P.play.id, document.querySelector('#moult').textContent.trim()); } return out; }); console.log(v);
    check(v.names.join() === 'Swim,Rake,Seize,Hurry', 'touch: the buttons carry its own names'); check(v.up > 1.5, 'touch: Swim lifts it off the bottom'); check(v.dig > 0.5, 'touch: Rake digs in'); check(v.reach > 0, 'touch: Seize lunges'); check(v.moved > 4, 'touch: the stick moves it'); check(v.dashed > v.moved * 1.2, 'touch: Hurry is faster than walking'); check(v.swap.join() === 'isotelus,Moult,megalograptus,Seize,treptoceras,Drop,megalograptus,Seize', 'changing animals changes the buttons');
    return c.close();
  };
  // Hunted: the red ring and the hint come up before the bite, and one press then drives the hunter off. A miss says why.
  const strike = async () => {
    const page = await open('&period=ordovician&manual'); await page.click('#start'); await enter(page);
    const r = await page.evaluate(() => {
      const P = window.primordial, G = P.play, a = G.player, L = G.life, s = G.scorpions[0], tip = () => document.querySelector('#tip').textContent, out = { hint: 0, hits: 0, bites: 0, tries: 0 }; G.sea.community.storm.wait = 1e9; P.step(1 / 30, 60);
      for (let n = 0; n < 6; n++) { G.begin(); L.grace = 0; L.wear = 0; L.wound = 0; L.energy = 1; let done = false; out.tries++; const S = s.body.size, w = s.body.yaw; s.hunger.reset(); s.mind.begin(s.body.position.x / S, s.body.position.z / S); s.hunger.lure(s.mind, a.position.x / S, a.position.z / S);
        for (let i = 0; i < 900 && !done; i++) { const b = s.body.position; L.energy = 1; P.controls.yaw = Math.atan2(a.position.x - b.x, a.position.z - b.z); const near = Math.hypot(b.x - a.position.x, b.z - a.position.z) < L.length * 2.2, now = /strike back/.test(tip()) && !!G.foe; if (now) out.hint++; const off = Math.abs(Math.atan2(Math.sin(Math.atan2(b.x - a.position.x, b.z - a.position.z) - a.yaw), Math.cos(Math.atan2(b.x - a.position.x, b.z - a.position.z) - a.yaw))); (out.log ??= []).push(`${s.mind.mood} ${(Math.hypot(b.x - a.position.x, b.z - a.position.z)/L.length).toFixed(1)} ${off.toFixed(1)} ${G.foe ? 'F' : ''}`); press(now ? (i % 2 ? ['KeyF'] : []) : off > 0.3 ? ['KeyW'] : []); P.step(1 / 30, 1); if (/You struck back/.test(tip())) { out.hits++; done = true; } if (L.wound > 0 || !L.alive) { out.bites++; done = true; L.wound = 0; } } press([]); P.step(1 / 30, 10); }
      G.begin(); P.step(1 / 30, 200); G.told.delete('x'); L.grace = 1e9; for (let i = 0; i < 300 && !out.miss; i++) { if (!G.target) press(i % 4 < 2 ? ['KeyF'] : []); else press(['KeyW', 'ShiftLeft']); P.step(1 / 30, 2); if (/^(Too|Nothing was|You were not|It slipped)/.test(tip())) out.miss = tip(); } press([]); return out;
    });
    const log = r.log; delete r.log; if (process.argv[4]) console.log(log.filter((x) => /chase|notice/.test(x)).filter((x, i, a) => i % 4 === 0 || /F/.test(x)).slice(0, 90).join('; ')); console.log(r); check(r.hint > 0 && r.hits >= 1, `struck back in ${r.hits} of ${r.tries} tries, bitten in ${r.bites}`); check(!!r.miss, 'a miss says why'); return page.context().close();
  };
  // Solid things: it comes to rest against them, also while swimming and lunging, and is never thrown back.
  const solid = async () => {
    const page = await open('&period=ordovician&manual'); await page.click('#start'); await enter(page);
    const r = await page.evaluate(() => {
      const P = window.primordial, G = P.play, a = G.player, L = G.life, out = { back: 0, sunk: -99, n: 0 }; L.grace = 1e9; G.sea.community.storm.wait = 1e9;
      for (const stage of [0, 2, 4]) { L.stage = stage; L.length = L.now.length; for (const o of G.sea.rocks.filter((o) => Math.hypot(o.x, o.z) < 700 && o.h > 5).slice(0, 14)) { const w = out.n++ * 2.4, D = o.wide + L.length * 0.6 + 6, x = o.x - Math.sin(w) * D, z = o.z - Math.cos(w) * D; P.terrain.follow(x, z); a.size = L.length / 13; a.place(x, z, w); G.sea.clear(a); let most = -1e9; L.energy = 1;
        for (let i = 0; i < 200; i++) { P.controls.yaw = w + Math.PI; press(['KeyW', ...(out.n % 3 === 0 ? ['Space'] : []), ...(out.n % 3 === 1 && i % 20 < 10 ? ['KeyF'] : [])]); P.step(1 / 60, 1); const on = (a.position.x - x) * Math.sin(w) + (a.position.z - z) * Math.cos(w); if (i > 5) { most = Math.max(most, on); if ((most - on) / L.length > out.back) { out.back = (most - on) / L.length; out.worst = [stage, i, out.n % 3, Math.round(o.x), Math.round(o.z), o.slim]; } } out.sunk = Math.max(out.sunk, P.terrain.height(P.camera.position.x, P.camera.position.z) - P.camera.position.y); } } }
      P.terrain.follow(1440, 0); a.place(1440, 0, Math.PI / 2); P.controls.yaw = -Math.PI / 2; press(['KeyW']); P.step(1 / 60, 900); out.edge = Math.hypot(a.position.x, a.position.z); press([]); return out;
    });
    console.log(r); check(r.back < 0.15, 'nothing solid throws it back'); check(r.sunk < 0, 'the camera stays above the mud'); check(r.edge < 1540, 'the current holds it inside the level'); return page.context().close();
  };
  const only = process.argv[3]; await (only === 'careful' ? life(true) : only === 'careless' ? life(false) : only === 'calm' ? life(true, true) : only === 'touch' ? touch() : only === 'strike' ? strike() : solid());
  check(!errors.length, `no errors ${errors.join('; ')}`); await b.close(); srv.close(); if (fail.length) process.exit(1);
})().catch((e) => { console.error(e); process.exit(1); });
