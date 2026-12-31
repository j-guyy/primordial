// Holds one set of keys down for two minutes with each animal at each size, without ever looking or steering, to see whether that alone is enough to grow up.
// Usage: node tools/lazy.cjs cambrian|orsten|chengjiang|ordovician|fezouata|qujing [animal] [first size] [walk|down|act|both|dash]
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const LIVES = { cambrian: ['pikaia', 'anomalocaris', 'olenoides'], orsten: ['henningsmoenicaris', 'rehbachiella', 'agnostus'], chengjiang: ['haikouichthys', 'fuxianhuia', 'amplectobelua'], ordovician: ['isotelus', 'treptoceras', 'megalograptus'], fezouata: ['aegirocassis', 'ampyx', 'carcinosoma'], qujing: ['entelognathus', 'dunyu', 'megamastax'], bertie: ['eurypterus', 'acutiramus', 'proscorpius'], greenland: ['ichthyostega', 'acanthostega', 'eusthenodon'] };
const WAYS = { walk: ['KeyW'], down: ['KeyW', 'KeyE'], act: ['KeyW', 'KeyF'], both: ['KeyW', 'KeyE', 'KeyF'], dash: ['KeyW', 'ShiftLeft'] };
(async () => {
  const [period = 'chengjiang', only, first = 0, way] = process.argv.slice(2), root = path.join(__dirname, '..', 'dist'), types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
  const srv = http.createServer((q, r) => fs.readFile(path.join(root, path.normalize(q.url.split('?')[0]).replace(/^\/$/, '/index.html')), (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': types[path.extname(q.url.split('?')[0]) || '.html'] || 'application/octet-stream' }); r.end(d); })); await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const b = await chromium.launch({ args: ['--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-vulkan=swiftshader', '--use-angle=swiftshader', '--use-webgpu-adapter=swiftshader', '--disable-vulkan-surface'] });
  try {
    const page = await b.newPage({ viewport: { width: 300, height: 200 } }); page.on('pageerror', (e) => console.log('pageerror', e.stack)); await page.goto(`http://127.0.0.1:${srv.address().port}/?manual&quality=low&period=${period}`); await page.waitForSelector('body.ready, body.failed', { timeout: 120000 });
    for (const id of only ? [only] : LIVES[period]) for (let stage = +first; stage < (id === "agnostus" ? 4 : 3); stage++) {
      const out = {}; for (const [name, keys] of Object.entries(WAYS)) if (!way || way === name) out[name] = await page.evaluate(([id, stage, keys]) => {
        const P = window.primordial; P.choose(id); const l = P.play.life; l.stage = stage; l.food = 0; if (l.now) l.length = l.now.length; P.play.begin(true); document.body.classList.add('playing'); P.controls.enabled = true; const press = (type) => keys.forEach((code) => dispatchEvent(new KeyboardEvent(type, { code }))); let best = 0, T = 0, d = l.deaths; press('keydown');
        for (; T < 120 && l.alive && l.stage === stage; T += 1 / 30) { P.controls.yaw += Math.sin(T / 7) * 0.012; P.step(1 / 30, 1); best = Math.max(best, l.food); } press('keyup'); return `${l.stage > stage ? 'GREW' : `${best}/${l.now?.food}`} ${T.toFixed(0)}s${l.alive ? '' : ' died'}`;
      }, [id, stage, keys]);
      console.log(id, stage, JSON.stringify(out));
    }
  } finally { await b.close(); srv.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
