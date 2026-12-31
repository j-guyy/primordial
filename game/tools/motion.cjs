// Measures how smoothly every animal that nobody plays moves and turns, as it is drawn. Usage: node tools/motion.cjs <period> <animal> [stage] [seconds] [still|walk] [json file] [last]
// Per kind and minute: `snap` its turning changes in one frame; `twitch` it turns left and right in quick succession; `lurch` its speed changes in one frame; `beat` its limbs or tail skip;
// `pose` it leans, bends or strikes in one frame; `pop` it comes, goes or jumps inside the picture. As a share of its time: `slide` it glides sideways or tail first; `pivot` it turns fast on the spot.
// `last` plays the last chapter of a grown animal: whoever plays goes where the arrow points, and presses on in a duel.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
(async () => {
  const [period = 'cambrian', id = 'olenoides', stage = '1', seconds = '90', how = 'walk', file = '', last = ''] = process.argv.slice(2), root = path.join(__dirname, '..', process.env.DIST ?? 'dist'), types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
  const srv = http.createServer((q, r) => fs.readFile(path.join(root, path.normalize(q.url.split('?')[0]).replace(/^\/$/, '/index.html')), (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': types[path.extname(q.url.split('?')[0]) || '.html'] || 'application/octet-stream' }); r.end(d); })); await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const b = await chromium.launch({ args: ['--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-vulkan=swiftshader', '--use-angle=swiftshader', '--use-webgpu-adapter=swiftshader', '--disable-vulkan-surface'] });
  try {
    const page = await b.newPage({ viewport: { width: 300, height: 200 } }); page.on('pageerror', (e) => console.log('pageerror', e.stack)); await page.goto(`http://127.0.0.1:${srv.address().port}/?manual&quality=low&period=${period}`); await page.waitForSelector('body.ready, body.failed', { timeout: 120000 });
    await page.evaluate(([id, stage, how, last]) => {
      const P = window.primordial; P.choose(id); const l = P.play.life; l.stage = Math.min(stage, 9); while (!l.now && l.stage > 0) l.stage--; l.length = l.now.length; if (last) l.eaten = 20; P.play.begin(true); document.body.classList.add('playing'); P.controls.enabled = true;
      if (how !== 'still') dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW' })); window.how = how; window.last = last;
      const DT = 1 / 60, S = window.S = { T: 0, kinds: {} }, tracks = new Map(), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)); let order = 0;
      const label = (by, h) => { let best = null, d = h.length * 0.6 + 0.05; for (const a of P.community.all()) { const q = a.fish ?? a.loner ?? a, k = Math.hypot(q.x - h.x, q.z - h.z) + Math.abs((q.y ?? h.y) - h.y) * 0.3; if (k < d && Math.abs((a.length ?? h.length) - h.length) < h.length * 0.5 + 0.1) { d = k; best = a.id; } } const o = P.play.hunters?.find?.((x) => x.flock === by); return o?.id ?? best ?? `${by.constructor.name}~${h.length.toFixed(0)}`; };
      P.watch.see = (by, i, h) => {
        let of = tracks.get(by); if (!of) tracks.set(by, (of = { n: order++, list: [] })); const t = (of.list[i] ??= {});
        if (t.frame === S.T && h.length) return; const me = P.play.player.position; t.frame = S.T;
        const was = t.h; t.h = h; if (!(h.length > 0)) { if (was?.length > 0 && t.kind && Math.hypot(was.x - me.x, was.z - me.z) < 60 * P.play.view.scale && P.play.onScreen(was)) t.k.pop++; t.v = t.w = t.p = undefined; return; }
        if (Math.hypot(h.x - me.x, h.y - me.y, h.z - me.z) < 0.02 * h.length) { t.h = undefined; t.v = undefined; return; } // the player itself
        if (!t.kind || t.length !== Math.round(h.length * 4)) { t.length = Math.round(h.length * 4); t.kind = label(by, h); t.k = S.kinds[t.kind] ??= { time: 0, L: h.length, snap: 0, twitch: 0, lurch: 0, beat: 0, pose: 0, pop: 0, slide: 0, pivot: 0, worst: [] }; }
        if (!was || !(was.length > 0)) return; const k = t.k, L = h.length; k.time += DT;
        const v = [(h.x - was.x) / DT / L, (h.y - was.y) / DT / L, (h.z - was.z) / DT / L], speed = Math.hypot(...v), step = speed * DT;
        if (step > 1.2 && step * L > 1) { if (P.play.onScreen(h) || P.play.onScreen(was)) k.pop++; t.v = t.w = t.p = undefined; return; }
        const c = Math.abs(Math.cos(h.pitch)), w = (wrap(h.yaw - was.yaw) / DT) * c, p = (h.phase - was.phase) / DT, note = (what, by) => { k[what]++; if (k.worst.length < 400) k.worst.push([what, +S.T.toFixed(2), of.n + '/' + i, +by.toFixed(2)]); };
        if (t.w !== undefined) { const j = Math.abs(w - t.w); if (j > 1.2) note('snap', j); if (Math.abs(w) > 0.25) { const s = Math.sign(w); if (t.side && s !== t.side && S.T - t.at < 0.35) note('twitch', w); t.side = s; t.at = S.T; } }
        if (t.v) { const j = Math.hypot(v[0] - t.v[0], v[1] - t.v[1], v[2] - t.v[2]); t.top = Math.max(speed, (t.top ?? 0) * 0.995); if (j > 0.5 && j > t.top * 0.22) note('lurch', j); }
        if (t.p !== undefined && Math.abs(p - t.p) > 4 && Number.isFinite(p)) note('beat', p - t.p);
        const q = Math.max(Math.abs(h.act - was.act), Math.abs(h.effort - was.effort), Math.abs(h.bend - was.bend), Math.abs(h.pitch - was.pitch) * 1.5, Math.abs(wrap(h.roll - was.roll))); if (q > 0.12) note('pose', q);
        const flat = Math.hypot(v[0], v[2]); if (flat > 0.3 && v[0] * Math.sin(h.yaw) + v[2] * Math.cos(h.yaw) < flat * 0.5 && c > 0.5) k.slide += DT; if (Math.abs(w) > 1.5 && speed < 0.25) k.pivot += DT;
        t.v = v; t.w = w; t.p = p;
      };
      window.run = (n) => { for (let i = 0; i < n; i++) { const play = P.play, l = play.life; S.T += DT; const G = last && play.epilogue?.game, m = G && (G.mood === 'spent' ? G.raider : G.mark), q = G && play.me(); if (m) P.controls.yaw = Math.atan2(m.x - q.x, m.z - q.z) + Math.PI; if (last && document.body.classList.contains('card')) document.getElementById('again')?.click(); if (!m && how === 'walk') P.controls.yaw += DT * 0.7 * Math.sin(S.T * 0.23); if (!l.alive) { l.restart(); l.grace = 1; document.body.classList.remove('card'); } l.wound = 0; l.energy = 1; if (play.breath) play.breath.level = 1; l.food = 0; P.step(DT, 1); } return S.T; };
    }, [id, +stage, how, last]);
    const start = Date.now(); let T = 0; while (T < +seconds && Date.now() - start < 400000) T = await page.evaluate(() => window.run(120));
    const S = await page.evaluate(() => window.S); if (file) fs.writeFileSync(file, JSON.stringify(S));
    console.log(`${period} ${id} stage ${stage} ${how}, ${T.toFixed(0)} s`); const cols = ['snap', 'twitch', 'lurch', 'beat', 'pose', 'pop'];
    for (const [n, k] of Object.entries(S.kinds).filter(([, k]) => k.time > 1).sort((a, b) => cols.reduce((s, c) => s + b[1][c] - a[1][c] * (b[1].time / a[1].time), 0))) console.log(`${n.padEnd(20)} ${(k.time / 60).toFixed(1).padStart(6)} min  ` + cols.map((c) => `${c} ${(k[c] / (k.time / 60)).toFixed(1)}`.padEnd(13)).join('') + `slide ${Math.round((k.slide / k.time) * 100)}%  pivot ${Math.round((k.pivot / k.time) * 100)}%`);
  } finally { await b.close(); srv.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
