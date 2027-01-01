import { rng } from '../src/core/noise.ts';
import { HEAPS, nearest, TREES } from '../src/game/drowned-wood.ts';
import { Groenlandaspis, GROENLANDASPIS_STAGES, IDLE, type Wish } from '../src/game/groenlandaspis.ts';
import { Life } from '../src/game/life.ts';

/** Plays Groenlandaspis by the rules alone. `clumsy` reacts late and aims badly, `careless` never looks out for the shark, `open` dodges but never uses a trunk, and `hold`, `circle` and `mash` only press keys. */
export type How = 'careful' | 'clumsy' | 'careless' | 'open' | 'hold' | 'circle' | 'mash';
export function live(how: How, seed: number, max = 600) {
  const r = rng(seed), life = new Life(null, GROENLANDASPIS_STAGES), G = new Groenlandaspis(life, seed * 31 + 7); G.begin(); const DT = 1 / 30, late: Wish[] = [], count: Record<string, number> = {}; let t = 0, err = 0, wind = 0, side = 1; const trail: string[] = [];
  for (; t < max && !life.adult; t += DT) {
    const m = G.me, s = G.shark; if (!life.alive) { G.begin(); continue; } let o: Wish = IDLE; const go = (p: { x: number; z: number }, dash = false, dig = false): Wish => { const a = Math.atan2(p.x - m.x, p.z - m.z) + err; return { x: Math.sin(a), z: Math.cos(a), dig, rise: false, dash }; };
    if ((wind -= DT) < 0) { wind = 0.5 + r(); err = how === 'clumsy' ? (r() - 0.5) * 0.7 : 0; if (r() < 0.3) side = -side; }
    if (how === 'hold') o = { x: 0.7, z: 0.7, dig: false, rise: false, dash: true }; else if (how === 'mash') o = { x: r() - 0.5, z: r() - 0.5, dig: r() < 0.5, rise: r() < 0.2, dash: r() < 0.5 };
    else if (how === 'circle') { const k = nearest(m.x, m.z, TREES), a = Math.atan2(m.x - k.x, m.z - k.z) + 0.6; o = go({ x: k.x + Math.sin(a) * (k.r + 12), z: k.z + Math.cos(a) * (k.r + 12) }, true, false); o.dig = false; }
    else {
      const f = G.food(); if (s.after && how !== 'careless') { const away = Math.atan2(m.x - s.x, m.z - s.z), q = G.shelter, far = Math.hypot(q.x - m.x, q.z - m.z); o = how === 'open' ? (s.mood === 'aim' || s.mood === 'rush' ? go({ x: m.x + Math.cos(away) * 90 * side, z: m.z - Math.sin(away) * 90 * side }, true) : go({ x: m.x + Math.sin(away) * 90, z: m.z + Math.cos(away) * 90 })) : (s.mood === 'aim' || s.mood === 'rush') && !G.hidden && far > 45 ? go({ x: m.x + Math.cos(away) * 90 * side, z: m.z - Math.sin(away) * 90 * side }, true) : far < 6 ? IDLE : around(G, q, go, true); }
      else if (f) { const d = Math.hypot(f.x - m.x, f.z - m.z), h = HEAPS[G.at]; o = f.label === 'Food' ? around(G, f, go, d > 30) : h && G.stores[G.at].left > 0 ? { ...IDLE, dig: true } : around(G, f, go, false); }
    }
    if (how === 'clumsy') { late.push(o); o = late.length > 8 ? late.shift()! : IDLE; } G.update(DT, o, true); for (const n of G.news.splice(0)) count[n] = (count[n] ?? 0) + 1;
    if (process.env.TRAIL && t > Number(process.env.TRAIL) && t < Number(process.env.TRAIL) + 30 && Math.round(t * 30) % 15 === 0) trail.push(`${t.toFixed(1)} me ${m.x | 0},${m.z | 0} v${m.speed | 0} sh ${s.x | 0},${s.z | 0} ${s.mood} v${s.speed | 0} d${Math.hypot(s.x - m.x, s.z - m.z) | 0} ${G.hidden ? 'hid' : ''} lost ${s.lost.toFixed(1)} food ${life.food} at ${G.at} ${G.food()?.label}`);
  } return { t: Math.round(t), deaths: life.deaths, eaten: life.eaten, done: life.adult, count, trail };
}
/** Goes round the foot of a trunk that is in the way. */
function around(G: Groenlandaspis, p: { x: number; z: number }, go: (p: { x: number; z: number }, dash?: boolean) => Wish, dash: boolean): Wish { const m = G.me, k = TREES.find((t) => { const vx = p.x - m.x, vz = p.z - m.z, l = vx * vx + vz * vz || 1, u = Math.max(0, Math.min(1, ((t.x - m.x) * vx + (t.z - m.z) * vz) / l)); return Math.hypot(m.x + vx * u - t.x, m.z + vz * u - t.z) < t.r + 2; }); if (!k) return go(p, dash); const a = Math.atan2(m.x - k.x, m.z - k.z), b = Math.atan2(p.x - k.x, p.z - k.z), d = Math.atan2(Math.sin(b - a), Math.cos(b - a)), c = a + Math.sign(d) * Math.min(Math.abs(d), 0.6); return go({ x: k.x + Math.sin(c) * (k.r + 10), z: k.z + Math.cos(c) * (k.r + 10) }, dash); }

if (process.argv[1]?.endsWith('cairo-player.ts')) for (const how of (process.argv[2] ? [process.argv[2]] : ['careful', 'clumsy', 'careless', 'open', 'hold', 'circle', 'mash']) as How[]) for (const s of (process.env.SEEDS ?? '1,2,3,4').split(',').map(Number)) { const q = live(how, s, 400); if (q.trail.length) console.log(q.trail.join('\n')); console.log(how, q.t, q.done ? 'done' : 'not done', `deaths ${q.deaths} ate ${q.eaten}`, JSON.stringify(q.count)); }
