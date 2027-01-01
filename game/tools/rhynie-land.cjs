// Pictures of the ground and plants of Rhynie, without the game round them.
// Usage: node tools/rhynie-land.cjs <folder> [q=low|high] [w=960 h=560] [only=eye,above] [name:x,y,z>x,y,z ...]   (y is the height above the ground there)
const { chromium } = require('playwright'), { spawn } = require('child_process'), path = require('path'), fs = require('fs');
const VIEWS = { start: [[0, 5, 0], [60, 6, 10]], eye: [[-20, 6, 40], [-80, 22, 100]], above: [[-10, 40, 30], [40, 0, 110]], pool: [[70, 5, -40], [130, 1, -95]] };
(async () => {
  const [folder, ...rest] = process.argv.slice(2), only = rest.find((a) => a.startsWith('only='))?.slice(5).split(','), own = rest.filter((a) => /^\w+:/.test(a)), views = own.length ? {} : { ...VIEWS }; if (only) for (const k of Object.keys(views)) if (!only.includes(k)) delete views[k];
  for (const a of own) { const [name, v] = a.split(':'), [at, to, scale] = v.split('>'); views[name] = [at.split(',').map(Number), to.split(',').map(Number), scale && Number(scale)]; } fs.mkdirSync(folder, { recursive: true });
  const port = 5300 + (process.pid % 500), root = path.join(__dirname, '..'), vite = spawn(process.execPath, [path.join(root, 'node_modules/vite/bin/vite.js'), '--port', String(port), '--strictPort', '--host', '127.0.0.1'], { cwd: root }); await new Promise((done, fail) => { vite.stdout.on('data', (d) => /ready|Local/.test(String(d)) && done()); vite.on('exit', () => fail(new Error('vite stopped'))); });
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  try {
    const page = await b.newPage({ viewport: { width: 1600, height: 1000 } }), said = new Set(); page.on('pageerror', (e) => console.log('pageerror', e.message)); page.on('console', (m) => { const t = m.text().slice(0, 700); if (/error|warn/.test(m.type()) && !said.has(t.slice(0, 90)) && !/GPU stall/.test(t)) { said.add(t.slice(0, 90)); console.log(t); } });
    await page.goto(`http://127.0.0.1:${port}/tools/rhynie-land.html?${rest.filter((a) => !a.includes(':')).join('&')}`); await page.waitForFunction(() => /^(ready|failed)/.test(document.title), null, { timeout: 280000 }); console.log(await page.title());
    for (const [name, [at, to, scale]] of Object.entries(views)) { const t = Date.now(), n = await page.evaluate((v) => window.shot(v), { at, to, scale }); await page.locator('canvas').screenshot({ path: path.join(folder, `${name}.png`), timeout: 120000 }); console.log(name, JSON.stringify(n), `${Date.now() - t} ms`); }
  } finally { await b.close(); vite.kill(); }
})().catch((e) => { console.error(e); process.exit(1); });
