import { Life } from '../src/game/life.ts';
import { DICKINSONIA_STAGES, Quilted, type Order } from '../src/game/quilted.ts';
import { gapAt, Glide, GRIP } from '../src/game/long-glide.ts';
import { rng, wrapAngle } from '../src/core/noise.ts';
import { FALLS, LAST, THICKETS, type Lie } from '../src/game/mat.ts';

/** Plays whole lives of Dickinsonia by the rules alone. `careful` shelters and turns into the water, `careless` never minds a storm, `clumsy` is late and aims badly, `hold` keeps one key down. */
export type Style = 'careful' | 'careless' | 'clumsy' | 'hold' | 'mash';
export interface Tale { t: number; deaths: number; torn: number; prints: number; clean: number; best: number; grown: number; glide: number; done: boolean; tries: number; stages: number[]; ends: string[] }
export function live(style: Style, seed = 1, limit = 1500, stage = 0): Tale {
  const life = new Life({ stage, scar: 0, deaths: 0, eaten: 0 } as never, DICKINSONIA_STAGES), R = new Quilted(life, seed), r = rng(seed * 7 + 3), dt = 1 / 20, late = style === 'clumsy' ? 9 : style === 'careful' ? 4 : 2, queue: Order[] = []; R.begin();
  const T: Tale = { t: 0, deaths: 0, torn: 0, prints: 0, clean: 0, best: 0, grown: 0, glide: 0, done: false, tries: 0, stages: [], ends: [] }; let err = 0, t = 0, feeding = false, spent = 0, wait = 0;
  for (; t < limit; t += dt) {
    const m = R.me, S = R.sky, o: Order = { x: 0, z: 0, run: false, hold: false, feed: false }, G = R.glide; if (Math.floor(t) !== Math.floor(t - dt)) err = (r() - 0.5) * (style === 'clumsy' ? 0.7 : 0.15);
    const to = (q: { x: number; z: number }, slow = 0) => { const a = Math.atan2(q.x - m.x, q.z - m.z) + err, d = Math.hypot(q.x - m.x, q.z - m.z); if (d > slow) { o.x = Math.sin(a); o.z = Math.cos(a); } return d; };
    if (style === 'hold') { o.feed = true; o.z = 1; } else if (style === 'mash') { o.feed = r() < 0.5; o.hold = r() < 0.3; o.x = r() - 0.5; o.z = r() - 0.5; }
    else if (G && G.phase !== 'row' && G.phase !== 'over') { const gap = gapAt(m.x + 20), fall = FALLS.find((f) => f.x + f.long > m.x && f.x - f.long < m.x + 130), aim = m.x > 1850 ? LAST.z : fall && gap * fall.side > -60 && Math.abs(fall.x - m.x) < 180 ? -fall.side * 60 : gap, e = aim + err * 60 - m.z - G.vz * 0.35; o.z = Math.abs(e) < 8 ? 0 : Math.sign(e) * Math.min(1, Math.abs(e) / 30); if (m.x > 1950) { o.x = 1; o.hold = m.x > LAST.x - 150; } else o.x = G.y < 22 ? -1 : G.y > 46 ? 0.4 : 0; }
    else {
      const blow = S.mode === 'blow' || (S.mode === 'warn' && S.t < 2); if (blow && style !== 'careless' && !G) { if (life.stage < 2) { const th = THICKETS.slice().sort((a, b) => Math.hypot(a.x - m.x, a.z - m.z) - Math.hypot(b.x - m.x, b.z - m.z))[0]; if (Math.hypot(th.x - m.x, th.z - m.z) < (life.stage ? 75 : 46)) { to(th, 4); o.run = true; } o.hold = S.g > 0 && !R.lee(); } else { const a = wrapAngle(S.way + Math.PI + err * 0.5); if (Math.abs(wrapAngle(a - m.yaw)) > 0.25) { o.x = Math.sin(a) * 0.5; o.z = Math.cos(a) * 0.5; } o.hold = S.mode === 'blow' && (S.t < 1.8 && S.t > -0.1); } }
      else { const f = R.food(), here = R.offer; if (feeding) { o.feed = true; if (m.sated || (here.fresh < 0.3 && m.soak === 0 && m.press > 0.9)) { feeding = false; wait = 0.2; } } else if (here.fresh >= (style === 'clumsy' ? 0.72 : 0.86) && here.food > 0.35 && (here.row || !R.row || !f || f.label !== 'Next print' || spent > 5) && wait <= 0) { feeding = true; spent = 0; o.feed = true; } else if (f) { spent += dt; to(f.at, 0.5); } wait -= dt; }
    }
    queue.push(o); const now = queue.length > late ? queue.shift()! : { x: 0, z: 0, run: false, hold: false, feed: false }; R.update(dt, now, true);
    for (const n of R.news.splice(0)) { if (n.startsWith('print')) { T.prints++; T.clean++; } if (n === 'overlap' || n === 'partly') T.prints++; if (n === 'torn') T.torn++; if (n === 'taken' || n === 'starved') { T.deaths++; T.ends.push(`${n}@${Math.round(t)}`); wait = 3; } if (n === 'grown') { T.stages.push(Math.round(t)); if (life.adult) { T.grown = t; R.launch(new Glide()); } } }
    if (R.glide) { for (const n of R.glide.news.splice(0)) T.ends.push(`${n}@${Math.round(R.me.x)}`); if (R.glide.gone) { R.glide.gone = false; R.glide.begin(R); } if (R.glide.phase === 'over') { T.done = true; break; } } if (!life.alive && (wait -= dt) <= 0) { R.begin(); feeding = false; queue.length = 0; }
  }
  T.t = t; T.best = R.best; T.tries = R.glide?.tries ?? 0; T.glide = T.grown ? t - T.grown : 0; return T;
}
void GRIP; export type { Lie };
