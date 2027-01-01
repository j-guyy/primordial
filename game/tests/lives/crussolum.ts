import { Life } from '../../src/game/life.ts';
import { follow } from './lens.ts';
import { CRUSSOLUM_STAGES, LongRun, type Run } from '../../src/game/long-run.ts';
import { ground, layOut } from '../../src/game/rhynie-land.ts';
import { Footing, Stems } from '../../src/world/footing.ts';

/** How densely plants stand: 0.45 on the light setting and 1 on the high one. */ const plan = layOut(7, Number(process.env.DENSE ?? 0.45)), stems = new Stems(); for (const s of plan.stems) stems.add(s);
export const runner = (stage = 0, at = [4, -34]): LongRun => { const life = new Life(null, CRUSSOLUM_STAGES); life.stage = stage; life.length = life.now.length; const T = new LongRun(new Footing({ height: ground }, stems), life, (s) => !!plan.stems[stems.list.indexOf(s)].hollow); if (process.env.LENS) T.lens = follow(T); T.begin(at[0], at[1], 2.6); return T; };
export type How = 'careful' | 'clumsy' | 'careless' | 'hold';
/** Plays a life with no graphics, by the rings and the arrow that a player sees. Clumsy aims badly and acts late, careless never dodges, and hold only holds keys. */
export function live(how: How, most: number, stage = 0, seed = 1, until = 99, at = [4, -34]) {
  const T = runner(stage, at), DT = 1 / 30, log: string[] = [], count: Record<string, number> = {}, quick = how === 'clumsy' ? 0.07 : 0.3; let s = seed * 7919, t = 0, off = 0, wait = 0, side = 0, stuck = 0, last = [0, 0], drinking = false, pause = 7, dodge = 0, late = 0; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < seed * 7; i++) T.rand();
  for (; t < most; t += DT) {
    const p = T.body.p, life = T.life, w: Run = { x: 0, z: 0, run: false, leap: false, hide: false }; if (life.stage >= until || T.chase?.part === 'done') break; if (!life.alive) { log.push(`dead ${t.toFixed(0)}`); life.restart(); T.begin(p[0], p[2], 0); continue; }
    if (life.adult && !T.chase && how !== 'hold' && (pause -= DT) < 0) T.hunt(); if ((off -= DT) < 0) { off = 0.5 + r(); wait = how === 'clumsy' ? (r() - 0.5) * 0.9 : 0; }
    const go = (x: number, z: number, run = true) => { const a = Math.atan2(x - p[0], z - p[2]) + wait + side; w.x = Math.sin(a); w.z = Math.cos(a); w.run = run; };
    if (how === 'hold') { w.x = 0.3; w.z = 1; w.run = true; w.leap = Math.floor(t * 2) % 2 === 1 && Math.floor((t - DT) * 2) % 2 === 0; }
    else {
      if (T.water < 0.3) drinking = true; if (T.water > 0.93) drinking = false; const S = T.strike; late = S ? late + DT : 0; const food = T.wants(), C = T.chase;
      if (S && how !== 'careless' && late > (how === 'clumsy' ? 0.45 : 0.15) && !(C && C.bay > 0 && T.near(S.x, S.z) > S.wide + 6)) { if (!dodge) dodge = r() < 0.5 ? 1 : -1; const f = C ? T.giant.it : T.foe, a = T.raiding === 'rear' || T.raiding === 'charge' ? Math.atan2(S.x - f.x, S.z - f.z) + 1.35 * dodge : Math.atan2(p[0] - S.x, p[2] - S.z) + 0.5 * dodge; w.x = Math.sin(a); w.z = Math.cos(a); w.run = true; }
      else if (T.threat > 0.6 && T.raiding !== 'rear' && T.raiding !== 'charge' && !C && how !== 'careless') { const f = T.foe; go(p[0] * 2 - f.x, p[2] * 2 - f.z); }
      else if (drinking && !(C?.part === 'run' && T.water > 0.1)) { dodge = 0; if (!T.drinks) { const m = T.seek((x, z) => T.moist(x, z)); if (m) go(m.x, m.z, T.water > 0.08); } }
      else if (life.ready) { const m = T.seek((x, z) => T.litter(x, z)); if (T.litter(p[0], p[2])) w.hide = true; else if (m) go(m.x, m.z); }
      else if (T.raiding === 'spent') { const h = T.hunter; go(h.x, h.z); if (T.reach?.on === h && r() < quick) w.leap = true; }
      else if (C) { dodge = 0; const g = C.guide(T); if (g) { go(g.x, g.z); if (C.bay > 0) { w.x = w.z = 0; } else if (T.reach?.on && r() < quick) w.leap = true; } }
      else if (life.adult) { /* waits */ }
      else if (T.held.length && (T.held.length > 1 || r() < 0.02 || !T.wants())) { /* eats */ }
      else if (food) { dodge = 0; const d = Math.hypot(food.x - p[0], food.z - p[2]); if (T.reach?.shake && r() < quick) w.leap = true; else if (T.reach?.on && r() < quick * 1.5) w.leap = true; go(food.x, food.z, d > life.length * 0.9 || life.stage !== 2); if (T.reach?.shake) { w.x *= 0.1; w.z *= 0.1; } }
      if (!w.hide && !T.drinks && (w.x || w.z) && (stuck += DT) > 1) { side = Math.hypot(p[0] - last[0], p[2] - last[1]) < 2.5 ? (r() - 0.5) * 4 : 0; last = [p[0], p[2]]; stuck = 0; }
    }
    if (process.env.TRACE && Math.floor(t / 2) !== Math.floor((t - DT) / 2) && t > +process.env.TRACE) { const g = T.giant.it; console.log(t.toFixed(0), 'at', p.map((v) => v.toFixed(0)).join(), 'yaw', T.yaw.toFixed(1), 'v', T.speed.toFixed(0), 'giant', g.x.toFixed(0), g.z.toFixed(0), T.chase?.part, 'w', w.x.toFixed(1), w.z.toFixed(1), T.water.toFixed(2), drinking, T.threat, T.raiding); }
    T.playRun(DT, w, true); if (!Number.isFinite(p[0] + p[1] + p[2])) throw new Error('lost at ' + t); for (const n of T.news.splice(0)) { count[n] = (count[n] ?? 0) + 1; if (/grown|ready|dead|dried|grip|won|slipped|bolt$/.test(n)) log.push(`${n} ${t.toFixed(0)}`); }
  }
  return { t: Math.round(t), stage: T.life.stage, eaten: T.life.eaten, deaths: T.life.deaths, grown: T.life.adult, saved: T.chase?.part === 'done', count, log };
}
if (process.argv[1]?.endsWith('crussolum.ts')) { const [how, seed = '1', stage = '0', until = '99', most = '700'] = process.argv.slice(2); console.log(how, seed, JSON.stringify(live(how as How, +most, +stage, +seed, +until))); }
