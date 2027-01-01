import { Inostrancevia, INOSTRANCEVIA_STAGES, type Say } from '../src/game/inostrancevia.ts';
import { STILL, type Wish } from '../src/game/dimetrodon.ts';
import { Life } from '../src/game/life.ts';
import { wrapAngle } from '../src/core/noise.ts';

export const DT = 1 / 30;
export type How = 'careful' | 'careless' | 'clumsy' | 'hold' | 'mash';
export const mind = () => ({ t: 0, DT, snapped: -9, react: 0, slow: STILL as Wish, way: 0, late: 0, wait: 0, wrap: wrapAngle });
/** What a player of this kind would press now. It uses nothing from outside, so that a browser tool can run it inside the real game. */
export function think(G: Inostrancevia, how: How, c: ReturnType<typeof mind>): Wish {
  const m = G.me, V = G.valley, k: Wish = { x: 0, z: 0, run: false, hold: false, bite: false }, go = (q: { x: number; z: number }) => { const d = Math.hypot(q.x - m.x, q.z - m.z) || 1; k.x = (q.x - m.x) / d; k.z = (q.z - m.z) / d; return d; }, bite = () => { if (c.t - c.snapped > 0.6) { k.bite = true; c.snapped = c.t; } };
  if (how === 'hold') return { x: 0, z: 1, run: true, hold: true, bite: false }; if (how === 'mash') return { x: Math.sin(c.t / 5), z: Math.cos(c.t / 5), run: false, hold: Math.floor(c.t * 2) % 2 === 0, bite: Math.floor(c.t * 3) !== Math.floor((c.t - DT_(c)) * 3) };
  if (G.stage === 0) {
    const g = V.giant.body, t = G.target(), face = { x: g.x + Math.sin(g.yaw) * g.L * 0.46, z: g.z + Math.cos(g.yaw) * g.L * 0.46 }, free = t && t !== g ? t : null, aside = { x: g.x - Math.sin(g.yaw + 0.5) * 250, z: g.z - Math.cos(g.yaw + 0.5) * 250 }, aim = free ?? aside, d = Math.hypot(aim.x - m.x, aim.z - m.z); if (free || d > 90) { go(aim); k.run = free ? d > 60 : d > 260; } if (free && Math.hypot(free.x - G.mouth.x, free.z - G.mouth.z) < m.L * 0.38) bite();
    if (how !== 'careless') { const a = Math.hypot(face.x - m.x, face.z - m.z); if (a < 125) { const r = Math.atan2(m.x - face.x, m.z - face.z), to = Math.atan2(k.x, k.z), b = a < 92 ? r : r + Math.sign(c.wrap(to - r) || 1) * 1.1; if (Math.abs(c.wrap(to - r)) > 1.3 || a < 92) { k.x = Math.sin(b); k.z = Math.cos(b); k.run = true; } } }
  } else if (G.stage === 3) {
    const T = G.trail, w = T.prey, d = Math.hypot(w.x - m.x, w.z - m.z), a = Math.atan2(m.x - w.x, m.z - w.z);
    if (how === 'careless') { go(w); k.run = d > 500; bite(); return k; }
    if (T.mood === 'paws' || T.mood === 'charge') { c.late += c.DT; if (c.late > (how === 'clumsy' ? 0.8 : 0.4)) { const s = c.way || (c.way = Math.sin(c.t) > 0 ? 1 : -1); k.x = Math.cos(a) * s; k.z = -Math.sin(a) * s; k.run = true; } return k; } c.late = 0; c.way = 0;
    if (T.mood === 'blown' && T.atBay && T.open) { go({ x: w.x + Math.sin(w.yaw + 1.9) * 30, z: w.z + Math.cos(w.yaw + 1.9) * 30 }); k.run = d > 200; const M = G.mouth; if (Math.hypot(M.x - w.x, M.z - w.z) < w.L * 0.26 + m.L * 0.2) bite(); return k; }
    if (T.atBay && T.bites && !T.open && d < 360) { k.x = Math.sin(a); k.z = Math.cos(a); k.run = true; return k; }
    if (T.mood === 'look') { c.late += c.DT; k.hold = true; if (T.timer > 2.9 && how !== 'clumsy') k.hold = true; return k; }
    const W = V.wind, q = T.atBay ? w : { x: w.x + Math.sin(W) * 560, z: w.z + Math.cos(W) * 560 }; if (T.atBay ? d > 430 : Math.hypot(q.x - m.x, q.z - m.z) > 90) go(q); else if (T.atBay) go(w); k.run = d > 1000; k.hold = !k.run && d < 430 && !T.atBay; return k;
  } else if (G.grip) { const g = G.grip, w = g.prey; k.hold = true; if (g.mood === 'ripe') { c.late += c.DT; if (c.late > (how === 'clumsy' ? 0.7 : 0.35)) bite(); } else { if (g.mood === 'throws' || g.mood === 'warns') { c.late += c.DT; if (c.late > (how === 'clumsy' ? 0.85 : 0.35) && how !== 'careless') { k.x = g.way * Math.cos(w.yaw); k.z = -g.way * Math.sin(w.yaw); } } else c.late = 0; if (how === 'careless' && Math.sin(c.t * 2) > 0.97) bite(); } return k; }
  else if (V.giant.after && how !== 'careless') { const g = V.giant.body, a = Math.atan2(m.x - g.x, m.z - g.z), sgn = Math.sign(V.giant.body.x) || 1; void sgn; if (!G.hidden) { k.x = Math.sin(a); k.z = Math.cos(a); k.run = true; } return k; }
  else if (G.stage === 2 && G.kill && G.rival && G.rival.away <= 0 && how !== 'careless' && Math.hypot(V.mosch.body.x - m.x, V.mosch.body.z - m.z) < (how === 'clumsy' ? 330 : 420)) { go(V.mosch.body); k.run = true; return k; }
  else if (G.stage === 2 && !G.kill) { const w = G.mark(); if (w) { const d = Math.hypot(w.x - m.x, w.z - m.z), W = V.wind, thick = G.sky.dust > 0.45, up = (m.x - w.x) * Math.sin(W) + (m.z - w.z) * Math.cos(W); if (how === 'careless') { go(w); k.run = d < 900; } else if (w.mood === 'flee' && d > 260) { k.hold = true; } else if (d < 340) { go({ x: w.x + Math.sin(w.yaw) * w.speed * 0.35, z: w.z + Math.cos(w.yaw) * w.speed * 0.35 }); k.run = true; } else if (!thick && d < 1350) { k.hold = true; } else { if (up < d * 0.4 && d < 1000) { const a = Math.atan2(m.x - w.x, m.z - w.z), b = a + Math.sign(c.wrap(W - a) || 1) * 0.5; go({ x: w.x + Math.sin(b) * 760, z: w.z + Math.cos(b) * 760 }); } else go(w); k.run = d > 1500; } const M = G.mouth; if (Math.hypot(w.x - M.x, w.z - M.z) < w.L * 0.24 + m.L * 0.22) bite(); } }
  else if (G.kill) { const e = G.kill.prey, d = go(e); if (d < m.L * 0.62 + e.L * 0.1) { if (Math.abs(c.wrap(Math.atan2(k.x, k.z) - m.yaw)) < 0.3) { k.x = k.z = 0; } bite(); } }
  else { const w = G.mark(); if (w) { const d = Math.hypot(w.x - m.x, w.z - m.z), W = V.wind, from = { x: w.x + Math.sin(W) * 420, z: w.z + Math.cos(W) * 420 }, flees = w.mood === 'flee', up = (m.x - w.x) * Math.sin(W) + (m.z - w.z) * Math.cos(W);
    // Comes up against the wind: first round to the side that the wind blows to, then straight in, low.
    if (how === 'careless') { go(w); k.run = d < 700; } else if (d < 330 || (flees && d < 300)) { go({ x: w.x + Math.sin(w.yaw) * w.speed * 0.35, z: w.z + Math.cos(w.yaw) * w.speed * 0.35 }); k.run = true; } else if (flees) { k.hold = true; } else if (up < d * 0.55 && d < 1500) { const a = Math.atan2(m.x - w.x, m.z - w.z), b = a + Math.sign(c.wrap(W - a) || 1) * 0.5, R = Math.max(620, Math.min(d, 900)); go({ x: w.x + Math.sin(b) * R, z: w.z + Math.cos(b) * R }); } else { go(d < 700 ? w : from); k.hold = d < 700; if (w.mood === 'stare' && d < 700) { k.x = k.z = 0; } }
    const M = G.mouth; if (Math.hypot(w.x - M.x, w.z - M.z) < w.L * 0.24 + m.L * 0.22) bite(); } }
  if (how === 'clumsy') { c.react += c.DT; if (c.react > 0.3) { c.react = 0; c.slow = { ...k }; } else { k.x = c.slow.x; k.z = c.slow.z; k.hold = c.slow.hold; k.run = c.slow.run; } if (Math.floor(c.t) % 17 === 0) k.x = k.z = 0; } return k;
  function DT_(q: { DT: number }) { return q.DT; }
}
/** Plays from one size until the next, and tells how it went. */
export function play(stage: number, how: How, seed = 1, most = 420) {
  const life = new Life({ stage }, INOSTRANCEVIA_STAGES), G = new Inostrancevia(life, undefined, seed); G.begin(); let t = 0, deaths = 0, wait = 0; const c = mind(), said: Partial<Record<Say, number>> = {};
  while (t < most && life.stage === stage && !life.legacy) { t += DT; for (const n of G.news) said[n] = (said[n] ?? 0) + 1; G.news.length = 0; if (!life.alive) { G.update(DT, STILL); if ((wait += DT) > 1.6) { wait = 0; deaths++; G.begin(); } continue; } c.t = t; G.update(DT, think(G, how, c)); }
  return { t: Math.round(t), deaths, done: life.stage > stage || !!life.legacy, food: life.food, said, G };
}
