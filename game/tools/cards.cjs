// Draws the small pictures of the animals in the Fossil Record, into public/animals. Run it when an animal is added or changes its look.
// Usage: node tools/cards.cjs [cambrian|chengjiang|orsten|fezouata|ordovician|herefordshire|qujing|bertie|rhynie|gogo|cleveland|greenland|beargulch|joggins|garnett|texas|madagascar|nuweveld|karoo|nilpena|zapla ...] [ids=waptia,opabinia]
const { chromium } = require('playwright'), { spawn } = require('child_process'), fs = require('fs'), path = require('path');
(async () => {
  const args = process.argv.slice(2), ids = args.find((a) => a.startsWith('ids=')), named = args.filter((a) => a !== ids), periods = named.length ? named : ['cambrian', 'chengjiang', 'orsten', 'fezouata', 'iowa', 'ordovician', 'herefordshire', 'qujing', 'bertie', 'rhynie', 'gogo', 'cleveland', 'greenland'];
  const port = 5300 + (process.pid % 500), root = path.join(__dirname, '..'), out = path.join(root, 'public/animals'); fs.mkdirSync(out, { recursive: true });
  const vite = spawn(process.execPath, [path.join(root, 'node_modules/vite/bin/vite.js'), '--port', String(port), '--strictPort', '--host', '127.0.0.1'], { cwd: root });
  await new Promise((done, fail) => { vite.stdout.on('data', (d) => /ready|Local/.test(String(d)) && done()); vite.on('exit', () => fail(new Error('vite stopped'))); });
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  try {
    await Promise.all(periods.map(async (period) => {
      const page = await b.newPage(); page.on('pageerror', (e) => console.log('pageerror', e.message));
      await page.goto(`http://127.0.0.1:${port}/tools/models.html?period=${period}&cut&w=640&h=460${ids ? `&${ids}` : ''}`); await page.waitForFunction(() => /^(ready|failed)/.test(document.title), null, { timeout: 280000 });
      if ((await page.title()).startsWith('failed')) throw new Error(await page.title());
      const reef = period === 'herefordshire' ? new Set((await import('../src/data/herefordshire-reef.ts')).REEF_ANIMALS.map((c) => c.id)) : period === 'beargulch' && new Set((await import('../src/data/bear-gulch.ts')).GULCH_ANIMALS.map((c) => c.id)) || period === 'joggins' && new Set((await import('../src/data/joggins.ts')).FOREST_ANIMALS.map((c) => c.id)) || period === 'texas' && new Set((await import('../src/data/texas.ts')).POOL_ANIMALS.map((c) => c.id)) || period === 'cleveland' && new Set((await import('../src/data/cleveland.ts')).SHALE_ANIMALS.map((c) => c.id)) || period === 'madagascar' && new Set((await import('../src/data/madagascar.ts')).RIFT_ANIMALS.map((c) => c.id)) || period === 'nuweveld' && new Set((await import('../src/data/nuweveld.ts')).NUWEVELD_ANIMALS.map((c) => c.id)) || period === 'karoo' && new Set((await import('../src/data/karoo.ts')).KAROO_ANIMALS.map((c) => c.id)); // their models hold more sizes and animals than the level
      for (const [name, url] of Object.entries(await page.evaluate(() => window.cards))) { const id = { pauline2: 'pauline', rhamphoverritor0: 'rhamphoverritor' }[name] ?? name; if (reef && !reef.has(id)) continue; fs.writeFileSync(path.join(out, `${id}.webp`), Buffer.from(url.split(',')[1], 'base64')); } console.log(period);
    }));
  } finally { await b.close(); vite.kill(); }
})().catch((e) => { console.error(e); process.exit(1); });
