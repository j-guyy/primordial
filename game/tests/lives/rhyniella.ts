import { Fork, RHYNIELLA_STAGES, type Spring } from '../../src/game/fork.ts';
import { follow } from './lens.ts';
import { Life } from '../../src/game/life.ts';
import { ground, layOut } from '../../src/game/rhynie-land.ts';
import { Footing, Stems, type V3 } from '../../src/world/footing.ts';

/** How densely plants stand: 0.45 on the light setting and 1 on the high one. */ const plan = layOut(7, Number(process.env.DENSE ?? 0.45)), stems = new Stems(); for (const s of plan.stems) stems.add(s);
export const springtail = (stage = 0, at = [4, -34]): Fork => { const life = new Life(null, RHYNIELLA_STAGES); life.stage = stage; life.length = life.now.length; const T = new Fork(new Footing({ height: ground }, stems), life, (s) => !!plan.stems[stems.list.indexOf(s)].hollow); if (process.env.LENS) T.lens = follow(T); T.begin(at[0], at[1], 2.6); return T; };
export type How = 'careful' | 'clumsy' | 'careless' | 'hold' | 'mash';
/** Plays a life with no graphics, by the rings and the arrow that a player sees. Clumsy steers badly and acts late, careless never leaps from a hunter, hold only holds keys, and mash does as careful but leaps whenever it can. */
export function live(how: How, most: number, stage = 0, seed = 1, until = 99, at = [4, -34]) {
  const T = springtail(stage, at), DT = 1 / 30, log: string[] = [], count: Record<string, number> = {}; let s = seed * 7919, t = 0, off = 0, wait = 0, side = 0, stuck = 0, last = [0, 0], alarm = 0, pause = 5, rest = 0; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, late = how === 'clumsy' ? 0.42 : 0.2; for (let i = 0; i < seed * 7; i++) (T as any).r();
  for (; t < most; t += DT) {
    const b = T.body, p = b.p, life = T.life, w: Spring = { x: 0, z: 0, up: 0, round: 0, run: false, leap: false, huddle: false }; let look: V3 = [0, 0, 1]; if (life.stage >= until || T.pool?.part === 'done') break; if (!life.alive) { log.push(`dead ${t.toFixed(0)}`); life.restart(); T.begin(p[0], p[2], 0); continue; }
    if (life.adult && !T.pool && how !== 'hold' && (pause -= DT) < 0) T.rain(); if ((off -= DT) < 0) { off = 0.5 + r(); wait = how === 'clumsy' ? (r() - 0.5) * 0.9 : 0; } const P = T.pool;
    const go = (x: number, z: number, run = false) => { const a = Math.atan2(x - p[0], z - p[2]) + wait + side; w.x = Math.sin(a); w.z = Math.cos(a); w.run = run; look = [w.x, 0, w.z]; };
    const over = P?.over(p[0], p[2]), fear = (T.threat >= 1 || T.kin.mark && T.threat > 0.5 || over) && how !== 'careless'; alarm = fear ? alarm + DT : 0;
    if (how === 'hold') { w.x = 0.3; w.z = 1; w.up = 1; w.run = true; w.leap = Math.floor(t * 2) % 2 === 1; look = [0.3, 0, 1]; }
    else if (fear && alarm > late) { const f = over ?? (T.kin.mark ?? T.foe); const a = Math.atan2(p[0] - f.x, p[2] - f.z); if (over) { w.x = P!.way.x * 0.6 + Math.sin(a); w.z = P!.way.z * 0.6 + Math.cos(a); } else { w.x = Math.sin(a); w.z = Math.cos(a); } look = [w.x, 0, w.z]; w.run = true; w.leap = T.fold <= 0; }
    else if (T.threat > 0.5 && how !== 'careless') { const f = T.foe; if (T.stem !== null) { w.leap = alarm > late; } else { const a = Math.atan2(p[0] - f.x, p[2] - f.z); w.x = Math.sin(a); w.z = Math.cos(a); w.run = true; } }
    else if (P?.part === 'cross') { const g = P.goal; go(g.x, g.z, true); const l = P.lift(p[0], p[2]); rest = l && l.k > 0.5 && l.x * P.way.x + l.z * P.way.z > 0.1 ? rest + DT : 0; if (how === 'mash' ? T.fold <= 0 : rest > (how === 'clumsy' ? 0.1 * r() : 0.02) && (how !== 'clumsy' || r() < 0.5)) w.leap = true; if (!T.afloat && T.fold <= 0) w.leap = true; }
    else if (P) { go(P.start.x, P.start.z, true); w.leap = T.fold <= 0 && Math.hypot(P.start.x - p[0], P.start.z - p[2]) > 45; if (T.stem !== null) w.up = -1; }
    else if (life.adult) { /* waits */ }
    else if (life.ready && T.meeting) { if (T.stem !== null) w.up = -1; const m = T.meeting; if (Math.hypot(m.x - p[0], m.z - p[2]) > 5) { go(m.x, m.z, true); if (Math.hypot(m.x - p[0], m.z - p[2]) > 40) w.leap = T.fold <= 0; } else w.huddle = true; }
    else { const q = T.nearest(); if (q && T.meal !== q) { const d = Math.hypot(q.x - p[0], q.z - p[2]); if (T.stem !== null) { if (T.stem === q.stem) { const d2 = q.along - b.along; w.up = Math.sign(d2); w.run = false; if (T.lurker.alarm > (how === 'careless' ? 2 : 0.6) && T.lurker.gap < 90) w.up = 0; } else w.up = -1; } else { go(q.x, q.z, true); if (d > FARS[life.stage] * 1.3 && T.fold <= 0 && r() < 0.1) w.leap = true; } } if (how === 'mash') w.leap = T.fold <= 0; }
    if (T.stem === null && !w.huddle && (w.x || w.z) && (stuck += DT) > 1) { side = Math.hypot(p[0] - last[0], p[2] - last[1]) < 1.5 ? (r() - 0.5) * 4 : 0; last = [p[0], p[2]]; stuck = 0; }
    if (process.env.TRACE && Math.floor(t) !== Math.floor(t - DT) && t > +process.env.TRACE) console.log(t.toFixed(0), p.map((v) => v.toFixed(0)).join(), 'stem', T.stem, b.along.toFixed(0), 'loose', b.loose, 'meal', !!T.meal, 'thr', T.threat.toFixed(1), 'food', life.food, 'near', T.nearest() && [T.nearest()!.x.toFixed(0), T.nearest()!.z.toFixed(0), T.nearest()!.stem], P && [P.part, P.along(p[0], p[2]).toFixed(0), P.long.toFixed(0)].join(), life.ready && [T.company, T.meeting?.x.toFixed(0), T.meeting?.z.toFixed(0)].join());
    T.play(DT, w, look, true); if (!Number.isFinite(p[0] + p[1] + p[2])) throw new Error('lost at ' + t); for (const n of T.news.splice(0)) { count[n] = (count[n] ?? 0) + 1; if (/grown|ready|dead|hurt|ducked|drowned|rains|across/.test(n)) log.push(`${n} ${t.toFixed(0)}`); }
  }
  return { t: Math.round(t), stage: T.life.stage, eaten: T.life.eaten, deaths: T.life.deaths, grown: T.life.adult, saved: T.pool?.part === 'done', count, log };
}
const FARS = [15, 24, 32, 38];
if (process.argv[1]?.endsWith('rhyniella.ts')) { const [how, seed = '1', stage = '0', until = '99', most = '700'] = process.argv.slice(2); console.log(how, seed, JSON.stringify(live(how as How, +most, +stage, +seed, +until))); }
