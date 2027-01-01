import { rng } from '../src/core/noise.ts';
import { Groenlandaspis, GROENLANDASPIS_STAGES } from '../src/game/groenlandaspis.ts';
import { Life } from '../src/game/life.ts';
import { type How, mind } from './cairo-mind.ts';

/** Plays the pool, the river and the way out by the rules alone, one at a time. */
export type Part = 'pool' | 'river' | 'way';
export function stretch(part: Part, how: How, seed: number, max = 300) {
  const r = rng(seed * 17 + 5), life = new Life(null, GROENLANDASPIS_STAGES); life.stage = part === 'pool' ? 0 : part === 'river' ? 1 : 3; const G = new Groenlandaspis(life, seed * 31 + 7), from = life.stage; if (part === 'way') G.launch(); else G.begin(); const DT = 1 / 30, think = mind(how, r), count: Record<string, number> = {}; let t = 0; const trail: string[] = [];
  const over = () => (part === 'way' ? G.way!.done : life.stage > from);
  for (; t < max && !over(); t += DT) {
    if (!life.alive) { G.begin(); continue; } const m = G.me; G.update(DT, think(G, DT), true); for (const n of G.news.splice(0)) count[n] = (count[n] ?? 0) + 1; if (G.way && count.shut && G.way.t > 0 && G.way.sill >= 0 && G.way.left < 0) G.way.again(m, life.length);
    if (process.env.TRAIL && Math.round(t * 30) % 30 === 0 && t < Number(process.env.TRAIL)) trail.push(`${t.toFixed(0)} me ${m.x | 0},${m.y.toFixed(0)},${m.z | 0} v${m.speed | 0} food ${life.food} ${part === 'river' ? `held ${G.river.held.toFixed(1)} at ${G.river.at}` : part === 'pool' ? `under ${G.pool.under} ${G.pool.hunter.mood} f ${JSON.stringify(G.pool.food(m))} roof ${G.pool.roofs[4].left}` : `lev ${G.way!.level.toFixed(0)} best ${G.way!.best | 0} left ${G.way!.left.toFixed(0)} ${G.way!.shark.mood}`}`);
  } return { t: Math.round(t), deaths: life.deaths, done: over(), count, trail, tries: G.way?.tries ?? 0 };
}
if (process.argv[1]?.endsWith('cairo-young.ts')) for (const part of (process.argv[2] ? [process.argv[2]] : ['pool', 'river', 'way']) as Part[]) for (const how of (process.argv[3] ? [process.argv[3]] : ['careful', 'clumsy', 'careless', 'hold', 'rise', 'mash', 'lost']) as How[]) for (const s of (process.env.SEEDS ?? '1,2,3').split(',').map(Number)) { const q = stretch(part, how, s); if (q.trail.length) console.log(q.trail.join('\n')); console.log(part, how, q.t, q.done ? 'done' : 'NOT done', `deaths ${q.deaths}`, JSON.stringify(q.count)); }
