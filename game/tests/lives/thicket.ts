import { Life } from '../../src/game/life.ts';
import { follow } from './lens.ts';
import { ground, layOut } from '../../src/game/rhynie-land.ts';
import { PALAEOCHARINUS_STAGES, Thicket, type Wants } from '../../src/game/thicket.ts';
import { Footing, Stems, type V3 } from '../../src/world/footing.ts';

/** How densely plants stand: 0.45 on the light setting and 1 on the high one. */ const plan = layOut(7, Number(process.env.DENSE ?? 0.45)), stems = new Stems(); for (const s of plan.stems) stems.add(s);
export const thicket = (stage = 0, at = [4, -34]): Thicket => { const life = new Life(null, PALAEOCHARINUS_STAGES); life.stage = stage; life.length = life.now.length; const T = new Thicket(new Footing({ height: ground }, stems), life, (s) => !!plan.stems[stems.list.indexOf(s)].hollow); if (process.env.LENS) T.lens = follow(T); T.begin(at[0], at[1], 2.6); return T; };
export type How = 'careful' | 'clumsy' | 'careless' | 'hold';
const STILL: Wants = { x: 0, z: 0, up: 0, round: 0, run: false, leap: false, hide: false };
/** Plays a life with no graphics, by the rings and the arrow that a player sees, to the end of the last chapter. Clumsy aims badly and acts late, careless never flees, and hold only holds keys. */
export function live(how: How, most: number, stage = 0, seed = 1, until = 99, at = [4, -34]) {
  const T = thicket(stage, at), DT = 1 / 30, log: string[] = [], quick = how === 'clumsy' ? 0.03 : 0.2; let s = seed * 7919, t = 0, off = 0, wait = 0, was = false, stuck = 0, lone = 0, side = 0, last: V3 = [...T.body.p], hesitate = 0, haven = -1; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, count: Record<string, number> = {};
  for (; t < most; t += DT) {
    const b = T.body, p = b.p, life = T.life; let w = { ...STILL }, look: V3 = [0, -1, -0.01]; if (life.stage >= until || T.rising?.part === 'done') break; if (!life.alive) { log.push(`dead ${t.toFixed(0)}`); T.begin(p[0], p[2], 0); life.restart(); continue; } if (life.adult && !T.rising && !T.life.soft && how !== 'hold') T.rise(); const R = T.rising;
    if ((off -= DT) < 0) { off = 0.5 + r(); wait = how === 'clumsy' ? (r() - 0.5) * 1.1 : 0; } const walk = (x: number, z: number, run = false) => { const a = Math.atan2(x - p[0], z - p[2]) + wait + side; w.x = Math.sin(a); w.z = Math.cos(a); w.run = run; look = [Math.sin(a) * 9, -1, Math.cos(a) * 9]; }, toStem = (run: boolean) => { const n = T.footing.stems.near(p, 60, (q) => !q.lies && q.radii[0] > 0.5 && q.points[q.points.length - 1][1] > p[1] + 25); if (n) walk(n.middle[0], n.middle[2], run); };
    if (how === 'hold') { w = { x: 0.3, z: 1, up: 1, round: 0.2, run: false, leap: Math.floor(t * 2) % 2 === 1 && !was, hide: false }; was = Math.floor(t * 2) % 2 === 1; look = [0.3, -0.1, 1]; }
    else if (T.grip) { const o = Math.abs(Math.atan2(Math.sin(T.grip.roll), Math.cos(T.grip.roll))); if (how === 'clumsy') { if (o < 0.9) hesitate += DT; if (hesitate > 0.12 + 0.3 * r()) { w.leap = true; hesitate = 0; } } else w.leap = o < 0.6; }
    else if (R?.wet) {
      if (R.part === 'cross') { // over the pale straws in turn, by sight; into the water and out again if it slips
        const next = R.rafts.find((o) => !o.low && o.step === (R.last ? R.last.step + 1 : 0)), to = next ? R.spot(next, p[0], p[2]) : R.goal, d = Math.hypot(to.x - p[0], to.z - p[2]); let rest: V3 | null = null, q = 1e9; for (const f of R.holds) { const e = Math.hypot(f[0] - p[0], f[2] - p[2]); if (e < q) { q = e; rest = f; } }
        if (how === 'careless') { walk(R.goal.x, R.goal.z); if (r() < 0.05) w.leap = true; if (T.stem !== null) w.up = -1; }
        else if (T.stem !== null) { look = [to.x - p[0], -p[1], to.z - p[2]]; if (R.surge >= 0) w.up = p[1] < R.level + 13 ? 1 : 0; else if (T.high < 3) w.up = 1; else if (T.high > 11) w.up = -1; else if (T.aim?.dry && r() < quick) w.leap = true; }
        else if (T.swims && q < 9) walk(rest![0], rest![2], true); else if (T.swims) { let o = R.rafts[0], e = 1e9; for (const c of R.rafts) { const m = R.spot(c, p[0], p[2]), f = Math.hypot(m.x - p[0], m.z - p[2]); if (!c.low && f < e) { e = f; o = c; } } const m = R.spot(o, p[0], p[2]); walk(m.x, m.z, true); }
        else { // Along the straws to the nearer end of this stretch if the water is about to surge, or on to the next stretch by way of the stem between them.
          const on = R.under(p[0], p[2]), at = on && !on.low ? on : R.last, legs = R.holds, leg = at ? at.leg : 0, a = legs[leg], z = legs[leg + 1] ?? null, flee = R.surge >= 0; if (!flee) haven = -1; else if (haven < 0) haven = z && Math.hypot(z[0] - p[0], z[2] - p[2]) < Math.hypot(a[0] - p[0], a[2] - p[2]) ? leg + 1 : leg; const home = legs[Math.max(0, haven)]; let e: { x: number; z: number } = to;
          if (flee || (next && at && next.leg !== at.leg)) { const f = flee ? home : z!, hop = R.rafts.find((o) => !o.low && o.step === (at?.step ?? 0) + (flee && haven <= leg ? -1 : 1) && o.leg === leg); e = hop ? R.spot(hop, p[0], p[2]) : { x: f[0], z: f[2] }; } walk(e.x, e.z, flee);
          const k = Math.hypot(e.x - p[0], e.z - p[2]); if (T.aim && k > 4 && Math.hypot(T.aim.x - e.x, T.aim.z - e.z) < k - 3 && r() < quick * 2) w.leap = true; } }
    } else {
      const g = T.giant, still = life.stage === 2 && T.stem !== null && g.listening && how !== 'careless', flee = how !== 'careless' && !still && (T.threat > 0 || T.flood.phase === 'warn' || T.flood.phase === 'rise' || T.flood.phase === 'stand'), food = T.food();
      if (R) { if (T.stem === R.start.stem) w.up = 1; else if (T.stem !== null) w.up = -1; else walk(R.start.x, R.start.z); }
      else if (still) { /* it listens */ }
      else if (T.stem !== null) {
        if (flee && T.high < 34) w.up = 1; else if (flee) w.up = 0; else if (life.ready) w.up = -1;
        else if (life.stage === 0) w.up = -1;
        else if (life.stage === 2) { const q = T.blind(); if (!q) w.up = 0; else { const h = q.on; look = [h.x - p[0], 0, h.z - p[2]]; if (T.aim?.reaper && T.high > 13) { if (r() < quick) w.leap = true; } else if (T.upright(T.stem) !== T.upright(q.stem)) w.up = -1; else if (p[1] < h.y - 1) w.up = 1; else if ((lone += DT) > 6) { w.up = -1; if (lone > 9) lone = 0; } } }
        else if (food) { const d = Math.hypot(food.x - p[0], food.z - p[2]); look = [food.x - p[0] + wait * 3, food.y - p[1], food.z - p[2] + wait * 3]; if (T.high < 13) w.up = 1; else if (T.aim?.on && T.aim.far < 26 && r() < quick) w.leap = true; else if (T.high < 24) w.up = 0.5; else if (d > 45 && (lone += DT) > 9) { w.leap = true; lone = 0; } }
      } else if (flee && life.stage === 0 && T.flood.phase === 'low') { const f = T.foe; walk(p[0] * 2 - f.x, p[2] * 2 - f.z, true); } else if (flee) toStem(true);
      else if (life.ready) { const d = T.shelter(); if (d) { if (T.nearDen(life.length * 1.5)) w.hide = true; else walk(d[0], d[2]); } }
      else if (life.stage === 0) { if (food) { walk(food.x, food.z); if (T.aim?.on && r() < quick * 1.6) w.leap = true; } }
      else if (life.stage === 2) { const n = T.blind(); if (n) walk(n.x, n.z); }
      else if (food) { const n = T.perch(); if (n) walk(n.x, n.z); else walk(food.x, food.z); }
      if (T.stem === null && !w.hide && !T.catch && (stuck += DT) > 1.2) { side = Math.hypot(p[0] - last[0], p[2] - last[2]) < 1.5 ? (r() - 0.5) * 3 : 0; last = [...p]; stuck = 0; }
    }
    T.update(DT, w, look, true); if (!Number.isFinite(p[0] + p[1] + p[2])) throw new Error('lost at ' + t); for (const n of T.news.splice(0)) { count[n] = (count[n] ?? 0) + 1; if (/grown|ready|spring|floods|ashore|dead|boiled/.test(n)) log.push(`${n} ${t.toFixed(0)}`); }
  }
  return { t: Math.round(t), stage: T.life.stage, eaten: T.life.eaten, deaths: T.life.deaths, grown: T.life.adult, saved: T.rising?.part === 'done', count, log };
}
if (process.argv[1]?.endsWith('thicket.ts')) { const [how, seed = '1', stage = '0', until = '99', most = '900'] = process.argv.slice(2); console.log(how, seed, JSON.stringify(live(how as How, +most, +stage, +seed, +until))); }
