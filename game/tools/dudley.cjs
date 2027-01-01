// Looks at the reef at Dudley, or plays a whole life in it by itself. It serves `dist`, so build first.
// Usage: node tools/dudley.cjs look <folder> [stage] [high] [phone] [names...]   pictures of set moments
//        node tools/dudley.cjs play [careless|clumsy|hold|mash] [stage] [seconds of real time]
//        node tools/dudley.cjs pace [period...]                                  milliseconds a frame on the light setting, against the Burgess Shale
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..', 'dist'), types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const { KEYS, hands } = require('./hands.cjs'); // TOUCH=1 in front of the command plays with a phone's stick and buttons
/** Moments to look at. Each sets the scene and may return where the camera goes: a point, how far off, how much higher, and from which side. */
const MOMENTS = {
  landed: "l.stage = 3; play.launchNow(true); P.step(DT, 20); for (let i = 0; i < 400 && !play.dusk.sent; i++) { const D = play.dusk; keys(S.calm > 0 || D.pull < .5 ? (D.now ? ['Space', 'KeyF'] : ['Space']) : []); P.step(DT, 1); } keys([]); P.step(DT, 22); return [a.position, 12, 9, .8];",
  evening: 'l.stage = 3; play.launchNow(); P.step(DT, 170);',
  eve: 'l.stage = 3; play.launchNow(true); P.step(DT, 40); return [a.position, 30, 12, .8];',
  raised: "l.stage = 3; play.launchNow(true); P.step(DT, 20); S.t = .2; for (let i = 0; i < 200 && !(S.calm > 0 && play.dusk.sent === 0); i++) P.step(DT, 1); keys(['Space']); for (let i = 0; i < 90 && play.dusk.up < .99; i++) P.step(DT, 1); return [a.position, 22, 7, .8];",
  eggs: "l.stage = 3; play.launchNow(true); P.step(DT, 20); for (let i = 0; i < 400 && !play.dusk.sent; i++) { const D = play.dusk; keys(S.calm > 0 || D.pull < .5 ? (D.now ? ['Space', 'KeyF'] : ['Space']) : []); P.step(DT, 1); } keys([]); P.step(DT, 22); return [a.position, 46, 14, .8];",
  eggsplay: "l.stage = 3; play.launchNow(true); P.step(DT, 20); for (let i = 0; i < 400 && !play.dusk.sent; i++) { const D = play.dusk; keys(S.calm > 0 || D.pull < .5 ? (D.now ? ['Space', 'KeyF'] : ['Space']) : []); P.step(DT, 1); } keys([]); P.step(DT, 22);",
  start: 'P.step(DT, 30);',
  walk: "keys(['KeyW']); P.step(DT, 60);",
  close: 'P.step(DT, 40); return [a.position, L * 1.5 + 2, L * .9 + 1, a.yaw + .8];',
  top: 'P.step(DT, 40); return [a.position, L * .5, L * 1.3 + 2, a.yaw];',
  snail: "const s = C.snails.list.find((o) => o.gone <= 0); a.position.set(s.x - 3, a.position.y, s.z); P.step(DT, 50); return [{ x: s.x, y: C.walk.height(s.x, s.z), z: s.z }, 9, 4, .5];",
  shell: "const s = C.lamps.list[9]; a.position.set(s.x, C.walk.height(s.x, s.z), s.z); P.step(DT, 20); S.t = .6; keys(['KeyF']); P.step(DT, 34); return [a.position, L * 1.5 + 3, L * .8, 1];",
  stem: "const s = lily(); play.lily = s; play.mode = 'stem'; play.up = s.h * .55; P.step(DT, 30); return [a.position, L * 1.8 + 4, 3, play.side ? Math.PI / 2 - play.side + .5 : 1];",
  stemplay: "const s = lily(); play.lily = s; play.mode = 'stem'; play.up = s.h * .55; P.step(DT, 30);",
  crown: "const s = lily(); play.lily = s; play.mode = 'crown'; P.step(DT, 30); return [a.position, 26, 9, .6];",
  crownplay: "const s = lily(); play.lily = s; play.mode = 'crown'; P.step(DT, 30);",
  grove: "const g = C.layout.groves[1]; return [{ x: g.x, y: P.terrain.height(g.x, g.z) + 16, z: g.z }, 95, 20, 1.9];",
  daw: "l.grace = 0; const h = C.hunters[0]; h.mind.place(a.position.x + 30, a.position.z + 24, P.terrain.height(a.position.x, a.position.z)); P.step(DT, 8); return [h.mind, 34, 6, h.mind.yaw + 1.2];",
  held: "l.grace = 0; const h = C.hunters[0]; h.mind.place(a.position.x + 20, a.position.z + 14, P.terrain.height(a.position.x, a.position.z)); h.onMe = true; h.grips = 9; C.news.push({ what: 'bite', at: h.mind }); P.step(DT, 18); return [a.position, 34, 12, h.mind.yaw + 1.3];",
  hide: "const s = C.layout.colonies.filter((c) => ['chain', 'horn'].includes(c.form)).sort((x, y) => Math.hypot(x.x - a.position.x, x.z - a.position.z) - Math.hypot(y.x - a.position.x, y.z - a.position.z))[0]; a.position.set(s.x + s.r + L * .3, 0, s.z); a.position.y = C.walk.height(a.position.x, a.position.z); keys(['KeyE']); P.step(DT, 30); return [a.position, L * 2 + 12, 14, Math.atan2(a.position.x, a.position.z + 92)];",
  reef: "const q = C.layout.colonies.filter((c) => c.form === 'honeycomb').sort((x, y) => y.r - x.r)[0]; return [{ x: q.x, y: P.terrain.height(q.x, q.z) + 8, z: q.z }, 85, 26, .5];",
  chain: "return near('chain');", sun: "return near('sun');", horn: "return near('horn');", lace: "return near('lace');", honeycomb: "return near('honeycomb');", dome: "return near('dome');",
  bug: "const t = C.small.list.find((o) => o.id === 'calymene' && o.gone <= 0); P.step(DT, 20); return [t, 12, 5, t.yaw + .7];",
  phrag: "const t = C.small.list.find((o) => o.id === 'phragmoceras' && o.gone <= 0); P.step(DT, 20); return [t, 24, 4, t.yaw + 1.1];",
  over: 'return [{ x: 0, y: 20, z: -60 }, 300, 120, .3];',
  wide: 'return [{ x: 0, y: 22, z: 0 }, 120, 24, .3];',
};
/** The same for the cephalopod: AS=phragmoceras in front of `look` or `ending`. */
const DRIFT = {
  start: 'P.step(DT, 30);', close: 'P.step(DT, 20); S.t = .9; P.step(DT, 6); return [a.position, L * 1.7 + 1, L * .25, a.yaw + .9];', front: 'P.step(DT, 20); return [a.position, L * 1.5 + 1, L * .1, a.yaw + .15];',
  drift: 'S.t = .3; P.step(DT, 26); return [a.position, L * 3 + 6, L * .8 + 1, a.yaw + 1.2];', driftplay: 'S.t = .3; P.step(DT, 26);', grip: "keys(['KeyE']); P.step(DT, 40); return [a.position, L * 2 + 2, L * .5, a.yaw + 1];", shut: "play.rider.y += 6; a.position.y += 6; keys(['KeyE']); P.step(DT, 24); return [a.position, L * 1.7 + 1, L * .1, a.yaw + .35];",
  seeds: "const s = C.seeds.closest(a.position); S.t = .4; P.step(DT, 24); return [{ x: s.x, y: s.y, z: s.z }, 9, 2, .8];", bugs: "const b = C.bugs.list[0]; P.step(DT, 20); return [{ x: b.x, y: C.walk.height(b.x, b.z), z: b.z }, 17, 7, .5];", balls: "for (const b of C.bugs.list) b.ball = 9; const b = C.bugs.list[0]; P.step(DT, 30); return [{ x: b.x, y: C.walk.height(b.x, b.z), z: b.z }, 12, 5, .5];",
  cloud: "const c = C.broth.closest(a.position); play.rider.x = a.position.x = c.x + 12; play.rider.z = a.position.z = c.z; play.rider.y = a.position.y = c.y + 2; P.step(DT, 20); return [{ x: c.coral.x, y: c.y, z: c.coral.z }, 46, 9, .9];", cloudplay: "const c = C.broth.closest(a.position); play.rider.x = a.position.x = c.x + 14; play.rider.z = a.position.z = c.z; play.rider.y = a.position.y = c.y + 2; P.step(DT, 20);",
  meet: 'l.stage = 3; play.launchNow(true); P.step(DT, 30); const M = play.meeting; return [{ x: (a.position.x + M.mate.x) / 2, y: M.mate.y, z: (a.position.z + M.mate.z) / 2 }, 34, 6, M.mate.yaw + 1.5];', meetplay: 'l.stage = 3; play.launchNow(true); P.step(DT, 30);',
  laid: 'l.stage = 3; play.begin(); P.step(DT, 4);',
};
(async () => {
  const [what = 'look', ...rest] = process.argv.slice(2), stage = Number(rest.find((x) => /^\d$/.test(x)) ?? 0), srv = http.createServer((q, r) => fs.readFile(path.join(root, path.normalize(q.url.split('?')[0]).replace(/^\/$/, '/index.html')), (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': types[path.extname(q.url.split('?')[0]) || '.html'] || 'application/octet-stream' }); r.end(d); })); await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const open = async (o, quality, period = 'dudley') => { const c = await b.newContext(o), page = await c.newPage(); page.on('pageerror', (e) => console.log('pageerror', e.stack)); page.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/GPU stall|GL Driver/.test(m.text()) && console.log(m.type(), m.text().slice(0, 700))); await page.goto(`http://127.0.0.1:${srv.address().port}/?mode=${process.env.MODE || 'medium'}&manual&webgl&quality=${quality}&period=${period}&straight${process.env.AS ? `&as=${process.env.AS}` : ''}`); await page.waitForSelector('body.ready, body.failed', { timeout: 240000 }); await page.evaluate(KEYS); return page; };
  try {
    if (what === 'look') {
      const out = rest[0], SET = process.env.AS === 'phragmoceras' ? DRIFT : MOMENTS, names = rest.slice(1).filter((n) => SET[n]), phone = rest.includes('phone'); fs.mkdirSync(out, { recursive: true }); const page = await open(phone ? { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true } : { viewport: { width: 1000, height: 562 }, deviceScaleFactor: rest.includes('x2') ? 2 : 1 }, rest.includes('high') ? 'high' : 'low'); await page.addStyleTag({ content: rest.includes('ui') ? ' ' : '#hud, #keys, #journalbutton, .panel { opacity: 0 !important }' }); await page.evaluate(() => document.body.classList.add('playing')); await page.waitForTimeout(1500);
      for (const n of names.length ? names : Object.keys(SET)) {
        await page.evaluate(([js, stage]) => {
          const P = window.primordial, play = P.play, l = play.life, a = play.player, DT = 1 / 30, C = P.community; keys([]); l.stage = stage; l.length = l.now.length; document.body.classList.add('playing'); P.controls.enabled = true; play.begin(true); P.step(DT, 6);
          const lily = () => C.layout.lilies.filter((o) => o.grove === 0)[3], near = (form) => { const q = C.layout.colonies.filter((c) => c.form === form).sort((x, y) => Math.hypot(x.x, x.z - 40) - Math.hypot(y.x, y.z - 40))[0]; return [{ x: q.x, y: P.terrain.height(q.x, q.z) + q.h * .5, z: q.z }, q.r * 2.6 + 5, q.h * .8 + 2, .6]; };
          const at = new Function('P', 'l', 'a', 'DT', 'C', 'S', 'play', 'L', 'lily', 'near', js)(P, l, a, DT, C, C.swell, play, l.now.length, lily, near); if (at) { const [o, d, up, yaw] = at, c = P.camera, put = () => { c.position.set(o.x + Math.sin(yaw) * d, o.y + up, o.z + Math.cos(yaw) * d); c.lookAt(o.x, o.y, o.z); c.updateMatrixWorld(); }; P.step(DT, 1); put(); P.growth.update(P.camera.position, play.view, P.camera); if (P.view?.focus) P.view.focus.value = Math.hypot(d, up); } P.render();
        }, [SET[n], stage]); await page.screenshot({ path: path.join(out, `${n}${stage || ''}${phone ? '-phone' : ''}.png`) });
      }
    }
    if (what === 'ending') { // ending <folder> [high] [phone] [rest|years|rock|real] [years as numbers from 0 to 1]
      const out = rest[0], words = rest.slice(1), phone = words.includes('phone'), at = words.filter((w) => /^0?\.\d+$/.test(w)).map(Number), parts = ['rest', 'years', 'rock', 'real'], some = parts.some((x) => words.includes(x)), on = (x) => !some || words.includes(x); fs.mkdirSync(out, { recursive: true });
      const page = await open(phone ? { viewport: { width: 390, height: 760 }, hasTouch: true, isMobile: true } : { viewport: { width: 1000, height: 562 } }, words.includes('high') ? 'high' : 'low'), go = (s) => page.evaluate((s) => window.primordial.step(1 / 30, Math.round(s * 30)), s), shot = async (n) => { await page.evaluate(() => window.primordial.render()); await page.waitForTimeout(150); await page.evaluate(() => window.primordial.render()); await page.screenshot({ path: path.join(out, `${n}${phone ? '-phone' : ''}.png`) }); };
      await page.evaluate(() => { const P = window.primordial, l = P.play.life; l.stage = 3; l.length = l.now.length; l.eaten = 17; l.legacy = 1; document.body.classList.add('playing'); P.controls.enabled = true; P.play.begin(true); P.step(1 / 30, 10); P.ending.begin(P.play); }); await go(3); if (on('rest')) await shot('rest0'); await go(5.6); if (on('rest')) await shot('rest1'); await go(0.8); if (on('rest')) await shot('rest2'); await go(3.5); await page.waitForFunction(() => { window.primordial.step(1 / 30, 1); return window.primordial.ending.ready; }, undefined, { timeout: 90000, polling: 200 });
      if (on('years')) for (const q of at.length ? at : [0.03, 0.09, 0.22, 0.33, 0.44, 0.54, 0.64, 0.75, 0.83, 0.99]) { await page.evaluate((t) => { window.primordial.ending.time = t; }, q * 26); await go(0.05); await shot(`years${String(Math.round(q * 100)).padStart(2, '0')}`); }
      if (on('rock') || on('real')) { await page.evaluate(() => { window.primordial.ending.time = 26; }); await go(0.1); for (let i = 0; i < 20; i++) { await go(0.5); await page.evaluate(() => window.primordial.ending.render(0.5)); if (i === 7 && on('rock')) await shot('rock1'); } if (on('rock')) await shot('rock2'); if (on('real')) { await page.click('#real'); for (let i = 0; i < 8; i++) { await go(0.5); await page.evaluate(() => window.primordial.ending.render(0.5)); } await shot('real'); } await page.click('#stay'); await go(1); console.log('back', JSON.stringify(await page.evaluate(() => ({ classes: document.body.className, alive: window.primordial.play.life.alive, enabled: window.primordial.controls.enabled, paused: window.primordial.controls.paused })))); }
    }
    if (what === 'dusk') { // The last evening alone: dusk [clumsy|hold|mash|still]
      const how = ['clumsy', 'hold', 'mash', 'still'].find((x) => rest.includes(x)) ?? '', page = await open(hands({ viewport: { width: 400, height: 240 } }), 'low'), began = Date.now(); let out;
      await page.evaluate(() => { const P = window.primordial, l = P.play.life; l.stage = 3; l.length = l.now.length; document.body.classList.add('playing'); P.controls.enabled = true; P.play.launchNow(); Object.assign(window, { T: 0, log: [], seen: {}, late: [] }); });
      do out = await page.evaluate((how) => {
        const P = window.primordial, C = P.community, S = C.swell, DT = 1 / 30, until = Date.now() + 1500, play = P.play, D = play.dusk, p = play.player.position;
        while (Date.now() < until && T < 200) {
          if (document.body.classList.contains('card')) { const card = document.getElementById('cardtitle').textContent; document.getElementById('again').click(); P.step(DT, 60); return { done: true, T: Math.round(T), card, ending: P.ending.act, log }; }
          let want = [], yaw = Math.atan2(D.top.x - p.x, D.top.z - p.z) + Math.PI;
          if (how === 'hold') want = ['KeyW', 'Space', 'KeyF', 'ShiftLeft']; else if (how === 'mash') want = ['KeyW', 'Space', ...(Math.floor(T * 5) % 2 ? ['KeyF'] : [])]; else if (how === 'still') want = [];
          else if (D.phase === 'climb') { if (D.looms) want.push('KeyE'); else want.push('KeyW', 'ShiftLeft'); } else if (D.phase === 'stand') { if (S.calm > 0 || D.pull < 0.5) want.push('Space'); if (D.now) want.push('KeyF'); }
          if (how === 'clumsy') { late.push(want); want = late.length > 10 ? late.shift() : []; yaw += Math.sin(T) * 0.4; } P.controls.yaw = yaw; keys(want); P.step(DT, 1); T += DT;
          for (const e of document.querySelectorAll('#tip, #toast')) { const s = e.textContent; if (s && !seen[s]) { seen[s] = 1; log.push(`${T.toFixed(0)}s "${s.slice(0, 110)}"`); } }
        } return { T: Math.round(T), phase: D.phase, sent: D.sent, x: Math.round(p.x), z: Math.round(p.z), log };
      }, how); while (!out.done && out.T < 199 && Date.now() - began < 100000); out.log.forEach((x) => console.log(' ', x)); delete out.log; console.log(how || 'careful', JSON.stringify(out));
    }
    if (what === 'play') {
      const how = ['careless', 'clumsy', 'hold', 'mash'].find((x) => rest.includes(x)) ?? '', max = Number(rest.find((x) => /^\d\d+$/.test(x)) ?? 60) * 1000, page = await open(hands({ viewport: { width: 400, height: 240 } }), 'low'), began = Date.now(); let out;
      await page.evaluate(([from, trace]) => {
        const P = window.primordial, l = P.play.life; l.stage = from; l.length = l.now.length; P.play.begin(true); document.body.classList.add('playing'); P.controls.enabled = true; Object.assign(window, { TRACE: trace, hid: false, five: 0, T: 0, log: [], seen: {}, last: from, late: { list: [], off: 0, t: 0 }, stuck: { t: 0, x: 0, z: 0, off: 0 }, n: { hidden: 0, longest: 0, falls: 0, cross: 0, arms: 0 }, meal: 0, had: 0, tap: 0, wasMode: 'ground', wasArms: 0 });
        const news = P.community.news, add = news.push.bind(news); news.push = (...a) => { for (const x of a) n[x.what] = (n[x.what] ?? 0) + 1; return add(...a); };
      }, [stage, !!process.env.TRACE]);
      do out = await page.evaluate((how) => {
        const P = window.primordial, C = P.community, S = C.swell, DT = 1 / 30, until = Date.now() + 1500, careless = how === 'careless', clumsy = how === 'clumsy';
        while (Date.now() < until) {
          const play = P.play, l = play.life, a = play.player, p = a.position, card = document.body.classList.contains('card') ? document.getElementById('cardtitle').textContent : ''; if (!l.alive) { keys([]); if (card) { log.push(`${T.toFixed(0)}s ${card}`); document.getElementById('again').click(); } P.step(DT, 1); T += DT; continue; } if (card) return { done: true, blocked: window.blocked, T: Math.round(T), eaten: l.eaten, deaths: l.deaths, n, log: log.splice(0) };
          const want = [], L = l.length, f = play.forage(), go = (x, z) => { P.controls.yaw = Math.atan2(x - p.x, z - p.z) + Math.PI + stuck.off; want.push('KeyW'); }, still = S.calm > 0, foe = C.hunters.find((h) => h.onMe); tap -= DT; const press = (k = 'KeyF') => { if (tap <= 0) { want.push(k); tap = careless ? (l.stage ? 0.4 : 2.3) : 0.5; } };
          stuck.t += DT; if (stuck.t > 2) { stuck.off = Math.hypot(p.x - stuck.x, p.z - stuck.z) < L * 0.4 && down.has('KeyW') && play.mode === 'ground' ? (Math.random() < 0.5 ? 1.2 : -1.2) : 0; Object.assign(stuck, { t: 0, x: p.x, z: p.z }); }
          if (how === 'hold' || how === 'mash') { want.push('KeyW', 'ShiftLeft'); if (how === 'hold' || Math.floor(T * 5) % 2) want.push('KeyF', 'Space'); if (T > 150) return { done: true, held: true, stage: l.stage, food: l.food, eaten: l.eaten, deaths: l.deaths, n, log: log.splice(0) }; }
          else if (play.caught > 0) press();
          else if (foe && !careless) { if (play.mode === 'crown') want.push('KeyE'); else if (play.mode === 'ground') { const c = C.walk.nook(p.x, p.z, L * 0.85); if (c) want.push('KeyE'); else { const s = C.layout.colonies.filter((o) => !['honeycomb', 'sun', 'dome', 'crust'].includes(o.form)).reduce((x, y) => (Math.hypot(x.x - p.x, x.z - p.z) - x.r < Math.hypot(y.x - p.x, y.z - p.z) - y.r ? x : y)); go(s.x, s.z); want.push('ShiftLeft'); } } }
          else if (play.pry) { if (careless ? Math.random() < 0.9 : !still) want.push('KeyF'); }
          else if (play.mode === 'stem') { if (still || careless) want.push('KeyW'); }
          else if (play.mode === 'crown') { if (play.lily.snail) press(); else if (!play.next) press('Space'); else if (play.target) { const t = play.next; P.controls.yaw = Math.atan2(t.x - p.x, t.z - p.z) + Math.PI; if (play.near || (careless && Math.random() < 0.02)) press('Space'); } else { P.controls.yaw += 1.2 * DT; if (Math.random() < 0.01) stuck.down = 1.2; if ((stuck.down = (stuck.down ?? 0) - DT) > 0) want.push('KeyS'); } }
          else if (play.mode === 'ground' && f) { const d = Math.hypot(f.x - p.x, f.z - p.z), reach = l.stage === 2 ? L * 0.35 + 2 : L * 0.35; if (l.stage === 1 && d < L + 14) { if (d < L * 0.45) press(); else if (!still || careless) go(f.x, f.z); } else if (d > reach) go(f.x, f.z); else if (l.stage === 2 || still || careless) press(); if (d > 60) want.push('ShiftLeft'); }
          if (clumsy) { if ((late.t -= DT) < 0) { late.t = 0.5 + Math.random() * 0.6; late.off = (Math.random() - 0.5) * 0.9; } late.list.push([P.controls.yaw + late.off, want.slice()]); if (late.list.length > 11) late.list.shift(); P.controls.yaw = late.list[0][0]; want.splice(0, 9, ...late.list[0][1]); }
          keys(want); P.step(DT, 1); T += DT; n[`s${l.stage}`] = (n[`s${l.stage}`] ?? 0) + DT; if (play.hidden) n.hidden += DT; if (play.mode !== wasMode) { if (play.mode === 'fall') n.falls++; if (play.mode === 'cross') n.cross++; wasMode = play.mode; } const w = play.arms.whole; if (w < wasArms) n.arms += wasArms - w; wasArms = w;
          if (l.eaten > had) { n.longest = Math.max(n.longest, T - meal); meal = T; } had = l.eaten; if (play.hidden !== window.hid) { hid = play.hidden; if (window.TRACE) log.push(`${T.toFixed(0)}s hidden ${hid}`); } if (Math.floor(T / 5) !== window.five) { five = Math.floor(T / 5); if (window.TRACE) log.push(`${T.toFixed(0)}s ${play.mode} food ${l.food} at ${p.x.toFixed(0)} ${p.z.toFixed(0)} to ${play.goal} ${f ? Math.hypot(f.x - p.x, f.z - p.z).toFixed(0) : '-'} foe ${foe ? foe.mind.mood : '-'} keys ${want}`); } if (l.stage !== last) { log.push(`${T.toFixed(0)}s ${l.now.name}, ${l.eaten} meals`); last = l.stage; } for (const e of document.querySelectorAll('#tip, #toast')) { const s = e.textContent; if (s && !seen[s]) { seen[s] = 1; log.push(`${T.toFixed(0)}s   "${s.slice(0, 130)}"`); } }
        } const l = P.play.life, p = P.play.player.position; return { T: Math.round(T), stage: l.stage, food: l.food, deaths: l.deaths, mode: P.play.mode, x: Math.round(p.x), y: Math.round(p.y), z: Math.round(p.z), n, log: log.splice(0) };
      }, how); while (!out.done && Date.now() - began < max && (process.env.LOG && out.log.forEach((x) => console.log(' ', x)), true));
      if (process.env.LOG) out.log.forEach((x) => console.log(' ', x)); delete out.log; for (const k in out.n) out.n[k] = Math.round(out.n[k] * 10) / 10; console.log(how || 'careful', JSON.stringify(out));
    }
    if (what === 'pace') for (const period of rest.length ? rest : ['cambrian', 'dudley', 'cambrian', 'dudley']) {
      const page = await open({ viewport: { width: 640, height: 360 } }, 'low', period); await page.evaluate(() => { document.body.classList.add('playing'); P = window.primordial; P.controls.enabled = true; P.step(1 / 30, 30); });
      const got = await page.evaluate(async () => { const P = window.primordial, g = document.querySelector('canvas').getContext('webgl2'), list = [], steps = []; let seen = []; keys(['KeyW']); for (let i = 0; i < 14; i++) { const s = performance.now(); P.step(1 / 30, 1); const t = performance.now(); P.render(); const R = P.renderer?.info.render, now = [R?.drawCalls, R?.triangles]; if (g) { const f = g.fenceSync(g.SYNC_GPU_COMMANDS_COMPLETE, 0); g.flush(); while (g.clientWaitSync(f, 0, 0) === g.TIMEOUT_EXPIRED) await new Promise((r) => setTimeout(r, 1)); } seen = now; list.push(performance.now() - t); steps.push(t - s); } const mid = (l) => l.slice(3).sort((a, b) => a - b)[5]; return { draw: Math.round(mid(list)), step: Math.round(mid(steps) * 10) / 10, calls: seen[0], tris: seen[1] }; }); console.log(period, JSON.stringify(got)); await page.context().close();
    }
  } finally { await b.close(); srv.close(); }
})();
