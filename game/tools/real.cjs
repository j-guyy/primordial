// Opens "What was real?" for every animal that can be played, and checks its words and its card. With `shots` it saves pictures too.
// Usage: node tools/real.cjs [animal...] [shots] [phone] [webgpu]   (needs dist; pictures go to /tmp/real)
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const PLACES = { nuweveld: ['diictodon', 'scyllacerta', 'gorgonops'], zapla: ['sprout'], karoo: ['inostrancevia', 'daptocephalus', 'lystrosaurus'], cambrian: ['olenoides', 'pikaia', 'anomalocaris'], orsten: ['henningsmoenicaris', 'rehbachiella', 'agnostus'], chengjiang: ['haikouichthys', 'fuxianhuia', 'amplectobelua'], fezouata: ['aegirocassis', 'ampyx', 'carcinosoma'], ordovician: ['isotelus', 'treptoceras', 'megalograptus'], qujing: ['entelognathus', 'dunyu', 'megamastax'], bertie: ['eurypterus', 'acutiramus', 'proscorpius'], texas: ['dimetrodon', 'diplocaulus', 'orthacanthus'], greenland: ['ichthyostega', 'acanthostega', 'eusthenodon'], iowa: ['iowagnathus', 'pentecopterus'] };
(async () => {
  const has = (w) => process.argv.includes(w), all = Object.values(PLACES).flat(), wanted = process.argv.slice(2).filter((a) => all.includes(a)), root = path.join(__dirname, '..', 'dist'), types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' }, shots = has('shots'), phone = has('phone'); fs.mkdirSync('/tmp/real', { recursive: true });
  const srv = http.createServer((q, r) => fs.readFile(path.join(root, path.normalize(q.url.split('?')[0]).replace(/^\/$/, '/index.html')), (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': types[path.extname(q.url.split('?')[0]) || '.html'] || 'application/octet-stream' }); r.end(d); })); await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const b = await chromium.launch(has('webgpu') ? { args: ['--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-vulkan=swiftshader', '--use-angle=swiftshader', '--use-webgpu-adapter=swiftshader', '--disable-vulkan-surface'] } : {}), errors = [], check = (what, ok) => { console.log(ok ? 'ok  ' : 'FAIL', what); if (!ok) process.exitCode = 1; };
  for (const [place, animals] of Object.entries(PLACES)) {
    const list = animals.filter((a) => !wanted.length || wanted.includes(a)); if (!list.length) continue;
    const page = await b.newPage({ viewport: phone ? { width: 390, height: 780 } : { width: 960, height: 600 }, deviceScaleFactor: has('sharp') ? 2 : 1 }); page.on('pageerror', (e) => errors.push(`${place}: ${e.message}`)); page.on('console', (m) => { if (m.type() === 'error' && !/favicon|404/.test(m.text())) errors.push(`${place}: ${m.text()}`); });
    await page.goto(`http://127.0.0.1:${srv.address().port}/?manual&quality=low&period=${place}`); await page.waitForSelector('body.ready', { timeout: 120000 });
    const shoot = async (n) => { if (!shots) return; for (let i = 0; i < 2; i++) { await page.evaluate(() => window.primordial.render()); await page.waitForTimeout(250); } await page.screenshot({ path: `/tmp/real/${n}${phone ? '-phone' : ''}.png` }); };
    const pass = (s) => page.evaluate((s) => { const E = window.primordial.ending; for (let i = 0; i < s * 10; i++) { E.update(0.1, window.primordial.camera); if (i % 5 === 0) E.render(0.5); } }, s);
    for (const id of list) {
      await page.evaluate((id) => { const P = window.primordial, k = P.play.id === id || P.choose(id), l = P.play.life; void k; P.ending.show({ id, length: l.stages[l.stages.length - 1].length, scar: 0, ...(id === 'ampyx' ? { young: 5 } : id === 'fuxianhuia' ? { young: 4 } : {}) }); }, id);
      await page.waitForFunction(() => window.primordial.ending.ready, null, { timeout: 120000 }); await pass(4); await page.waitForTimeout(1000); await shoot(`${id}-rock`); await page.click('#real'); await pass(1.5); await shoot(`${id}-played`); await pass(6); await shoot(`${id}-real`);
      const text = await page.textContent('#foundtext'), lines = await page.locator('#foundtext li').count(); check(`${id}: ${lines} lines`, /What was real/.test(text) && lines >= 6);
      check(`${id}: the text is not cut off at the side`, await page.evaluate(() => document.querySelector('#found').scrollWidth <= document.querySelector('#found').clientWidth + 1));
      await page.click('[data-alive]'); await pass(3); check(`${id}: shows it as it was played`, /only what fossils/.test(await page.textContent('[data-alive]'))); await page.click('#real'); check(`${id}: back to the fossil`, /Your fossil/.test(await page.textContent('#foundtext'))); await page.click('#stay'); await page.waitForTimeout(300);
    }
    await page.close();
  }
  console.log('page errors', errors); if (errors.length) process.exitCode = 1; await b.close(); srv.close();
})().catch((e) => { console.error(e); process.exit(1); });
