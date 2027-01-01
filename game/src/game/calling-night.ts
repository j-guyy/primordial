import { clamp } from '../core/noise.ts';
import type { Flat } from './coal-forest.ts';
import type { Hunter } from './hollow-trees.ts';
import { POOLS, type Listener } from './listener.ts';
import { Way } from './ways.ts';
import { mode } from './mode.ts';

/**
 * The last chapter of Dendrerpeton: a night of calling. Each call from a new pool brings another of its kind nearer, and brings the big hunter to the place it came
 * from. So it calls, falls silent, and goes on to the next pool. That Dendrerpeton called is our guess. No graphics here.
 */
export const CALLS = 6, /** How long the night has to be quiet before the next call, in seconds. */ LULL = 5;
export type NightWord = 'call' | 'answer' | 'stale' | 'dry' | 'comes' | 'near' | 'last' | 'found' | 'patter' | 'done';
const pool = (p: Flat): Flat => POOLS.reduce((a, b) => (far(a, p) < far(b, p) ? a : b)), far = (a: Flat, b: Flat) => Math.hypot(a.x - b.x, a.z - b.z);

export class CallingNight {
  readonly news: NightWord[] = []; /** Calls that were answered. */ count = 0; spots: Flat[] = []; mate: Hunter | null = null; phase: 'call' | 'wait' | 'over' = 'call'; clock = 0; private answer = 0; private goal: Flat | null = null; private pause = 0; /** Where the hunter was sent, and how long it still looks round there. */ private sent: Flat | null = null; private sniff = 0; /** Seconds since it set out. */ private trip = 0; private told = false; private path = new Way(-14); /** Seconds the hunter still walks away at the end. */ private off = 0; /** Seconds of running that it has listened to. */ private patter = 0; /** True while the night is quiet enough to call. */ get quiet(): boolean { return this.pause <= 0; } /** Seconds the hunter still knows where the last call came from. */ loud = 0; /** Ripples when it called last. */ since = 9;
  begin(R: Listener): void { R.night = true; if (this.phase === 'wait') { this.phase = 'call'; this.count = CALLS - 1; } else if (this.mate) this.count = Math.max(0, this.count - 1); this.spots = []; this.sent = null; this.sniff = 0; this.pause = 2; this.goal = null; this.answer = 0; this.loud = 0; const p = this.mate ?? R.spot(R.me, 420, 520); this.mate = R.another(p, 33); R.guests = [this.mate]; const big = R.hunters.filter((h) => h.kind === 'calligenethlon'); big.forEach((h, i) => { Object.assign(h, R.spot(R.me, i ? 620 : 380, i ? 800 : 480)); h.prey = null; h.mood = 'roam'; h.off = 5; h.hurry = undefined; }); }
  get progress(): number { return this.phase === 'over' ? 1 : clamp(this.count / CALLS); }
  /** A pool it has not called from, away from the hunter. */
  next(R: Listener): Flat & { label: string } { const m = R.me, h = this.hunter(R), cost = (p: Flat) => far(p, m) + (this.fresh(p) ? 0 : 900) + (h && far(h, p) < 150 ? 250 : 0); const p = POOLS.reduce((a, b) => (cost(a) < cost(b) ? a : b)); return { ...p, label: 'Another pool' }; }
  private fresh(p: Flat): boolean { const q = pool(p); return !this.spots.slice(-4).includes(q); }
  private hunter(R: Listener): Hunter | null { return R.hunters.filter((h) => h.kind === 'calligenethlon').sort((a, b) => far(a, R.me) - far(b, R.me))[0] ?? null; }
  /** Whether it is in a pool that it has not called from. */ fresher(R: Listener): boolean { return R.wet && this.fresh(R.me); }
  /** Whether a call from here would count. */ able(R: Listener): boolean { return this.phase === 'call' && this.pause <= 0 && R.sunk && R.me.still > 0.5 && this.fresh(R.me); }
  call(R: Listener): void {
    if (this.phase !== 'call' || this.pause > 0) return; const m = R.me, h = this.hunter(R); this.pause = LULL; this.since = 0; R.echo(m, 'call', 90); this.news.push('call'); if (h) { this.sent = { x: m.x, z: m.z }; this.sniff = this.trip = 0; this.loud = 3; if (far(h, m) < 150 && h.mood === 'roam') { h.prey = 'me'; h.off = 0; h.mood = 'aim'; h.timer = 0.9 * mode.warn; h.mark = { x: m.x, z: m.z }; this.news.push('found'); } }
    if (!R.wet) { this.news.push('dry'); return; } if (!this.fresh(m)) { this.news.push('stale'); return; } this.spots.push(pool(m)); this.count++; this.answer = 1.5; const q = this.mate!, left = CALLS - this.count, k = left ? 1 / (left + 0.6) : 1; this.goal = { x: q.x + (m.x - q.x) * k, z: q.z + (m.z - q.z) * k }; if (!left) { this.phase = 'wait'; this.goal = { x: m.x, z: m.z }; this.news.push('last'); }
  }
  update(dt: number, R: Listener): void {
    this.clock += dt; this.since += dt; this.pause = Math.max(0, this.pause - dt); this.loud = Math.max(0, this.loud - dt); const m = R.me, q = this.mate; if (!q) return;
    if (this.answer > 0 && (this.answer -= dt) <= 0) { R.echo(q, 'answer', 70); this.news.push('answer'); }
    // Whoever runs in the dark is heard from far away.
    this.off = Math.max(0, this.off - dt); this.patter = m.speed > R.L * 3 ? this.patter + dt : 0; if (this.patter > 0.5 && this.phase !== 'over') { if (this.patter - dt <= 0.5) this.news.push('patter'); this.sent = { x: m.x, z: m.z }; this.sniff = this.trip = 0; }
    // The hunter goes to where the last call came from, looks round for a while, and wanders off.
    for (const h of R.hunters) if (h.kind === 'calligenethlon' && h.mood === 'roam') { const mine = this.sent && h === R.hunters.filter((o) => o.kind === 'calligenethlon').sort((a, b) => far(a, this.sent!) - far(b, this.sent!))[0]; if (!mine || this.phase === 'over') { h.hurry = mine === null && this.off > 0 ? 60 : undefined; continue; } h.goal = far(h, this.sent!) < 66 ? this.sent! : this.path.next(h, this.sent!); h.hurry = 84; this.trip += dt; if (far(h, this.sent!) < 66) { h.hurry = 0; if (!this.told && far(h, m) < 260) { this.told = true; this.news.push('comes'); } this.sniff += dt; } if (this.sniff > 4.5 || this.trip > 14) { this.trip = 0; this.sent = null; this.sniff = 0; this.told = false; h.hurry = undefined; h.goal = R.spot(m, this.phase === 'wait' ? 420 : 260, this.phase === 'wait' ? 700 : 480); if (this.phase === 'wait') this.off = 9; } else if (this.off > 0) h.hurry = 60; }
    // The other one keeps away from the hunter, and comes the rest of the way when it is quiet.
    const foe = this.hunter(R), shy = foe && far(foe, q) < (this.phase === 'wait' ? 50 : 150), to = this.goal ?? q; if (shy && foe) { const a = Math.atan2(q.x - foe.x, q.z - foe.z); R.lead(q, { x: q.x + Math.sin(a) * 90, z: q.z + Math.cos(a) * 90 }, 62, dt); } else if (this.phase === 'over') R.lead(q, { x: m.x + Math.sin(m.yaw + 1.2) * 30, z: m.z + Math.cos(m.yaw + 1.2) * 30 }, 30, dt); else R.lead(q, to, this.phase === 'wait' ? 66 : 56, dt);
    if (this.phase === 'wait') { if (far(q, m) > 420 || (R.wet && far(q, m) < 200)) this.goal = { x: m.x, z: m.z }; if (far(q, m) < 52) { this.phase = 'over'; for (const h of R.hunters) if (h.kind === 'calligenethlon') { h.prey = null; h.mood = 'roam'; h.off = 999; h.goal = R.spot(m, 500, 800); } this.news.push('done'); } }
  }
}
