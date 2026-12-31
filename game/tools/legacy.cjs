// Plays the last chapter of a grown animal by itself, to check that it can be finished, how long it takes and that it shows up right.
// Usage: node tools/legacy.cjs [outdir] [animal...] [phone] [high] [calm] [idle] [quick] [short] [trail] [talk] [clumsy]
// `idle` lets the player stand still once the chapter has begun, to check that nothing can go wrong for good.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const LEVELS = { cambrian: ['olenoides', 'pikaia', 'anomalocaris'], ordovician: ['isotelus', 'treptoceras', 'megalograptus'], orsten: ['agnostus', 'rehbachiella', 'henningsmoenicaris'], chengjiang: ['haikouichthys', 'amplectobelua'] };
(async () => {
  const [out = '/tmp/legacy', ...rest] = process.argv.slice(2), has = (w) => rest.includes(w), all = Object.values(LEVELS).flat(), only = rest.filter((x) => all.includes(x)), root = path.join(__dirname, '..', 'dist'), types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' }; fs.mkdirSync(out, { recursive: true });
  const srv = http.createServer((q, r) => fs.readFile(path.join(root, path.normalize(q.url.split('?')[0]).replace(/^\/$/, '/index.html')), (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': types[path.extname(q.url.split('?')[0]) || '.html'] || 'application/octet-stream' }); r.end(d); })); await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const b = await chromium.launch({ args: ['--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-vulkan=swiftshader', '--use-angle=swiftshader', '--use-webgpu-adapter=swiftshader', '--disable-vulkan-surface'] }), is = (what, ok) => { console.log(ok ? 'ok  ' : 'FAIL', what); if (!ok) process.exitCode = 1; };
  try {
    for (const [period, ids] of Object.entries(LEVELS)) for (const id of ids) {
      if (only.length && !only.includes(id)) continue; const errors = [], page = await b.newPage(has('phone') ? { viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true } : { viewport: { width: 960, height: 540 } }); page.on('pageerror', (e) => errors.push(e.stack)); page.on('console', (m) => { if (m.type() === 'error' && !/favicon|404/.test(m.text())) errors.push(m.text().slice(0, 500)); });
      await page.goto(`http://127.0.0.1:${srv.address().port}/?straight&manual&quality=${has('high') ? 'high' : 'low'}&period=${period}`); await page.waitForSelector('body.ready, body.failed', { timeout: 120000 }); if (has('calm')) await page.evaluate(() => document.getElementById('calm').click());
      await page.evaluate((id) => {
        const P = window.primordial; P.choose(id); const l = P.play.life; l.stage = l.stages.length - 1; l.length = l.now.length; l.eaten = 20; P.play.begin(true); document.body.classList.add('playing'); P.controls.enabled = true; Object.assign(window, { T: 0, began: 0, down: new Set(), said: [], marks: new Set(), arrows: 0, seen: 0 });
        window.stuck = 0; window.turn = 0; window.side = 1; window.old = { x: 0, z: 0 }; window.keys = (want) => { for (const k of [...down]) if (!want.includes(k)) { dispatchEvent(new KeyboardEvent('keyup', { code: k })); down.delete(k); } for (const k of want) if (!down.has(k)) { dispatchEvent(new KeyboardEvent('keydown', { code: k })); down.add(k); } };
      }, id);
      const shots = new Set(), start = Date.now(); let s;
      do {
        s = await page.evaluate(([id, idle, clumsy]) => {
          const P = window.primordial, DT = 1 / 30, hang = id === 'treptoceras';
          for (let n = 0; n < 90; n++) {
            const play = P.play, l = play.life, E = play.epilogue, me = play.me(); if (!l.alive) { if (document.body.classList.contains('card')) document.getElementById('again').click(); keys([]); P.step(DT, 1); T += DT; continue; } if (l.legacy && document.body.classList.contains('card')) break; if (document.body.classList.contains('card')) document.getElementById('again').click();
            const want = [], go = (x, z) => { P.controls.yaw = Math.atan2(x - me.x, z - me.z) + Math.PI + (turn > 0 ? side * 1.2 : 0); want.push('KeyW'); }, level = (y, give) => { if (me.y < y - give) want.push('Space'); else if (me.y > y + give) want.push('KeyE'); };
            if (E && !l.legacy) {
              began ||= T; const G = E.game, r = G.raider, m = G.mark, floor = P.terrain.height(me.x, me.z); if (m) marks.add(m.label); if (document.getElementById('scent').classList.contains('show')) arrows += DT; if (r && !r.gone) seen += DT;
              if (!idle) {
                if ('moults' in G) { // moults: reacts after a while, a clumsy player later, and one that presses the key without looking
                  const late = clumsy ? 0.7 : 0.2, Q = window.late ??= []; Q.push({ at: T, now: G.now, go: ['none', 'comes', 'picks', 'leaves'].includes(G.mood) }); while (Q.length > 1 && Q[1].at <= T - late) Q.shift(); const s = Q[0], k = G.kin[0], c = G.rings[0]; window.storms = (window.storms ?? 0) + (P.community.storm.phase !== 'calm' && r && !r.gone ? DT : 0);
                  if (G.phase === 'shed') { if (clumsy ? Math.abs(G.closing - 0.72 - 0.3 * Math.sin(T * 7.3)) < 0.03 : s.now) want.push('KeyE'); } else if (G.phase === 'slip') { if (s.go) { const a = Math.atan2(me.x - k.x, me.z - k.z) + (clumsy ? Math.sin(T) * 0.7 : 0); go(me.x + Math.sin(a) * 50, me.z + Math.cos(a) * 50); } }
                  else if (P.community.storm.phase === 'warning' || P.community.storm.phase === 'surge') level(floor + 75, 3); else if (c) { if (Math.hypot(c.x - me.x, c.z - me.z) > c.r * (clumsy ? 0.75 : 0.5)) go(c.x + (clumsy ? Math.sin(T * 0.7) * c.r * 0.5 : 0), c.z); level(floor + 24, 4); }
                } else if (G.hint === 'lay') want.push('KeyE');
                else if (G.mood && 'hits' in G) { if (G.mood === 'waits') go(G.ground.x, G.ground.z); else if (G.mood === 'spent') { go(r.x, r.z); level(r.y, me.length * 0.1); } else if (G.mood === 'rears' || G.mood === 'charges') go(me.x + Math.cos(r.yaw) * 50, me.z - Math.sin(r.yaw) * 50); }
                else if (m) { const d = Math.hypot(m.x - me.x, m.z - me.z); if (d > me.length * 0.35) go(m.x, m.z); if (m.label === 'Hunter') level(r.y, me.length * 0.3); else if (hang && m.label === 'Quiet spot' && d < me.length * 1.2) want.push('KeyE'); else if (G.joined) level(P.terrain.height(m.x, m.z) + G.high, me.length * 0.5); }
              }
            }
            // Held up by a sponge, a player would walk round it.
            turn -= DT; stuck = want.includes('KeyW') && Math.hypot(me.x - old.x, me.z - old.z) < l.length * 0.1 * DT ? stuck + DT : 0; old = { x: me.x, z: me.z }; if (stuck > 0.5) { stuck = 0; turn = 1.6; side = -side; }
            keys(want); P.step(DT, 1); T += DT; const now = E && `${E.game.mood}/${E.game.hits ?? E.game.nests?.length ?? E.game.joined?.length ?? E.game.phase + E.game.moults}`; if (now && now !== window.lastly) { window.lastly = now; (window.trail ??= []).push(`${T.toFixed(0)} ${now} d${E.game.raider ? Math.hypot(E.game.raider.x - me.x, E.game.raider.z - me.z).toFixed(0) : ''}`); } const tip = document.getElementById('tip').textContent; if (E && tip && said[said.length - 1] !== tip) said.push(tip); if (window.halt) { window.halt = false; break; }
          }
          const l = P.play.life, G = P.play.epilogue?.game; return { T, began, legacy: l.legacy, task: l.task, goal: l.goal, mood: G?.mood, phase: G?.phase, nests: G?.nests?.length, joined: G?.joined?.length, deaths: l.deaths, card: document.body.classList.contains('card') && document.getElementById('cardtitle').textContent, alarm: G?.alarm ?? 0, raider: !!G?.raider && !G.raider.gone && Math.hypot(G.raider.x - P.play.me().x, G.raider.z - P.play.me().z) < l.length * 6, said: said.length, me: P.play.me(), kin: G?.kin[0], r: G?.raider };
        }, [id, has('idle'), has('clumsy')]);
        const name = s.card ? 'card' : s.raider && s.phase !== 'slip' ? 'raider' : s.nests ? 'nest' : s.phase === 'lead' || s.phase === 'shed' || s.phase === 'slip' ? s.phase + (s.phase === 'slip' ? '-' + s.mood : '') : s.began ? 'start' : ''; if (name && !has('quick') && !shots.has(name)) { shots.add(name); await page.evaluate(async () => { const P = window.primordial; for (let i = 0; i < 3; i++) { P.render(); await new Promise((r) => setTimeout(r, 60)); } }); await page.screenshot({ path: path.join(out, `${id}-${name}${has('phone') ? '-phone' : ''}.png`), timeout: 90000 }); }
      } while (!(s.legacy && s.card) && s.T < (has('idle') ? 90 : has('short') ? 130 : 420) && Date.now() - start < 400000);
      const more = await page.evaluate(() => ({ said, both: window.storms, trail: window.trail, marks: [...marks], arrows, seen, saved: JSON.parse(localStorage.getItem('primordial.life') ?? '{}').lives }));
      if (has('idle')) is(`${id}: standing still neither finishes nor spoils it (${s.task}, ${s.deaths} deaths)`, !s.legacy && s.began > 0); else is(`${id}: finished in ${(s.T - s.began).toFixed(0)} s with ${s.deaths} deaths, arrow ${more.arrows.toFixed(0)} s, other one about ${more.seen.toFixed(0)} s; ends with "${s.card}"`, !!s.legacy && !!s.card); if (!s.legacy && !has('idle')) console.log(JSON.stringify(s));
      if (s.legacy) is(`${id}: it is saved`, more.saved?.[id]?.legacy === 1); is(`${id}: no errors ${errors.slice(0, 3).join('; ')}`, !errors.length); if (more.both !== undefined) is(`${id}: hunter and surge never together (${more.both.toFixed(1)} s)`, more.both === 0); if (has('trail')) console.log(more.trail.join(', ')); if (has('talk')) console.log(more.marks.join(', '), '\n  ' + more.said.join('\n  ')); await page.close();
    }
  } finally { await b.close(); srv.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
