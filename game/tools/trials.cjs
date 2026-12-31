// Usage: node tools/trials.cjs OUT_DIR [menu|feed-small|feed-big|blind ...]: plays the built play tests (npm run trials) on a phone-sized screen and saves pictures.
const { chromium, devices } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
(async () => {
  const [out, ...want] = process.argv.slice(2), types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' }, dist = path.join(__dirname, '..', 'dist-trials');
  const srv = http.createServer((q, r) => { const f = path.join(dist, path.normalize(q.url.split('?')[0])); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': types[path.extname(f)] || 'text/plain' }); r.end(d); }); }); await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const b = await chromium.launch(), bad = [];
  await Promise.all((want.length ? want : ['menu', 'feed-small', 'feed-big', 'blind']).map(async (what) => {
    const c = await b.newContext({ ...devices['Pixel 7'], deviceScaleFactor: 1 }), p = await c.newPage(); p.setDefaultTimeout(120000); p.on('pageerror', (e) => bad.push(what + ': ' + e.message)); p.on('console', (m) => { if (m.type() === 'error') bad.push(what + ': ' + m.text()); });
    const shot = (n) => p.screenshot({ path: path.join(out, `${what}-${n}.png`) }); await p.goto(`http://127.0.0.1:${srv.address().port}/trials.html?webgl&manual`); await p.waitForSelector('body.menu'); if (what === 'menu') return shot(0);
    await p.tap(`[data-test=${what}]`); await p.waitForSelector(what === 'blind' ? 'body.blind' : 'body.feed');
    // The clock is worked by hand: many small steps of the rules, and only the last one is drawn for a picture.
    const play = (n, how) => p.evaluate(async ([n, how]) => { for (let i = 0; i < n; i++) { window.drive?.(how); window.step(1 / 20, 1); if (i % 5 === 0) await new Promise((r) => setTimeout(r, 0)); } }, [n, how]);
    await play(3); await shot('start');
    await p.evaluate((what) => {
      const { trial, controls } = window.trials, look = (x, z) => { const a = Math.atan2(x, z); controls.read = () => ({ x: Math.sin(a), z: Math.cos(a), run: false, swim: window.up > 0, dig: window.up < 0 }); };
      if (what === 'blind') { const w = trial.sim; window.drive = () => { const m = w.line[w.line.length - 1]; if (w.joined >= 0 || !m) controls.read = () => ({ x: 0, z: 0 }); else look(m.x - Math.sin(m.yaw) * 2.7 - w.me.x, m.z - Math.cos(m.yaw) * 2.7 - w.me.z); }; }
      else { const s = trial.sim; let at = 0; window.drive = () => { const c = s.sea.near(s.me, s.t).find((c) => c.key === '1 0 0'); if (!c) return; const m = s.me.mouth; while (at < 13 && Math.hypot(c.nodes[at].x - m.x, c.nodes[at].z - m.z) < 22 * s.sea.S) at++; window.up = Math.sign(c.nodes[at].y - s.me.y); look(c.nodes[at].x - s.me.x, c.nodes[at].z - s.me.z); }; }
    }, what);
    if (what === 'blind') { await play(130); await shot('1'); await play(90); await shot('2'); await p.evaluate(() => { const w = window.trials.trial.sim; Object.assign(w.hunter, { x: w.me.x + 17, z: w.me.z - 9 }); w.onTell('ask'); }); await play(16); await shot('ask'); await p.tap('#unsure'); await play(14); await shot('told'); }
    else { await play(170); await shot('1'); await play(90); await shot('2'); }
    await p.evaluate(() => { const s = window.trials.trial.sim; if ('time' in s) s.time = 181; else s.t = 181; }); await play(2); await p.waitForSelector('body.over'); await shot('end');
  }));
  console.log(bad.length ? bad.slice(0, 12).join('\n') : 'no errors'); await b.close(); srv.close(); process.exit(bad.length ? 1 : 0);
})();
