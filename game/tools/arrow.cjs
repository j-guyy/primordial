// The food arrow at every size of every animal: how often there is food to point to, how often the arrow shows, and whether it points the right way.
// node tools/arrow.cjs [level] [animal|-] [folder] [phone]. Needs a build.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const ANIMALS = { cambrian: ['olenoides', 'pikaia', 'anomalocaris'], orsten: ['henningsmoenicaris', 'rehbachiella', 'agnostus'], chengjiang: ['haikouichthys', 'fuxianhuia', 'amplectobelua'], fezouata: ['aegirocassis', 'ampyx', 'carcinosoma'], ordovician: ['isotelus', 'treptoceras', 'megalograptus'], qujing: ['entelognathus', 'dunyu', 'megamastax'], bertie: ['eurypterus', 'acutiramus', 'proscorpius'], greenland: ['ichthyostega', 'acanthostega', 'eusthenodon'] };
const [only, animal, folder, phone] = process.argv.slice(2), dist = path.join(__dirname, '../dist'), TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
let bad = 0;
(async () => {
  const server = http.createServer((q, r) => fs.readFile(path.join(dist, path.normalize(q.url.split('?')[0]).replace(/^\/$/, '/index.html')), (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': TYPES[path.extname(q.url.split('?')[0])] || 'text/html' }); r.end(d); })); await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const browser = await chromium.launch();
  for (const place of ANIMALS[only] ? [only] : Object.keys(ANIMALS)) {
    const context = await browser.newContext(phone ? { viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true } : { viewport: { width: 1100, height: 620 } }), page = await context.newPage(); page.on('pageerror', (e) => { bad++; console.log('FAIL error', e.message); });
    await page.goto(`http://127.0.0.1:${server.address().port}/?straight&manual&quality=low&period=${place}`); await page.waitForSelector('body.ready', { timeout: 120000 }); await page.click('#start');
    for (const id of ANIMALS[place].filter((a) => !animal || animal === '-' || a === animal)) for (let stage = 0; ; stage++) {
      const r = await page.evaluate(({ id, stage }) => {
        const P = primordial; P.choose(id); const G = P.play, L = G.life; if (stage >= L.stages.length - 1) return null;
        document.body.classList.add('playing'); P.controls.enabled = true; const el = document.getElementById('scent'), has = (c) => el.classList.contains(c), n = { food: 0, shown: 0, above: 0, below: 0, wrong: 0, changes: 0 }, words = {}; let was = false, total = 0, still = 0;
        for (let k = 0; k < 3; k++) {
          L.stage = stage; L.food = 0; L.eaten = 9; L.legacy = 0; L.length = L.now.length; G.begin(); P.controls.turnTo(k * 2.1); dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW' }));
          for (let i = 0; i < 80; i++) {
            P.step(1 / 20, 4); if (!L.alive || L.stage !== stage) break; total++; const m = G.forage(), on = has('show'), p = P.animal.position; if (m) n.food++; if (on !== was) n.changes++; was = on; if (!on) { still = 0; continue; } n.shown++; still++; const w = document.getElementById('scentof').textContent; words[w] = (words[w] ?? 0) + 1; if (has('above')) n.above++; if (has('below')) n.below++;
            // The way it points, against the way to the food as seen from the camera. Ahead is 0. A goal that has just changed gets a moment.
            if (m && w === 'Food' && still > 3 && !G.newFood()) { const right = /right/.test(document.getElementById('scentway').textContent), e = Math.atan2(m.x - p.x, m.z - p.z) - P.controls.yaw - Math.PI, turn = parseFloat(el.style.getPropertyValue('--turn')), off = Math.abs(Math.atan2(Math.sin(turn + e), Math.cos(turn + e))); if (!right && off > 0.8) n.wrong++; if (has('above') && m.y < p.y || has('below') && m.y > p.y) n.wrong++; }
          }
          dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW' }));
        }
        const s = (v) => `${Math.round(100 * v / Math.max(1, total))}%`; return { at: L.stages[stage].name, secs: Math.round(total / 5), food: s(n.food), shown: s(n.shown), above: s(n.above), below: s(n.below), wrong: s(n.wrong), changes: n.changes, words, bad: n.wrong > total * 0.1 };
      }, { id, stage });
      if (!r) break; if (r.bad) bad++; console.log(`${r.bad ? 'FAIL' : 'ok  '} ${id}, ${r.at}: ${JSON.stringify({ ...r, at: undefined, bad: undefined })}`);
      if (folder) { const got = await page.evaluate(() => { for (let i = 0; i < 400 && !/above|below/.test(document.getElementById('scent').className); i++) { if (!primordial.play.life.alive) primordial.play.begin(); primordial.step(1 / 20, 4); } return document.getElementById('scent').className; }); await page.waitForTimeout(700); await page.evaluate(() => primordial.render()); await page.screenshot({ path: path.join(folder, `${id}-${stage}${phone ? '-phone' : ''}.png`) }); console.log('     picture:', got); }
    }
    await context.close();
  }
  await browser.close(); server.close(); process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
