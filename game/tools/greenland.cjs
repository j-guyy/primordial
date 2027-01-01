// Looks at the first piece of East Greenland's river plain, or plays a whole life in it by itself. It serves `dist`, so build first.
// Usage: node tools/greenland.cjs look <folder> [stage] [high] [phone] [names...]     pictures of set moments
//        node tools/greenland.cjs play [careless|clumsy|hold] [stage] [seconds of real time]
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..', 'dist'), types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const { KEYS, hands } = require('./hands.cjs'); // MODE=easy|hard and TOUCH=1 in front of the command change the difficulty and the controls
/** Moments to look at. Each sets the scene and may return where the camera goes: a point, how far off, how high, and from which side. */
const MOMENTS = {
  arm: "P.step(DT, 60);",
  weed: "keys(['KeyW']); P.step(DT, 40); keys(['KeyE']); P.step(DT, 30);",
  fry: "const s = F.small, f = F.arm.fry.near(s); s.put(f.x - 22, f.z - 14, Math.atan2(22, 14), 15); P.controls.reset(s.yaw); P.controls.pitch = 0.14; keys(['KeyE']); P.step(DT, 12);",
  holo: "l.grace = 0; const s = F.small, h = F.arm.lurker; s.put(80, F.armZ, 1.4, 15); Object.assign(h, { x: 200, z: F.armZ + 6, y: -30, yaw: -1.6, off: 0, mood: 'stalk', timer: 9 }); for (let i = 0; i < 200 && h.mood !== 'aim'; i++) P.step(DT, 1); P.step(DT, 12); P.controls.reset(1.4); P.step(DT, 2);",
  school: "const m0 = F.arm.school; P.step(DT, 30); return [{ x: m0.x, y: -30, z: m0.z }, 120, 14, 1.2];",
  bank: "P.step(DT, 10); return [{ x: 60, y: -10, z: 1010 }, 420, 200, 0.4];",
  // The ending, from the last days on the mud to the flood. `end` with a number of seconds.
  ...Object.fromEntries([1, 9, 17, 26, 33, 38].map((t) => [`end${t}`, `P.ending.close(); l.stage = 3; l.length = 100; l.legacy = 1; P.play.begin(); F.level = F.goal = 0; put(110, 150, 0.5); P.step(DT, 5); P.play.onEnd(); P.step(DT, ${t * 30});`])),
  // How the other two come to rest, tried out in place of Ichthyostega's own: a school in the pool, and a big fish at the edge of the river.
  ...Object.fromEntries([['school', 'acanthostega', 42, 95, 20, 95], ['skull', 'eusthenodon', 250, 330, 10, 330]].flatMap(([n, id, L, x, z, far]) => [1, 9, 17, 26, 33].map((t) => [`${n}${t}`, `P.ending.close(); l.stage = 3; l.length = ${L}; l.legacy = 1; P.play.begin(); F.level = F.goal = 0; put(${x}, ${z}, 0.5); P.step(DT, 5); const own = P.play.rest, R = P.play.rest = new own.constructor('${id}', P.play.root, true); l.length = ${L}; P.play.onEnd(); P.step(DT, ${t * 30}); const y = P.terrain.height(${x}, ${z}); setTimeout(() => { R.lie(-1, m, P.play.sea.community); P.play.rest = own; }); return [{ x: ${x}, y: y + ${L * 0.1}, z: ${z} }, ${far}, ${far * 0.62}, 2.2];`]))),
  start: 'P.step(DT, 20);',
  swim: "keys(['KeyW']); P.step(DT, 80);",
  haul: "F.level = F.goal = 0; put(270, 30, -1.6); keys(['KeyW']); P.step(DT, 58); while (m.u < 0.42) P.step(DT, 1);",
  side: "F.level = F.goal = 0; put(270, 30, -1.6); keys(['KeyW']); P.step(DT, 58); while (m.u < 0.5) P.step(DT, 1); return [m, 95, 34, 0.2];",
  pool: "F.level = F.goal = 0; put(150, 60, -2); P.step(DT, 20); return [{ x: 95, y: 0, z: 10 }, 420, 170, 1.9];",
  fish: "F.level = F.goal = 0; put(60, 30, 1.2); P.step(DT, 12); const f = F.food(); P.controls.yaw = Math.atan2(f.x - m.x, f.z - m.z) + Math.PI; keys(['KeyW']); P.step(DT, 14);",
  under: "F.level = F.goal = 0; put(95, 20, 1.2); P.step(DT, 10); return [{ x: 95, y: -14, z: 20 }, 60, 6, 0.6];",
  river: "F.level = F.goal = 0; put(330, 0, 1.6); P.step(DT, 10); return [{ x: 900, y: 190, z: 0 }, 760, 20, -1.7];",
  plain: "F.level = F.goal = 0; put(100, 200, -1.6); P.step(DT, 10); return [{ x: -200, y: 10, z: 0 }, 900, 340, 1.3];",
  ...Object.fromEntries([[95, 10], [-215, -300], [-255, 290], [-590, -20], [-540, -610], [-620, 600]].map(([x, z], i) => [`pool${i}`, `F.level = F.goal = 0; put(${x + 120}, ${z + 120}, -2); P.step(DT, 20); return [{ x: ${x}, y: 0, z: ${z} }, 520, 330, 1.9];`])),
  ground: "F.level = F.goal = 0; put(150, 60, -2); P.step(DT, 20); return [{ x: 290, y: 0, z: -90 }, 200, 90, 0.4];",
  strike: "F.level = F.goal = 0; l.stage = 3; l.length = 100; P.play.begin(); l.grace = 0; put(330, 0, 1.57); const h = F.hunter; Object.assign(h, { x: 640, z: 10, yaw: -1.57, off: 0, mood: 'stalk' }); for (let i = 0; i < 400 && h.mood !== 'lunge'; i++) P.step(DT, 1); P.step(DT, 6); return [{ x: 390, y: 8, z: 0 }, 330, 110, 0.35];",
  stuck: "F.level = F.goal = 0; l.stage = 3; l.length = 100; P.play.begin(); l.grace = 0; put(150, 20, 1.57); const h = F.hunter; Object.assign(h, { x: 300, z: 10, yaw: -1.5, mood: 'stuck', tries: 3 }); P.step(DT, 40); return [{ x: 270, y: 10, z: 10 }, 300, 90, 0.5];",
};
(async () => {
  const [what = 'look', ...rest] = process.argv.slice(2), stage = Number(rest.find((x) => /^\d$/.test(x)) ?? 0), srv = http.createServer((q, r) => fs.readFile(path.join(root, path.normalize(q.url.split('?')[0]).replace(/^\/$/, '/index.html')), (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': types[path.extname(q.url.split('?')[0]) || '.html'] || 'application/octet-stream' }); r.end(d); })); await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const open = async (o, quality) => { const c = await b.newContext(o), page = await c.newPage(); page.on('pageerror', (e) => console.log('pageerror', e.stack)); page.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/GPU stall|GL Driver/.test(m.text()) && console.log(m.type(), m.text().slice(0, 500))); await page.goto(`http://127.0.0.1:${srv.address().port}/?mode=${process.env.MODE || 'medium'}&manual&webgl&quality=${quality}&period=greenland&straight`); await page.waitForSelector('body.ready, body.failed', { timeout: 180000 }); await page.evaluate(KEYS); return page; };
  try {
    if (what === 'look') {
      const out = rest[0], names = rest.slice(1).filter((n) => MOMENTS[n]); fs.mkdirSync(out, { recursive: true }); const phone = rest.includes('phone'), page = await open(phone ? { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true } : { viewport: { width: 1000, height: 562 } }, rest.includes('high') ? 'high' : 'low');
      await page.evaluate(() => document.body.classList.add('playing')); if (!rest.includes('hud')) await page.evaluate(() => document.body.classList.add('clean')); await page.waitForTimeout(1500); for (const n of names.length ? names : Object.keys(MOMENTS)) { await page.evaluate(([js, stage]) => { const P = window.primordial, l = P.play.life, DT = 1 / 30; keys([]); l.stage = stage; l.length = l.now.length; document.body.classList.add('playing'); P.controls.enabled = true; if (P.ending.running) P.ending.close(); P.play.begin(true); const F = P.play.flood, m = F.me, put = (x, z, yaw) => { m.put(x, z, yaw, l.length); P.terrain.follow(x, z); P.controls.reset(yaw); P.controls.pitch = 0.36; }; P.step(DT, 2); const at = new Function('P', 'l', 'F', 'm', 'put', 'DT', js)(P, l, F, m, put, DT); if (at) { const [o, d, up, yaw] = at, c = P.camera; c.position.set(o.x + Math.sin(yaw) * d, o.y + up, o.z + Math.cos(yaw) * d); c.lookAt(o.x, o.y, o.z); c.updateMatrixWorld(); P.view.focus.value = d; } P.render(); }, [MOMENTS[n], stage]); await page.screenshot({ path: path.join(out, `${n}${stage || ''}${phone ? '-phone' : ''}.png`) }); }
    }
    if (what === 'play') {
      const how = ['careless', 'clumsy', 'hold'].find((x) => rest.includes(x)) ?? '', max = Number(rest.find((x) => /^\d\d+$/.test(x)) ?? 50) * 1000, page = await open(hands({ viewport: { width: 400, height: 240 } }), 'low'), began = Date.now(); let out;
      await page.evaluate(([from, weed]) => { const P = window.primordial, l = P.play.life; l.stage = from; l.length = l.now.length; P.play.begin(true); document.body.classList.add('playing'); P.controls.enabled = true; Object.assign(window, { WEED: weed, T: 0, log: [], seen: {}, last: from, beat: -1, at: 0.47, snapped: -9, late: { off: 0, t: 0 }, n: { hunts: 0, bites: 0, slips: 0, trues: 0, ms: 0, frames: 0, longest: 0 }, meal: 0, had: 0, was: false }); }, [stage, (await import('../src/game/shallows.ts')).WEED.map((w) => ({ x: w.x, z: w.z, r: w.r }))]);
      do out = await page.evaluate((how) => {
        const P = window.primordial, DT = 1 / 30, until = Date.now() + 1500, clumsy = how === 'clumsy', careless = how === 'careless';
        while (Date.now() < until) {
          const play = P.play, l = play.life, F = play.flood, m = F.me, h = F.hunter, card = document.body.classList.contains('card') ? document.getElementById('cardtitle').textContent : ''; if (!l.alive) { keys([]); if (card) { log.push(`${T.toFixed(0)}s ${card}`); document.getElementById('again').click(); } P.step(DT, 1); T += DT; continue; } if (card) return { done: true, T: Math.round(T), eaten: l.eaten, deaths: l.deaths, n, log: log.splice(0) };
          const want = [], face = (yaw) => { P.controls.yaw = yaw + Math.PI + (clumsy ? late.off : 0); }, go = (q) => { face(Math.atan2(q.x - m.x, q.z - m.z)); want.push('KeyW'); }, shore = F.shore(m.z) - m.x, food = F.food(), water = F.water(); if ((late.t -= DT) < 0) { late.t = 0.6 + Math.random() * 0.6; late.off = Math.random() - 0.5; }
          if (l.stage === 0 && how !== 'hold') { // the first weeks, in the weed of the side arm
            const q = F.small, k = F.arm.lurker, to = (o) => { face(Math.atan2(o.x - q.x, o.z - q.z)); return Math.hypot(o.x - q.x, o.z - q.z); };
            if (k.after && !careless) { const w = WEED.reduce((a, b) => (Math.hypot(a.x - q.x, a.z - q.z) < Math.hypot(b.x - q.x, b.z - q.z) ? a : b)), d = to(w); if (d < w.r * 0.6) want.push('KeyE'); else want.push('KeyW', 'ShiftLeft'); }
            else { const f = F.arm.fry.near(q); if (f) { const d = to(f), o = q.mouth; want.push('KeyW'); if (!careless && d < q.L * 3.4) want.push('KeyE'); if (f.y > q.y + 3) want.push('Space'); if (Math.hypot(f.x - o.x, f.y - o.y, f.z - o.z) < q.L * (clumsy ? 0.55 : 0.36) && T - snapped > 0.65) { want.push('KeyF'); snapped = T; } } }
          } else if (how === 'hold') { want.push('KeyW'); if (Math.floor(T * 3) % 2) want.push('Space'); if (Math.floor(T * 2) % 2) want.push('KeyF'); if (T > 150) return { done: true, held: true, stage: l.stage, food: l.food, deaths: l.deaths, n, log: log.splice(0) }; }
          else if (l.adult && h.mood !== 'stuck') { face(Math.PI / 2); if (!careless && (h.mood === 'aim' || h.mood === 'lunge')) want.push('KeyS'); else if (F.skin < 0.3 && water) go(water); else if (shore > h.reach * 0.93) want.push('KeyW'); else if (shore < h.reach * 0.6) want.push('KeyS'); }
          else if (!careless && h.after && shore < h.reach + 25) { go({ x: m.x - 100, z: m.z }); want.push('ShiftLeft'); } else if (F.skin < 0.32 && water && m.depth < m.tall * 0.6) go(water);
          else if (food && !l.adult) { go(food); if (Math.hypot(food.x - m.x, food.z - m.z) < m.L * 2.2) want.push('ShiftLeft'); const q = m.mouth(); if (Math.hypot(food.x - q.x, food.z - q.z) < m.L * 0.17 + food.length * 0.42 && T - snapped > 0.7) { want.push('KeyF'); snapped = T; } }
          if (l.stage > 0 && m.ashore && how !== 'hold' && !careless && Math.floor(m.beat) !== beat && m.u >= at && m.u < at + 0.12) { want.push('Space'); beat = Math.floor(m.beat); at = clumsy ? 0.28 + Math.random() * 0.4 : 0.42 + Math.random() * 0.12; }
          const wound = l.wound, pushes = m.streak, t0 = performance.now(); keys(want); P.step(DT, 1); n.ms += performance.now() - t0; n.frames++; T += DT; if (m.slip > 0.32) n.slips++; if (m.streak > pushes) n.trues++; if (h.after && !was) n.hunts++; was = h.after; if (l.wound > wound) { n.bites++; log.push(`${T.toFixed(0)}s bitten`); }
          if (l.eaten > had) { n.longest = Math.max(n.longest, T - meal); meal = T; } had = l.eaten; if (l.stage !== last) { log.push(`${T.toFixed(0)}s ${l.now.name}, ${l.eaten} meals`); last = l.stage; } for (const e of document.querySelectorAll('#tip, #toast')) { const s = e.textContent; if (s && !seen[s]) { seen[s] = 1; log.push(`${T.toFixed(0)}s   "${s.slice(0, 120)}"`); } }
        }
        const l = P.play.life, p = P.animal.position; return { T: Math.round(T), stage: l.stage, food: l.food, deaths: l.deaths, x: Math.round(p.x), z: Math.round(p.z), n, log: log.splice(0) };
      }, how); while (!out.done && Date.now() - began < max && (out.log.forEach((x) => console.log(' ', x)), true));
      out.log.forEach((x) => console.log(' ', x)); delete out.log; out.n.ms = out.n.ms / out.n.frames; for (const k in out.n) out.n[k] = Math.round(out.n[k] * 100) / 100; console.log(how || 'careful', JSON.stringify(out), JSON.stringify(await page.evaluate(() => window.blocked)));
    }
  } finally { await b.close(); srv.close(); }
})();
