// Usage: node tools/limbs.cjs [megalograptus|isotelus|olenoides] [quick] : does any limb of it come up through its back, at any size and in any movement? Heights are in shares of its length.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const quick = process.argv.includes('quick'), sizes = quick ? [0, 2] : null, looks = quick ? 6 : 24, id = process.argv.slice(2).find((a) => a !== 'low' && a !== 'quick') ?? 'megalograptus', period = id === 'olenoides' ? 'cambrian' : 'ordovician';
(async () => {
  const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' }, dist = path.join(__dirname, '..', 'dist');
  const srv = http.createServer((q, r) => { const f = path.join(dist, path.normalize(q.url.split('?')[0]).replace(/^\/$/, '/index.html')); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': types[path.extname(f)] || 'text/plain' }); r.end(d); }); }); await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const b = await chromium.launch(), page = await b.newPage({ viewport: { width: 480, height: 270 } }), errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`http://127.0.0.1:${srv.address().port}/?straight&quality=low&period=${period}&manual`); await page.waitForSelector('body.ready', { timeout: 60000 }); await page.click('#start');
  const r = await page.evaluate(([id, sizes, looks]) => {
    const P = window.primordial; P.choose(id); const G = P.play, L = G.life, p = G.player, out = [], held = {}; if (G.sea.community.storm) G.sea.community.storm.wait = 1e9; const long = p.anatomy.half * 2;
    const press = (keys) => { for (const k of ['KeyW', 'KeyA', 'KeyD', 'KeyE', 'KeyF', 'ShiftLeft', 'Space']) { const on = keys.includes(k); if (!!held[k] !== on) { dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code: k })); held[k] = on; } } };
    const mul = (a, b) => { const o = new Array(16).fill(0); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) for (let k = 0; k < 4; k++) o[j * 4 + i] += a[k * 4 + i] * b[j * 4 + k]; return o; }, put = (m, v) => [0, 1, 2].map((r) => m[r] * v[0] + m[4 + r] * v[1] + m[8 + r] * v[2] + m[12 + r]), CELL = 0.07, key = (x, z) => Math.round(x / CELL) * 4096 + Math.round(z / CELL);
    /** How far limbs stand above the back, in units of the model, which are read off it. */
    const look = () => {
      p.group.updateMatrixWorld(true); const inv = p.body.matrixWorld.clone().invert().elements, top = new Map(), worst = { leg: -9, paddle: -9, arm: -9 };
      for (const q of p.plates) { const mesh = q.mesh.children[0], g = mesh.geometry, a = g.attributes.position.array, idx = g.index?.array ?? Uint32Array.from({ length: a.length / 3 }, (_, n) => n), m = mul(inv, mesh.matrixWorld.elements), V = []; for (let i = 0; i < a.length; i += 3) V.push(put(m, [a[i], a[i + 1], a[i + 2]])); for (let i = 0; i < idx.length; i += 3) { const [A, B, C] = [V[idx[i]], V[idx[i + 1]], V[idx[i + 2]]]; for (const [u, v] of [[0, 0], [1, 0], [0, 1], [0.33, 0.33], [0.5, 0.5], [0.5, 0], [0, 0.5]]) { const at = [0, 1, 2].map((c) => A[c] * (1 - u - v) + B[c] * u + C[c] * v), k = key(at[0], at[2]); if (at[1] > (top.get(k) ?? -9)) top.set(k, at[1]); } } }
      const test = (what, m, a) => { for (let i = 0; i < a.length; i += 3) { const v = put(m, [a[i], a[i + 1], a[i + 2]]), k = key(v[0], v[2]), t = top.get(k); if (t !== undefined && [1, -1, 4096, -4096].every((d) => top.has(k + d)) && v[1] - t > worst[what]) worst[what] = v[1] - t; } };
      for (const q of p.podomeres) if (q.visible) for (let n = 0; n < q.count; n++) test('leg', mul(inv, mul(q.matrixWorld.elements, [...q.instanceMatrix.array.slice(n * 16, n * 16 + 16)])), q.geometry.attributes.position.array);
      const each = (what, o) => o.traverse((c) => { if (c.isMesh) test(what, mul(inv, c.matrixWorld.elements), c.geometry.attributes.position.array); }); for (const o of p.oars ?? []) each('paddle', o.root); for (const a of p.arms ?? []) each('arm', a.joints[2]); return worst;
    };
    const MOVES = { still: [], walk: ['KeyW'], hurry: ['KeyW', 'ShiftLeft'], turn: ['KeyW', 'KeyA'], swim: ['KeyW', 'Space'], rake: ['KeyE'], seize: ['KeyF'], eat: 'eat' };
    for (const stage of sizes ?? L.stages.keys()) for (const [name, keys] of Object.entries(MOVES)) {
      L.stage = stage; L.length = L.now.length; L.soft = 0; L.grace = 1e9; L.energy = 1; G.begin(true); L.grace = 1e9; const row = { cm: L.length, name, leg: -9, paddle: -9, arm: -9 };
      for (let i = 0; i < looks; i++) { L.energy = 1; if (keys === 'eat') p.hold = p.feeding = 1; press(keys === 'eat' ? [] : name === 'seize' && i % 4 > 1 ? [] : keys); P.step(1 / 60, i ? 7 : 40); if (keys === 'eat') { p.hold = p.feeding = 1; p.pose2?.(0.3); } const w = look(); for (const k of ['leg', 'paddle', 'arm']) row[k] = Math.max(row[k], w[k]); } press([]); out.push(row);
    } return { rows: out, long };
  }, [id, sizes, looks]);
  let bad = 0; for (const x of r.rows) { const s = ['leg', 'paddle', 'arm'].map((k) => (x[k] > -9 ? `${k} ${(x[k] / r.long).toFixed(4)}` : `no ${k}`)).join('  '), ok = Math.max(x.leg, x.paddle) / r.long < 0.004; if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', `${x.cm} cm, ${x.name}: ${s}`); }
  console.log(errors.length ? 'FAIL' : 'ok  ', 'no errors', errors.join('; ')); await b.close(); srv.close(); if (bad || errors.length) process.exit(1);
})().catch((e) => { console.error(e); process.exit(1); });
