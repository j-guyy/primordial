import { Life } from '../src/game/life.ts';
import { EDGE, KIMBERELLA_STAGES, Raker, type Hand } from '../src/game/raker.ts';
import { Climb, loose, SHEETS } from '../src/game/sand-climb.ts';
import { rng, wrapAngle } from '../src/core/noise.ts';

/** Plays whole lives of Kimberella by the rules alone. `careful` watches the swing, the sand and the water, `careless` never minds any danger, `clumsy` is late and aims badly, `hold` keeps keys down. */
export type Style = 'careful' | 'careless' | 'clumsy' | 'hold' | 'mash';
export interface Tale { t: number; deaths: number; stages: number[]; done: boolean; tries: number; news: Record<string, number>; ends: string[] }
/** What its hands do, from one moment to the next. The whole-life player in the browser (`tools/mat.cjs`) has the same hands. */
export function raking(style: Style, seed: number): (R: Raker, life: Life, t: number, dt: number) => Hand {
  const r = rng(seed * 11 + 5), none: Hand = { x: 0, z: 0, side: 0, run: false, hold: false, rake: false }; let err = 0, wait = 0, move = 0, flip = 1, beat = 0, spent = 0;
  return (R, life, t, dt) => {
    const m = R.me, S = R.sky, o: Hand = { ...none }; if (Math.floor(t * 2) !== Math.floor((t - dt) * 2)) err = (r() - 0.5) * (style === 'clumsy' ? 0.8 : 0.15); const C = R.climb, to = (x: number, z: number) => { const a = Math.atan2(x - m.x, z - m.z) + err; o.x = Math.sin(a); o.z = Math.cos(a); };
    if (style === 'hold') { o.rake = true; o.hold = t % 20 > 10; o.z = t % 9 > 5 ? 1 : 0; } else if (style === 'mash') { o.rake = r() < 0.5; o.hold = r() < 0.2; if (r() < 0.3) { o.x = r() - 0.5; o.z = r() - 0.5; } o.side = r() * 2 - 1; }
    else if (C) { if (C.phase === 'climb') { if (style !== 'careless' && C.wave < 0.35 && C.wave > -1.5) o.hold = true; else { const s = SHEETS.find((q) => q.y > C.y - 1), aim = s ? s.gap : 30, need = aim - C.u, close = s && s.y - C.y < 7; let side = Math.sign(need) || 1; if (Math.abs(need) < 7 && !close) side = Math.sign(Math.sin(C.y / 2.4)) || 1; if (close && Math.abs(need) < 4) side = Math.sign(C.way) || 1; const want = side * (s && Math.abs(need) > (s.y - C.y) * 1.6 ? 1.3 : 0.75) + err * 0.5; o.side = Math.max(-1, Math.min(1, (want - C.way) * 4)); o.z = 1; void loose; } } }
    else if (m.over) { beat += dt; if (beat > (style === 'clumsy' ? 0.42 : 0.26)) { beat = 0; flip = -flip; } o.side = flip; }
    else {
      const clod = R.clods.find((c) => !c.done && c.t < 0.7 && Math.hypot(c.x - m.x, c.z - m.z) < c.r + 0.8), pull = S.g > 0.15 || Math.abs(m.tip) > 0.25, foe = R.kin.find((k) => (k.mood === 'rear' || k.mood === 'push') && Math.hypot(k.x - m.x, k.z - m.z) < 30);
      if (style !== 'careless' && life.stage === 0 && clod) o.hold = true; else if (style !== 'careless' && life.stage > 0 && pull) { const s = m.tip > 0 || S.g > 0.15 ? -1 : 1; o.x = Math.sin(S.way) * s; o.z = Math.cos(S.way) * s; o.hold = true; if (S.g < 0.15 && Math.abs(m.tip) < 0.3) o.x = o.z = 0; } else if (style !== 'careless' && foe) { to(foe.x, foe.z); o.run = true; }
      else if (wait > 0) wait -= dt; else if (R.fan) { spent = 0; const h = R.head, ahead = Math.abs(h); o.rake = ahead > EDGE + (style === 'clumsy' ? -0.12 : 0.08) && Math.sign(h) !== R.fan.last && r() < 0.5; } else { const q = R.offer(), f = R.food(); spent += dt; if (q.fresh >= 0.85 && q.food > (life.stage === 2 ? 0.55 : 0.35) && m.speed < 99 && (life.stage < 2 || !f || Math.hypot(f.at.x - m.x, f.at.z - m.z) < 4 || spent > 9)) { o.rake = Math.abs(R.head) > EDGE + 0.05 && r() < 0.5; spent = Math.min(spent, 3); } else if (f) { const d = Math.hypot(f.at.x - m.x, f.at.z - m.z); if (d > 0.8 + R.L * 0.15) to(f.at.x, f.at.z); else { const th = Math.atan2(-m.x + f.at.x, -m.z + f.at.z); o.x = Math.sin(th + move); o.z = Math.cos(th + move); move += dt * 2; } } }
    }
    return o;
  };
}
export function rake(style: Style, seed = 1, limit = 900, stage = 0): Tale {
  const life = new Life({ stage, scar: 0, deaths: 0, eaten: 0 } as never, KIMBERELLA_STAGES), R = new Raker(life, seed), dt = 1 / 30, late = style === 'clumsy' ? 7 : style === 'careful' ? 4 : 3, queue: Hand[] = [], T: Tale = { t: 0, deaths: 0, stages: [], done: false, tries: 0, news: {}, ends: [] }; R.begin(); let wait = 0; const hand = raking(style, seed);
  const none: Hand = { x: 0, z: 0, side: 0, run: false, hold: false, rake: false }; let t = 0; if (stage === 3) R.launch(new Climb());
  for (; t < limit; t += dt) {
    const o = hand(R, life, t, dt);
    queue.push(o); R.update(dt, queue.length > late ? queue.shift()! : none, true);
    for (const n of R.news.splice(0)) { const k = n.split(':')[0]; if (!k) continue; T.news[k] = (T.news[k] ?? 0) + 1; if (['taken', 'starved', 'smothered'].includes(k)) { T.deaths++; T.ends.push(`${k}@${Math.round(t)}`); wait = 2; } if (k === 'grown') { T.stages.push(Math.round(t)); if (life.adult) R.launch(new Climb()); } }
    if (R.climb) { for (const n of R.climb.news.splice(0)) T.ends.push(`${n}@${Math.round(t)}`); if (R.climb.gone) { R.climb.gone = false; R.climb.begin(R); } if (R.climb.phase === 'over') { T.done = true; break; } } if (!life.alive && (wait -= dt) <= 0) { R.begin(); queue.length = 0; }
  }
  T.t = Math.round(t); T.tries = R.climb?.tries ?? 0; void wrapAngle; return T;
}
