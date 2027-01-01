// The first minute as every animal: does it face its first meal, and is that in the picture or marked by the arrow, does the pause menu work, and is food kept? Pictures go to the folder given, if any.
// node tools/start.cjs [nilpena|cambrian|orsten|chengjiang|fezouata|ordovician|qujing|rhynie|cleveland|beargulch|joggins|garnett|texas|madagascar|karoo|cairo|southchina|zapla|ischigualasto] [folder] [phone]
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const ANIMALS = { ischigualasto: ['herrerasaurus'], cleveland: ['dunkleosteus', 'cladoselache'], zapla: ['sprout'], nilpena: ['dickinsonia', 'kimberella', 'ikaria'], cairo: ['groenlandaspis'], cambrian: ['olenoides', 'pikaia', 'anomalocaris'], orsten: ['henningsmoenicaris', 'rehbachiella', 'agnostus'], chengjiang: ['haikouichthys', 'fuxianhuia', 'amplectobelua'], fezouata: ['aegirocassis', 'ampyx', 'carcinosoma'], ordovician: ['isotelus', 'treptoceras', 'megalograptus'], qujing: ['entelognathus', 'dunyu', 'megamastax'], bertie: ['eurypterus', 'acutiramus', 'proscorpius'], rhynie: ['palaeocharinus', 'rhyniella', 'crussolum'], greenland: ['ichthyostega', 'acanthostega', 'eusthenodon'], beargulch: ['falcatus', 'thrinacodus', 'typhloesus'], joggins: ['hylonomus', 'dendrerpeton', 'arthropleura'], garnett: ['petrolacosaurus'], texas: ['dimetrodon', 'diplocaulus', 'orthacanthus'], madagascar: ['coelurosauravus', 'hovasaurus', 'thadeosaurus'], karoo: ['inostrancevia', 'daptocephalus', 'lystrosaurus'], southchina: ['sinohelicoprion'] };
const [only, folder, phone] = process.argv.slice(2), dist = path.join(__dirname, '../dist'), TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
let bad = 0; const is = (what, ok, more = '') => { if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what} ${more}`); };
(async () => {
  const server = http.createServer((q, r) => fs.readFile(path.join(dist, path.normalize(q.url.split('?')[0]).replace(/^\/$/, '/index.html')), (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': TYPES[path.extname(q.url.split('?')[0])] || 'text/html' }); r.end(d); })); await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const browser = await chromium.launch();
  for (const place of only && ANIMALS[only] ? [only] : Object.keys(ANIMALS)) {
    const context = await browser.newContext(phone ? { viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true } : { viewport: { width: 1100, height: 620 } }), page = await context.newPage(); page.on('pageerror', (e) => is('no errors', false, e.message));
    const open = async () => { await page.goto(`http://127.0.0.1:${server.address().port}/?straight&manual&quality=low&period=${place}`); await page.waitForSelector('body.ready', { timeout: 120000 }); }, shot = async (n) => { if (folder) { await page.waitForTimeout(900); await page.evaluate(() => primordial.render()); await page.screenshot({ path: path.join(folder, `${n}${phone ? '-phone' : ''}.png`) }); } }, on = (c) => page.evaluate((c) => document.body.classList.contains(c), c);
    await open(); await shot(`${place}-title`); await page.click('#start');
    for (const id of ANIMALS[place]) {
      const r = await page.evaluate((id) => {
        const P = primordial; P.choose(id); document.body.classList.add('playing'); P.controls.enabled = true; const G = P.play, L = G.life; let seen = 0, marked = 0, none = 0, faced = 0; const far = [];
        for (let i = 0; i < 12; i++) { L.stage = L.food = L.eaten = 0; L.length = L.now.length; G.begin(); P.step(1 / 30, 3); const m = G.forage(); if (!m) { none++; continue; } far.push(Math.round(Math.hypot(m.x - P.animal.position.x, m.z - P.animal.position.z) / L.length)); if ([m.y, P.animal.position.y].some((y) => G.onScreen(P.camera.position.clone().set(m.x, y, m.z)))) faced++; let how = ''; for (let k = 0; k < 40 && !how; k++) { const f = G.forage(); how = f && G.onScreen(P.camera.position.clone().set(f.x, f.y, f.z)) ? 'seen' : document.getElementById('scent').classList.contains('show') ? 'marked' : ''; if (!how) P.step(1 / 30, 1); } /* the arrow waits half a second */ if (how === 'seen') seen++; else if (how) marked++; }
        return { faced, seen, marked, none, far: far.join(' ') };
      }, id);
      is(`${id}: starts facing its first meal`, r.none === 12 || r.faced >= 9, JSON.stringify(r)); is(`${id}: otherwise an arrow points to it`, r.seen + r.marked + r.none === 12); await shot(id);
    }
    // The pause menu.
    const time = () => page.evaluate(() => { const p = primordial, a = p.animal.position.clone(); p.controls.paused || dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW' })); p.step(1 / 30, 60); dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW' })); return a.distanceTo(p.animal.position); });
    await page.click('#pause'); is('Pause opens the menu', await on('paused')); is('nothing moves meanwhile', (await time()) === 0); await shot(`${place}-menu`);
    await page.click('#quality'); is('Graphics asks before it reloads', /Reload/.test(await page.textContent('#quality')) && (await on('paused'))); await page.click('#sound'); await page.click('#sound'); await page.click('#resume'); is('and the sea goes on', !(await on('paused')) && (await time()) > 0);
    if (!phone) { await page.keyboard.press('p'); const a = await on('paused'); await page.keyboard.press('Escape'); is('P and Escape work too', a && !(await on('paused'))); await page.keyboard.press('c'); await page.keyboard.press('Escape'); is('Escape in the database only closes that', !(await on('reading')) && !(await on('paused'))); }
    // Food is kept over a reload, and half of it over a death.
    const kept = await page.evaluate((stage) => { const l = primordial.play.life; l.stage = stage; /* Cairo's first piece has one size that grows */ l.length = l.now.length; l.food = l.eaten = 3; return primordial.play.id; }, place === 'cairo' ? 0 : 1);
    await page.click('#pause'); await page.click('#quality'); await Promise.all([page.waitForNavigation(), page.click('#quality')]); await page.evaluate(() => localStorage.removeItem('primordial.quality')); await open();
    is(`${kept}: all food kept over a reload`, (await page.evaluate(() => primordial.play.life.food)) === 3); await page.click('#start');
    const died = await page.evaluate(() => { const G = primordial.play; G.life.die(); G.card('Test', '<p>A test.</p>', 'Again'); return document.getElementById('cardtext').textContent; }); await shot(`${place}-card`); await page.click('#again'); is('half of it over a death, and the card says so', (await page.evaluate(() => primordial.play.life.food)) === 1 && /1 of/.test(died), died);
    await page.click('#pause'); await page.click('#change'); is('Change animal goes back to the choice', !(await on('playing')) && !(await on('paused'))); await context.close();
  }
  await browser.close(); server.close(); process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
