import { Diplocaulus, DIPLOCAULUS_STAGES, type Word } from '../src/game/diplocaulus.ts';
import { STILL, type Wish } from '../src/game/dimetrodon.ts';
import { Life } from '../src/game/life.ts';
import { wrapAngle } from '../src/core/noise.ts';
import { DT, mind, type How } from './last-pool-player.ts';

/** What a player of this kind would press now. It uses nothing from outside, so that tools/texas.cjs can run it inside the real game. */
export function thinkFlat(D: Diplocaulus, how: How, c: ReturnType<typeof mind>): Wish {
  const m = D.me, B = D.basin, k: Wish = { x: 0, z: 0, run: false, hold: false, bite: false }, go = (q: { x: number; z: number }) => { const d = Math.hypot(q.x - m.x, q.z - m.z) || 1; k.x = (q.x - m.x) / d; k.z = (q.z - m.z) / d; return d; }, bite = () => { if (c.t - c.snapped > 0.6) { k.bite = true; c.snapped = c.t; } };
  if (how === 'hold') { k.z = -1; k.run = true; k.hold = true; return k; } if (how === 'mash') { k.x = Math.sin(c.t / 5); k.z = Math.cos(c.t / 5); k.hold = Math.floor(c.t * 2) % 2 === 0; if (Math.floor(c.t * 3) !== Math.floor((c.t - c.DT) * 3)) k.bite = true; return k; }
  const aim = D.target(), q = D.mouth, S = D.stage;
  if (S === 0) { if (D.lurker.after && how !== 'careless' && !(c.t % 40 < 0)) k.hold = true; else if (aim) { const d = Math.hypot(aim.x - q.x, aim.z - q.z); if (d > m.L * 0.2) { go(aim); k.hold = how !== 'careless' && d < 62; } if (D.ripe) bite(); } }
  else if (S === 1) { const near = B.sharks.some((s) => !s.prey && (s.mood === 'hunt' || s.mood === 'aim')); k.hold = how !== 'careless' || Math.floor(c.t) % 3 > 0; if (near && how !== 'careless') k.hold = true; else if (D.ripe) bite(); else if (aim) { const off = aim.x - m.x, face = Math.abs(c.wrap(Math.PI - m.yaw)); if (Math.abs(off) > m.L * 0.3) { k.x = Math.sign(off); k.z = -0.25; } else if (face > 0.4) { k.z = -1; } else if (m.z > -700) { k.z = -1; } } }
  else if (S === 2) { const f = D.facing; if (f && f.near < 520 && how !== 'careless') { if (f.off > 0.2) { k.x = Math.sin(f.way); k.z = Math.cos(f.way); } } else if (D.held >= 1) { k.hold = true; bite(); } else if (aim) { const d = Math.hypot(aim.x - q.x, aim.z - q.z); if (d < m.L * 0.28) k.hold = true; else { go(aim); } } }
  else { const b = D.burrow; if (!b) k.hold = true; else if (b.rain > 0) { if (b.rain >= 1 || how === 'careless') bite(); } else { const v = D.visit, loud = v && v.mood !== 'goes' && Math.hypot(B.adults[0].body.x - m.x, B.adults[0].body.z - m.z) < 680; if (b.air < 0.3) c.side = -1; if (b.air > 0.85) c.side = 1; k.hold = how === 'careless' ? true : c.side > 0 && !loud && b.deep < 0.97; } }
  if (how === 'clumsy') { c.react += c.DT; if (c.react > 0.28) { c.react = 0; c.slow = { ...k }; } else { k.x = c.slow.x; k.z = c.slow.z; k.hold = c.slow.hold; k.run = c.slow.run; } if (S < 3 && Math.floor(c.t) % 19 === 0) { k.x = k.z = 0; } }
  return k;
}
/** Plays from one size until the next, or through the finale, and tells how it went. */
export function playFlat(stage: number, how: How, seed = 1, most = 300) {
  const life = new Life({ stage }, DIPLOCAULUS_STAGES), D = new Diplocaulus(life, undefined, seed); D.begin(); let t = 0, deaths = 0, wait = 0; const c = mind(), said: Partial<Record<Word, number>> = {}; c.wrap = wrapAngle;
  while (t < most && life.stage === stage && !life.legacy) { t += DT; for (const n of D.news) said[n] = (said[n] ?? 0) + 1; D.news.length = 0; if (!life.alive) { D.update(DT, STILL); if ((wait += DT) > 1.6) { wait = 0; deaths++; D.begin(); } continue; } c.t = t; D.update(DT, thinkFlat(D, how, c)); }
  return { t: Math.round(t), deaths, done: life.stage > stage || !!life.legacy, food: life.food, turned: D.turned, said, D };
}
