import { Life } from '../src/game/life.ts';
import { AIRLESS, BARE, FRESH, IKARIA_STAGES, sand, Taster, type Wish } from '../src/game/taster.ts';
import { Feast, NEED } from '../src/game/feast.ts';
import { rng, wrapAngle } from '../src/core/noise.ts';

/** Plays whole lives of Ikaria by the rules alone. `careful` minds air and surges, `careless` does not, `clumsy` is late and aims badly, `hold` goes straight ahead. */
export type Style = 'careful' | 'careless' | 'clumsy' | 'hold' | 'mash';
export interface Tale { t: number; deaths: number; stages: number[]; done: boolean; tries: number; news: Record<string, number>; ends: string[] }
/** What it does from one moment to the next. The whole-life player in the browser (`tools/mat.cjs`) does the same. */
export function tasting(style: Style, seed: number): (R: Taster, life: Life, t: number, dt: number) => Wish {
  const r = rng(seed * 13 + 5), none: Wish = { x: 0, z: 0, run: false }; let err = 0, gasp = false;
  return (R, life, t, dt) => {
    const seek = (ok: (s: number) => boolean): { x: number; z: number } | null => { const m = R.me; for (let i = 1; i < 260; i++) { const a = i * 2.4, d = 0.24 * Math.sqrt(i), x = m.x + Math.sin(a) * d, z = m.z + Math.cos(a) * d; if (ok(R.over(x, z))) return { x, z }; } return null; };
    const m = R.me, S = R.sky, o: Wish = { ...none }, F = R.feast; if (Math.floor(t * 2) !== Math.floor((t - dt) * 2)) err = (r() - 0.5) * (style === 'clumsy' ? 1 : 0.2); const go = (a: number) => { o.x = Math.sin(a + err); o.z = Math.cos(a + err); }, to = (q: { x: number; z: number }) => go(Math.atan2(q.x - m.x, q.z - m.z)), nose = () => { let k = 0; for (let i = 1; i < 24; i++) if (R.taste[i] > R.taste[k]) k = i; return (k / 24) * 6.283; };
    if (style === 'hold') o.z = 1; else if (style === 'mash') { o.x = r() * 2 - 1; o.z = r() * 2 - 1; o.run = r() < 0.5; } else if (F) { if (F.eaten >= NEED) to(F.exit(m)); else if (style !== 'careless' && m.air < 0.45 && F.black(m.x, m.z) > 0.5) { let best = m.yaw, top = 9; for (let i = 0; i < 12; i++) { const a = i * 0.524, b = F.black(m.x + Math.sin(a) * 2.5, m.z + Math.cos(a) * 2.5); if (b < top) { top = b; best = a; } } go(best); } else if (m.eating < 0.9 || m.speed < 0.1) go(nose()); }
    else { if (m.air < 0.38) gasp = true; if (m.air > 0.85) gasp = false; const l = R.lid, surge = S.mode === 'blow' || (S.mode === 'warn' && S.t < 2.6); if (style !== 'careless' && l && l.phase === 'come' && Math.hypot(l.to.x - m.x, l.to.z - m.z) < 1.4 && l.t > 0.5) { const side = Math.sign(wrapAngle(Math.atan2(m.x - l.to.x, m.z - l.to.z) - l.yaw)) || 1; go(l.yaw + side * 1.57); o.run = true; } else if (style !== 'careless' && gasp) { const q = R.over(m.x, m.z) < FRESH ? null : seek((s) => s < FRESH - 0.04 && (!surge || s > BARE)); if (q) to(q); } else if (style !== 'careless' && surge) { if (sand(m.x, m.z) < BARE + 0.05) { const q = seek((s) => s > BARE + 0.08 && s < AIRLESS); if (q) to(q); } } else if (life.stage === 1) { if (m.eating < 0.9) go(nose()); } else { const f = R.food(); if (f) to(f.at); else go(m.yaw + 0.3); } }
    return o;
  };
}
export function taste(style: Style, seed = 1, limit = 900, stage = 0): Tale {
  const life = new Life({ stage, scar: 0, deaths: 0, eaten: 0 } as never, IKARIA_STAGES), R = new Taster(life, seed), dt = 1 / 30, late = style === 'clumsy' ? 8 : 4, queue: Wish[] = [], T: Tale = { t: 0, deaths: 0, stages: [], done: false, tries: 0, news: {}, ends: [] }; R.begin(); if (stage === 3) R.launch(new Feast()); let wait = 0, t = 0; const hand = tasting(style, seed); const none: Wish = { x: 0, z: 0, run: false };
  for (; t < limit; t += dt) {
    const o = hand(R, life, t, dt);
    queue.push(o); R.update(dt, queue.length > late ? queue.shift()! : none, true); for (const n of R.news.splice(0)) { T.news[n] = (T.news[n] ?? 0) + 1; if (['taken', 'starved', 'choked', 'crushed'].includes(n)) { T.deaths++; T.ends.push(`${n}@${Math.round(t)}`); wait = 2; } if (n === 'grown') { T.stages.push(Math.round(t)); if (life.adult) R.launch(new Feast()); } }
    if (R.feast) { for (const n of R.feast.news.splice(0)) T.ends.push(`${n}@${Math.round(t)}`); if (R.feast.gone) { R.feast.gone = false; R.feast.begin(R); } if (R.feast.phase === 'over') { T.done = true; break; } } if (!life.alive && (wait -= dt) <= 0) { R.begin(); queue.length = 0; }
  } T.t = Math.round(t); T.tries = R.feast?.tries ?? 0; return T;
}
