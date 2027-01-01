// What one picture costs in every sea, on a phone's screen with light graphics. Usage: node tools/cost.cjs [levels...] [high] [detail] [same] [turn] [save=file.json] [than=file.json] [pics=dir]
// Counts draw calls and triangles, those of the shadows apart, and times pictures drawn in software: useful to compare two builds on one machine, and nothing else.
// `same` draws one moment twice, with everything whole and as it is in the game, and says how many dots of the screen differ.
// `turn` does the same all the way round while everybody moves on, and names the worst moment: what pops, or throws a shadow only while it is in view, shows up as a spot full of changed dots.
// `detail` lists the things with the most triangles. `than` sets the numbers next to those that an earlier run saved. `pics` saves the picture that was measured.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const ALL = { nuweveld: process.env.AS || 'diictodon', cleveland: 'dunkleosteus', zapla: 'sprout', nilpena: 'dickinsonia', karoo: process.env.AS || 'inostrancevia', texas: 'dimetrodon', cambrian: 'olenoides', orsten: 'henningsmoenicaris', chengjiang: 'fuxianhuia', fezouata: 'aegirocassis', ordovician: 'isotelus', qujing: 'entelognathus', bertie: 'eurypterus', iowa: 'iowagnathus', gogo: 'austroptyctodus', southchina: 'sinohelicoprion', rhynie: 'palaeocharinus', beargulch: 'falcatus', herefordshire: 'pauline', greenland: 'acanthostega' };
const args = process.argv.slice(2), opt = (k) => args.find((a) => a.startsWith(k + '='))?.slice(k.length + 1), levels = Object.keys(ALL).filter((l) => args.includes(l)), high = args.includes('high'), root = path.resolve(opt('dist') ?? path.join(__dirname, '../dist'));
const TYPES = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.webp': 'image/webp', '.json': 'application/json', '.wasm': 'application/wasm' };
(async () => {
  const srv = http.createServer((q, r) => { let f = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (f.endsWith('/')) f += 'index.html'; if (!f.startsWith(root) || !fs.existsSync(f)) return r.writeHead(404).end(); r.writeHead(200, { 'content-type': TYPES[path.extname(f)] ?? 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r)); const before = opt('than') ? JSON.parse(fs.readFileSync(opt('than'), 'utf8')) : {}, out = {};
  const b = await chromium.launch({ args: ['--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-vulkan=swiftshader', '--use-angle=swiftshader', '--use-webgpu-adapter=swiftshader', '--disable-vulkan-surface'] });
  try {
    for (const l of levels.length ? levels : Object.keys(ALL)) {
      const page = await b.newPage({ viewport: { width: 390, height: 780 }, deviceScaleFactor: 1 }); page.on('pageerror', (e) => console.log(l, 'pageerror', e.message.slice(0, 300)));
      await page.goto(`http://127.0.0.1:${srv.address().port}/?manual&quality=${high ? 'high' : 'low'}&period=${l}`); await page.waitForSelector('body.ready, body.failed', { timeout: 280000 });
      const m = await page.evaluate(async (id) => {
        const P = window.primordial, R = P.renderer, I = R.info; P.controls.enabled = true; document.body.classList.add('playing'); if (P.play.id !== id) P.choose(id); P.play.life.grace = 99; P.step(1 / 60, 90);
        const settle = async () => { const d = R.backend.device; if (d) await d.queue.onSubmittedWorkDone(); else R.getContext().finish(); }, turn = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r))); // the scene is drawn again only once per turn of the screen
        P.render(); await settle(); await turn(); P.step(1 / 60, 1); P.render(); await settle();
        // Shadows are not drawn in every picture, so the counts are an average.
        const N = 8, sum = { calls: 0, triangles: 0, shadowCalls: 0, shadow: 0 }, by = {}, was = I.update.bind(I);
        I.update = (o, count, times) => { const c = I.currentCall, dark = c?.scene?.isScene && c.camera !== P.camera, t = o.isMesh || o.isSprite ? times * count / 3 : 0; sum[dark ? 'shadowCalls' : 'calls'] += 1 / N; sum[dark ? 'shadow' : 'triangles'] += t / N; const k = `${dark ? 'shadow ' : ''}${o.name || o.material?.type || o.type} x${times} of ${Math.round(count / 3)}`; by[k] = (by[k] ?? 0) + t / N; return was(o, count, times); };
        for (let i = 0; i < N; i++) { await turn(); P.step(1 / 60, 1); P.render(); await settle(); } I.update = was;
        const times = []; for (let i = 0; i < 12; i++) { await turn(); P.step(1 / 60, 1); await settle(); const t = performance.now(); P.render(); await settle(); times.push(performance.now() - t); }
        times.sort((a, b) => a - b); const out = Object.fromEntries(Object.entries(sum).map(([k, v]) => [k, Math.round(v)])); out.ms = Math.round((times[0] + times[1] + times[2]) / 3); // the quickest ones: the rest had to share the machine
        out.by = Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 24).map(([k, v]) => `${Math.round(v / 1000)}k ${k}`); return out;
      }, ALL[l]);
      out[l] = m; const o = before[l], show = (k) => `${k} ${m[k]}${o ? ` (was ${o[k]})` : ''}`; console.log(l.padEnd(11), ['calls', 'triangles', 'shadowCalls', 'shadow', 'ms'].map(show).join('  ')); if (args.includes('detail')) console.log('   ' + m.by.join('\n   '));
      if (args.includes('turn')) {
        await page.addStyleTag({ content: 'body > *:not(canvas) { visibility: hidden !important }' }); const N = 16, worst = { spot: -1 }; let most = 0;
        for (let i = 0; i < N; i++) {
          await page.evaluate(([i, N]) => { const P = window.primordial, c = P.controls; if (!i) { let t = performance.now(); performance.now = () => (t += 0.01); window.Y = c.yaw; } P.play.life.grace = 99; c.yaw = window.Y + (i / N) * 6.283; c.pitch = [0.1, 0.35, 0.7][i % 3]; c.idle = 0; P.step(1 / 60, 40); }, [i, N]); const shots = [];
          for (const whole of [true, false]) { await page.evaluate(async (whole) => { const P = window.primordial, turn = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r))); P.view.sight.whole = whole; for (let k = 0; k < 2; k++) { await turn(); P.render(); } }, whole); shots.push(await page.screenshot({ timeout: 120000 })); }
          const r = await page.evaluate(async (u) => {
            const [p, q] = await Promise.all(u.map(async (s) => { const i = new Image(); i.src = s; await i.decode(); const k = document.createElement('canvas'); k.width = i.width; k.height = i.height; const x = k.getContext('2d'); x.drawImage(i, 0, 0); return x.getImageData(0, 0, i.width, i.height); })), W = p.width, spots = {}; let n = 0;
            for (let i = 0; i < p.data.length; i += 4) if (Math.max(...[0, 1, 2].map((k) => Math.abs(p.data[i + k] - q.data[i + k]))) > 16) { n++; const x = (i / 4) % W, y = Math.floor(i / 4 / W), k = `${x >> 4},${y >> 4}`; spots[k] = (spots[k] ?? 0) + 1; }
            const top = Object.entries(spots).sort((a, b) => b[1] - a[1])[0] ?? ['none', 0]; return { n: (n * 400) / p.data.length, spot: top[1] / 256, at: top[0] };
          }, shots.map((s) => 'data:image/png;base64,' + s.toString('base64')));
          most = Math.max(most, r.n); if (r.spot > worst.spot) Object.assign(worst, r, { i, shots });
        }
        console.log(`   ${N} moments while turning: at most ${most.toFixed(2)}% of the picture differs; the worst spot of 16 dots square, moment ${worst.i} at ${worst.at}, differs in ${Math.round(worst.spot * 100)}% of its dots`);
        if (opt('pics')) { fs.mkdirSync(opt('pics'), { recursive: true }); ['whole', 'game'].forEach((k, j) => fs.writeFileSync(path.join(opt('pics'), `${l}${high ? '-high' : ''}-turn-${k}.png`), worst.shots[j])); } await page.close(); continue;
      }
      if (args.includes('same')) {
        const shots = [], drawn = []; await page.addStyleTag({ content: 'body > *:not(canvas) { visibility: hidden !important }' });
        for (const whole of [true, false, false]) { drawn.push(await page.evaluate(async (whole) => { const P = window.primordial, turn = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r))); P.view.sight.whole = whole; P.renderer.shadowMap.enabled = true; performance.now = () => 9e4; for (let i = 0; i < 3; i++) { P.water.sun.shadow.needsUpdate = P.water.lamp.shadow.needsUpdate = true; await turn(); P.renderer.info.reset(); P.renderer.info.autoReset = false; P.render(); } return Math.round(P.renderer.info.render.triangles / 1000); }, whole)); shots.push(await page.screenshot({ timeout: 120000 })); }
        const [a, b2, c] = shots.map((s) => 'data:image/png;base64,' + s.toString('base64')), r = await page.evaluate(async (u) => { const px = await Promise.all(u.map(async (s) => { const i = new Image(); i.src = s; await i.decode(); const k = document.createElement('canvas'); k.width = i.width; k.height = i.height; const x = k.getContext('2d'); x.drawImage(i, 0, 0); return x.getImageData(0, 0, i.width, i.height).data; })), diff = (p, q) => { let n = 0; for (let i = 0; i < p.length; i += 4) if (Math.max(Math.abs(p[i] - q[i]), Math.abs(p[i + 1] - q[i + 1]), Math.abs(p[i + 2] - q[i + 2])) > 24) n++; return ((n * 400) / p.length).toFixed(2) + '%'; }; return [diff(px[0], px[1]), diff(px[1], px[2])]; }, [a, b2, c]);
        console.log(`   differs from the whole in ${r[0]} of the picture, and two pictures alike in ${r[1]}; ${drawn[0]}k triangles against ${drawn[1]}k`); if (opt('pics')) { fs.mkdirSync(opt('pics'), { recursive: true }); fs.writeFileSync(path.join(opt('pics'), `${l}-whole.png`), shots[0]); fs.writeFileSync(path.join(opt('pics'), `${l}-game.png`), shots[1]); } await page.close(); continue;
      }
      if (opt('pics')) { fs.mkdirSync(opt('pics'), { recursive: true }); await page.screenshot({ path: path.join(opt('pics'), `${l}${high ? '-high' : ''}.png`), timeout: 120000 }); } await page.close();
    }
  } finally { await b.close(); srv.close(); } if (opt('save')) fs.writeFileSync(opt('save'), JSON.stringify(out));
})().catch((e) => { console.error(e); process.exit(1); });
