// Looks at the last pool in Texas, or plays a whole life there by itself. It serves `dist`, so build first.
// Usage: node tools/texas.cjs look <folder> [high] [phone] [hud] [names...]     pictures of set moments
//        node tools/texas.cjs play [careful|careless|clumsy|hold|mash] [stage] [seconds of real time]
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..', 'dist'), types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const { KEYS, hands } = require('./hands.cjs'); // MODE=easy|hard and TOUCH=1 in front of the command change the difficulty and the controls
/** Moments to look at: the size, then what happens. Each may return where the camera goes: a point, how far off, how high, and from which side. */
const MOMENTS = {
  hatch: [0, 'P.step(DT, 50);'], creep: [0, "const b = G.target(); put(b.x - 50, b.z, 1.57); keys(['KeyW', 'KeyE']); P.step(DT, 14);"], bug: [0, 'P.step(DT, 10); const b = G.target(); return [{ x: b.x, y: m.y + 2, z: b.z }, 22, 9, 0.6];'],
  giant: [0, "const a = B.adults[0].body; put(-1100, -900, 0.4); Object.assign(a, { x: -930, z: -620, yaw: -2.5 }); l.grace = 30; P.step(DT, 40); return [{ x: a.x, y: a.y + 90, z: a.z }, 420, -30, -2.1];"],
  thicket: [0, 'P.step(DT, 10); return [{ x: -1330, y: 130, z: -760 }, 620, 260, 0.9];'],
  river: [0, 'P.step(DT, 10); return [{ x: 0, y: 60, z: 0 }, 1500, 420, -2.1];'],
  tracks: [1, "const d = G.dens[0], t = d.trail[3]; put(t.x, t.z, t.yaw); keys(['KeyW']); P.step(DT, 40);"], den: [1, "const d = G.dens[0]; put(d.x - 50, d.z - 8, 1.45); keys(['KeyE']); P.step(DT, 30); return [{ x: d.x - 20, y: m.y + 20, z: d.z }, 190, 70, 2.4];"],
  pull: [1, "const d = G.dens.find((q) => q.fresh && q.kind === 'diplocaulus'); put(d.x - 50, d.z - 8, 1.45); keys(['KeyE']); P.step(DT, 50); keys(['KeyF']); P.step(DT, 2); keys(['KeyE']); P.step(DT, 30); return [{ x: d.x - 20, y: m.y + 20, z: d.z }, 190, 70, 2.6];"],
  pools: [1, 'B.level = B.goal; P.step(DT, 20); return [{ x: 0, y: 30, z: -300 }, 1900, 620, 2.5];'],
  eryops: [2, "const e = B.eryops[0]; put(e.x - 260, e.z, 1.57); P.step(DT, 30);"], bite: [2, "const e = B.eryops[0]; e.yaw = 1.57; put(e.x - 150, e.z, 1.57); P.step(DT, 4); keys(['KeyF']); P.step(DT, 5); return [{ x: e.x - 60, y: e.y + 50, z: e.z }, 420, 110, 0.5];"],
  rival: [2, "const e = B.eryops[0]; e.harm = e.down = 1; G.kill = { prey: e, left: 1, rival: 0, side: 0, safe: false }; put(e.x - 90, e.z - 70, 0.4); P.step(DT, 210); return [{ x: e.x, y: e.y + 80, z: e.z }, 760, 170, 1.2];"],
  graze: [2, 'const e = B.grazer; P.step(DT, 30); return [{ x: e.x, y: e.y + 60, z: e.z }, 430, 80, e.yaw + 1.3];'],
  pool: [3, "put(-560, 120, 1.57); P.step(DT, 20); return [{ x: 0, y: -40, z: 120 }, 1300, 330, -1.9];"],
  flood: [3, "G.flow = 1; B.level = B.goal = 20; const t = G.post(); put(t.x, t.z, Math.PI); l.length = 310; keys(['KeyE']); P.step(DT, 200); for (let i = 0; i < 200 && !G.runners.some((r) => r.pass < 0.35); i++) P.step(DT, 1); return [{ x: m.x, y: m.y + 60, z: m.z - 60 }, 560, 170, 2.2];"],
  play: [3, "G.flow = 1; B.level = B.goal = 20; const t = G.post(); put(t.x, t.z, Math.PI); l.length = 310; keys(['KeyE']); P.step(DT, 200);"],
  grown: [3, 'P.step(DT, 30); return [{ x: m.x, y: m.y + 75, z: m.z }, 430, 60, m.yaw + 1.25];'],
  // The ending, from the last day beside the pool to the flood. `end` with a number of seconds.
  ...Object.fromEntries([2, 8, 13, 17, 23, 31, 36].map((t) => [`end${t}`, [3, `P.ending.close(); l.length = 310; l.legacy = 1; put(${t % 2 ? 560 : 420}, 420, 0.6); P.step(DT, 5); P.play.onEnd(); P.step(DT, ${t * 30}); return [{ x: m.x, y: m.y + 30, z: m.z }, 460, 190, m.yaw + 2.6];`]])),
  under: [3, 'P.step(DT, 10); const s = B.sharks[0]; return [{ x: s.x, y: s.y, z: s.z }, 230, 25, s.yaw + 1.4];'],
};
(async () => {
  const [what = 'look', ...rest] = process.argv.slice(2), srv = http.createServer((q, r) => fs.readFile(path.join(root, path.normalize(q.url.split('?')[0]).replace(/^\/$/, '/index.html')), (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': types[path.extname(q.url.split('?')[0]) || '.html'] || 'application/octet-stream' }); r.end(d); })); await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const open = async (o, quality) => { const c = await b.newContext(o), page = await c.newPage(); page.on('pageerror', (e) => console.log('pageerror', e.stack)); page.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/GPU stall|GL Driver/.test(m.text()) && console.log(m.type(), m.text().slice(0, 500))); await page.goto(`http://127.0.0.1:${srv.address().port}/?mode=${process.env.MODE || 'medium'}&manual&webgl&quality=${quality}&period=texas&straight`); await page.waitForSelector('body.ready, body.failed', { timeout: 180000 }); await page.evaluate(KEYS); return page; };
  try {
    if (what === 'look') {
      const out = rest[0], names = rest.slice(1).filter((n) => MOMENTS[n]); fs.mkdirSync(out, { recursive: true }); const phone = rest.includes('phone'), page = await open(phone ? { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true } : { viewport: { width: 1000, height: 562 } }, rest.includes('high') ? 'high' : 'low'); await page.evaluate(() => document.body.classList.add('playing')); if (!rest.includes('hud')) await page.evaluate(() => document.body.classList.add('clean')); await page.waitForTimeout(1200);
      for (const n of names.length ? names : Object.keys(MOMENTS)) { await page.evaluate(([js, stage]) => { const P = window.primordial, l = P.play.life, DT = 1 / 30; P.view.sight.whole = true; keys([]); l.stage = stage; l.legacy = 0; l.length = l.now.length; P.controls.enabled = true; P.play.begin(true); const G = P.play.game, B = G.basin, m = G.me, put = (x, z, yaw) => { m.x = x; m.z = z; m.yaw = yaw; P.terrain.follow(x, z); P.controls.reset(yaw); P.controls.pitch = 0.2; }; P.step(DT, 2); const at = new Function('P', 'l', 'G', 'B', 'm', 'put', 'DT', js)(P, l, G, B, m, put, DT); if (at) { const [o, d, up, yaw] = at, c = P.camera; c.position.set(o.x + Math.sin(yaw) * d, o.y + up, o.z + Math.cos(yaw) * d); c.lookAt(o.x, o.y, o.z); c.updateMatrixWorld(); P.view.focus.value = d; } P.render(); }, [MOMENTS[n][1], MOMENTS[n][0]]); await page.screenshot({ path: path.join(out, `${n}${phone ? '-phone' : ''}.png`) }); }
    }
    if (what === 'play') {
      const { think, mind } = await import('../tests/last-pool-player.ts'), how = ['careful', 'careless', 'clumsy', 'hold', 'mash'].find((x) => rest.includes(x)) ?? 'careful', stage = Number(rest.find((x) => /^\d$/.test(x)) ?? 0), max = Number(rest.find((x) => /^\d\d+$/.test(x)) ?? 60) * 1000, page = await open(hands({ viewport: { width: 400, height: 240 } }), 'low'), began = Date.now(); let out; const { CLUMPS, wrap, ...c } = mind();
      await page.evaluate(([src, c, clumps, wrap, stage]) => { const P = window.primordial, l = P.play.life; l.stage = stage; l.length = l.now.length; P.play.begin(true); document.body.classList.add('playing'); P.controls.enabled = true; Object.assign(window, { think: new Function(`return ${src}`)(), c: { ...c, CLUMPS: clumps, wrap: (a) => Math.atan2(Math.sin(a), Math.cos(a)) }, T: 0, log: [], seen: {}, last: stage, ms: 0, frames: 0, slow: 0 }); }, [think.toString(), c, CLUMPS, '', stage]);
      do { out = await page.evaluate((how) => {
        const P = window.primordial, DT = 1 / 30, until = Date.now() + 1500, l = P.play.life, G = P.play.game;
        while (Date.now() < until) {
          const card = document.body.classList.contains('card') ? document.getElementById('cardtitle').textContent : ''; if (!l.alive) { keys([]); if (card) { log.push(`${T.toFixed(0)}s ${card}`); document.getElementById('again').click(); } P.step(DT, 1); T += DT; continue; } if (card) return { done: true, card, T: Math.round(T), eaten: l.eaten, deaths: l.deaths, ms: +(ms / frames).toFixed(1), log: log.splice(0) };
          c.t = T; const w = think(G, how, c), want = []; if (w.x || w.z) { P.controls.yaw = Math.atan2(w.x, w.z) + Math.PI; want.push('KeyW'); } if (w.hold) want.push('KeyE'); if (w.run) want.push('ShiftLeft'); if (w.bite) want.push('KeyF'); const t0 = performance.now(); keys(want); P.step(DT, 1); ms += performance.now() - t0; frames++; T += DT;
          if (l.stage !== last) { log.push(`${T.toFixed(0)}s ${l.now.name}, ${l.eaten} meals`); last = l.stage; } for (const e of document.querySelectorAll('#tip, #toast')) { const s = e.textContent; if (s && !seen[s]) { seen[s] = 1; log.push(`${T.toFixed(0)}s   "${s.slice(0, 140)}"`); } }
        } return { T: Math.round(T), stage: l.stage, food: l.food, deaths: l.deaths, log: log.splice(0) };
      }, how); for (const x of out.log) console.log(x); } while (!out.done && Date.now() - began < max); delete out.log; console.log(how, JSON.stringify(out));
    }
  } finally { await b.close(); srv.close(); }
})();
