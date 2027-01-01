import { rng } from '../src/core/noise.ts';
import { BareGround } from '../src/game/bare-ground.ts';
import { Life } from '../src/game/life.ts';
import { IANTHASAURUS_STAGES, SailWalker } from '../src/game/sail-walker.ts';
import type { Order } from '../src/game/tide-runner.ts';

/** Plays Ianthasaurus by the rules alone. `clumsy` reacts late and aims badly, `careless` looks out for nobody. `hold`, `mash`, `idle`, `edge`, `side` and `dash` only press keys or none, or one way of standing. */
export type How = 'careful' | 'clumsy' | 'careless' | 'hold' | 'mash' | 'idle' | 'edge' | 'side' | 'dash';
/** The player itself. tools/garnett.cjs runs this very function inside the real game, so it may use nothing from outside but what it is given. */
export function player(how: How, r: () => number) {
  const still: Order = { x: 0, z: 0, run: false, creep: false, snap: false }, late: Order[] = []; let wind = 0, err = 0, side = 1, low = false;
  return (R: SailWalker, S: BareGround | null, DT: number): Order => {
    const m = R.me, life = R.life; let o = still; const dist = (q: { x: number; z: number }) => Math.hypot(q.x - m.x, q.z - m.z), go = (q: { x: number; z: number }, run = false): Order => { const a = Math.atan2(q.x - m.x, q.z - m.z) + err; return { x: Math.sin(a), z: Math.cos(a), run, creep: false, snap: false }; };
    if (how === 'hold') o = { x: 1, z: 0, run: true, creep: false, snap: true }; else if (how === 'mash') o = { x: r() - 0.5, z: r() - 0.5, run: r() < 0.5, creep: r() < 0.3, snap: r() < 0.2, show: r() < 0.2 };
    else if (how === 'dash') { const f = S?.aim(R); o = f ? go(f, true) : still; } else if (how !== 'idle') {
      if ((wind -= DT) < 0) { wind = 0.5 + r(); err = how === 'clumsy' ? (r() - 0.5) * 0.6 : 0; if (r() < 0.3) side = -side; } if (S) low = S.heed > (low ? 0.12 : 0.35);
      const d = R.danger, h = d.who, p = R.prey, f = S ? S.aim(R) : R.food(), EDGE = { ...still, creep: true }, SHOW = { ...still, show: true }, strike = (q: Order): Order => ({ ...q, snap: how !== 'clumsy' || r() < 0.12 }), aside = (q: { x: number; z: number }) => { const a = Math.atan2(m.x - q.x, m.z - q.z); return go({ x: m.x + Math.cos(a) * 90 * side, z: m.z - Math.sin(a) * 90 * side }, true); };
      if (S?.phase === 'meet') o = dist(R.sails[0]) > 170 ? go(R.sails[0]) : SHOW;
      else if (h && how !== 'careless') {
        const q = R.refuge; if (h.mood === 'aim' || h.mood === 'strike') o = aside(h); else if (life.stage === 0) o = R.hidden ? still : go(dist(q) > 14 ? q : { x: m.x + m.x - h.x, z: m.z + m.z - h.z }, true);
        else if (S) o = how === 'edge' ? EDGE : how === 'side' ? SHOW : dist(h) < 235 ? SHOW : EDGE; else if (how === 'edge' || h.kind === 'ophiacodon' || life.stage < 2) { if (dist(h) > 150 || R.veil > 0) o = EDGE; else o = go({ x: m.x + m.x - h.x, z: m.z + m.z - h.z }, true); } else o = dist(h) > 210 && how !== 'side' ? EDGE : SHOW;
      } else if (m.stuck) o = { ...go(R.bank), creep: true }; else if (S) o = how !== 'careless' && low ? EDGE : f ? go(f) : still;
      else if (life.ready) o = R.safe ? still : go(R.route(R.refuge));
      else if (p && 'act' in p && (p as { kind: string }).kind === 'scorpion' && how !== 'careless') { o = R.open(p as never) ? strike(go(p)) : still; }
      else if (p) o = strike(go(p, 'dash' in p)); else if (f) { const c = R.critters.find((q) => !q.gone && q.kind === 'scorpion' && dist(q) < 120); if (c && how !== 'careless') { const k = Math.hypot(c.x - R.mouth.x, c.z - R.mouth.z); o = R.open(c) ? go(c) : k < 17 ? go({ x: 2 * m.x - c.x, z: 2 * m.z - c.z }) : k > 24 ? go(c) : still; } else o = go(R.rounded(f), f.label === 'Cockroach'); }
    }
    if (how === 'clumsy') { late.push(o); return late.length > 8 ? late.shift()! : still; } return o;
  };
}
/** `last` plays the last chapter instead of the sizes before it. */
export function live(how: How, seed: number, max = 900, from = 0, last = false) {
  const r = rng(seed), life = new Life({ stage: last ? 3 : from }, IANTHASAURUS_STAGES), R = new SailWalker(life); R.r = rng(seed * 31 + 7); R.begin(); const S = last ? new BareGround() : null; if (S) R.cross(S); const DT = 1 / 30, play = player(how, r), grew: number[] = [], count: Record<string, number> = {}; let t = 0;
  for (; t < max && (S ? S.phase !== 'over' : !life.adult); t += DT) {
    const m = R.me; if (!life.alive) { R.begin(); continue; } const o = play(R, S, DT), was = life.stage; R.update(DT, o, true); for (const n of [...R.news.splice(0), ...(S ? S.news.splice(0) : [])]) count[n] = (count[n] ?? 0) + 1; if (life.stage > was) grew.push(Math.round(t));
    if (process.env.TRAIL && t > Number(process.env.TRAIL) && t < Number(process.env.TRAIL) + 40 && Math.round(t * 30) % (Number(process.env.EVERY) || 30) === 0) { const f = S ? S.aim(R) : R.food(), h = R.danger.who; console.log(t.toFixed(1), `me ${m.x | 0},${m.z | 0} y${m.yaw.toFixed(1)} v${m.speed | 0} b${m.breath.toFixed(1)}`, f && `${f.label} ${Math.hypot(f.x - m.x, f.z - m.z) | 0}`, `eat ${life.food} veil ${R.veil.toFixed(1)} flare ${R.flare.toFixed(1)}`, h ? `${h.kind} ${h.mood} ${Math.hypot(h.x - m.x, h.z - m.z) | 0} n${h.nerve?.toFixed(1)}` : '', S ? S.guards.map((g) => `${g.doing} ${g.heed.toFixed(1)} ${Math.hypot(g.h.x - m.x, g.h.z - m.z) | 0}`).join(' | ') : '', `to ${o.x.toFixed(1)},${o.z.toFixed(1)}${o.run ? 'R' : ''}${o.creep ? 'E' : ''}${o.show ? 'F' : ''}${o.snap ? 'S' : ''}`); }
  } R.bare?.end(); return { t: Math.round(t), grew, deaths: life.deaths, stage: life.stage, count, over: S?.phase === 'over' };
}
if (process.argv[1]?.endsWith('sail-player.ts')) for (const how of (process.argv[2] ? process.argv[2].split(',') : ['careful', 'clumsy', 'careless', 'hold', 'mash']) as How[]) for (const s of (process.env.SEEDS ?? '1,2,3').split(',').map(Number)) { const q = live(how, s, Number(process.env.MAX ?? 400), Number(process.env.FROM ?? 0), !!process.env.LAST); console.log(how, q.t, q.grew.join('/'), `deaths ${q.deaths} stage ${q.stage} ${q.over ? 'DONE' : ''}`, Object.entries(q.count).map(([k, v]) => `${k} ${v}`).join(', ')); }
