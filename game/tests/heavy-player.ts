import type { Wish } from '../src/game/dimetrodon.ts';
import type { Daptocephalus } from '../src/game/daptocephalus.ts';
import { wrapAngle } from '../src/core/noise.ts';

export const DT = 1 / 30;
export type How = 'careful' | 'careless' | 'clumsy' | 'hold' | 'mash';
export const mind = () => ({ t: 0, DT, bit: -9, late: 0, look: 0, back: 0, away: null as null | { x: number; z: number }, wrap: wrapAngle });
/** What a player of this kind would press now. It uses nothing from outside, so that a browser tool can run it inside the real game. */
export function think(G: Daptocephalus, how: How, c: ReturnType<typeof mind>): Wish {
  const m = G.me, k: Wish = { x: 0, z: 0, run: false, hold: false, bite: false }, clumsy = how === 'clumsy', careless = how === 'careless', dist = (q: { x: number; z: number }) => Math.hypot(q.x - m.x, q.z - m.z), go = (q: { x: number; z: number }, run = false) => { const d = dist(q) || 1; k.x = (q.x - m.x) / d; k.z = (q.z - m.z) / d; k.run = run; return d; }, off = (q: { x: number; z: number }) => Math.abs(c.wrap(Math.atan2(q.x - m.x, q.z - m.z) - m.yaw)), bite = () => { if (c.t - c.bit > (clumsy ? 0.9 : 0.6)) { k.bite = true; c.bit = c.t; } }, late = (on: boolean) => { c.late = on ? c.late + c.DT : 0; return c.late > (clumsy ? 0.7 : 0.25); };
  if (how === 'hold') return { x: 0, z: 1, run: true, hold: true, bite: false }; if (how === 'mash') return { x: Math.sin(c.t / 5), z: Math.cos(c.t / 5), run: false, hold: Math.floor(c.t * 2) % 2 === 0, bite: Math.floor(c.t * 3) !== Math.floor((c.t - c.DT) * 3) };
  if (G.stage === 0) { if (!careless && late(G.prowl.near)) { const d = go(G.prowl.lee, true); if (d < m.L * 0.25) k.x = k.z = 0; return k; } if (G.at) { bite(); return k; } const t = G.target(); if (t) { const d = go(t); k.run = d > 260; if (d < m.L * 0.5) { const a = off(t); if (a > 0.5) { k.x = -k.x; k.z = -k.z; } } } return k; }
  // A run-up: back off until there is room, then straight at it.
  const ram = (q: { x: number; z: number }, room: number) => { const d = dist(q); if (c.back) { if (d > room || c.t - c.back > 4) c.back = 0; else { k.x = -(q.x - m.x) / d; k.z = -(q.z - m.z) / d; return; } } if (d < room * 0.45 && m.force < 0.4) { c.back = c.t; return; } if (off(q) > 0.5 && m.force < 0.3) { go(q); return; } go(q, m.stamina > 0.35 || m.running); };
  if (G.stage === 1) { const F = G.flank; if (!careless && F.on && F.mood !== 'leave' && F.mood !== 'come' && dist(F.foe) < 620) { if (late(true)) ram(F.foe, 260); return k; } c.late = 0; if (G.reach) { bite(); return k; } const t = G.target(); if (!t) return k; if (G.feast) { const d = go(t); if (d < m.L * 0.3) { k.x = -k.x; k.z = -k.z; } } else ram(t, clumsy ? 210 : 260); return k; }
  if (G.stage === 2) {
    const F = G.flank, hunted = F.on && F.mood !== 'leave', g = F.foe, near = hunted && dist(g) < (clumsy ? 620 : 820); if (!careless && late(near)) { go(g); if (off(g) < 0.3) k.x *= 0.01; if (off(g) < 0.3) k.z *= 0.01; return k; }
    const s = G.seep; if (s) { if (s.dug < 1) { k.hold = true; return k; } bite(); return k; } const t = G.target(); if (t) { const d = go(t, dist(t) > 900 && m.stamina > 0.5); if (d < m.L * 0.3) { k.x = -k.x; k.z = -k.z; } } return k;
  }
  const N = G.night; if (G.life.legacy) return k; if (N.mood === 'beaten') { if (N.drinks) { bite(); return k; } const d = go(N.goal); if (d < m.L * 0.3) { k.x = -k.x; k.z = -k.z; } return k; } if (N.barred) { if (N.mood !== 'round' && dist(N.foe) < 900) { ram(N.foe, clumsy ? 520 : 620); return k; } go(N.goal); return k; }
  const d = dist(N.foe); if (!careless && late(d < (clumsy ? 560 : 640) && N.mood !== 'slink' && N.mood !== 'back')) { k.hold = true; return k; } go(N.goal, m.stamina > 0.9 && !clumsy && false); return k;
}
