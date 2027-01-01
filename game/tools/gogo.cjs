// Looks at the first piece of the Gogo reef, or plays a whole life in it by itself. It serves `dist`, so build first.
// Usage: node tools/gogo.cjs look <folder> [stage] [high] [phone] [names...]     pictures of set moments
//        node tools/gogo.cjs play [careless|clumsy|hold] [stage] [seconds of real time]
//        node tools/gogo.cjs pace [period]                                       milliseconds a frame on the light setting, against the Burgess Shale
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..', 'dist'), types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const KEYS = () => { window.down = new Set(); window.keys = (want) => { for (const k of [...down]) if (!want.includes(k)) { dispatchEvent(new KeyboardEvent('keyup', { code: k })); down.delete(k); } for (const k of want) if (!down.has(k)) { dispatchEvent(new KeyboardEvent('keydown', { code: k })); down.add(k); } }; };
/** Moments to look at. Each sets the scene and may return where the camera goes: a point, how far off, how much higher, and from which side. */
const MOMENTS = {
  start: 'P.step(DT, 30);',
  born: "P.step(DT, 20); return [a.position, 34, 9, .7];",
  snails: "const g = P.play.grazers.closest(a.position, 200); return [g, 13, 3, g.side + .5];",
  male: "const m = P.play.suitor; a.place(m.x - 26, m.z + 10, m.yaw, 20); a.position.y = m.y; P.terrain.follow(m.x, m.z); P.step(DT, 20); return [m, 75, 16, .6];",
  birth: "const t = P.play.nest ?? P.play.room(); a.place(t.x, t.z, 0, 16); P.terrain.follow(t.x, t.z); P.step(DT, 90); P.play.birth.push = .7; P.play.birth.left = 9; keys(['KeyF']); P.step(DT, 8);",
  eye: "const t = P.play.nest ?? P.play.room(); a.place(t.x, t.z, 0, 16); P.terrain.follow(t.x, t.z); P.step(DT, 90); const B = P.play.birth; B.born = 2; B.gaze = 'on'; B.left = 9; const M = P.play.litter; M.add(a.position, 0); M.add(a.position, 1); P.step(DT, 60);",
  open: "const t = C.open.thickets[2]; return [{x:t.x,y:P.terrain.height(t.x,t.z)+16,z:t.z}, 120, 40, .4];",
  kimber: "const h = C.hunters[2]; h.mind.place(a.position.x + 60, a.position.z + 40, a.position.y + 10); P.step(DT, 3); return [h.mind, 80, 12, h.mind.yaw + 1.2];",
  swim: "P.controls.yaw += .5; keys(['KeyW']); P.step(DT, 75);",
  along: "P.controls.yaw = Math.PI * 1.5; P.controls.pitch = .1; keys(['KeyW']); P.step(DT, 60);",
  rise: "T.level = a.position.y - 60; T.begin('rise', 30); l.grace = 99; P.step(DT, 200); P.controls.pitch = .45; keys(['KeyW']); P.step(DT, 12);",
  edge: "T.level = a.position.y - 22; T.begin('high', 20); C.clouds.gather(a.position, T); P.step(DT, 60); P.face?.(); return [{x:a.position.x,y:T.level+12,z:a.position.z}, 95, 26, 1.2];",
  inside: "T.level = a.position.y + 40; T.begin('high', 20); P.step(DT, 30); P.controls.pitch = -.2; P.step(DT, 20);",
  fall: "T.level = a.position.y + 30; T.begin('high', .1); P.step(DT, 160); const s = C.shells.near(a.position, 300, (o) => o.state === 'dazed'); if (s) { P.controls.yaw = Math.atan2(s.x - a.position.x, s.z - a.position.z) + Math.PI; keys(['KeyW']); P.step(DT, 25); }",
  crack: "const s = C.shells.list.find((o) => o.kind === 'goniatite'); s.state = 'dazed'; C.crack.take(s); P.step(DT, 40); keys(['KeyF']); P.step(DT, 2); return [a.position, 26 + l.length, 8, a.yaw + 1.1];",
  thieves: "const s = C.shells.list.find((o) => o.kind === 'goniatite'); C.crack.take(s); C.small.list.filter((t) => t.id === 'moythomasia').slice(0, 4).forEach((t, i) => Object.assign(t, { x: a.position.x + 60 + i * 9, y: a.position.y + 10, z: a.position.z + i * 12, gone: 0 })); C.crack.bites = 1; C.crunch(a.position); P.step(DT, 26); return [a.position, 48, 14, a.yaw + 1.2];",
  hunter: "l.grace = 0; const h = C.hunters[0]; h.full = 0; h.keen = true; h.mind.place(a.position.x + 70, a.position.z + 30, a.position.y + 14); P.controls.yaw = Math.atan2(70, 30) + Math.PI; P.step(DT, 35);",
  den: "const d = C.lurkers.reduce((x, y) => Math.abs(x.den.x) < Math.abs(y.den.x) ? x : y); a.place(d.den.x + Math.sin(d.den.yaw) * 62, d.den.z + Math.cos(d.den.yaw) * 62, d.den.yaw + Math.PI, 16); P.controls.reset(d.den.yaw + Math.PI); P.terrain.follow(a.position.x, a.position.z); l.grace = 99; d.mood = 'gape'; d.timer = 9; d.mine = true; P.step(DT, 14); return [{x:d.den.x,y:d.den.y+6,z:d.den.z}, 74, 14, d.den.yaw + .35];",
  thicket: "const t = P.garden?.thickets?.[0] ?? C.wall.thickets[0]; return [{x:t.x,y:P.terrain.height(t.x,t.z)+12,z:t.z}, 92, 26, .4];",
  rim: "a.place(0, -230, 0, 40); P.terrain.follow(0, -230); P.controls.reset(Math.PI); P.controls.pitch = .15; P.step(DT, 20);",
  over: "return [{x:0,y:-190,z:20}, 330, 150, .5];",
  side: "return [a.position, 14 + l.length, 5, a.yaw + 1.4];",
};
(async () => {
  const [what = 'look', ...rest] = process.argv.slice(2), stage = Number(rest.find((x) => /^\d$/.test(x)) ?? 0), srv = http.createServer((q, r) => fs.readFile(path.join(root, path.normalize(q.url.split('?')[0]).replace(/^\/$/, '/index.html')), (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': types[path.extname(q.url.split('?')[0]) || '.html'] || 'application/octet-stream' }); r.end(d); })); await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const open = async (o, quality, period = 'gogo') => { const c = await b.newContext(o), page = await c.newPage(); page.on('pageerror', (e) => console.log('pageerror', e.stack)); page.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/GPU stall|GL Driver/.test(m.text()) && console.log(m.type(), m.text().slice(0, 700))); await page.goto(`http://127.0.0.1:${srv.address().port}/?mode=${process.env.MODE || 'medium'}&manual&webgl&quality=${quality}&period=${period}&straight`); await page.waitForSelector('body.ready, body.failed', { timeout: 240000 }); await page.evaluate(KEYS); return page; };
  try {
    if (what === 'look') {
      const out = rest[0], names = rest.slice(1).filter((n) => MOMENTS[n]); fs.mkdirSync(out, { recursive: true }); const phone = rest.includes('phone'), page = await open(phone ? { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true } : { viewport: { width: 1000, height: 562 } }, rest.includes('high') ? 'high' : 'low');
      await page.evaluate(() => document.body.classList.add('playing')); await page.waitForTimeout(1500); for (const n of names.length ? names : Object.keys(MOMENTS)) { await page.evaluate(([js, stage]) => { const P = window.primordial, l = P.play.life, a = P.animal, DT = 1 / 30, C = P.community, T = C.tide; keys([]); l.stage = stage; l.length = l.now.length; document.body.classList.add('playing'); P.controls.enabled = true; P.play.begin(true); P.step(DT, 6); const at = new Function('P', 'l', 'a', 'DT', 'C', 'T', js)(P, l, a, DT, C, T); if (at) { P.step(DT, 1); const [o, d, up, yaw] = at, c = P.camera; c.position.set(o.x + Math.sin(yaw) * d, o.y + up, o.z + Math.cos(yaw) * d); c.lookAt(o.x, o.y, o.z); c.updateMatrixWorld(); if (P.view?.focus) P.view.focus.value = Math.hypot(d, up); } P.render(); }, [MOMENTS[n], stage]); await page.screenshot({ path: path.join(out, `${n}${stage || ''}${phone ? '-phone' : ''}.png`) }); }
    }
    if (what === 'play') {
      const how = ['careless', 'clumsy', 'hold'].find((x) => rest.includes(x)) ?? '', max = Number(rest.find((x) => /^\d\d+$/.test(x)) ?? 60) * 1000, page = await open({ viewport: { width: 400, height: 240 } }, 'low'), began = Date.now(); let out;
      await page.evaluate((from) => {
        const P = window.primordial, l = P.play.life; l.stage = from; l.length = l.now.length; P.play.begin(true); document.body.classList.add('playing'); P.controls.enabled = true;
        Object.assign(window, { T: 0, log: [], seen: {}, last: from, late: { list: [], off: 0, t: 0 }, stuck: { t: 0, x: 0, z: 0, off: 0 }, n: { bites: 0, shells: 0, mites: 0, dives: 0, poison: 0, hidden: 0, tides: 0, longest: 0 }, meal: 0, had: 0, tap: 0, wet: false, phase: '' });
        const news = P.community.news, add = news.push.bind(news); news.push = (...a) => { for (const x of a) { const k = x.what === 'bite' ? 'hits' : x.what; n[k] = (n[k] ?? 0) + 1; } return add(...a); };
      }, stage);
      do out = await page.evaluate((how) => {
        const P = window.primordial, C = P.community, TD = C.tide, DT = 1 / 30, until = Date.now() + 1500, careless = how === 'careless', clumsy = how === 'clumsy';
        while (Date.now() < until) {
          const play = P.play, l = play.life, a = P.animal, p = a.position, card = document.body.classList.contains('card') ? document.getElementById('cardtitle').textContent : '';
          if (!l.alive) { keys([]); if (card) { log.push(`${T.toFixed(0)}s ${card}`); document.getElementById('again').click(); } P.step(DT, 1); T += DT; continue; } if (card) return { done: true, T: Math.round(T), eaten: l.eaten, deaths: l.deaths, n, log: log.splice(0) };
          const want = [], L = l.length, u = TD.under(p), f = play.forage(), go = (x, z) => { P.controls.yaw = Math.atan2(x - p.x, z - p.z) + Math.PI + stuck.off; want.push('KeyW'); }, level = (y, give = 2) => { if (p.y < y - give) want.push('Space'); else if (p.y > y + give) want.push('KeyE'); }, up = () => { go(p.x, p.z - 50); want.push('Space'); };
          stuck.t += DT; if (stuck.t > 1.2) { const still = Math.hypot(p.x - stuck.x, p.z - stuck.z) < L * 0.6; stuck.off = still && down.has('KeyW') ? (Math.random() < 0.5 ? 1.3 : -1.3) : 0; Object.assign(stuck, { t: 0, x: p.x, z: p.z }); }
          const beat = clumsy ? 0.4 + Math.random() * 0.5 : careless ? 0.25 : 0.68, press = () => { if ((tap -= DT) <= 0) { want.push('KeyF'); tap = beat; } }, foe = C.hunters.find((h) => h.onMe), hole = C.lurkers.find((k) => k.mine && k.mood === 'gape'), held = C.crack.shell;
          if (how === 'hold') { want.push('KeyW', 'ShiftLeft', 'KeyF'); if (T > 150) return { done: true, held: true, stage: l.stage, food: l.food, deaths: l.deaths, n, log: log.splice(0) }; }
          else if (play.labour) { const B = play.birth; if (!B.done && (careless ? Math.random() < 0.97 : B.gaze === 'away' && !B.spent)) want.push('KeyF'); }
          else if (l.stage === 3 && !(u > -6)) { const m = play.suitor, d = Math.hypot(m.x - p.x, m.z - p.z); if (d > 26) go(m.x, m.z); else go(p.x + Math.sin(m.yaw) * 60 + (m.x - p.x) * .8, p.z + Math.cos(m.yaw) * 60 + (m.z - p.z) * .8); level(m.y); if (d > 120) want.push('ShiftLeft'); }
          else if (l.stage === 5 && f && !(u > -6)) { go(f.x, f.z); level(f.y); }
          else if (l.stage === 0 && f && !(u > -10) && !foe && !hole) { const w = Math.hypot(f.x - p.x, f.z - p.z), m = play.mouth, near = Math.hypot(f.x - m.x, f.z - m.z), v = a.speed / (52 * Math.sqrt(a.size)); go(f.x, f.z); if (play.goal === 'Tiny snail' && near < 15 && v > .5) want.length = 0; level(f.y, .8); }
          // Out of the poison in good time, away from jaws, into a thicket when hunted, and otherwise after food. Shells are carried into a thicket if one is near.
          else if (u > -4 && (play.breath.left < (careless ? 0.12 : 0.5) || (TD.phase === 'rise' && !careless))) { up(); if (play.breath.left < 0.3) want.push('ShiftLeft'); }
          else if (!careless && hole) { go(p.x * 2 - hole.den.x, p.z * 2 - hole.den.z); want.push('ShiftLeft'); }
          else if (!careless && foe && play.safe < 6) { const t = C.wall.thickets.reduce((x, y) => (Math.hypot(x.x - p.x, x.z - p.z) < Math.hypot(y.x - p.x, y.z - p.z) ? x : y)), y = P.terrain.height(t.x, t.z) + 9; if (TD.level > y && u < -40) up(); else { go(t.x, t.z); level(y); } if (foe.mind.mood === 'windup' || foe.mind.mood === 'charge') want.push('ShiftLeft'); }
          else if (!careless && foe) { if (held) press(); if (u > -12) up(); }
          else if (held) { if (f && !careless && u < -8 && Math.hypot(f.x - p.x, f.z - p.z) > 8) { go(f.x, f.z); level(f.y); } else { press(); if (u > -12) up(); } }
          else if (f) { const w = Math.hypot(f.x - p.x, f.z - p.z); if (w > 3) go(f.x, f.z); level(f.y, 1.5); if (w < L * 0.7 + 8) press(); } else go(p.x + 50, p.z);
          if (clumsy) { if ((late.t -= DT) < 0) { late.t = 0.5 + Math.random() * 0.6; late.off = (Math.random() - 0.5) * 1.0; } late.list.push([P.controls.yaw + late.off, want.slice()]); if (late.list.length > 11) late.list.shift(); P.controls.yaw = late.list[0][0]; want.splice(0, 9, ...late.list[0][1]); }
          const wound = l.wound, was = !!held, eaten = l.eaten; keys(want); P.step(DT, 1); T += DT; if (u > 0) { n.poison += DT; if (!wet) n.dives++; } wet = u > 0; if (play.safe > 4) n.hidden += DT; if (l.wound > wound) { n.bites++; log.push(`${T.toFixed(0)}s bitten`); } if (TD.phase === 'rise' && phase !== 'rise') n.tides++; phase = TD.phase;
          if (l.eaten > eaten) n[was ? 'shells' : 'mites']++; if (l.eaten > had) { n.longest = Math.max(n.longest, T - meal); meal = T; } had = l.eaten; if (l.stage !== last) { log.push(`${T.toFixed(0)}s ${l.now.name}, ${l.eaten} meals`); last = l.stage; }
          for (const e of document.querySelectorAll('#tip, #toast')) { const s = e.textContent; if (s && !seen[s]) { seen[s] = 1; log.push(`${T.toFixed(0)}s   "${s.slice(0, 120)}"`); } }
        }
        const l = P.play.life, p = P.animal.position; return { T: Math.round(T), stage: l.stage, food: l.food, deaths: l.deaths, x: Math.round(p.x), y: Math.round(p.y), z: Math.round(p.z), tide: TD.phase + Math.round(TD.level), held: !!C.crack.shell, n, log: log.splice(0) };
      }, how); while (!out.done && Date.now() - began < max && (process.env.LOG && out.log.forEach((x) => console.log(' ', x)), true));
      if (process.env.LOG) out.log.forEach((x) => console.log(' ', x)); delete out.log; for (const k in out.n) out.n[k] = Math.round(out.n[k] * 10) / 10; console.log(how || 'careful', JSON.stringify(out));
    }
    if (what === 'end') {
      // The whole ending with real clicks: node tools/gogo.cjs end <folder> [animal] [phone] [high]
      const out = rest[0], phone = rest.includes('phone'), id = rest.slice(1).find((x) => !['phone', 'high'].includes(x)) ?? 'austroptyctodus', page = await open(phone ? { viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true } : { viewport: { width: 1000, height: 562 } }, rest.includes('high') ? 'high' : 'low'), step = (n) => page.evaluate((n) => window.primordial.step(1 / 30, n), n), ok = (what, v) => { console.log(v ? 'ok  ' : 'FAIL', what); if (!v) process.exitCode = 1; }, shoot = async (n) => { await page.evaluate(async () => { for (let i = 0; i < 2; i++) { window.primordial.render(); await new Promise((r) => setTimeout(r, 150)); } }); await page.screenshot({ path: path.join(out, `end-${n}${phone ? '-phone' : ''}.png`) }); }; fs.mkdirSync(out, { recursive: true });
      await page.evaluate((id) => { const P = window.primordial; P.choose(id); const l = P.play.life; l.stage = l.stages.length - 1; l.length = l.now.length; l.eaten = 9; l.deaths = 2; P.play.begin(); document.body.classList.add('playing'); P.controls.enabled = true; }, id); await step(4); await page.click('#end');
      for (const [n, s] of [['sink1', 100], ['sink2', 90], ['sink3', 100]]) { await step(s); await shoot(n); } await step(80); await page.waitForFunction(() => window.primordial.ending.ready, null, { timeout: 60000 });
      for (const [n, s] of [['years1', 100], ['years2', 110], ['years3', 130], ['years4', 200]]) { await step(s); await page.waitForTimeout(900); await shoot(n); } for (let i = 0; i < 20 && (await page.evaluate(() => window.primordial.ending.act)) === 'years'; i++) await step(10);
      for (const [n, s] of [['hammer', 42], ['split', 62], ['halves', 50], ['bath', 130], ['free', 140], ['found', 190]]) { await step(s); await page.waitForTimeout(700); await shoot(n); } ok('the fossil is told', /Your fossil/.test(await page.textContent('#foundtext'))); await page.click('#real'); await step(90); await page.waitForTimeout(500); await shoot('real'); ok('what was real is told', /What was real/.test(await page.textContent('#foundtext'))); await page.click('[data-alive]'); await step(60); await shoot('alive'); await page.click('#real'); ok('saved', await page.evaluate((id) => !!JSON.parse(Object.entries(localStorage).find(([k]) => k.startsWith('primordial.life'))[1]).fossils?.[id], id)); await page.click('#stay'); await step(30); ok('the sea runs on', await page.evaluate(() => window.primordial.play.life.alive && !/ending|found/.test(document.body.className)));
    }
    if (what === 'pace') for (const period of rest.length ? rest : ['cambrian', 'gogo', 'cambrian', 'gogo']) {
      const page = await open({ viewport: { width: 640, height: 360 } }, 'low', period); await page.evaluate(() => { document.body.classList.add('playing'); P = window.primordial; P.controls.enabled = true; P.step(1 / 30, 30); });
      const got = await page.evaluate(async () => { const P = window.primordial, g = document.querySelector('canvas').getContext('webgl2'), list = [], steps = []; let seen = []; keys(['KeyW']); for (let i = 0; i < 14; i++) { const s = performance.now(); P.step(1 / 30, 1); const t = performance.now(); P.render(); const R = P.renderer?.info.render, now = [R?.drawCalls, R?.triangles]; if (g) { const f = g.fenceSync(g.SYNC_GPU_COMMANDS_COMPLETE, 0); g.flush(); while (g.clientWaitSync(f, 0, 0) === g.TIMEOUT_EXPIRED) await new Promise((r) => setTimeout(r, 1)); } seen = now; list.push(performance.now() - t); steps.push(t - s); } const mid = (l) => l.slice(3).sort((a, b) => a - b)[5]; return { draw: Math.round(mid(list)), step: Math.round(mid(steps) * 10) / 10, calls: seen[0], tris: seen[1] }; }); console.log(period, JSON.stringify(got)); await page.context().close();
    }
  } finally { await b.close(); srv.close(); }
})();
