// Plays Aegirocassis like a person who only knows what the screen says: late, aiming badly, and learning each trick from its hint.
// Usage: node tools/aegirocassis.cjs clumsy|plain|phone [stage to start from] [seconds of real time] [lives=3]
// `plain` only follows the arrows and never uses the net or a surge. `phone` turns the view slowly and has one thumb for all buttons.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
(async () => {
  const args = process.argv.slice(2), how = args.find((x) => /^(clumsy|plain|phone)$/.test(x)) ?? 'clumsy', from = Number(args.find((x) => /^\d$/.test(x)) ?? 0), max = Number(args.find((x) => /^\d\d+$/.test(x)) ?? 90) * 1000, lives = Number(args.find((x) => /^lives=/.test(x))?.slice(6) ?? 1), root = path.join(__dirname, '..', 'dist'), types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
  const srv = http.createServer((q, r) => fs.readFile(path.join(root, path.normalize(q.url.split('?')[0]).replace(/^\/$/, '/index.html')), (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': types[path.extname(q.url.split('?')[0]) || '.html'] || 'application/octet-stream' }); r.end(d); })); await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const b = await chromium.launch({ args: ['--enable-unsafe-webgpu', '--use-angle=swiftshader', '--use-webgpu-adapter=swiftshader'] });
  try {
    for (let n = 0; n < lives; n++) {
      const page = await b.newPage({ viewport: { width: 500, height: 300 }, hasTouch: how === 'phone' }); page.on('pageerror', (e) => /dropped|^\s*$/.test(e.message) || console.log('pageerror', e.stack));
      await page.goto(`http://127.0.0.1:${srv.address().port}/?mode=${process.env.MODE || 'medium'}&manual&quality=low&period=fezouata`); await page.waitForSelector('body.ready, body.failed', { timeout: 120000 });
      await page.evaluate(([from, how]) => {
        const P = primordial; P.choose('aegirocassis'); const l = P.play.life; l.stage = from; l.length = l.now.length; P.play.begin(true); document.body.classList.add('playing'); P.controls.enabled = true;
        const w = window.W = { how, T: 0, down: new Set(), log: [], seen: {}, stage: from, quest: 0, since: 0, eaten: l.eaten, grew: 0, gaps: [], sizes: [], bites: 0, hunts: 0, low: 0, tip: '', read: 0, turn: 0, off: 0, goal: null, late: [], press: 0, dash: 0 };
        w.keys = (want) => { for (const k of w.down) if (!want.includes(k)) { dispatchEvent(new KeyboardEvent('keyup', { code: k })); w.down.delete(k); } for (const k of want) if (!w.down.has(k)) { dispatchEvent(new KeyboardEvent('keydown', { code: k })); w.down.add(k); } };
      }, [from, how]);
      const start = Date.now(); let out;
      do {
        out = await page.evaluate(() => {
          const P = primordial, w = W, DT = 1 / 30, C = P.community, until = Date.now() + 1500, note = (x) => w.log.push(`${w.T.toFixed(0)}s ${x}`), rnd = (a) => (Math.random() * 2 - 1) * a;
          while (Date.now() < until) {
            const g = P.play, l = g.life, f = g.feeder, p = P.animal.position, S = C.clouds.S, card = document.body.classList.contains('card') ? document.getElementById('cardtitle').textContent : '';
            if (!l.alive) { w.keys([]); if (card) { note(`DIED: ${card} (fuel ${f.fuel.toFixed(2)}, size ${l.stage}, food ${l.food})`); document.getElementById('again').click(); w.since = w.T; } P.step(DT, 1); w.T += DT; continue; }
            if (card && g.quest === 2) return { done: true, T: Math.round(w.T), deaths: l.deaths, sizes: w.sizes, gaps: w.gaps, bites: w.bites, hunts: w.hunts, hungry: Math.round(w.low), swarms: g.caught, log: w.log.splice(0) };
            // What it has read on the screen, 1.5 s after it appears.
            const tip = document.getElementById('tip')?.textContent ?? ''; if (tip !== w.tip) { w.tip = tip; w.read = 1.5; } w.read -= DT; const says = w.read < 0 ? w.tip : '';
            for (const e of document.querySelectorAll('#tip, #toast')) { const s = e.textContent; if (s && !w.seen[s.slice(0, 40)] && !/^\d|Feed at the bloom/.test(s)) { w.seen[s.slice(0, 40)] = 1; note(`  "${s.slice(0, 150)}"`); } }
            // Where it means to go, looked at again every so often, and noticed late.
            if ((w.turn -= DT) <= 0) {
              w.turn = 0.7; w.off = rnd(0.4); const s = g.swarm, far = s.here ? Math.hypot(s.x - p.x, s.y - p.y, s.z - p.z) : 1e9, sees = (q) => q && g.onScreen(P.camera.position.clone().set(q.x, q.y, q.z)) && Math.hypot(q.x - p.x, q.z - p.z) < 420 * S, food = g.forage(); w.hunting = w.how !== 'plain' && s.here && far < 380 * S && sees(s) && /swarm/i.test(w.told ?? '') && f.fuel > 0.15;
              if (/swarm/i.test(says)) w.told = says; w.goal = w.hunting ? { x: s.x, y: s.y, z: s.z, s: 1 } : g.aim && f.fuel > 0.25 ? { x: p.x + Math.sin(g.aim.way) * 999, z: p.z + Math.cos(g.aim.way) * 999, y: /higher/.test(g.aim.label) ? p.y + 99 * S : /lower/.test(g.aim.label) ? p.y - 99 * S : p.y, a: 1 } : food;
            }
            const want = [], thumb = w.how === 'phone', q = w.goal, foe = document.getElementById('threat')?.classList.contains('show') || P.play.hunters.some((h) => h.mind.mood !== 'roam' && !h.after);
            if (foe && !w.foe) { w.hunts++; note(`hunted, size ${l.stage}`); } w.foe = foe;
            if (q) { const way = Math.atan2(q.x - p.x, q.z - p.z) + w.off, d = Math.atan2(Math.sin(way + Math.PI - P.controls.yaw), Math.cos(way + Math.PI - P.controls.yaw)), most = (thumb ? 1.3 : 3) * DT; P.controls.yaw += Math.max(-most, Math.min(most, d)); want.push('KeyW'); const up = q.y - p.y; if (Math.abs(up) > 22 * S) want.push(up > 0 ? 'Space' : 'KeyE'); }
            // Even the plainest player does what a clogged net asks for.
            if (w.how === 'plain') { if (w.press > 0) { w.press -= DT; if (w.press > 0.25) want.push('KeyF'); } else if (/clogged/.test(says) && f.open || !f.open && f.shaking <= 0 && /open/.test(says)) w.press = 1; }
            if (w.how !== 'plain') {
              const near = w.hunting && Math.hypot(g.swarm.x - f.mouth.x, g.swarm.y - f.mouth.y, g.swarm.z - f.mouth.z) < 85 * S, shut = (w.hunting && !near) || (l.stage === 2 && !!g.aim && f.fuel > 0.3) || f.clog > 0.6 && /clogged/.test(says); w.late.push([shut, near || foe]); const [s0, d0] = w.late.length > 12 ? w.late.shift() : [false, false];
              if (w.press > 0) { w.press -= DT; if (w.press > 0.25) want.push('KeyF'); } else if (s0 === f.open && (!s0 ? f.shaking <= 0 : true)) w.press = 0.4;
              if (d0) { if (thumb) for (const k of ['Space', 'KeyE']) { const i = want.indexOf(k); if (i >= 0) want.splice(i, 1); } want.push('ShiftLeft'); }
              if (l.stage === 1 && /circles/.test(says) && f.rate > 0.2 && !foe) { P.controls.yaw += 0.9 * DT * 2; }
            }
            const wound = l.wound; w.keys(want); P.step(DT, 1); w.T += DT; if (f.fuel < 0.2) w.low += DT; if (l.wound > wound) { w.bites++; note('bitten'); }
            if (l.eaten !== w.eaten) { const gap = w.T - w.since; if (gap > 18) { w.gaps.push(`${gap.toFixed(0)}s@${w.stage}`); note(`${gap.toFixed(0)} s without a mouthful: ${Object.entries(w.did ?? {}).map(([k, v]) => `${k} ${v.toFixed(0)}`).join(', ')} (fuel ${f.fuel.toFixed(2)}, y ${p.y.toFixed(0)}, storm ${C.storm.phase}, aim ${g.aim?.label}, net ${f.open}, after swarm ${!!w.hunting}, food ${q ? Math.round(Math.hypot(q.x - p.x, q.z - p.z)) + ' off, ' + Math.round(q.y - p.y) + ' up' : 'none'})`); } w.since = w.T; w.eaten = l.eaten; w.did = {}; } { const k = w.hunting ? 'swarm' : q?.a ? 'bloom' : f.open ? 'food' : 'food, net shut'; (w.did ??= {})[k] = (w.did[k] ?? 0) + DT; }
            if (l.stage !== w.stage) { w.sizes.push(Math.round(w.T - w.grew)); w.grew = w.T; w.stage = l.stage; note(`now ${l.now.name}`); } if (g.quest !== w.quest) { w.quest = g.quest; w.since = w.T; note(`last chapter ${g.quest}`); if (g.quest === 2) w.sizes.push(Math.round(w.T - w.grew)); }
          }
          const g = P.play, l = g.life; return { T: Math.round(w.T), stage: l.stage, food: l.food, quest: g.quest, aim: g.aim?.label, fuel: +g.feeder.fuel.toFixed(2), deaths: l.deaths, sizes: w.sizes, gaps: w.gaps, bites: w.bites, hunts: w.hunts, hungry: Math.round(w.low), swarms: g.caught, log: w.log.splice(0) };
        }); out.log.forEach((x) => console.log(' ', x)); delete out.log;
      } while (!out.done && Date.now() - start < max);
      console.log(how, JSON.stringify(out)); await page.close();
    }
  } finally { await b.close(); srv.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
