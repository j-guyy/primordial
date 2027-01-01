import { Life } from '../src/game/life.ts';
import { damp } from '../src/game/mudflat.ts';
import { rng } from '../src/core/noise.ts';
import { IDLE, Sprout, SPROUT_STAGES, type Order } from '../src/game/sprout.ts';

/** Plays a life by the rules alone. It knows what the screen shows: the arrows, the bars, and the rings of the rain. */
export type How = 'careful' | 'clumsy' | 'careless' | 'hold' | 'mash' | 'idle' | 'sun' | 'shade';
export function grow(how: How, seed: number, max = 600, stage = 0, whole = false): { done: boolean; stage: number; t: number; deaths: number; at: number[]; count: Record<string, number>; food: number } {
  const r = rng(seed), life = new Life({ stage }, SPROUT_STAGES), R = new Sprout(life, r), DT = 1 / 30, at: number[] = [], count: Record<string, number> = {}; R.begin(); let t = 0, was = life.stage, off = 0, late = 0, drink = false, way = 0, held = 0, pressed = false; const slow = how === 'clumsy' ? 0.35 : how === 'careless' ? 0.25 : 0.12; const past: Order[] = [];
  let over = false, near = 0; for (; t < max && !over && (whole || life.stage < 3); t += DT) {
    if (life.stage >= 3) { if (life.stage !== was) { at.push(Math.round(t)); was = life.stage; past.length = 0; } if (!life.alive) life.restart(); if (!R.film && !R.sow) R.begin(); const n = last(how, R, r, t, past, slow, DT); near = R.news.length; for (const x of R.news.splice(0)) { count[x] = (count[x] ?? 0) + 1; if (x === 'sown') { life.grow(); R.begin(); } if (x === 'done') over = true; } void n; continue; }
    if (!life.alive) { life.restart(); R.begin(); } if (life.stage !== was) { at.push(Math.round(t)); was = life.stage; } const m = R.me, o: Order = { ...IDLE, way }; if ((late -= DT) < 0) { late = 0.5 + r(); off = how === 'clumsy' ? (r() - 0.5) * 1.1 : how === 'careless' ? (r() - 0.5) * 0.6 : 0; }
    const to = (q: { x: number; z: number } | null, near = 0.4) => { if (!q) return; const d = Math.hypot(q.x - m.x, q.z - m.z); if (d < near) return; const a = Math.atan2(q.x - m.x, q.z - m.z) + off; o.x = Math.sin(a); o.z = Math.cos(a); };
    if (how === 'hold') { o.x = Math.sin(seed); o.z = Math.cos(seed); o.surge = true; o.way = seed; } else if (how === 'mash') { const k = Math.floor(t * 3); o.x = Math.sin(k * 2.4); o.z = Math.cos(k * 2.4); o.burst = Math.floor(t * 6) % 2 === 0 && !pressed; pressed = Math.floor(t * 6) % 2 === 0; o.lift = k % 7 === 0; } else if (how === 'idle') { o.burst = t % 2 < DT; }
    else if (life.stage === 0) { if (R.spore.aloft) { to(R.landing(), 1.5); } else if (R.spore.opening === 0) { if (damp(m.y) > 0.4 && m.salt < 0.2 || how === 'careless') o.burst = true; else o.lift = true; } }
    else { const low = how === 'careless' ? 0.12 : how === 'clumsy' ? 0.25 : 0.3; if (m.water < low) drink = true; if (m.water > 0.75) drink = false; const sea = R.word === 'soon' || R.word === 'rising' || R.word === 'in';
      if (how === 'sun') { to(R.spot()); } else if (how === 'shade') to(R.shade()); else if (life.stage === 2 && sea && m.y < -8 && how !== 'careless') to(R.high()); else if (drink && !R.night && R.rain < 0.3) { const q = R.shade(); if (m.light > 0.15 || m.moist < 0.3) to(q); else o.curl = true; }
      else if (life.stage === 2 && R.bud >= 1) { const a = R.throwTo(way); if (R.rain > 0.3) { const d = R.drops.filter((q) => q.t > 0.25).sort((p, q) => Math.hypot(p.x - m.x, p.z - m.z) - Math.hypot(q.x - m.x, q.z - m.z))[0]; if (d) to(d, 2.5); if (a !== null) way = a + off * 0.15; o.way = way; const up = R.above; if (up && up.t < 0.42 - slow * 0.5 * r() && !pressed && (a !== null)) { o.burst = true; } pressed = o.burst; } else if (R.night) to(R.spot()); else { const q = R.shade(); if (m.light > 0.2) to(q); else o.curl = true; } }
      else if (R.night && life.stage === 1 && how === 'careful') o.curl = true; else to(R.spot()); }
    past.push(o); held = Math.round(slow / DT); const now = { ...(past[Math.max(0, past.length - 1 - held)]), way: o.way, burst: o.burst, lift: o.lift }; R.update(DT, how === 'hold' || how === 'mash' ? o : now, true); for (const n of R.news.splice(0)) count[n] = (count[n] ?? 0) + 1;
  }
  void near; if (life.stage === 3 && !whole || over) at.push(Math.round(t)); return { done: over, stage: life.stage, t: Math.round(t), deaths: life.deaths, at, count, food: life.food };
}
/** The swim to the eggs and the last day, one step: it sees the way, the depth of the water, the wind and the gold ring, as a player does. */
let off = 0, next = 0; function last(how: How, R: Sprout, r: () => number, t: number, past: Order[], slow: number, DT: number): void {
  const o: Order = { ...IDLE }; if (t > next || next > t + 2) { next = t + 0.6 + r(); off = how === 'clumsy' ? (r() - 0.5) * 1.3 : how === 'careless' ? (r() - 0.5) * 0.7 : 0; }
  if (how === 'hold') { o.x = Math.sin(t / 50); o.z = Math.cos(t / 50); o.burst = true; } else if (how === 'mash') { const k = Math.floor(t * 3); o.x = Math.sin(k * 2.4); o.z = Math.cos(k * 2.4); o.burst = Math.floor(t * 6) % 2 === 0; } else if (how === 'idle') { o.burst = t % 2 < DT; }
  else if (R.film) { const F = R.film, q = F.route(F.me), a = Math.atan2(q.x - F.me.x, q.z - F.me.z) + off; let go = 1; if (how !== 'careless' && F.level < 0.1 && F.depth(F.me.x, F.me.z) > 0.12 && F.depth(F.me.x + Math.sin(a) * 0.4, F.me.z + Math.cos(a) * 0.4) < 0.08) go = 0; o.x = Math.sin(a) * go; o.z = Math.cos(a) * go; }
  else { const S = R.sow!; if (S.phase === 'case') o.burst = S.wind > (how === 'careful' ? 0.75 : 0.5); else { const q = S.spot(), m = S.aim(); if (q) { const a = Math.atan2(q.x - m.x, q.z - m.z) + off; o.x = Math.sin(a); o.z = Math.cos(a); } o.burst = S.golden; } }
  past.push(o); const held = Math.round(slow / DT), was = past[Math.max(0, past.length - 2 - held)], now = past[Math.max(0, past.length - 1 - held)]; R.update(DT, { ...now, burst: now.burst && !(was?.burst && was !== now) }, true);
}
