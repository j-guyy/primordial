import type { Lystrosaurus } from '../src/game/lystrosaurus.ts';
import { HOLES } from '../src/game/lystrosaurus.ts';
import type { Wish } from '../src/game/dimetrodon.ts';
import { wrapAngle } from '../src/core/noise.ts';

export const DT = 1 / 30;
export type How = 'careful' | 'careless' | 'clumsy' | 'hold' | 'mash';
export const mind = () => ({ t: 0, DT, bit: -9, late: 0, lag: [] as { x: number; z: number }[], wait: 0, wrap: wrapAngle, holes: HOLES });
/** What a player of this kind would press now. It uses nothing from outside, so that a browser tool can run it inside the real game. */
export function think(G: Lystrosaurus, how: How, c: ReturnType<typeof mind>): Wish {
  const m = G.me, V = G.valley, k: Wish = { x: 0, z: 0, run: false, hold: false, bite: false }, clumsy = how === 'clumsy', go = (q: { x: number; z: number }) => { const d = Math.hypot(q.x - m.x, q.z - m.z) || 1; k.x = (q.x - m.x) / d; k.z = (q.z - m.z) / d; return d; }, bite = () => { if (c.t - c.bit > (clumsy ? 0.75 : 0.5)) { k.bite = true; c.bit = c.t; } };
  if (how === 'hold') return { x: 0, z: 1, run: true, hold: true, bite: false }; if (how === 'mash') return { x: Math.sin(c.t / 5), z: Math.cos(c.t / 5), run: false, hold: Math.floor(c.t * 2) % 2 === 0, bite: Math.floor(c.t * 3) !== Math.floor((c.t - c.DT) * 3) };
  // A clumsy player sees everything a moment late.
  const saw = (o: { x: number; z: number }) => { c.lag.push({ x: o.x, z: o.z }); while (c.lag.length > (clumsy ? 12 : 5)) c.lag.shift(); return c.lag[0]; }, careless = how === 'careless';
  const graze = () => { const t = G.target(); if (!t) return; if (G.at) { bite(); if (m.speed > m.L * 0.5) return; return; } const d = go(t); k.run = d > 260; if (d < m.L * 0.42) { const a = Math.abs(c.wrap(Math.atan2(t.x - m.x, t.z - m.z) - m.yaw)); if (a < 0.4) { k.x = -k.x; k.z = -k.z; } } };
  if (G.stage === 0) {
    const b = V.mosch.body, d = Math.hypot(b.x - m.x, b.z - m.z), fear = !careless && (V.mosch.after || d < (clumsy ? 430 : 620)) && b.mood !== 'eat';
    if (G.hole >= 0) { c.wait += c.DT; if (!(V.mosch.after && d < 700) && (d > (clumsy ? 420 : 560) || c.wait > 9 && d > 300) && c.wait > 1) { k.bite = true; c.wait = 0; } else if (V.mosch.after && d < 200 && c.wait > 2.5) go(c.holes[c.holes[G.hole].to]); return k; } c.wait = 0;
    if (fear) { c.late += c.DT; if (c.late > (clumsy ? 0.7 : 0.25)) { const h = [...c.holes].sort((p, q) => Math.hypot(p.x - m.x, p.z - m.z) - Math.hypot(q.x - m.x, q.z - m.z))[0], e = go(h); k.run = true; if (e < m.L) k.hold = true; } return k; } c.late = 0; graze(); return k;
  }
  if (G.stage === 1) {
    const U = G.duel; if (U.on && !careless && Math.hypot(U.foe.x - m.x, U.foe.z - m.z) < 420) { go(saw(U.foe)); k.hold = true; return k; } const T = G.target(); if ((G.heat > 0.72 || c.wait) && !careless) { c.wait = G.heat > 0.3 ? 1 : 0; if (T && !G.shaded) { const d = go(T); k.run = false; void d; } return k; }
    if (G.under) { k.hold = true; return k; } graze(); k.run = false; return k;
  }
  if (G.stage === 2) {
    const F = G.ford, b = F.beast, d = Math.hypot(b.x - m.x, b.z - m.z), t = G.target(); if (!t) return k; const mid = (z: number) => 430 * Math.sin(z / 1480 + 0.6) + 120 * Math.sin(z / 560 + 1), half = (z: number) => 360 + 60 * Math.sin(z / 690 + 0.4) + 26 * Math.sin(z / 210), side = Math.sign(m.x - mid(m.z)) || 1, over = Math.sign(t.x - mid(t.z)) !== side, inBed = Math.abs(m.x - mid(m.z)) < half(m.z) + 40; if (careless) { graze(); return k; }
    if (F.next < (clumsy ? 3 : 4.5) || F.flood > 0) { if (inBed) { const s = F.next > 2.5 && over && Math.abs(m.x - mid(m.z)) < 120 ? -side : side; k.x = s; k.run = true; } return k; }
    if (!over) { graze(); return k; } if (inBed) { const s = Math.sign(t.x - mid(t.z)); k.x = s; k.z = 0.15 * Math.sign(m.z - b.z); k.run = true; return k; }
    // Draws it along the bank, turns back, and crosses where it is not.
    if ((F.free && d > 260) || (Math.abs(b.z - m.z) > (clumsy ? 480 : 600) && m.stamina > 0.85 && F.next > 11)) { k.x = -side; k.run = true; c.wait = 0; return k; } if (!c.wait) c.wait = m.z > b.z ? 1 : -1; if (Math.abs(m.z) > 3300) c.wait = -Math.sign(m.z); k.z = c.wait; k.x = (mid(m.z) + side * (half(m.z) + 110) - m.x) / 200; k.run = m.stamina > 0.4; return k;
  }
  const S = G.siege; if (G.life.legacy) return k; const h = S.home, b = S.foe, q = careless ? b : saw(b), a = Math.atan2(q.x - h.x, q.z - h.z), at = { x: h.x + Math.sin(a) * 85, z: h.z + Math.cos(a) * 85 }, e = Math.hypot(at.x - m.x, at.z - m.z); if (e > (clumsy ? 34 : 20)) { go(at); k.run = e > 50; } else { go(q); k.hold = true; } if (careless) { k.hold = false; if (Math.sin(c.t) > 0) { k.x = k.z = 0; } } return k;
}
