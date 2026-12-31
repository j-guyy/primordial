// Holds the dig key on the spot with each animal that can dig itself in, at each size, and says when it counts as hidden: while the key is held, and after it is let go.
// Usage: node tools/hide.cjs [period] [animal] [folder with a built game] A big Agnostus shuts itself instead, and Megalograptus and Entelognathus hide beside or inside things, so they are left out.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const LIVES = { cambrian: ['olenoides', 'pikaia'], ordovician: ['isotelus'], chengjiang: ['fuxianhuia'], orsten: ['agnostus'] };
(async () => {
  const [only, one, folder] = process.argv.slice(2), root = path.resolve(folder ?? path.join(__dirname, '..', 'dist')), types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' }; let bad = 0;
  const srv = http.createServer((q, r) => fs.readFile(path.join(root, path.normalize(q.url.split('?')[0]).replace(/^\/$/, '/index.html')), (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': types[path.extname(q.url.split('?')[0]) || '.html'] || 'application/octet-stream' }); r.end(d); })); await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const b = await chromium.launch({ args: ['--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-vulkan=swiftshader', '--use-angle=swiftshader', '--use-webgpu-adapter=swiftshader', '--disable-vulkan-surface'] });
  try {
    for (const period of only && only !== 'all' ? [only] : Object.keys(LIVES)) {
      const page = await b.newPage({ viewport: { width: 300, height: 200 } }); page.on('pageerror', (e) => console.log('pageerror', e.stack)); await page.goto(`http://127.0.0.1:${srv.address().port}/?manual&quality=low&period=${period}`); await page.waitForSelector('body.ready, body.failed', { timeout: 120000 });
      for (const id of one ? [one] : LIVES[period]) for (let stage = 0; stage < (id === 'agnostus' ? 3 : 5); stage++) {
        const got = await page.evaluate(([id, stage]) => {
          const P = window.primordial; P.choose(id); const l = P.play.life; if (stage >= l.stages?.length) return null; l.stage = stage; l.food = 0; if (l.now) l.length = l.now.length; const runs = [];
          for (let k = 0; k < 6; k++) {
            P.play.begin(k === 0); document.body.classList.add('playing'); P.controls.enabled = true; const key = (t, code) => dispatchEvent(new KeyboardEvent(t, { code })), g = P.play, p = g.player.position; const step = (n, f) => { for (let i = 0; i < n; i++) { P.step(1 / 30, 1); l.grace = 9; f?.((i + 1) / 30); } };
            step(20); key('keydown', 'KeyW'); step(k % 2 ? 45 : 5); key('keyup', 'KeyW'); let first = 0, on = 0, shown = 0, n = 0; key('keydown', 'KeyE');
            step(240, (t) => { if (g.hidden && !first) first = t; if (t > 2.5) { n++; if (g.hidden) on++; if (/Hidden|Dug in/.test(document.getElementById('state').textContent)) shown++; } }); const label = document.getElementById('state').textContent, T = P.sea?.terrain ?? g.sea.terrain, deep = T.depth(p.x, p.z); key('keyup', 'KeyE'); let after = 0; step(60, () => { if (g.hidden) after++; });
            runs.push({ first: first && +first.toFixed(1), held: Math.round(on / n * 100), shown: Math.round(shown / n * 100), after: Math.round(after / 60 * 100), deep: +deep.toFixed(2), label });
          }
          return runs;
        }, [id, stage]);
        if (!got) break; console.log(id, stage, got.map((r) => `hidden after ${r.first} s, ${r.held}% while held (shown ${r.shown}%), ${r.after}% after, ${r.deep} cm, "${r.label}"`).join(' | ')); if (got.some((r) => r.held < 95)) bad++;
      }
      await page.close();
    }
  } finally { await b.close(); srv.close(); } console.log(bad ? `${bad} sizes are not always hidden` : 'ok'); 
})().catch((e) => { console.error(e); process.exit(1); });
