import { rng } from '../src/core/noise.ts';
import { ClosingIsland } from '../src/game/closing-island.ts';
import { Life } from '../src/game/life.ts';
import { HAPTODUS_STAGES, TideHunter } from '../src/game/tide-hunter.ts';
import type { Order } from '../src/game/tide-runner.ts';
import { HUMPS } from '../src/game/tide-wood.ts';

/** Plays "Haptodus" by the rules alone. `clumsy` reacts late and aims badly, `careless` looks out for nobody, and `hold`, `mash` and `idle` only press keys or none. */
export type How = 'careful' | 'clumsy' | 'careless' | 'hold' | 'mash' | 'idle';
/** The player itself. tools/garnett.cjs runs this very function inside the real game, so it may use nothing from outside but what it is given. */
export function player(how: How, r: () => number, humps: readonly { x: number; z: number }[]) {
  const still: Order = { x: 0, z: 0, run: false, creep: false, snap: false }, late: Order[] = []; let wind = 0, err = 0, side = 1, calm = 0;
  return (R: TideHunter, S: ClosingIsland | null, DT: number): Order => {
    const m = R.me, life = R.life; let o = still;
    if (how === 'hold') o = { x: 1, z: 0, run: true, creep: false, snap: true }; else if (how === 'mash') o = { x: r() - 0.5, z: r() - 0.5, run: r() < 0.5, creep: r() < 0.3, snap: r() < 0.2 };
    else if (how !== 'idle') {
      const d = R.danger, dist = (q: { x: number; z: number }) => Math.hypot(q.x - m.x, q.z - m.z), go = (q: { x: number; z: number }, run = false, creep = false): Order => { const a = Math.atan2(q.x - m.x, q.z - m.z) + err; return { x: Math.sin(a), z: Math.cos(a), run, creep, snap: false }; }; if ((wind -= DT) < 0) { wind = 0.5 + r(); err = how === 'clumsy' ? (r() - 0.5) * 0.6 : 0; if (r() < 0.2) side = -side; }
      const f = S ? S.aim(R) : R.food(), p = R.prey, strike = (q: Order): Order => ({ ...q, snap: how !== 'clumsy' || r() < 0.12 }), h = d.who;
      if (h && how !== 'careless') { const away = Math.atan2(m.x - h.x, m.z - h.z), q = R.refuge; o = h.mood === 'aim' || h.mood === 'strike' ? go({ x: m.x + Math.cos(away) * 90 * side, z: m.z - Math.sin(away) * 90 * side }, true) : R.hidden ? (S || life.stage === 2 ? (dist(q) > 14 ? go(q) : still) : still) : go(dist(q) > 20 ? q : { x: m.x + Math.sin(away) * 90, z: m.z + Math.cos(away) * 90 }, true); }
      else if (m.stuck) o = go(R.bank, false, true);
      else if (S) { if (!f) o = still; else if (S.phase === 'open') o = go(R.rounded(f), m.breath > 0.3); else if (p) o = strike(go(p)); else if (f.label === 'Small animal') o = { ...still, creep: true }; else if (f.label === 'Its meal') o = go(R.rounded(f)); else o = dist(f) > 14 ? go(R.rounded(f), how === 'careless' || dist(f) > 120) : { ...still, creep: true }; }
      else if (life.ready) { const q = R.refuge; o = R.safe ? still : go(R.route(R.rounded(q)), false); }
      else if (life.stage === 0) { const M = R.meals.find((q) => Math.hypot(q.x - m.x, q.z - m.z) < 280), stare = how !== 'careless' && !!M && (M.phase === 'lift' || M.phase === 'look'); if (p) o = strike(stare ? still : go(p)); else if (stare || !f) o = still; else if (f.label === 'Scrap of fish' || dist(f) > 120) o = go(R.rounded(f)); }
      else if (life.stage === 1) { if (p) o = strike(go(p)); else if (f?.label === 'Lie in wait here') { calm = dist(f) < (how === 'clumsy' ? 15 : 9) ? 4 : calm - DT; o = calm > 0 && dist(f) < 30 ? { ...still, creep: true } : go(R.rounded(f), false, dist(f) < 30 && how !== 'clumsy'); } else if (f) { o = R.quarry.some((q) => q.bold > 0 && dist(q) < 90) ? { ...still, creep: true } : go(R.rounded(f), dist(f) < 160); } }
      else if (f) { const on = R.onHump; if (p) o = strike(go(p, true)); else if (f.label === 'Small animal') o = go(f, m.breath > 0.2); else o = on >= 0 && f.x === humps[on].x ? (dist(f) > 20 ? go(f) : still) : go(R.route(f), R.cutIn(humps.findIndex((q) => q.x === f.x)) < dist(f) / R.pace.walk * 1.5); }
    }
    if (how === 'clumsy') { late.push(o); return late.length > 8 ? late.shift()! : still; } return o;
  };
}
/** `last` plays the last chapter instead of the sizes before it. */
export function live(how: How, seed: number, max = 900, from = 0, last = false) {
  const r = rng(seed), life = new Life({ stage: last ? 3 : from }, HAPTODUS_STAGES), R = new TideHunter(life); R.r = rng(seed * 31 + 7); R.begin(); const S = last ? new ClosingIsland() : null; if (S) R.strand(S); const DT = 1 / 30, play = player(how, r, HUMPS), grew: number[] = [], count: Record<string, number> = {}; let t = 0;
  for (; t < max && (S ? S.phase !== 'over' : !life.adult); t += DT) {
    const m = R.me; if (!life.alive) { R.begin(); continue; } const o = play(R, S, DT); const was = life.stage; R.update(DT, o, true); for (const n of [...R.news.splice(0), ...(S ? S.news.splice(0) : [])]) { count[n] = (count[n] ?? 0) + 1; } if (life.stage > was) grew.push(Math.round(t));
    if (process.env.TRAIL && t > Number(process.env.TRAIL) && t < Number(process.env.TRAIL) + 40 && Math.round(t * 30) % (Number(process.env.EVERY) || 30) === 0) { const f = S ? S.aim(R) : R.food(), g = R.great; console.log(t.toFixed(0), `me ${m.x | 0},${m.z | 0} v${m.speed | 0} b${m.breath.toFixed(1)}`, f && `${f.label} ${Math.hypot(f.x - m.x, f.z - m.z) | 0}`, `lvl ${R.level.toFixed(0)} ${R.word}`, `eat ${life.food}`, S ? `${S.doing} n${S.notice.toFixed(1)} g${Math.hypot(g.x - m.x, g.z - m.z) | 0} @${g.x | 0},${g.z | 0} v${g.speed | 0} ${g.mood} hid${R.hidden}` : R.meals.map((q) => `${q.phase} ${q.notice.toFixed(1)}`).join(' '), `to ${o.x.toFixed(1)},${o.z.toFixed(1)}${o.run ? 'R' : ''}${o.creep ? 'C' : ''}${o.snap ? 'S' : ''} f ${f ? `${f.x | 0},${f.z | 0}` : ''} ref ${R.refuge.x | 0},${R.refuge.z | 0}`); }
  } return { t: Math.round(t), grew, deaths: life.deaths, stage: life.stage, count, over: S?.phase === 'over' };
}
if (process.argv[1]?.endsWith('scrap-player.ts')) for (const how of (process.argv[2] ? process.argv[2].split(',') : ['careful', 'clumsy', 'careless', 'hold', 'mash']) as How[]) for (const s of (process.env.SEEDS ?? '1,2,3').split(',').map(Number)) { const q = live(how, s, Number(process.env.MAX ?? 400), Number(process.env.FROM ?? 0), !!process.env.LAST); console.log(how, q.t, q.grew.join('/'), `deaths ${q.deaths} stage ${q.stage} ${q.over ? 'DONE' : ''}`, Object.entries(q.count).map(([k, v]) => `${k} ${v}`).join(', ')); }
