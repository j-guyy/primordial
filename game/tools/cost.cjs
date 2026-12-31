// What one picture costs in every sea, on a phone's screen with light graphics. Usage: node tools/cost.cjs [levels...] [high] [detail] [save=file.json] [than=file.json] [pics=dir]
// Counts draw calls and triangles, those of the shadows apart, and times pictures drawn in software: useful to compare two builds on one machine, and nothing else.
// `detail` lists the things with the most triangles. `than` sets the numbers next to those that an earlier run saved. `pics` saves the picture that was measured.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const ALL = { cambrian: 'olenoides', orsten: 'henningsmoenicaris', chengjiang: 'fuxianhuia', fezouata: 'aegirocassis', ordovician: 'isotelus', qujing: 'entelognathus', bertie: 'eurypterus' };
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
        I.update = (o, count, times) => { const c = I.currentCall, dark = c?.scene?.isScene && c.camera !== P.camera, t = o.isMesh || o.isSprite ? times * count / 3 : 0; sum[dark ? 'shadowCalls' : 'calls'] += 1 / N; sum[dark ? 'shadow' : 'triangles'] += t / N; const k = `${dark ? 'shadow ' : ''}${o.name || o.material?.type || o.type} ${o.geometry?.id ?? ''}`; by[k] = (by[k] ?? 0) + t / N; return was(o, count, times); };
        for (let i = 0; i < N; i++) { await turn(); P.step(1 / 60, 1); P.render(); await settle(); } I.update = was;
        const times = []; for (let i = 0; i < 12; i++) { await turn(); P.step(1 / 60, 1); await settle(); const t = performance.now(); P.render(); await settle(); times.push(performance.now() - t); }
        times.sort((a, b) => a - b); const out = Object.fromEntries(Object.entries(sum).map(([k, v]) => [k, Math.round(v)])); out.ms = Math.round((times[0] + times[1] + times[2]) / 3); // the quickest ones: the rest had to share the machine
        out.by = Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 16).map(([k, v]) => `${Math.round(v / 1000)}k ${k}`); return out;
      }, ALL[l]);
      out[l] = m; const o = before[l], show = (k) => `${k} ${m[k]}${o ? ` (was ${o[k]})` : ''}`; console.log(l.padEnd(11), ['calls', 'triangles', 'shadowCalls', 'shadow', 'ms'].map(show).join('  ')); if (args.includes('detail')) console.log('   ' + m.by.join('\n   '));
      if (opt('pics')) { fs.mkdirSync(opt('pics'), { recursive: true }); await page.screenshot({ path: path.join(opt('pics'), `${l}${high ? '-high' : ''}.png`), timeout: 120000 }); } await page.close();
    }
  } finally { await b.close(); srv.close(); } if (opt('save')) fs.writeFileSync(opt('save'), JSON.stringify(out));
})().catch((e) => { console.error(e); process.exit(1); });
