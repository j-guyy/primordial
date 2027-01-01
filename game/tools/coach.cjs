// Is what the screen says readable? For every life and size at three screen sizes: does the goal, the longest advice, a message or the arrow cover something else, and does somebody who does nothing get told what to do?
// node tools/coach.cjs [level or -] [folder for pictures or -] [animals, with commas]. Runs JOBS (3) pages side by side.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const [only, folder, wanted] = process.argv.slice(2).map((a) => (a === '-' ? '' : a)), dist = path.join(__dirname, '../dist'), TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const LEVELS = only ? [only] : ['cambrian', 'orsten', 'chengjiang', 'fezouata', 'ordovician', 'qujing', 'bertie', 'herefordshire', 'iowa', 'gogo', 'cleveland', 'rhynie', 'beargulch', 'joggins', 'garnett', 'texas', 'madagascar', 'karoo', 'nilpena', 'cairo', 'southchina', 'zapla', 'ischigualasto'], SCREENS = [['desk', 1440, 900], ['phone', 390, 844], ['wide', 844, 390], ['small', 390, 780], ['flat', 800, 450], ['low', 760, 360]];
let bad = 0; const is = (what, ok, more = '') => { if (!ok) bad++; if (!ok || process.env.ALL) console.log(`${ok ? 'ok  ' : 'FAIL'} ${what} ${more}`); };
(async () => {
  const server = http.createServer((q, r) => fs.readFile(path.join(dist, path.normalize(q.url.split('?')[0]).replace(/^\/$/, '/index.html')), (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': TYPES[path.extname(q.url.split('?')[0])] || 'text/html' }); r.end(d); })); await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const browser = await chromium.launch();
  const jobs = LEVELS.flatMap((level) => [[level, true], [level, false]]), work = async () => { for (let job; (job = jobs.shift()); ) { const [level, touch] = job, t0 = Date.now();
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, hasTouch: touch, isMobile: touch, deviceScaleFactor: 1 }), page = await context.newPage(); page.on('pageerror', (e) => is('no errors', false, e.message));
    await page.goto(`http://127.0.0.1:${server.address().port}/?straight&manual&quality=low&period=${level}`); await page.waitForSelector('body.ready', { timeout: 50000 }); await page.click('#start');
    await page.addStyleTag({ content: '*{transition:none!important}' });
    const lives = await page.evaluate(() => [...document.querySelectorAll('#choose > button')].map((b) => b.dataset.id)).then((all) => all.filter((id) => !wanted || wanted.split(',').includes(id)));
    for (const id of lives) {
      const sizes = await page.evaluate((id) => { primordial.choose(id); document.body.classList.add('playing'); primordial.controls.enabled = true; return primordial.play.life.stages.length; }, id);
      for (let n = 0; n < sizes; n++) {
        const said = await page.evaluate((n) => { const P = primordial, G = P.play, L = G.life; G.leave(); L.stage = n; L.food = L.eaten = 0; L.legacy = 0; L.length = L.now.length; G.begin(); L.grace = 999; document.body.classList.remove('card'); G.sea.hud.clear(); if (n < L.stages.length - 1) for (let t = 0; t < 1500; t++) { L.grace = 99; L.energy = 1; P.step(1 / 30, 1); if (!L.alive) break; } if (n % 2) G.sea.hud.toast('<b>Discovered: <i>Henningsmoenicaris</i></b> Now in Creatures.', 600); else { G.sea.hud.danger = 0; G.sea.hud.queue.push({ html: '<b>Seen: <i>Henningsmoenicaris</i></b> Tap Creatures to read more.', time: 600, find: true }); } P.step(1 / 30, 2); return L.ready || !L.alive || G.resting ? 'none is needed' : document.getElementById('aimline').textContent; }, n);
        if (n < sizes - 1) is(`${id} ${n} has a goal`, said.length > 10, said);
        for (const [name, w, h] of SCREENS.filter((s) => touch === (s[0] !== 'desk'))) {
          await page.setViewportSize({ width: w, height: h });
          const hit = await page.evaluate(async () => {
            const tip = document.getElementById('tip'); tip.innerHTML = 'You have no eyes, but you smell food: the orange arc points to it. Walk onto the orange specks and stay. They shrink because you <b>eat</b> them. When they are gone, go to the next.'; tip.classList.add('show'); document.getElementById('energy').classList.add('show'); document.getElementById('fuelwhy').textContent = 'Hunger: it falls all the time. Every catch fills it.'; for (const b of document.querySelectorAll('#touch button')) b.classList.add('show');
            document.getElementById('effort').classList.add('show'); document.getElementById('scent').classList.add('show'); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
            const ids = ['life', 'tip', 'toast', 'tools', 'moult', 'dig', 'swim', 'dash', 'stick', 'effort', 'help'], R = {}; for (const i of ids) { const e = document.getElementById(i), r = e.getBoundingClientRect(); if (r.width && getComputedStyle(e).display !== 'none') R[i] = r; }
            const scent = document.getElementById('scent'), rects = {}; for (const turn of [0, 1.57, 3.14, 4.71]) { scent.style.setProperty('--turn', `${turn}rad`); scent.style.setProperty('--out', Math.abs(Math.sin(turn)) > 0.5 ? `${document.getElementById('scenttag').offsetWidth / 2 + 18}px` : '0px'); for (const [n, q] of [['arrow', '#scent svg'], ['its name', '#scenttag']]) { const r = document.querySelector(q).getBoundingClientRect(); if (r.width) for (const o in R) { const p = R[o]; if (p.left < r.right - 1 && r.left < p.right - 1 && p.top < r.bottom - 1 && r.top < p.bottom - 1) rects[`${n}+${o}`] = 1; } } }
            const out = Object.keys(rects), k = Object.keys(R); for (let a = 0; a < k.length; a++) { const p = R[k[a]]; if (p.left < -1 || p.top < -1 || p.right > innerWidth + 1 || p.bottom > innerHeight + 1) out.push(`${k[a]} off the screen`); for (let b = a + 1; b < k.length; b++) { const q = R[k[b]]; if (p.left < q.right - 1 && q.left < p.right - 1 && p.top < q.bottom - 1 && q.top < p.bottom - 1) out.push(`${k[a]}+${k[b]}`); } } return out;
          }); is(`${id} ${n} ${name}`, !hit.length, hit.join(', '));
          if (folder && (n < 2 || hit.length)) { await page.evaluate(async () => { for (let i = 0; i < 3; i++) { primordial.render(); await new Promise((r) => requestAnimationFrame(r)); } }); await page.screenshot({ path: path.join(folder, `${id}-${n}-${name}.png`) }); }
        }
        await page.setViewportSize({ width: 1440, height: 900 }); await page.evaluate(() => { document.getElementById('tip').classList.remove('show'); primordial.play.sea.hud.clear(); });
      }
    }
    await context.close(); console.log(`done ${level} ${touch ? 'phone' : 'computer'} ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  } };
  await Promise.all(Array.from({ length: Number(process.env.JOBS) || 3 }, work));
  await browser.close(); server.close(); console.log(bad ? `${bad} problems` : 'all readable'); process.exit(bad ? 1 : 0);
})();
