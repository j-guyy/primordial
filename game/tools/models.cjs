// Contact sheets of the animals, to check their design and movement. Several sheets, split by "--", are drawn side by side.
// One run at a time: two share a Vite cache and spoil it.
// Usage: node tools/models.cjs <file.png> period=cambrian [ids=opabinia,waptia] [beat=1.2 side=1] [at=0.6] [zoom=0.6] [ahead=3, to look at the head] [w=420 h=300] [swim] [-- <file2.png> ...]
const { chromium } = require('playwright'), { spawn } = require('child_process'), path = require('path');
(async () => {
  const jobs = [[]]; for (const a of process.argv.slice(2)) if (a === '--') jobs.push([]); else jobs[jobs.length - 1].push(a);
  const port = 5300 + (process.pid % 500), root = path.join(__dirname, '..');
  const vite = spawn(process.execPath, [path.join(root, 'node_modules/vite/bin/vite.js'), '--port', String(port), '--strictPort', '--host', '127.0.0.1'], { cwd: root });
  await new Promise((done, fail) => { vite.stdout.on('data', (d) => /ready|Local/.test(String(d)) && done()); vite.on('exit', () => fail(new Error('vite stopped'))); });
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const draw = async ([file, ...rest]) => {
    const page = await b.newPage({ viewport: { width: 1280, height: 800 } }); page.on('pageerror', (e) => console.log('pageerror', e.message)); page.on('console', (m) => { if (m.type() === 'error') console.log(m.text().slice(0, 500)); });
    await page.goto(`http://127.0.0.1:${port}/tools/models.html?${rest.join('&')}`); await page.waitForFunction(() => /^(ready|failed)/.test(document.title), null, { timeout: 280000 });
    console.log(path.basename(file), await page.title()); await page.locator('canvas').screenshot({ path: file, timeout: 120000 }); await page.close();
  };
  try { await Promise.all([0, 1, 2].map(async () => { while (jobs.length) await draw(jobs.shift()); })); } finally { await b.close(); vite.kill(); }
})().catch((e) => { console.error(e); process.exit(1); });
