import { rng } from '../src/core/noise.ts';
import { Hawker, MEGANEURITES_STAGES, type Order } from '../src/game/hawker.ts';
import { Life } from '../src/game/life.ts';

/** Plays Meganeurites. `clumsy` reacts late and aims badly, `careless` ignores the giant, `level` comes at its prey from the side, and `hold` and `mash` only press keys. */
export type How = 'careful' | 'clumsy' | 'careless' | 'level' | 'hold' | 'mash';
/** Its wishes for one moment. tools/commentry.cjs sends this function to the browser as text, so it uses nothing from outside. */
export function player(how: How, r: () => number): (H: Hawker, dt: number) => Order {
  let err = 0, wind = 0; const late: Order[] = [], wait = how === 'clumsy' ? 11 : 4, still = (): Order => ({ x: 0, z: 0, rise: 0, rush: false, snatch: false });
  const wish = (H: Hawker, dt: number): Order => {
    const m = H.me; if (how === 'hold') return { x: 0, z: 1, rise: 0, rush: true, snatch: true }; if (how === 'mash') return { x: r() - 0.5, z: r() - 0.5, rise: Math.floor(r() * 3) - 1, rush: r() < 0.3, snatch: r() < 0.2 };
    if ((wind -= dt) < 0) { wind = 0.6 + r(); err = (r() - 0.5) * (how === 'clumsy' ? 0.7 : 0.12); } const to = (x: number, y: number, z: number, rush = false, snatch = false): Order => { const a = Math.atan2(x - m.x, z - m.z) + err; return { x: Math.sin(a), z: Math.cos(a), rise: y > m.y + 18 ? 1 : y < m.y - 18 ? -1 : 0, rush, snatch }; }, G = H.giant, s = H.stem, wary = H.hunted && how !== 'careless';
    if (H.state === 'perch') return H.load || wary ? still() : to(m.x + Math.sin(H.side) * 99, m.y, m.z + Math.cos(H.side) * 99); if (H.load) return to(s.x, Math.max(s.foot + 120, 90), s.z, false, Math.hypot(s.x - m.x, s.z - m.z) < 260);
    if (wary) return G.mood === 'swoop' ? to(m.x + Math.cos(m.yaw) * 99, m.y - 99, m.z - Math.sin(m.yaw) * 99, true) : to(m.x + Math.sin(m.yaw) * 99, m.y - H.height + 30, m.z + Math.cos(m.yaw) * 99, true);
    const p = H.food; if (!p) return still(); const d = Math.hypot(p.x - m.x, p.z - m.z), lead = d / 330, t = Math.atan2(p.x - m.x, p.z - m.z) - m.yaw, off = Math.abs(Math.atan2(Math.sin(t), Math.cos(t))), o = to(p.x + Math.sin(p.yaw) * p.speed * lead, how === 'level' ? p.y : p.y - 85, p.z + Math.cos(p.yaw) * p.speed * lead, false, !!H.target && r() < 0.5); if (d < 420 && off > 1.1) { o.x = Math.sin(m.yaw); o.z = Math.cos(m.yaw); } return o;
  };
  return (H, dt) => { late.push(wish(H, dt)); return late.length > wait ? late.shift()! : still(); };
}
/** A whole life by the rules alone. */
export function live(how: How, seed: number, max = 900, from = 0) {
  const r = rng(seed), life = new Life({ stage: from }, MEGANEURITES_STAGES), H = new Hawker(life), DT = 1 / 30, count: Record<string, number> = {}, grew: number[] = [], brain = player(how, r); H.r = rng(seed * 31 + 7); H.begin(); let t = 0, dead = 0;
  for (; t < max && !life.adult; t += DT) {
    if (!life.alive && (dead += DT) > 2) { dead = 0; H.begin(); } const m = H.me, was = life.stage; H.update(DT, brain(H, DT), true); for (const n of H.news.splice(0)) count[n] = (count[n] ?? 0) + 1; if (life.stage !== was) grew.push(Math.round(t)); if (!Number.isFinite(m.x + m.y + m.z + m.yaw)) throw new Error('lost in space');
  }
  return { t: Math.round(t), grew, deaths: life.deaths, stage: life.stage, eaten: life.eaten, count };
}
