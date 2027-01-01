import { rng, wrapAngle } from '../src/core/noise.ts';
import { Life } from '../src/game/life.ts';
import { PETROLACOSAURUS_STAGES, TideRunner, type Order } from '../src/game/tide-runner.ts';
import { BANK, DANCES, out, soft } from '../src/game/tide-wood.ts';

/** Plays Petrolacosaurus by the rules alone, without the game round it. `clumsy` reacts late and aims badly, `careless` never looks out for anybody, and `hold` and `mash` only press keys. */
export type How = 'careful' | 'clumsy' | 'careless' | 'hold' | 'mash';
export function live(how: How, seed: number, max = 900, from = 0) {
  const r = rng(seed), life = new Life({ stage: from }, PETROLACOSAURUS_STAGES), R = new TideRunner(life); (R as unknown as { r: () => number }).r = rng(seed * 31 + 7); R.begin(); const DT = 1 / 30, late: Order[] = [], grew: number[] = [], count: Record<string, number> = {}, still: Order = { x: 0, z: 0, run: false, creep: false, snap: false }; let t = 0, wind = 0, err = 0, side = 1;
  const trail: string[] = []; for (; t < max && !life.adult; t += DT) {
    const m = R.me; let o = still; if (!life.alive) { R.begin(); continue; }
    if (how === 'hold') o = { x: 1, z: 0, run: true, creep: false, snap: true }; else if (how === 'mash') o = { x: r() - 0.5, z: r() - 0.5, run: r() < 0.5, creep: r() < 0.3, snap: r() < 0.2 };
    else {
      const f = R.food(), d = R.danger, go = (q: { x: number; z: number }, run: boolean, creep = false): Order => { const a = Math.atan2(q.x - m.x, q.z - m.z) + err; return { x: Math.sin(a), z: Math.cos(a), run, creep, snap: false }; }; if ((wind -= DT) < 0) { wind = 0.5 + r(); err = how === 'clumsy' ? (r() - 0.5) * 0.6 : 0; if (r() < 0.2) side = -side; }
      if (d.who && how !== 'careless') { const h = d.who, away = Math.atan2(m.x - h.x, m.z - h.z), on = { x: m.x + Math.sin(away) * 90, z: m.z + Math.cos(away) * 90 }, q = R.refuge, near = Math.hypot(q.x - m.x, q.z - m.z), mud = out(m.x, m.z) > BANK && R.dry && R.left > 8; o = h.mood === 'aim' ? go({ x: m.x + Math.cos(away) * 90 * side, z: m.z - Math.sin(away) * 90 * side }, true) : R.safe ? still : near < 500 && !mud ? go(q, true) : go(on, true); }
      else if (m.stuck) o = go(R.bank, false, true); else if (life.ready) { const q = R.refuge; o = R.safe ? still : go(R.route(q), m.breath > 0.4 && Math.hypot(q.x - m.x, q.z - m.z) > 90); } else if ((R.left < 6 || !R.dry) && out(m.x, m.z) > -20 && R.word !== 'falling') o = go({ x: R.bank.x - 80, z: R.bank.z }, true);
      else if (f) { const v = R.route(f), far = Math.hypot(f.x - m.x, f.z - m.z), sinks = soft(m.x, m.z) > R.hold; if (R.prey) o = { ...go(R.prey, false), snap: how !== 'clumsy' || r() < 0.12 }; else if (f.label === 'Swarm' && far < 40) { const a = Math.atan2(m.x - f.x, m.z - f.z) + 0.9; o = go({ x: f.x + Math.sin(a) * 22, z: f.z + Math.cos(a) * 22 }, sinks && m.sunk > 0.25 && m.breath > 0.1); } else o = go(v, how === 'clumsy' && far < 50 && !sinks ? false : sinks || m.breath > 0.55 || (f.label === 'Large insect' && far < 130)); }
    }
    if (how === 'clumsy') { late.push(o); o = late.length > 8 ? late.shift()! : still; } const was = life.stage; R.update(DT, o, true); for (const n of R.news.splice(0)) { count[n] = (count[n] ?? 0) + 1; } if (process.env.TRAIL && t > Number(process.env.TRAIL) && t < Number(process.env.TRAIL) + 20 && Math.round(t * 30) % (Number(process.env.EVERY) || 20) === 0) trail.push(`${o.x.toFixed(1)},${o.z.toFixed(1)}${o.run ? "R" : ""}${o.snap ? "S" : ""} d${(Math.hypot((R.food()?.x ?? 0) - m.x, (R.food()?.z ?? 0) - m.z)) | 0} ${t.toFixed(0)} ${m.x | 0},${m.z | 0} v${m.speed | 0} s${m.sunk.toFixed(1)}${m.stuck} ${R.word} ${R.left | 0} f${life.food} ${JSON.stringify(R.food())} ${R.prey?.kind}`); if (life.stage > was) grew.push(Math.round(t));
  } return { t: Math.round(t), grew, deaths: life.deaths, stage: life.stage, eaten: life.eaten, count, trail };
}
void DANCES; void wrapAngle;
if (process.argv[1]?.endsWith('tide-player.ts')) for (const how of (process.argv[2] ? [process.argv[2]] : ['careful', 'clumsy', 'careless', 'hold', 'mash']) as How[]) for (const s of (process.env.SEEDS ?? '1,2,3,4').split(',').map(Number)) { const q = live(how, s, how === 'hold' || how === 'mash' ? 200 : 700); console.log(q.trail.join('\n'), how, q.t, q.grew.join('/'), `deaths ${q.deaths}`, `stage ${q.stage}`, ['caught', 'missed', 'loose', 'flew', 'stuck', 'mired', 'swept', 'seen:haptodus', 'seen:ophiacodon', 'bogged', 'shut', 'dodged', 'hurt:haptodus', 'hurt:ophiacodon', 'stuck', 'dance', 'drink', 'bark'].map((k) => `${k} ${q.count[k] ?? 0}`).join(' ')); }
