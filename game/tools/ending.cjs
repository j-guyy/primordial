// Lives through the ending of each animal with real clicks and checks what is on the screen, what is saved and what comes after.
// Usage: node tools/ending.cjs [animal...] (all three of the Burgess Shale by default; one of the animals of Chengjiang or Ohio opens that sea instead)
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
(async () => {
  const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' }, dist = path.join(__dirname, '..', 'dist');
  const srv = http.createServer((q, r) => { const f = path.join(dist, path.normalize(q.url.split('?')[0]).replace(/^\/$/, '/index.html')); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': types[path.extname(f)] || 'text/plain' }); r.end(d); }); });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const b = await chromium.launch(), page = await b.newPage({ viewport: { width: 640, height: 400 } }), errors = [], check = (what, ok) => { console.log(ok ? 'ok  ' : 'FAIL', what); if (!ok) process.exitCode = 1; };
  page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error' && !/favicon|404/.test(m.text())) errors.push(m.text()); });
  const ohio = /iso|trep|mega/.test(process.argv[2] || ''), storm = ohio || /aegi|ampy|carc/.test(process.argv[2] || '');
  await page.goto(`http://127.0.0.1:${srv.address().port}/?straight&quality=low&manual${/haik|fuxi|ampl/.test(process.argv[2] || '') ? '&period=chengjiang' : /aegi|ampy|carc/.test(process.argv[2] || '') ? '&period=fezouata' : ohio ? '&period=ordovician' : ''}`); await page.waitForSelector('body.ready', { timeout: 40000 });
  const step = (n) => page.evaluate((n) => { window.primordial.step(1 / 60, n); }, n), act = () => page.evaluate(() => window.primordial.ending.burial.act), saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('primordial.life')));
  const animals = process.argv.slice(2).filter((a) => a !== 'cross').length ? process.argv.slice(2).filter((a) => a !== 'cross') : ['olenoides', 'pikaia', 'anomalocaris'];
  for (const id of animals) {
    await page.evaluate((id) => { const P = window.primordial; P.choose(id); const l = P.play.life; l.stage = l.stages.length - 1; l.length = l.now.length; l.eaten = 9; l.deaths = 2; l.scar = 0.5; /* for the others as well, as in saves from before only shells kept scars */ }, id);
    await page.click('#start'); await step(520); await page.waitForTimeout(800);
    if (await page.isVisible('#card')) { check(`${id}: the grown-up card offers both ways on`, await page.isVisible('#stayon')); await page.click('#again'); /* begins the last chapter, which is then left half done */ await page.waitForTimeout(900); }
    const told = { pikaia: /school|feeding ground/i, isotelus: /eggs|nest/i, amplectobelua: /feeding ground|rival/i }[id]; /* as if these had finished it */ if (told) await page.evaluate(() => { window.primordial.play.life.legacy = 1; });
    await step(2); check(`${id}: the button to let time pass is there`, await page.isVisible('#end')); await page.click('#end');
    const at = await page.evaluate(() => window.primordial.animal.position.toArray()); await step(60); check(`${id}: trembling first`, (await act()) === 'rumble'); if (storm) await step(780); /* a storm gathers first, and its mud settles slowly */
    await step(500); const under = await act(); check(`${id}: buried after about nine seconds (${under})`, under === 'under' || under === 'years');
    check(`${id}: still alive when the mud comes`, await page.evaluate(() => window.primordial.play.life.alive)); await step(300); check(`${id}: then the years`, (await act()) === 'years');
    const p = await page.evaluate(() => window.primordial.animal.position.toArray()); check(`${id}: carried ${Math.hypot(p[0] - at[0], p[2] - at[2]).toFixed(0)} cm`, p.every(Number.isFinite));
    await page.waitForFunction(() => window.primordial.ending.ready, null, { timeout: 60000 }); await step(200); check(`${id}: years counted: ${await page.textContent('#ago')}`, /million/.test(await page.textContent('#ago'))); check(`${id}: a way on is offered`, await page.evaluate(() => !document.querySelector('#onward').hidden));
    await step(900); check(`${id}: the rock`, (await act()) === 'reveal'); await step(480); await page.waitForTimeout(1200);
    const text = await page.textContent('#foundtext'); check(`${id}: text names it and its size`, /Your fossil/.test(text) && /cm long/.test(text)); if (told) check(`${id}: the last chapter is told: ${told.exec(text)}`, told.test(text)); check(`${id}: life story`, /9 /.test(text) && /2 times/.test(text)); if (id === 'olenoides') check('olenoides: the scar is told', /gap in your shell/.test(text)); else check(`${id}: no shell and no Sidneyia bite in its story`, !/your shell|Sidneyia/.test(text));
    check(`${id}: fossil saved`, !!(await saved()).fossils[id]); await page.click('#again2'); await page.waitForTimeout(200);
    check(`${id}: a new life is ready`, (await page.evaluate(() => window.primordial.play.life.stage)) === 0 && (await page.textContent('#start')) === 'Start'); check(`${id}: sea clear again`, await page.evaluate(() => !document.body.className.match(/ending|buried|found/)));
  }
  // Looking again from the database, then back to the sea.
  await page.waitForTimeout(900); await page.click('#start'); await step(5); await page.waitForTimeout(900); await page.click('#book'); await page.waitForTimeout(500); await page.click(`#shelf [data-id=${animals[0]}]`); check('database offers the fossil', await page.isVisible('[data-fossil]')); await page.click('[data-fossil]');
  await page.waitForFunction(() => window.primordial.ending.ready, null, { timeout: 60000 }); await step(90); await page.waitForTimeout(1200); check('fossil opens from the database', (await act()) === 'reveal' && !(await page.isVisible('#again2')));
  await page.click('#stay'); await page.waitForTimeout(500); check('closing returns to the database', await page.isVisible('#entry')); await page.click('#closebook'); await step(60); check('and the sea runs on', await page.evaluate(() => window.primordial.play.life.alive));
  // What comes after the fossil: the way to the Ordovician, or, in Ohio, what became of that sea.
  const touring = () => page.evaluate(() => document.body.classList.contains('touring')), words = () => page.textContent('#tourwords');
  if (ohio) {
    await page.click('#book'); await page.waitForTimeout(400); await page.click(`#shelf [data-id=${animals[0]}]`); await page.click('[data-fossil]'); await page.waitForFunction(() => window.primordial.ending.ready, null, { timeout: 60000 }); await step(90); await page.waitForTimeout(1200);
    await page.click('#onward'); await page.waitForSelector('body.touring', { timeout: 40000 }); await step(20 * 60); check('ice and falling sea are told: ' + await words(), /Sahara|ice/.test(await words())); await step(35 * 60); await page.waitForTimeout(900);
    check('and the rock is back afterwards', !(await touring()) && (await act()) === 'reveal' && await page.isVisible('#onward')); await page.click('#onward'); await page.waitForSelector('body.touring', { timeout: 40000 }); await page.keyboard.press('Escape'); await page.waitForTimeout(900); check('Escape skips it', !(await touring()) && await page.isVisible('#stay'));
  } else {
    await page.click('#book'); await page.waitForTimeout(400); await page.click(`#shelf [data-id=${animals[0]}]`); await page.click('[data-fossil]'); await page.waitForFunction(() => window.primordial.ending.ready, null, { timeout: 60000 }); await step(90); await page.waitForTimeout(1200);
    await page.click('#onward'); await page.waitForURL(/place=ohio&from=/, { timeout: 20000 }); check('the way on leads to Ohio', true);
    // `title` opens the globe as a player gets it; `manual` alone would leave it out.
    if (process.argv.includes('cross')) { await page.goto(page.url() + '&title'); await page.waitForSelector('body.ready', { timeout: 60000 }); check('Ohio waits', /Ohio/.test(await page.textContent('#where'))); await page.click('#start'); await page.waitForSelector('body.touring', { timeout: 60000 }); await step(60); check('the years run: ' + await page.textContent('#tourwhen'), /5\d\d million/.test(await page.textContent('#tourwhen'))); await step(780); await page.waitForTimeout(500); await step(90); check('life multiplies: ' + await words(), /multiplies/.test(await words())); await step(15 * 60); await page.waitForSelector('body.falling, body.playing', { timeout: 60000 }); check('then down into Ohio', !(await touring()) && !/from=/.test(page.url())); await step(2400); await page.waitForTimeout(1500); await step(60); check('and the life in Ohio begins', await page.evaluate(() => window.primordial.play.life.alive && document.body.classList.contains('playing') && !document.body.classList.contains('crossing'))); }
  }
  console.log('page errors', errors); if (errors.length) process.exitCode = 1; await b.close(); srv.close();
})().catch((e) => { console.error(e); process.exit(1); });
