// Renders fixed moments of the game in software and saves pictures. Usage: node tools/shot.cjs <outdir> [webgl] [names...]
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs');
const path = require('path');
const scenes = {
  title: { cam: [2.2, 0.3, 14] },
  side: { cam: [2.1, 0.22, 13], walk: 1.2 },
  top: { cam: [0.6, 1.15, 14] },
  front: { cam: [0.55, 0.12, 9], walk: 0.6 },
  dig: { cam: [2.4, 0.4, 15], dig: 2.2 },
  swim: { cam: [2.0, 0.05, 17], swim: 1.6 },
  wide: { cam: [0.2, 0.16, 32] },
  worm: { cam: [2.2, 0.45, 13], js: "const w=P.play.worms.list[0]; P.play.worms.put(w,P.animal.position.x+Math.sin(P.animal.yaw)*3.6,P.animal.position.z+Math.cos(P.animal.yaw)*3.6); w.state='out'; w.timer=99; w.wriggle=0.6" },
  burrow: { cam: [2.4, 0.3, 15], js: "P.play.worms.put(P.play.worms.list[0],P.animal.position.x+Math.sin(P.animal.yaw)*4,P.animal.position.z+Math.cos(P.animal.yaw)*4)" },
  hunt: { cam: [2.75, 0.2, 22], js: "const h=P.play.hunters[0],a=P.animal; h.body.place(a.position.x-Math.sin(a.yaw)*15,a.position.z-Math.cos(a.yaw)*15,a.yaw); h.mind.mood='chase'; h.mind.breath=9" },
  hunter: { cam: [-0.5, 0.3, 40], js: "const h=P.play.hunters[0],a=P.animal; h.body.place(a.position.x-Math.sin(a.yaw)*10,a.position.z-Math.cos(a.yaw)*10,a.yaw+0.35); h.mind.feed(99)" },
  moult: { cam: [2.1, 0.35, 17], js: "const l=P.play.life; l.food=l.now.food; while(!l.moult(0.1,true)); P.play.moulted(P.animal.size)" },
  adult: { cam: [2.2, 0.5, 13], js: "const l=P.play.life; l.stage=3; l.scar=1; l.length=8" },
  chase: { cam: [2.9, 0.4, 30], js: "const h=P.play.hunters[0],a=P.animal; P.play.life.grace=0; h.body.place(a.position.x-Math.sin(a.yaw)*17,a.position.z-Math.cos(a.yaw)*17,a.yaw); h.mind.mood='notice'; h.mind.timer=0.3" },
  death: { cam: [2.2, 0.5, 34], js: "const h=P.play.hunters[0],a=P.animal; P.play.life.soft=1; P.play.life.grace=0; h.body.place(a.position.x-Math.sin(a.yaw)*5,a.position.z-Math.cos(a.yaw)*5,a.yaw); P.play.struck(h)", wait: 2600 },
  guide: { js: "P.journal.learn('olenoides',1);P.journal.learn('olenoides',2);P.journal.learn('sidneyia',1);P.journal.learn('ottoia',1); P.guide.toggle(true,'olenoides')", guide: 1 },
  guide2: { js: "P.journal.learn('sidneyia',1);P.journal.learn('sidneyia',2);P.journal.learn('sidneyia',3); P.guide.toggle(true,'sidneyia'); P.guide.select('sidneyia')", guide: 1 },
  guide3: { js: "P.journal.learn('ottoia',1); P.guide.toggle(true,'ottoia'); P.guide.select('ottoia')", guide: 1 },
};
(async () => {
  const [out = '/tmp/shots', ...rest] = process.argv.slice(2), gl = rest.includes('webgl');
  const names = rest.filter((x) => !['webgl', 'low', 'phone', 'x2'].includes(x)), root = path.join(__dirname, '..');
  // A tiny static server for the built game, so several runs can go side by side.
  const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
  const srv = http.createServer((q, r) => {
    const f = path.join(root, 'dist', path.normalize(q.url.split('?')[0]).replace(/^\/$/, '/index.html'));
    fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); });
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const port = srv.address().port;
  const b = await chromium.launch({ args: ['--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-vulkan=swiftshader', '--use-angle=swiftshader', '--use-webgpu-adapter=swiftshader', '--disable-vulkan-surface'] });
  try {
    const page = await b.newPage({ viewport: rest.includes('phone') ? { width: 390, height: 780 } : { width: 1200, height: 700 }, deviceScaleFactor: rest.includes('x2') ? 2 : 1, hasTouch: rest.includes('phone'), isMobile: rest.includes('phone') });
    page.on('console', (m) => { if (m.type() !== "log") console.log(m.type(), m.text().slice(0, 700)); });
    page.on('pageerror', (e) => console.log('pageerror', (e.stack||e.message).slice(0, 300)));
    await page.goto(`http://127.0.0.1:${port}/?manual&quality=${rest.includes('low') ? 'low' : 'high'}${gl ? '&webgl' : ''}`);
    await page.waitForSelector('body.ready, body.failed', { timeout: 280000 });
    console.log('backend', await page.evaluate(() => window.primordial?.backend));
    for (const n of names.length ? names : Object.keys(scenes)) {
      const s = scenes[n], t = Date.now();
      const info = await page.evaluate(async ([s, title]) => {
        const P = window.primordial, c = P.controls;
        if (!title) document.body.classList.add('playing');
        c.enabled = !title;
        const run = (codes, sec) => { codes.forEach((k) => dispatchEvent(new KeyboardEvent('keydown', { code: k }))); P.step(1 / 60, Math.round(sec * 60)); };
        if (s.js) new Function('P', s.js)(P);
        if (s.guide) { for (let i = 0; i < 30; i++) P.studio.models.get(P.studio.shown).walker?.update(1 / 60, { x: 0, z: 0 }, () => {}); P.studio.render(1 / 60); await new Promise((r) => setTimeout(r, 200)); P.studio.render(1 / 60); return {}; }
        if (P.guide.open) P.guide.toggle(false);
        if (s.walk) run(['KeyW'], s.walk); if (s.dig) run(['KeyE'], s.dig); if (s.swim) run(['Space', 'KeyW'], s.swim);
        if (s.cam) { c.yaw = P.animal.yaw + s.cam[0]; c.pitch = s.cam[1]; c.distance = c.far = s.cam[2]; c.idle = 0; }
        P.step(1 / 60, 50);
        for (let i = 0; i < 40; i++) P.water.update(1 / 10, P.animal.position, P.camera);
        P.render(); await new Promise((r) => setTimeout(r, 200)); P.render();
        ['KeyW', 'KeyE', 'Space'].forEach((k) => dispatchEvent(new KeyboardEvent('keyup', { code: k })));
        return { pos: P.animal.position.toArray().map((v) => +v.toFixed(2)), alt: +P.animal.altitude.toFixed(2) };
      }, [s, n === 'title']);
      await page.waitForTimeout(s.wait ?? 400);
      await page.screenshot({ path: path.join(out, n + '.png'), timeout: 120000 }); console.log(n, JSON.stringify(info), Date.now() - t + 'ms');
      if (s.swim) await page.evaluate(() => window.primordial.step(1 / 60, 300));
    }
  } finally { await b.close(); srv.close();; }
})().catch((e) => { console.error(e); process.exit(1); });
