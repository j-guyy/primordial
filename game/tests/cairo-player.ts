import { rng } from '../src/core/noise.ts';
import { Groenlandaspis, GROENLANDASPIS_STAGES } from '../src/game/groenlandaspis.ts';
import { Life } from '../src/game/life.ts';
import { type How, mind } from './cairo-mind.ts';

/** Plays the flooded wood by the rules alone. */
export function live(how: How, seed: number, max = 600) {
  const r = rng(seed), life = new Life({ stage: 2 }, GROENLANDASPIS_STAGES), G = new Groenlandaspis(life, seed * 31 + 7); G.begin(); const DT = 1 / 30, think = mind(how, r), count: Record<string, number> = {}; let t = 0; const trail: string[] = [];
  for (; t < max && !life.adult; t += DT) {
    const m = G.me, s = G.shark; if (!life.alive) { G.begin(); continue; }
    G.update(DT, think(G, DT), true); for (const n of G.news.splice(0)) count[n] = (count[n] ?? 0) + 1;
    if (process.env.TRAIL && t > Number(process.env.TRAIL) && t < Number(process.env.TRAIL) + 30 && Math.round(t * 30) % 15 === 0) trail.push(`${t.toFixed(1)} me ${m.x | 0},${m.z | 0} v${m.speed | 0} sh ${s.x | 0},${s.z | 0} ${s.mood} v${s.speed | 0} d${Math.hypot(s.x - m.x, s.z - m.z) | 0} ${G.hidden ? 'hid' : ''} lost ${s.lost.toFixed(1)} food ${life.food} at ${G.at} ${G.food()?.label}`);
  } return { t: Math.round(t), deaths: life.deaths, eaten: life.eaten, done: life.adult, count, trail };
}
if (process.argv[1]?.endsWith('cairo-player.ts')) for (const how of (process.argv[2] ? [process.argv[2]] : ['careful', 'clumsy', 'careless', 'open', 'hold', 'circle', 'mash']) as How[]) for (const s of (process.env.SEEDS ?? '1,2,3,4').split(',').map(Number)) { const q = live(how, s, 400); if (q.trail.length) console.log(q.trail.join('\n')); console.log(how, q.t, q.done ? 'done' : 'not done', `deaths ${q.deaths} ate ${q.eaten}`, JSON.stringify(q.count)); }
