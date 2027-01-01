// Saves pictures of the title page, the Earth through time. Usage: node tools/title.cjs <outdir> [phone] [low] [webgl] [x2] [check] [smooth[=<from>-<to>]] [place=<id>] [size=<w>x<h>] [millions of years ago...]
// `check` uses the page as a player would: it drags the line, picks a place, goes back out and picks another.
// `smooth` draws the line slowly past several maps and fails if one picture differs much more from the last than the others do.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
(async () => {
  const [out = '/tmp/shots', ...rest] = process.argv.slice(2), has = (w) => rest.includes(w), times = rest.filter((x) => /^[\d.]+$/.test(x)).map(Number), root = path.join(__dirname, '..', 'dist'), place = (rest.find((x) => x.startsWith('place=')) || '').slice(6);
  const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp' };
  const srv = http.createServer((q, r) => { const f = path.join(root, path.normalize(q.url.split('?')[0]).replace(/^\/$/, '/index.html')); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r)); fs.mkdirSync(out, { recursive: true }); const base = `http://127.0.0.1:${srv.address().port}/`;
  const b = await chromium.launch({ args: ['--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-vulkan=swiftshader', '--use-angle=swiftshader', '--use-webgpu-adapter=swiftshader', '--disable-vulkan-surface'] });
  try {
    const phone = has('phone'), size = (rest.find((x) => x.startsWith('size=')) || '').slice(5).split('x').map(Number), page = await b.newPage({ viewport: has('check') || rest.some((x) => x.startsWith('smooth')) ? { width: 480, height: 300 } : size.length === 2 ? { width: size[0], height: size[1] } : phone ? { width: 390, height: 780 } : { width: 1200, height: 700 }, deviceScaleFactor: has('x2') ? 2 : 1, hasTouch: phone, isMobile: phone }), errors = [];
    page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') { console.log(m.type(), m.text().slice(0, 700)); if (m.type() === 'error' && !/favicon|404/.test(m.text())) errors.push(m.text()); } }); page.on('pageerror', (e) => { errors.push(e.message); console.log('pageerror', String(e.stack || e.message).slice(0, 500)); });
    if (has('check')) {
      const is = (what, ok) => { console.log(ok ? 'ok  ' : 'FAIL', what); if (!ok) process.exitCode = 1; }, on = (c) => page.evaluate((c) => document.body.classList.contains(c), c), text = (s) => page.textContent(s), q = `quality=low${has('webgl') ? '&webgl' : ''}`;
      const drag = async (t) => { const r = await page.locator('#when').boundingBox(), x = (t) => r.x + 11 + (r.width - 22) * (1 - t / 538); await page.mouse.move(x(270), r.y + 30); await page.mouse.down(); await page.mouse.move(x(t), r.y + 30, { steps: 3 }); await page.mouse.up(); };
      await page.addInitScript(() => { localStorage.setItem('primordial.begun', '1'); localStorage.setItem('primordial.films', '["Ordovician","Silurian"]'); /* tools/passage.cjs checks those */ }); await page.goto(`${base}?${q}`); await page.waitForSelector('body.exploring'); await page.waitForFunction(() => document.getElementById('span').textContent === 'Cambrian', null, { timeout: 60000 }); is('it opens on the Earth and runs back to the Cambrian', !(await on('ready')));
      await drag(275); is(`dragging shows another time: ${await text('#now')}, ${await text('#span')}`, (await text('#span')) === 'Permian'); is('it says that nowhere can be visited there', (await page.locator('#spots button[data-id]').count()) === 0);
      await drag(405); is(`the Devonian has three places: ${await text('#now')}`, (await text('#now')).startsWith('407') && (await page.locator('#spots button[data-id]').evaluateAll((l) => l.map((b) => b.dataset.id).join())) === 'rhynie,gogo,greenland');
      await drag(330); is(`the Carboniferous has one place: ${await text('#now')}`, (await text('#now')).startsWith('326') && (await text('#span')) === 'Carboniferous' && (await page.locator('#spots button[data-id]').evaluateAll((l) => l.map((b) => b.dataset.id).join())) === 'beargulch');
      await drag(440); is(`letting go near a place settles on it: ${await text('#now')}`, (await text('#now')).startsWith('446')); await page.focus('#when'); await page.keyboard.press('ArrowRight'); is('the arrow keys move one million years', (await text('#now')).startsWith('445'));
      await page.click('#spots button[data-id=ohio]'); await page.waitForSelector('body.ready', { timeout: 60000 }); is('choosing a place builds its sea and offers its animals', /Isotelus.*Treptoceras.*Megalograptus/s.test(await page.locator('#choose').textContent()) && (await on('globe')) && !(await on('exploring')));
      await page.click('#start'); await page.waitForSelector('body.falling', { timeout: 20000 }); await page.waitForTimeout(400); await page.keyboard.press('Escape'); await page.waitForSelector('body.playing:not(.descent)', { timeout: 20000 }); is('Start falls from the globe into the sea', !(await on('globe')));
      await page.waitForTimeout(1500); await page.click('#pause'); await page.click('#change'); await page.waitForTimeout(900); await page.click('#back'); await page.waitForSelector('body.exploring'); is('the way back out to the Earth', (await on('globe')) && (await text('#span')) === 'Ordovician');
      await drag(446); await page.click('#spots button[data-id=ohio]'); await page.waitForTimeout(300); is('the same place is still there', (await on('ready')) && !(await on('exploring'))); await page.click('#start'); await page.waitForSelector('body.playing:not(.descent)', { timeout: 20000 }); is('and starts without the fall', !(await on('globe')));
      await page.waitForTimeout(800); await page.click('#pause'); await page.click('#change'); await page.waitForTimeout(900); await page.click('#back'); await page.waitForSelector('body.exploring'); await drag(505); await page.click('#spots button[data-id=burgess]'); await page.waitForSelector('body.ready #choose button[data-id=pikaia]', { timeout: 60000 }); is('another place opens its own sea', (await on('globe')) && !(await on('exploring')));
      const kept = await page.evaluate(() => JSON.parse(localStorage.getItem('primordial.life'))); is('the life in the first sea was kept', !!kept.lives.isotelus); is(`no errors ${errors.join('; ')}`, !errors.length); return;
    }
    await page.goto(`${base}?title&manual&quality=${has('low') ? 'low' : 'high'}${has('webgl') ? '&webgl' : ''}${place ? `&place=${place}` : ''}`); await page.waitForFunction(() => window.primordial?.title && document.body.classList.contains('globe'), null, { timeout: 60000 });
    if (place) await page.waitForSelector('body.ready', { timeout: 120000 }); await page.waitForTimeout(1500);
    const slow = rest.find((x) => x.startsWith('smooth'));
    if (slow) {
      const [from, to] = (slow.slice(7) || '322-302').split('-').map(Number), n = 26, steps = [];
      await page.addStyleTag({ content: 'body > *:not(canvas) { visibility: hidden !important } #names *, #title * { visibility: hidden !important }' });
      for (let i = -3; i < n; i++) {
        await page.evaluate(async ([t, first]) => { const T = window.primordial.title, w = document.getElementById('when'), go = () => { w.value = String(538 - t); w.dispatchEvent(new Event('input')); T.want = t; }; go(); if (first) { for (let k = 0; k < 9; k++) { for (let j = 0; j < 20; j++) T.update(0.05); await new Promise((r) => setTimeout(r, 250)); } go(); } T.update(1 / 30); T.render(); await new Promise((r) => setTimeout(r, 40)); T.render(); }, [from + (to - from) * i / n, i === -3]);
        const shot = (await page.screenshot({ type: 'png' })).toString('base64');
        steps.push(await page.evaluate(async (shot) => { const i = await createImageBitmap(await (await fetch(`data:image/png;base64,${shot}`)).blob()), c = new OffscreenCanvas(i.width, i.height), x = c.getContext('2d'); x.drawImage(i, 0, 0); const d = x.getImageData(0, 0, i.width, i.height).data, last = window.last; window.last = d; if (!last) return 0; let s = 0; for (let k = 0; k < d.length; k++) s += Math.abs(d[k] - last[k]); return s / d.length; }, shot));
      }
      const seen = steps.slice(6), usual = [...seen].sort((a, b) => a - b)[seen.length >> 1], worst = Math.max(...seen), ok = usual > 0.1 && worst < usual * 1.8; console.log(ok ? 'ok  ' : 'FAIL', `${from} to ${to} is smooth: the largest step is ${(worst / usual).toFixed(2)} times the usual ${usual.toFixed(2)}`, seen.map((x) => x.toFixed(1)).join(' ')); if (!ok || errors.length) process.exitCode = 1; return;
    }
    for (const t of place ? [place] : times.length ? times : [505, 446, 300, 100, 0]) {
      if (!place) await page.evaluate((t) => { const w = document.getElementById('when'); w.value = String(538 - t); w.dispatchEvent(new Event('input')); }, t);
      await page.evaluate(async () => { const T = window.primordial.title; T.update(0.01); await new Promise((r) => setTimeout(r, 500)); for (let i = 0; i < 200; i++) T.update(0.05); T.render(); await new Promise((r) => setTimeout(r, 200)); T.render(); });
      await page.waitForTimeout(300); await page.screenshot({ path: path.join(out, `title-${t}${phone ? '-phone' : ''}.png`), timeout: 60000 }); console.log(t);
    }
  } finally { await b.close(); srv.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
