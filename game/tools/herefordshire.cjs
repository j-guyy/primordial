// Looks at the first piece of England's dark reef, or plays a whole life in it by itself. It serves `dist`, so build first.
// Usage: node tools/herefordshire.cjs look <folder> [stage] [high] [phone] [names...]     pictures of set moments
//        node tools/herefordshire.cjs play [careless|clumsy|hold] [stage] [seconds of real time]
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..', 'dist'), types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const KEYS = () => { window.down = new Set(); window.keys = (want) => { for (const k of down) if (!want.includes(k)) { dispatchEvent(new KeyboardEvent('keyup', { code: k })); down.delete(k); } for (const k of want) if (!down.has(k)) { dispatchEvent(new KeyboardEvent('keydown', { code: k })); down.add(k); } }; };
/** Moments to look at. Each sets the scene and may return where the camera goes. */
const MOMENTS = {
  start: 'P.step(DT, 30);',
  swim: "keys(['KeyW']); P.step(DT, 75);",
  food: "for (let i = 0; i < 200; i++) { const f = P.play.forage(), p = a.position; if (!f) break; const d = Math.hypot(f.x - p.x, f.z - p.z); P.controls.yaw = Math.atan2(f.x - p.x, f.z - p.z) + Math.PI; if (i > 50 && d < 12 + l.length * 2.6 && d > 8) break; keys(['KeyW', ...(p.y > f.y + 3 ? ['KeyE'] : [])]); P.step(DT, 1); }",
  still: "keys(['KeyW']); P.step(DT, 60); keys([]); P.step(DT, 110);",
  flash: "keys(['KeyW']); P.step(DT, 45); keys(['KeyF']); P.step(DT, 16); keys([]); P.step(DT, 22);",
  hunter: "l.grace=0; const h=P.community.hunter; a.place(10,275,2.2,8); P.controls.reset(2.2); h.place(48,a.position.y+6,244); h.timer=0; h.full=0; P.step(DT,2); keys(['KeyW']); P.step(DT,14); keys(['KeyD']); for(let i=0;i<150&&h.mood!=='aim';i++)P.step(DT,1);",
  near: "l.grace=0; const h=P.community.hunter; h.place(a.position.x+20,a.position.y+6,a.position.z-24); h.mood='come'; h.mine=true; h.glow=1; h.timer=9; Object.assign(h.aim,{x:a.position.x,y:a.position.y,z:a.position.z}); P.play.light=1; keys(['KeyW']); P.step(DT, 9); return [h, 26, 7, .9];",
  reef: "keys(['KeyW']); P.step(DT, 40); for (const [x,z] of [[0,150],[-60,150],[60,130],[20,110],[-20,190],[90,170]]) P.community.puff({x,y:P.terrain.height(x,z)+16,z},8,'x'); P.step(DT, 30); return [{x:0,y:18,z:150}, 100, 30, .25];",
  gather: "l.legacy=0; P.play.last=null; P.play.pause=0; P.step(DT,40); const G=P.play.last; a.place(G.middle.x,G.middle.z,1,G.middle.y-P.terrain.height(G.middle.x,G.middle.z)); P.step(DT,160);",
  string: "const G=P.play.last; G.joined=2; G.part='call'; keys(['KeyF']); P.step(DT,3); keys([]); for(let i=0;i<150&&!(G.part==='string'&&G.time>1.9);i++)P.step(DT,1); const m=G.pulses[2]; P.controls.yaw=Math.atan2(m.x-a.position.x,m.z-a.position.z)+Math.PI; P.step(DT,12);",
  dark: "const G=P.play.last; G.part='dark'; G.time=0; G.joined=2; P.step(DT,100); const h=P.community.hunter; P.controls.yaw=Math.atan2(h.x-a.position.x,h.z-a.position.z)+Math.PI; P.step(DT,10);",
  glow: "const G=P.play.last; G.part='glow'; G.time=0; G.joined=4; P.step(DT,170);",
  lamp: "P.water.lampOn=true; keys(['KeyW']); P.step(DT, 75);",
};
(async () => {
  const [what = 'look', ...rest] = process.argv.slice(2), stage = Number(rest.find((x) => /^\d$/.test(x)) ?? 0), srv = http.createServer((q, r) => fs.readFile(path.join(root, path.normalize(q.url.split('?')[0]).replace(/^\/$/, '/index.html')), (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': types[path.extname(q.url.split('?')[0]) || '.html'] || 'application/octet-stream' }); r.end(d); })); await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const open = async (o, quality) => { const c = await b.newContext(o), page = await c.newPage(); page.on('pageerror', (e) => console.log('pageerror', e.stack)); page.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/GPU stall|GL Driver/.test(m.text()) && console.log(m.type(), m.text().slice(0, 500))); await page.goto(`http://127.0.0.1:${srv.address().port}/?mode=${process.env.MODE || 'medium'}&manual&webgl&quality=${quality}&period=herefordshire&straight`); await page.waitForSelector('body.ready, body.failed', { timeout: 180000 }); await page.evaluate(KEYS); return page; };
  try {
    if (what === 'look') {
      const out = rest[0], names = rest.slice(1).filter((n) => MOMENTS[n]); fs.mkdirSync(out, { recursive: true }); const phone = rest.includes('phone'), page = await open(phone ? { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true } : { viewport: { width: 1000, height: 562 } }, rest.includes('high') ? 'high' : 'low');
      await page.evaluate(() => document.body.classList.add('playing')); await page.waitForTimeout(1500); for (const n of names.length ? names : Object.keys(MOMENTS)) { await page.evaluate(([js, stage]) => { const P = window.primordial, l = P.play.life, a = P.animal, DT = 1 / 30; keys([]); P.water.lampOn = false; l.stage = stage; l.length = l.now.length; document.body.classList.add('playing'); P.controls.enabled = true; if (!js.includes('G=P.play.last')) P.play.begin(true); P.step(DT, 6); const at = new Function('P', 'l', 'a', 'DT', js)(P, l, a, DT); if (at) { const [o, d, up, yaw] = at, c = P.camera; c.position.set(o.x + Math.sin(yaw) * d, o.y + up, o.z + Math.cos(yaw) * d); c.lookAt(o.x, o.y, o.z); c.updateMatrixWorld(); } P.renderer._nodes?.nodeFrame.update(); P.render(); }, [MOMENTS[n], stage]); await page.screenshot({ path: path.join(out, `${n}${stage || ''}${phone ? '-phone' : ''}.png`) }); }
    }
    if (what === 'play') {
      const how = ['careless', 'clumsy', 'hold'].find((x) => rest.includes(x)) ?? '', max = Number(rest.find((x) => /^\d\d+$/.test(x)) ?? 50) * 1000, page = await open({ viewport: { width: 500, height: 300 } }, 'low'), began = Date.now(); let out;
      await page.evaluate((from) => { const P = window.primordial, l = P.play.life; l.stage = from; l.length = l.now.length; P.play.begin(true); document.body.classList.add('playing'); P.controls.enabled = true; Object.assign(window, { T: 0, log: [], seen: {}, last: from, last2: '', late: { list: [], off: 0, t: 0 }, stuck: { t: 0, x: 0, z: 0, off: 0 }, n: { hunts: 0, bites: 0, puffs: 0, fooled: 0, dark: 0, ms: 0, frames: 0, longest: 0 }, meal: 0, had: 0 }); }, stage);
      do out = await page.evaluate((how) => {
        const P = window.primordial, C = P.community, h = C.hunter, DT = 1 / 30, until = Date.now() + 1500, careless = how === 'careless', clumsy = how === 'clumsy';
        while (Date.now() < until) {
          const play = P.play, l = play.life, a = P.animal, p = a.position, card = document.body.classList.contains('card') ? document.getElementById('cardtitle').textContent : ''; if (!l.alive) { keys([]); if (card) { log.push(`${T.toFixed(0)}s ${card}`); document.getElementById('again').click(); } P.step(DT, 1); T += DT; continue; } if (card && l.adult && !l.legacy) { keys([]); log.push(`${T.toFixed(0)}s ${card}`); document.getElementById('again').click(); P.step(DT, 1); T += DT; continue; } if (card) return { done: true, T: Math.round(T), eaten: l.eaten, deaths: l.deaths, n, log: log.splice(0) };
          const want = [], L = l.length, d = Math.hypot(h.x - p.x, h.y - p.y, h.z - p.z), f = play.forage(), go = (x, z) => { P.controls.yaw = Math.atan2(x - p.x, z - p.z) + Math.PI + stuck.off; want.push('KeyW'); }, level = (y, give = 0.8) => { if (p.y < y - give) want.push('Space'); else if (p.y > y + give) want.push('KeyE'); };
          stuck.t += DT; if (stuck.t > 1) { const still = Math.hypot(p.x - stuck.x, p.z - stuck.z) < L; stuck.off = still && down.has('KeyW') ? (Math.random() < 0.5 ? 1.3 : -1.3) : 0; Object.assign(stuck, { t: 0, x: p.x, z: p.z }); }
          if (how === 'hold') { want.push('KeyW', 'ShiftLeft'); if (Math.floor(T * 2) % 2) want.push('KeyF'); if (T > 150) return { done: true, held: true, stage: l.stage, food: l.food, deaths: l.deaths, n, log: log.splice(0) }; }
          // Goes dark as soon as it is seen, throws a flash when the claws open, and moves on once it is lost.
          else if (!careless && h.mine && (h.after || h.mood === 'search') && d < 130) { if ((h.mood === 'aim' || (h.mood === 'come' && d < L * 2 + 16)) && play.puffs.count > 0) want.push('KeyF'); }
          else if (!careless && h.mood === 'come' && d < 45) { /* waits until it has passed */ }
          else if (play.last && !l.legacy) { const G = play.last, m = G.mark, k = G.news0 = G.part + G.joined; if (k !== last2) { log.push(`${T.toFixed(0)}s gathering: ${G.part}, ${G.joined} joined`); window.last2 = k; } if (m) { go(m.x, m.z); level(m.y, 3); } else if (G.part === 'call' && Math.floor(T * 3) % 2) want.push('KeyF'); else if (G.part === 'dark' && careless) go(p.x + 50, p.z); }
          else if (f) { const w = Math.hypot(f.x - p.x, f.z - p.z), worm = l.stage === 2; if (!worm || w > 5) go(f.x, f.z); level(f.y + (worm ? 3 : 0), worm ? 3 : 0.5); if (l.stage === 1 && w < 34) want.push('ShiftLeft'); } else go(0, 0);
          if (clumsy) { if ((late.t -= DT) < 0) { late.t = 0.5 + Math.random() * 0.6; late.off = (Math.random() - 0.5) * 1.1; } late.list.push([P.controls.yaw + late.off, want.slice()]); if (late.list.length > 12) late.list.shift(); P.controls.yaw = late.list[0][0]; want.splice(0, 9, ...late.list[0][1]); }
          const wound = l.wound, was = h.after && h.mine, puffs = play.puffs.count, t0 = performance.now(); keys(want); P.step(DT, 1); n.ms += performance.now() - t0; n.frames++; T += DT; if (!was && h.after && h.mine) n.hunts++; if (play.puffs.count < puffs) n.puffs++; const f0 = !!h.lure?.puff && h.after; if (f0 && !window.fool) n.fooled++; window.fool = f0; n[h.mood] = (n[h.mood] ?? 0) + DT; if (!down.has('KeyW')) n.dark += DT; if (l.wound > wound) { n.bites++; log.push(`${T.toFixed(0)}s bitten`); }
          if (l.eaten > had) { n.longest = Math.max(n.longest, T - meal); meal = T; } had = l.eaten; if (l.stage !== last) { log.push(`${T.toFixed(0)}s ${l.now.name}, ${l.eaten} meals`); last = l.stage; } for (const e of document.querySelectorAll('#tip, #toast')) { const s = e.textContent; if (s && !seen[s]) { seen[s] = 1; log.push(`${T.toFixed(0)}s   "${s.slice(0, 120)}"`); } }
        }
        const l = P.play.life, p = P.animal.position; return { T: Math.round(T), stage: l.stage, food: l.food, deaths: l.deaths, x: Math.round(p.x), z: Math.round(p.z), n, log: log.splice(0) };
      }, how); while (!out.done && Date.now() - began < max && (out.log.forEach((x) => console.log(' ', x)), true));
      out.log.forEach((x) => console.log(' ', x)); delete out.log; out.n.ms = out.n.ms / out.n.frames; for (const k in out.n) out.n[k] = Math.round(out.n[k] * 100) / 100; console.log(how || 'careful', JSON.stringify(out));
    }
  } finally { await b.close(); srv.close(); }
})();
