import { Dimetrodon, DIMETRODON_STAGES, STILL, type Say, type Wish } from '../src/game/dimetrodon.ts';
import { Life } from '../src/game/life.ts';
import { CLUMPS } from '../src/game/redbed.ts';
import { wrapAngle } from '../src/core/noise.ts';

export const DT = 1 / 30;
export type How = 'careful' | 'careless' | 'clumsy' | 'hold' | 'mash';
/** What a player remembers from one moment to the next. */
export const mind = () => ({ t: 0, DT, snapped: -9, react: 0, side: 1, slow: STILL as Wish, CLUMPS, wrap: wrapAngle });
/** What a player of this kind would press now. It uses nothing from outside, so that tools/texas.cjs can run it inside the real game. */
export function think(D: Dimetrodon, how: How, c: ReturnType<typeof mind>): Wish {
    const m = D.me, B = D.basin, k: Wish = { ...{ x: 0, z: 0, run: false, hold: false, bite: false } }, go = (q: { x: number; z: number }) => { const d = Math.hypot(q.x - m.x, q.z - m.z) || 1; k.x = (q.x - m.x) / d; k.z = (q.z - m.z) / d; return d; }, bite = () => { if (c.t - c.snapped > 0.6) { k.bite = true; c.snapped = c.t; } };
    if (how === 'hold') { k.z = 1; k.run = true; k.hold = true; } else if (how === 'mash') { k.x = Math.sin(c.t / 5); k.z = Math.cos(c.t / 5); k.hold = Math.floor(c.t * 2) % 2 === 0; if (Math.floor(c.t * 3) !== Math.floor((c.t - c.DT) * 3)) k.bite = true; }
    else {
      const stalkers = [...B.adults, B.lizard].filter((a) => a.after), aim = D.target();
      if (D.stage < 2 && stalkers.length && how !== 'careless' && !D.held) { const q = c.CLUMPS.filter((o) => o.tall > m.L * 0.36).map((o) => ({ o, d: Math.hypot(o.x - m.x, o.z - m.z) })).sort((a, b) => a.d - b.d)[0]; if (q.d > q.o.r - Math.min(14, m.L * 0.12)) { go(q.o); k.run = true; } }
      else if (D.stage === 0 && aim) { const d = go(aim), q = D.mouth, a = Math.abs(c.wrap(Math.atan2(aim.x - m.x, aim.z - m.z) - m.yaw)); if (how === 'careless') k.run = true; else { k.hold = d < 75; } if (Math.hypot(aim.x - q.x, aim.z - q.z) < m.L * 1.1 && a < 0.25) bite(); }
      else if (D.stage === 1) { const d = D.held ?? D.dens.find((q) => Math.hypot(q.x - D.mouth.x, q.z - D.mouth.z) < m.L * 0.34 && q.state !== 'taken' && !(q.state === 'empty' && q.known)); if (D.held) k.hold = how === 'careless' ? true : !D.held.fights; else if (d) { if (d.state === 'bare' && d.bare >= 1) bite(); else k.hold = true; } else if (aim) go(aim); }
      else if (D.stage === 2 && aim) { const H = D.hunt, K = D.kill, e = H?.prey ?? K?.prey ?? B.eryops.find((q) => q === aim)!; if (K) { const r = D.rival; if (r && !K.safe && Math.hypot(r.x - m.x, r.z - m.z) < 700 && how !== 'careless') { const to = Math.atan2(r.x - m.x, r.z - m.z), w = to + Math.PI / 2, off = c.wrap(w - m.yaw); const o2 = c.wrap(to - Math.PI / 2 - m.yaw), best = Math.abs(off) < Math.abs(o2) ? w : to - Math.PI / 2; if (Math.min(Math.abs(off), Math.abs(o2)) > 0.35) { k.x = Math.sin(best); k.z = Math.cos(best); } } else { go(e); if (Math.hypot(e.x - D.mouth.x, e.z - D.mouth.z) < m.L * 0.5) { k.x = k.z = 0; bite(); } } }
        else { const back = { x: e.x - Math.sin(e.yaw) * e.L * 0.3, z: e.z - Math.cos(e.yaw) * e.L * 0.3 }, d = Math.hypot(e.x - m.x, e.z - m.z), front = Math.abs(c.wrap(Math.atan2(m.x - e.x, m.z - e.z) - e.yaw)) < 1.5; const round = () => { const a = Math.atan2(m.x - e.x, m.z - e.z), s = Math.sign(c.wrap(a - e.yaw)) || 1, b = a + s * 0.6, R = e.L * 0.6 + m.L * 0.55; go({ x: e.x + Math.sin(b) * R, z: e.z + Math.cos(b) * R }); };
          if (H && H.mood === 'turns' && how !== 'careless') { k.x = (m.x - e.x) / d; k.z = (m.z - e.z) / d; k.run = true; } else if (H && H.mood === 'flees' && how !== 'careless') { if (d > e.L * 0.3 + m.L * 0.95) go(e); } else { if (front && !(H?.mood === 'weak') && how !== 'careless' && d < m.L * 1.6) round(); else go(back); k.run = !!H && d > m.L * 1.3; if (Math.hypot(back.x - D.mouth.x, back.z - D.mouth.z) < m.L * 0.2) bite(); } } }
      else if (D.stage === 3) { const r = D.runners.map((r) => r.shark).filter((s) => s.gone <= 0 && s.z < m.z + 60).sort((a, b) => b.z - a.z)[0], W = D.mouth; k.hold = D.flow > 0.02 && m.depth > 12 && how !== 'careless'; if (r && r.z > m.z - 900) { const face = Math.atan2(r.x - m.x, Math.min(-10, r.z + 120 - m.z)); if (Math.abs(c.wrap(face - m.yaw)) > 0.12) { k.x = Math.sin(face); k.z = Math.cos(face); } const a = (W.x - r.x) * Math.sin(r.yaw) + (W.z - r.z) * Math.cos(r.yaw); if (a / r.L < (how === 'careless' ? 0.6 : 0.16)) bite(); } else if (aim && Math.abs(m.depth - m.L * 0.105) > 9) { go(aim); k.hold = false; } }
      if ((D.stage === 1 && !D.held || D.stage === 2 && !D.kill && D.hunt?.mood !== 'turns') && how !== 'careless' && (k.x || k.z)) { const at = (a: number, d: number) => B.depth(m.x + Math.sin(a) * d, m.z + Math.cos(a) * d), w = Math.atan2(k.x, k.z), wet = (a: number) => at(a, m.L * 0.75) > 4 || at(a, m.L * 1.5) > 4; for (let i = 0; i < 9; i++) { const a = w + Math.ceil(i / 2) * 0.35 * (i % 2 ? 1 : -1) * c.side; if (!wet(a)) { if (i > 1 && i % 2 === 0) c.side = -c.side; k.x = Math.sin(a); k.z = Math.cos(a); break; } } }
      if (how === 'clumsy') { c.react += c.DT; if (c.react > 0.3) { c.react = 0; c.slow = { ...k }; } else { k.x = c.slow.x; k.z = c.slow.z; k.hold = c.slow.hold; k.run = c.slow.run; } if (Math.floor(c.t) % 17 === 0) { k.x = k.z = 0; } }
    } return k;
}
/** Plays from one size until the next, or through the finale, and tells how it went. */
export function play(stage: number, how: How, seed = 1, most = 420) {
  const life = new Life({ stage }, DIMETRODON_STAGES), D = new Dimetrodon(life, undefined, seed); D.begin(); let t = 0, deaths = 0, wait = 0, c = mind(); const said: Partial<Record<Say, number>> = {};
  while (t < most && life.stage === stage && !life.legacy) {
    t += DT; for (const n of D.news) said[n] = (said[n] ?? 0) + 1; D.news.length = 0; if (!life.alive) { D.update(DT, STILL); if ((wait += DT) > 1.6) { wait = 0; deaths++; D.begin(); } continue; }
    c.t = t; D.update(DT, think(D, how, c));
  } return { t: Math.round(t), deaths, done: life.stage > stage || !!life.legacy, food: life.food, taken: D.taken, said, D };
}
