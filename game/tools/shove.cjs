// Sends big walkers straight at Ampyx, and measures how far anything but its own feet moves it. Usage: node tools/shove.cjs [stage]
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
(async () => {
  const stage = Number(process.argv[2] ?? 0), root = path.join(__dirname, '..', 'dist'), types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
  const srv = http.createServer((q, r) => fs.readFile(path.join(root, path.normalize(q.url.split('?')[0]).replace(/^\/$/, '/index.html')), (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': types[path.extname(q.url.split('?')[0]) || '.html'] || 'application/octet-stream' }); r.end(d); })); await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const b = await chromium.launch({ args: ['--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-vulkan=swiftshader', '--use-angle=swiftshader', '--use-webgpu-adapter=swiftshader', '--disable-vulkan-surface'] });
  try {
    const page = await b.newPage({ viewport: { width: 400, height: 240 } }); page.on('pageerror', (e) => console.log('pageerror', e.stack)); await page.goto(`http://127.0.0.1:${srv.address().port}/?manual&quality=low&period=fezouata`); await page.waitForSelector('body.ready, body.failed', { timeout: 120000 });
    console.log(JSON.stringify(await page.evaluate((stage) => {
      const P = window.primordial; P.choose('ampyx'); const l = P.play.life; l.stage = stage; l.length = l.now.length; P.play.begin(true); document.body.classList.add('playing'); P.controls.enabled = true; const p = P.animal.position, out = {}, DT = 1 / 60;
      for (const id of ['megistaspis', 'asaphellus', 'anacheirurus']) for (const walk of [false, true]) {
        const sent = P.community.small.list.filter((t) => t.id === id); let most = 0, sum = 0, near = 1e9, touched = 0, back = 0;
        dispatchEvent(new KeyboardEvent(walk ? 'keydown' : 'keyup', { code: 'KeyW' })); P.play.sim.hunter.off = 1e9; P.play.sim.callRake(1e6);
        for (let round = 0; round < 6; round++) {
          const t = sent[round % sent.length], a = round * 1.05, far = t.length * 0.7 + l.length * 4; Object.assign(t, { x: p.x + Math.sin(a) * far, z: p.z + Math.cos(a) * far, yaw: a + Math.PI, goal: a + Math.PI, speed: 3.5, gone: 0, fear: 0 }); t.y = P.terrain.height(t.x, t.z); P.step(DT, 1);
          for (let i = 0; i < 420; i++) { const m = P.play.sim.me, v = m.speed * P.play.k * DT, x = p.x, z = p.z; P.step(DT, 1); const d = Math.hypot(p.x - x, p.z - z), extra = Math.max(0, d - Math.max(v, m.speed * P.play.k * DT) * 1.05); if (extra > 1e-4) touched++; most = Math.max(most, extra); sum += extra; if (walk) back += Math.max(0, -((p.x - x) * Math.sin(m.yaw) + (p.z - z) * Math.cos(m.yaw))); near = Math.min(near, Math.hypot(t.x - p.x, t.z - p.z)); if (extra > l.length * 0.3) (out.jumps ??= []).push([id, walk, round, i, +(extra / l.length).toFixed(1), "storm " + P.community.storm.phase, "alive " + l.alive, "stage " + l.stage, "joined " + P.play.sim.joined, P.community.small.list.filter((q) => q.gone <= 0 && q.length > 1.2 && Math.hypot(q.x - x, q.z - z) < q.length + 6).map((q) => q.id + " " + q.length.toFixed(1) + " at " + Math.hypot(q.x - x, q.z - z).toFixed(1)).join(", ")].join(" | ")); }
        }
        const L = l.length; out[`${id} ${walk ? 'walking' : 'standing'}`] = { frames: touched, fastest: `${(most / DT / L).toFixed(1)} lengths/s`, shoved: `${(sum / L).toFixed(1)} lengths`, back: +(back / L).toFixed(1), nearest: +(near / L).toFixed(1) };
      }
      return out;
    }, stage)).replace(/},/g, '},\n'));
  } finally { await b.close(); srv.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
