// Looks at a life as Acanthostega in East Greenland's river, or plays one by itself. It serves `dist`, so build first.
// Usage: node tools/acanthostega.cjs look <folder> [high] [phone] [hud] [names...]     pictures of set moments
//        node tools/acanthostega.cjs play [clumsy|careless] [stage] [seconds of real time]
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..', 'dist'), types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const KEYS = () => { window.down = new Set(); window.keys = (want) => { for (const k of down) if (!want.includes(k)) { dispatchEvent(new KeyboardEvent('keyup', { code: k })); down.delete(k); } for (const k of want) if (!down.has(k)) { dispatchEvent(new KeyboardEvent('keydown', { code: k })); down.add(k); } }; };
/** Moments to look at. Each sets the scene and may return where the camera goes: a point, how far off, how high, and from which side. */
const MOMENTS = {
  start: "P.step(DT, 60);",
  stem: "const s = STEMS[16]; m.put(s.x + 8, s.z, -1.4, 8); keys(['KeyE']); P.step(DT, 30); P.controls.reset(0.8); P.controls.pitch = 0.14; for (let i = 0; i < 400 && !A.within(); i++) P.step(DT, 1);",
  school: "P.step(DT, 50);",
  air: "A.air = 0.5; const c = F.arm.school; for (let i = 0; i < 700 && !c.up; i++) P.step(DT, 1); m.put(c.x + 30, c.z + 20, -2, 25); keys(['Space']); P.step(DT, 55);",
  river: "P.step(DT, 60);",
  roots: "const r = A.roots[0]; m.put(r.x + 10, r.z + 38, 3.1, 45); P.controls.reset(3.1); P.controls.pitch = 0.3; keys(['KeyE']); for (let i = 0; i < 300 && A.phase !== 'surge'; i++) P.step(DT, 1); P.step(DT, 25);",
  side: "const r = A.roots[0]; m.put(r.x + 10, r.z + 38, 3.1, 45); keys(['KeyE']); P.step(DT, 30); return [{ x: r.x, y: r.y ?? 0, z: r.z + 20 }, 150, 10, 1.3];",
  pool: "P.step(DT, 60);",
  ring: "for (let i = 0; i < 400 && A.stage !== 'call'; i++) P.step(DT, 1); const c = A.place; for (let j = 0; j < 170; j++) { if (j % 3 === 0) for (const n of [0]) { const a = j / 170 * 5.6; m.put(c.x + Math.sin(a) * 62, c.z + Math.cos(a) * 62, a + 1.57, 55); m.speed = 60; } P.controls.reset(m.yaw); P.controls.pitch = 0.78; keys(['KeyW', 'KeyE']); P.step(DT, 1); } for (let i = 0; i < 300 && A.stage !== 'up'; i++) P.step(DT, 1); keys([]); P.step(DT, 50);",
  above: "for (let i = 0; i < 400 && A.stage !== 'call'; i++) P.step(DT, 1); const c = A.place; for (let j = 0; j < 170; j++) { const a = j / 170 * 5.6; m.put(c.x + Math.sin(a) * 62, c.z + Math.cos(a) * 62, a + 1.57, 55); m.speed = 60; keys(['KeyW', 'KeyE']); P.step(DT, 1); } P.play.eye.set(c.x + 180, 200, c.z + 180); P.play.draw(0.01); return [{ x: c.x, y: -10, z: c.z }, 260, 190, 0.8];",
  won: "A.breaths = 5; l.legacy = 1; P.step(DT, 30);",
};
/** The size that each of them belongs to. */
const SIZE = { start: 0, stem: 0, school: 1, air: 1, river: 2, roots: 2, side: 2, pool: 3, ring: 3, above: 3, won: 3 };
(async () => {
  const { STEMS, RING, REST } = await import('../src/game/acanthostega.ts'), test = fs.readFileSync(path.join(__dirname, '../tests/acanthostega.test.ts'), 'utf8'), bot = require('module').stripTypeScriptTypes(test.slice(test.indexOf('const to ='), test.indexOf('export function live')).replace('export function', 'function'));
  const [what = 'look', ...rest] = process.argv.slice(2), stage = Number(rest.find((x) => /^\d$/.test(x)) ?? 0), srv = http.createServer((q, r) => fs.readFile(path.join(root, path.normalize(q.url.split('?')[0]).replace(/^\/$/, '/index.html')), (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': types[path.extname(q.url.split('?')[0]) || '.html'] || 'application/octet-stream' }); r.end(d); })); await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const open = async (o, quality) => { const c = await b.newContext(o), page = await c.newPage(); page.on('pageerror', (e) => console.log('pageerror', e.stack)); page.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/GPU stall|GL Driver/.test(m.text()) && console.log(m.type(), m.text().slice(0, 500))); await page.goto(`http://127.0.0.1:${srv.address().port}/?mode=${process.env.MODE || 'medium'}&manual&webgl&quality=${quality}&period=greenland&straight&as=acanthostega`); await page.waitForSelector('body.ready, body.failed', { timeout: 180000 }); await page.evaluate(KEYS); return page; };
  try {
    if (what === 'look') {
      const out = rest[0], names = rest.slice(1).filter((n) => MOMENTS[n]); fs.mkdirSync(out, { recursive: true }); const phone = rest.includes('phone'), page = await open(phone ? { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true } : { viewport: { width: 1000, height: 562 } }, rest.includes('high') ? 'high' : 'low');
      await page.evaluate(() => document.body.classList.add('playing')); if (!rest.includes('hud')) await page.evaluate(() => document.body.classList.add('clean')); await page.waitForTimeout(1500); for (const n of names.length ? names : Object.keys(MOMENTS)) { await page.evaluate(([js, stage, stems]) => { const P = window.primordial, l = P.play.life, DT = 1 / 30; keys([]); l.stage = stage; l.length = l.now.length; document.body.classList.add('playing'); P.controls.enabled = true; P.play.begin(true); const A = P.play.beast, m = A.me, F = A.world; P.step(DT, 2); const at = new Function('P', 'l', 'A', 'm', 'F', 'DT', 'STEMS', js)(P, l, A, m, F, DT, stems); if (at) { const [o, d, up, yaw] = at, c = P.camera; c.position.set(o.x + Math.sin(yaw) * d, o.y + up, o.z + Math.cos(yaw) * d); c.lookAt(o.x, o.y, o.z); c.updateMatrixWorld(); P.view.focus.value = d; } P.render(); }, [MOMENTS[n], SIZE[n], STEMS]); await page.screenshot({ path: path.join(out, `${n}${phone ? '-phone' : ''}.png`) }); }
    }
    if (what === 'play') {
      const how = ['clumsy', 'careless'].find((x) => rest.includes(x)) ?? 'careful', max = Number(rest.find((x) => /^\d\d+$/.test(x)) ?? 50) * 1000, page = await open({ viewport: { width: 400, height: 240 } }, 'low'), began = Date.now(); let out;
      await page.evaluate(([from, bot, STEMS, RING, REST]) => { const P = window.primordial, l = P.play.life; l.stage = from; l.length = l.now.length; P.play.begin(true); document.body.classList.add('playing'); P.controls.enabled = true; Object.assign(window, { T: 0, log: [], seen: {}, last: from, mem: { snap: 0, off: 0, far: 0 }, think: new Function('STEMS', 'RING', 'REST', 'DT', `${bot}; return play;`)(STEMS, RING, REST, 1 / 30) }); }, [stage, bot, STEMS, RING, REST]);
      do out = await page.evaluate((how) => { // the same player as in the tests, but with the keys of the game
        const P = window.primordial, DT = 1 / 30, until = Date.now() + 1500;
        while (Date.now() < until) {
          const l = P.play.life, A = P.play.beast, card = document.body.classList.contains('card') ? document.getElementById('cardtitle').textContent : ''; if (!l.alive) { keys([]); if (card) { log.push(`${T.toFixed(0)}s died: ${card}`); document.getElementById('again').click(); } P.step(DT, 1); T += DT; continue; } if (l.legacy && card) return { done: true, T: Math.round(T), deaths: l.deaths, card, log: log.splice(0) };
          const q = think(A, how, Math.random, mem), want = []; if (Math.hypot(q.x, q.z) > 0.15) { P.controls.yaw = Math.atan2(q.x, q.z) + Math.PI; want.push('KeyW'); } if (q.hold) want.push('KeyE'); if (q.rise) want.push('Space'); if (q.dash) want.push('ShiftLeft'); if (q.snap) want.push('KeyF');
          keys(want); P.step(DT, 1); T += DT; if (l.stage !== last) { log.push(`${T.toFixed(0)}s ${l.now.name}, ${l.eaten} meals, ${l.deaths} deaths`); last = l.stage; } for (const e of document.querySelectorAll('#tip.show, #toast.show')) { const s = e.textContent; if (s && !seen[s]) { seen[s] = 1; log.push(`${T.toFixed(0)}s   "${s.slice(0, 150)}"`); } }
        }
        const l = P.play.life; return { T: Math.round(T), stage: l.stage, food: l.food, breaths: P.play.beast.breaths, deaths: l.deaths, log: log.splice(0) };
      }, how); while (!out.done && Date.now() - began < max && (out.log.forEach((x) => console.log(' ', x)), true));
      out.log.forEach((x) => console.log(' ', x)); delete out.log; console.log(how, JSON.stringify(out));
    }
  } finally { await b.close(); srv.close(); }
})();
