import { Life } from '../../src/game/life.ts';
import { ground, layOut } from '../../src/game/rhynie-land.ts';
import { PALAEOCHARINUS_STAGES, SAFE, Thicket, type Wants } from '../../src/game/thicket.ts';
import { Footing, Stems, type V3 } from '../../src/world/footing.ts';

const plan = layOut(7, 0.5), stems = new Stems(); for (const s of plan.stems) stems.add(s);
export const thicket = (stage = 0): Thicket => { const life = new Life(null, PALAEOCHARINUS_STAGES); life.stage = stage; life.length = life.now.length; const T = new Thicket(new Footing({ height: ground }, stems), life, (s) => !!plan.stems[stems.list.indexOf(s)].hollow); T.begin(4, -34, 2.6); return T; };
export type How = 'careful' | 'clumsy' | 'careless' | 'hold';
const STILL: Wants = { x: 0, z: 0, up: 0, round: 0, run: false, leap: false, hide: false };
/** Plays a life with no graphics, by the rings and the arrow that a player sees. Clumsy aims badly and acts late, careless never flees, and hold only holds keys. */
export function live(how: How, most: number, stage = 0, seed = 1) {
  const T = thicket(stage), DT = 1 / 30, log: string[] = []; let s = seed * 7919, t = 0, off = 0, wait = 0, was = false, stuck = 0, lone = 0, side = 0, last: V3 = [...T.body.p]; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, count: Record<string, number> = {};
  for (; t < most; t += DT) {
    const b = T.body, p = b.p, life = T.life; let w = { ...STILL }, look: V3 = [0, -1, -0.01]; if (life.adult) break; if (!life.alive) { log.push(`dead ${t.toFixed(0)}`); T.begin(p[0], p[2], 0); life.restart(); continue; }
    if ((off -= DT) < 0) { off = 0.5 + r(); wait = how === 'clumsy' ? (r() - 0.5) * 1.1 : 0; } const walk = (x: number, z: number, run = false) => { const a = Math.atan2(x - p[0], z - p[2]) + wait + side; w.x = Math.sin(a); w.z = Math.cos(a); w.run = run; };
    if (how === 'hold') { w = { x: 0.3, z: 1, up: 1, round: 0.2, run: false, leap: Math.floor(t * 2) % 2 === 1 && !was, hide: false }; was = Math.floor(t * 2) % 2 === 1; look = [0.2, -0.7, 0.7]; }
    else {
      const flee = how !== 'careless' && (T.threat > 0 || T.flood.phase === 'warn' || T.flood.phase === 'rise' || T.flood.phase === 'stand'), food = T.food();
      if (T.stem !== null) {
        if (flee && T.high < 34) w.up = 1; else if (flee) w.up = 0; else if (life.ready) { w.up = -1; }
        else if (food) { const d = Math.hypot(food.x - p[0], food.z - p[2]); look = [food.x - p[0] + wait * 3, food.y - p[1], food.z - p[2] + wait * 3]; if (T.high < 13) w.up = 1; else if (T.aim?.on && T.aim.far < 26 && r() < (how === 'clumsy' ? 0.03 : 0.2)) w.leap = true; else if (T.high < 24) w.up = 0.5; else if (d > 45 && (lone += DT) > 9) { w.leap = true; lone = 0; } }
      } else if (flee) { const n = T.footing.stems.near(p, 60, (q) => !q.lies && q.radii[0] > 0.5 && q.points[q.points.length - 1][1] > p[1] + 25); if (n) walk(n.middle[0], n.middle[2], true); }
      else if (life.ready) { const d = T.shelter(); if (d) { if (T.nearDen(life.length * 1.5)) w.hide = true; else walk(d[0], d[2]); } } else if (food) { const n = T.perch(); if (n) walk(n.x, n.z); else walk(food.x, food.z); }
      if (T.stem === null && !w.hide && !T.catch && (stuck += DT) > 1.2) { side = Math.hypot(p[0] - last[0], p[2] - last[2]) < 1.5 ? (r() - 0.5) * 3 : 0; last = [...p]; stuck = 0; }
    }
    T.update(DT, w, look, true); for (const n of T.news.splice(0)) { count[n] = (count[n] ?? 0) + 1; if (n === 'grown' || n === 'ready') log.push(`${n} ${t.toFixed(0)}`); }
  }
  return { t: Math.round(t), eaten: T.life.eaten, deaths: T.life.deaths, grown: T.life.adult, count, log, safe: SAFE };
}
if (process.argv[1]?.endsWith('thicket.ts')) for (const how of ['careful', 'clumsy', 'careless', 'hold'] as How[]) for (let k = 1; k <= (how === 'hold' ? 1 : 3); k++) { const o = live(how, how === 'hold' ? 180 : 900, 0, k); console.log(how, JSON.stringify({ ...o, safe: undefined })); }
