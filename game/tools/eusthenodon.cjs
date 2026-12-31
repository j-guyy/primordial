// Looks at a life as Eusthenodon in East Greenland's river, or plays one by itself. It serves `dist`, so build first.
// Usage: node tools/eusthenodon.cjs look <folder> [high] [phone] [hud] [names...]     pictures of set moments
//        node tools/eusthenodon.cjs play [clumsy|hold] [stage] [seconds of real time]
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..', 'dist'), types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const KEYS = () => { window.down = new Set(); window.keys = (want) => { for (const k of down) if (!want.includes(k)) { dispatchEvent(new KeyboardEvent('keyup', { code: k })); down.delete(k); } for (const k of want) if (!down.has(k)) { dispatchEvent(new KeyboardEvent('keydown', { code: k })); down.add(k); } }; };
/** Moments to look at. Each sets the scene and may return where the camera goes: a point, how far off, how high, and from which side. */
const MOMENTS = {
  weed: "P.step(DT, 40);",
  coil: "const f = E.world.arm.fry.near(m), a = 0.9; m.put(f.x - Math.sin(a) * 80, f.z - Math.cos(a) * 80, a, 40); P.controls.reset(a); P.controls.pitch = 0.16; P.step(DT, 2); keys(['KeyF']); P.step(DT, 26);",
  dart: "const f = E.world.arm.fry.near(m), a = 0.9; m.put(f.x - Math.sin(a) * 80, f.z - Math.cos(a) * 80, a, 40); P.controls.reset(a); P.controls.pitch = 0.16; P.step(DT, 2); keys(['KeyF']); P.step(DT, 26); keys([]); P.step(DT, 6);",
  still: "keys(['KeyE']); P.step(DT, 70); for (let i = 0; i < 700 && !E.mark().lit; i++) P.step(DT, 1); P.step(DT, 2);",
  strike: "keys(['KeyE']); P.step(DT, 70); for (let i = 0; i < 700 && !E.mark().lit; i++) P.step(DT, 1); keys(['KeyE', 'KeyF']); P.step(DT, 6);",
  elder: "keys(['KeyE']); P.step(DT, 70); const k = E.elder; Object.assign(k, { x: m.x + 30, z: m.z + 260, yaw: 3.1, mood: 'cruise', off: 0 }); P.step(DT, 24);",
  feel: "keys(['KeyE']); P.step(DT, 90); for (let i = 0; i < 500 && !(E.prey() && Math.hypot(E.prey().x - m.x, E.prey().z - m.z) < 330); i++) P.step(DT, 1); P.step(DT, 4);",
  trunk: "keys(['KeyE']); P.step(DT, 90); Object.assign(E.trunk, { live: true, told: true, hit: false, x: m.x + 60, y: m.y, z: m.z + 190, yaw: 0.2 }); P.step(DT, 8);",
  bank: "P.step(DT, 60);",
  throw: "const b = E.baskers[1]; m.put(E.shore(b.z) + 175, b.z, -1.57, 250); P.controls.reset(-1.57); P.controls.pitch = 0.3; P.step(DT, 3); keys(['KeyF']); for (let i = 0; i < 40 && E.throwing < Math.hypot(b.x - m.mouth.x, b.z - m.mouth.z); i++) P.step(DT, 1);",
  held: "const b = E.baskers[1]; m.put(E.shore(b.z) + 175, b.z, Math.atan2(b.x - E.shore(b.z) - 175, 0.01), 250); P.controls.reset(-1.57); P.controls.pitch = 0.3; P.step(DT, 3); keys(['KeyF']); for (let i = 0; i < 40 && E.throwing < 25 + Math.hypot(b.x - m.mouth.x, b.z - m.mouth.z); i++) P.step(DT, 1); keys([]); P.step(DT, 40);",
  side: "const b = E.baskers[1]; m.put(E.shore(b.z) + 175, b.z, Math.atan2(b.x - E.shore(b.z) - 175, 0.01), 250); P.controls.reset(-1.57); P.step(DT, 3); keys(['KeyF']); for (let i = 0; i < 40 && E.throwing < 25 + Math.hypot(b.x - m.mouth.x, b.z - m.mouth.z); i++) P.step(DT, 1); keys([]); P.step(DT, 40); return [{ x: m.x - 60, y: 20, z: m.z }, 330, 90, 0.35];",
};
/** The size that each of them belongs to. */
const SIZE = { weed: 0, coil: 0, dart: 0, still: 1, strike: 1, elder: 1, feel: 2, trunk: 2, bank: 3, throw: 3, held: 3, side: 3 };
(async () => {
  const [what = 'look', ...rest] = process.argv.slice(2), stage = Number(rest.find((x) => /^\d$/.test(x)) ?? 0), srv = http.createServer((q, r) => fs.readFile(path.join(root, path.normalize(q.url.split('?')[0]).replace(/^\/$/, '/index.html')), (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': types[path.extname(q.url.split('?')[0]) || '.html'] || 'application/octet-stream' }); r.end(d); })); await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const open = async (o, quality) => { const c = await b.newContext(o), page = await c.newPage(); page.on('pageerror', (e) => console.log('pageerror', e.stack)); page.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/GPU stall|GL Driver/.test(m.text()) && console.log(m.type(), m.text().slice(0, 500))); await page.goto(`http://127.0.0.1:${srv.address().port}/?mode=${process.env.MODE || 'medium'}&manual&webgl&quality=${quality}&period=greenland&straight&as=eusthenodon`); await page.waitForSelector('body.ready, body.failed', { timeout: 180000 }); await page.evaluate(KEYS); return page; };
  try {
    if (what === 'look') {
      const out = rest[0], names = rest.slice(1).filter((n) => MOMENTS[n]); fs.mkdirSync(out, { recursive: true }); const phone = rest.includes('phone'), page = await open(phone ? { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true } : { viewport: { width: 1000, height: 562 } }, rest.includes('high') ? 'high' : 'low');
      await page.evaluate(() => document.body.classList.add('playing')); if (!rest.includes('hud')) await page.evaluate(() => document.body.classList.add('clean')); await page.waitForTimeout(1500); for (const n of names.length ? names : Object.keys(MOMENTS)) { await page.evaluate(([js, stage]) => { const P = window.primordial, l = P.play.life, DT = 1 / 30; keys([]); l.stage = stage; l.length = l.now.length; document.body.classList.add('playing'); P.controls.enabled = true; P.play.begin(true); const E = P.play.fish, m = E.me; P.step(DT, 2); const at = new Function('P', 'l', 'E', 'm', 'DT', js)(P, l, E, m, DT); if (at) { const [o, d, up, yaw] = at, c = P.camera; c.position.set(o.x + Math.sin(yaw) * d, o.y + up, o.z + Math.cos(yaw) * d); c.lookAt(o.x, o.y, o.z); c.updateMatrixWorld(); P.view.focus.value = d; } P.render(); }, [MOMENTS[n], SIZE[n]]); await page.screenshot({ path: path.join(out, `${n}${phone ? '-phone' : ''}.png`) }); }
    }
    if (what === 'play') {
      const how = ['clumsy', 'hold'].find((x) => rest.includes(x)) ?? '', max = Number(rest.find((x) => /^\d\d+$/.test(x)) ?? 50) * 1000, page = await open({ viewport: { width: 400, height: 240 } }, 'low'), began = Date.now(); let out;
      await page.evaluate((from) => { const P = window.primordial, l = P.play.life; l.stage = from; l.length = l.now.length; P.play.begin(true); document.body.classList.add('playing'); P.controls.enabled = true; Object.assign(window, { T: 0, log: [], seen: {}, last: from, side: 1, beat: 0, late: { off: 0, t: 0 }, spot: 0 }); }, stage);
      do out = await page.evaluate((how) => {
        const P = window.primordial, DT = 1 / 30, until = Date.now() + 1500, loose = how === 'clumsy' ? 0.5 : 0, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
        while (Date.now() < until) {
          const play = P.play, l = play.life, E = play.fish, m = E.me, card = document.body.classList.contains('card') ? document.getElementById('cardtitle').textContent : ''; if (!l.alive) { keys([]); if (card) { log.push(`${T.toFixed(0)}s ${card}`); document.getElementById('again').click(); } P.step(DT, 1); T += DT; continue; } if (card) return { done: true, T: Math.round(T), eaten: l.eaten, deaths: l.deaths, log: log.splice(0) };
          const want = []; if ((late.t -= DT) < 0) { late.t = 0.6 + Math.random() * 0.6; late.off = (Math.random() - 0.5) * 2 * loose; } const turn = (x, z) => { P.controls.yaw = Math.atan2(x - m.x, z - m.z) + Math.PI + late.off * 0.5; return Math.abs(wrap(Math.atan2(x - m.x, z - m.z) - m.yaw)); }, go = (x, z) => { turn(x, z); want.push('KeyW'); }, S = l.stage, w = E.way();
          if (how === 'hold') { want.push('KeyW', 'KeyF'); if (T > 120) return { done: true, held: true, stage: l.stage, food: l.food, deaths: l.deaths, log: log.splice(0) }; }
          else if (S === 0) { const k = E.world.arm.lurker, f = E.world.arm.fry.near(m.mouth), own = E.world.arm.fry.fish.filter((q) => f && q.shoal === f.shoal && q.gone <= 0), x = own.reduce((a, q) => a + q.x, 0) / own.length, z = own.reduce((a, q) => a + q.z, 0) / own.length, d = Math.hypot(x - m.x, z - m.z); if (k.after) { go(2 * m.x - k.x, 2 * m.z - k.z); want.push('ShiftLeft'); } else if (f) { const off = turn(x, z); want.push('KeyW'); if ((d < 105 || E.coil > 0) && !(E.coil > 0.95 && off < 0.15 + loose * 0.4)) want.push('KeyF'); } }
          else if (w) go(w.x, w.z);
          else if (S === 1) { if (E.elder.mood === 'aim' || E.elder.mood === 'rush') { go(m.x + Math.cos(E.elder.yaw) * 200, m.z - Math.sin(E.elder.yaw) * 200); want.push('ShiftLeft'); } else if (E.stale) { if (!spot || Math.abs(spot - m.z) < 40) spot = m.z + (m.z > 0 ? -330 : 330); go(m.x, spot); } else { spot = 0; want.push('KeyE'); const p = E.prey(); if (p && turn(p.x, p.z) > 0.2) want.push('KeyW'); if (E.quiet > 0.7 && E.mark().lit) want.push('KeyF'); } }
          else if (S === 2) { const t = E.trunk, p = E.prey(); if (t.live && t.told && t.z < m.z + 200 && Math.abs(t.x - m.x) < 130) { go(m.x + (m.x > t.x ? 200 : -200), m.z); want.push('ShiftLeft'); } else if (p) { const d = Math.hypot(p.x - m.x, p.z - m.z); if (d > 420) go(p.x, p.z); else { want.push('KeyE'); if (turn(p.x, p.z) > 0.08) want.push('KeyW'); else if (d < 285 && E.feel > 0.9) want.push('KeyF'); } } }
          else if (E.aground) { if (T > beat) { side = -side; beat = T + 0.3 + Math.random() * loose * 0.4; } P.controls.yaw = m.yaw + Math.PI; want.push(side > 0 ? 'KeyA' : 'KeyD'); }
          else if (!E.catching && E.level < 9) { const b = E.prey(), X = b && E.shore(b.z) + 175, q = m.mouth; if (b) { if (Math.hypot(X - m.x, b.z - m.z) > 75 && !E.throwing) { go(X, b.z); if (Math.hypot(X - m.x, b.z - m.z) < 500) want.push('KeyE'); } else { const d = Math.hypot(b.x - q.x, b.z - q.z), off = turn(b.x, b.z); if (off > 0.03) want.push('KeyW'); want.push('KeyE'); if (b.state !== 'flee' && (off < 0.1 || E.throwing) && !(E.throwing > d + 10 + late.off * 100 && E.throwing < d + 75)) want.push('KeyF'); } } }
          keys(want); P.step(DT, 1); T += DT; if (l.stage !== last) { log.push(`${T.toFixed(0)}s ${l.now.name}, ${l.eaten} meals`); last = l.stage; } for (const e of document.querySelectorAll('#tip.show, #toast.show')) { const s = e.textContent; if (s && !seen[s]) { seen[s] = 1; log.push(`${T.toFixed(0)}s   "${s.slice(0, 150)}"`); } }
        }
        const l = P.play.life, m = P.play.fish.me; return { T: Math.round(T), stage: l.stage, food: l.food, wins: P.play.fish.wins, deaths: l.deaths, x: Math.round(m.x), z: Math.round(m.z), log: log.splice(0) };
      }, how); while (!out.done && Date.now() - began < max && (out.log.forEach((x) => console.log(' ', x)), true));
      out.log.forEach((x) => console.log(' ', x)); delete out.log; console.log(how || 'careful', JSON.stringify(out));
    }
  } finally { await b.close(); srv.close(); }
})();
