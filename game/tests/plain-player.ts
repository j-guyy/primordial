import { wrapAngle } from '../src/core/noise.ts';
import { Herrerasaurus, HERRERASAURUS_STAGES, STILL, type Say, type Wish } from '../src/game/herrerasaurus.ts';
import { PANS, STANDS, type Spot } from '../src/game/ischigualasto.ts';
import { Life } from '../src/game/life.ts';
import { near, type Walker } from '../src/game/open-plain.ts';

/** Plays the rules of the open plain without graphics. `late`: seconds until it does what it has decided. `off`: how badly it aims, in radians. */
export interface Skill { late: number; off: number; /** Looks out for hunters, and drinks in time. */ wary: boolean; /** Creeps up before it runs. */ creeps: boolean }
export const CAREFUL: Skill = { late: 0.15, off: 0.05, wary: true, creeps: true }, CLUMSY: Skill = { late: 0.35, off: 0.25, wary: true, creeps: true }, CARELESS: Skill = { late: 0.2, off: 0.1, wary: false, creeps: false };
export interface Lived { time: number; grew: number[]; deaths: string[]; news: Record<string, number>; days: number; /** Longest time without anything happening that matters. */ dull: number; far: number }
/** What a player of this skill wants now. `aim.err` is how far off it aims. tools/ischigualasto.cjs plays the game in the browser with it. */
export function mind(g: Herrerasaurus, skill: Skill, clock: () => number): { think(): Wish; aim: { err: number } } {
  const { life, plain: P, me: m } = g, aim = { err: 0 }; let target: Walker | null = null, held = 0;
  const to = (p: Spot, run = false, low = false, k = 1): Wish => { const a = Math.atan2(p.x - m.x, p.z - m.z) + aim.err; return { x: Math.sin(a) * k, z: Math.cos(a) * k, run, low, bite: false, hold: false }; }, away = (p: Spot, run: boolean): Wish => to({ x: 2 * m.x - p.x, z: 2 * m.z - p.z }, run);
  const think = (): Wish => {
    const L = m.L, hunt = P.hunters.filter((h) => h.onMe).sort((a, b) => near(a.body, m) - near(b.body, m))[0], close = P.hunters.filter((h) => near(h.body, m) < (life.stage ? 2000 : 1500)).sort((a, b) => near(a.body, m) - near(b.body, m))[0], foe = hunt ?? (skill.wary ? close : undefined);
    if (foe && (skill.wary || near(foe.body, m) < 330)) {
      if (m.hidden && near(foe.body, m) > L * 1.5 && !(foe.onMe && foe.mood === 'snap')) return { ...STILL, low: true }; const d = near(foe.body, m), run = d < 1100 && (foe.onMe || d < 700), b = foe.body;
      if (foe.mood === 'aim' && foe.onMe) { const a = b.yaw + 1.5; return { x: Math.sin(a), z: Math.cos(a), run: true, low: false, bite: false, hold: false }; }
      const safe = STANDS.filter((s) => s.tall * 1 > L * 0.25).sort((a, c) => near(a, m) - near(c, m))[0], giant = life.stage < 2 && P.walkers.filter((w) => w.id === 'ischigualastia').sort((a, c) => near(a, m) - near(c, m))[0]; for (const s of [giant && near(giant, m) < 2200 ? giant : null, safe]) if (s && near(s, m) < 2500 && Math.abs(wrapAngle(Math.atan2(s.x - m.x, s.z - m.z) - Math.atan2(b.x - m.x, b.z - m.z))) > 0.7) return to(s, run); return away(b, run);
    }
    const drinkAt = skill.wary ? 0.5 : 0.25; if (g.water < 0.97 && g.drinking) return { ...STILL, hold: true }; if (g.water < drinkAt || (held > 0 && g.water < 0.9)) { const q = P.water(m); held = 1; return to(q, g.water < 0.12); } held = 0;
    if (g.feeding) return { ...STILL, hold: true }; if (life.stage === 0) { const b = g.bug(); if (b && near(b, m) < 1700) { const d = near(b, g.mouth), w = to(b, d > 150 && d < 500, skill.creeps && d < 130); w.bite = d < g.reach(b) + m.speed * 0.22; return w; } const c = g.carcass(5000); if (c) return to(c); return to(PANS[g.home].x ? { x: PANS[g.home].x + PANS[g.home].r * 1.3 * Math.sin(clock() * 0.05), z: PANS[g.home].z + PANS[g.home].r * 1.3 * Math.cos(clock() * 0.05) } : m); }
    const c = g.carcass(9000); if (c) return to(c); if (!target || !target.alive || near(target, m) > 9000) { target = null; let s = 1e9; for (const w of P.walkers) if (w.alive && w.id !== 'ischigualastia') { const d = near(w, m) * (w.young ? 0.6 : life.stage > 1 ? 1 : 2.5); if (d < s) { s = d; target = w; } } }
    if (!target) return STILL; const d = near(target, g.mouth), group = P.groups.find((q) => q.all.includes(target!))!, fled = group.mood === 'flee'; if (fled && (m.tired || (m.stamina < 0.3 && d > L * 3))) return to(target, false); const near2 = d < 1100 || fled, w = to(target, near2 && m.stamina > 0.05, skill.creeps && !fled && d < 2100 && d > 1000); w.bite = d < g.reach(target) + Math.max(0, m.speed - target.speed) * 0.2 && (!skill.wary || !g.faced(target)); if (g.faced(target) && d < L && skill.wary) { const a = Math.atan2(target.x - m.x, target.z - m.z) + 1.3; w.x = Math.sin(a); w.z = Math.cos(a); } return w;
  };
  return { think, aim };
}
export function play(skill: Skill, seconds: number, seed: number, from = 0, until = 2, keys?: (t: number) => Wish): Lived {
  const life = new Life({ stage: from, scar: 0, deaths: 0, eaten: 0 }, HERRERASAURUS_STAGES), g = new Herrerasaurus(life, undefined, seed), P = g.plain, m = g.me; g.begin(true); const { think, aim } = mind(g, skill, () => t);
  const dt = 1 / 30, news: Record<string, number> = {}, deaths: string[] = [], grew: number[] = [], queue: Wish[] = []; let t = 0, dull = 0, since = 0, far = 0, gone = 0, rnd = seed * 7919 + 1; const rand = () => ((rnd = (rnd * 48271) % 2147483647) / 2147483647);
  while (t < seconds && life.stage < until) {
    if (!life.alive) { deaths.push(`${Math.round(t)}:${g.cause}@${life.stage}`); for (let i = 0; i < 90; i++) { g.update(dt, STILL); t += dt; } life.restart(); g.begin(false); queue.length = 0; gone = 0; continue; }
    if (rand() < dt * 2) aim.err = (rand() - 0.5) * 2 * skill.off; queue.push(keys ? keys(t) : think()); const w = queue.length > skill.late / dt ? queue.shift()! : STILL, x = m.x, z = m.z; g.update(dt, w); t += dt; far += Math.hypot(m.x - x, m.z - z); const s = life.stage; let matter = false; for (const n of g.news) { news[n] = (news[n] ?? 0) + 1; if (!['missed', 'night', 'dawn', 'lost', 'smells', 'drinks', 'rain', 'drying'].includes(n as Say)) matter = true; } if (g.news.includes('grown')) grew.push(Math.round(t)); g.news.length = 0; if (matter) since = t; dull = Math.max(dull, t - since); if (s < 0) gone++;
  }
  return { time: Math.round(t), grew, deaths, news, days: P.day, dull: Math.round(dull), far: Math.round(far / 100) };
}
