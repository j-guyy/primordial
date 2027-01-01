import type { Diver } from '../src/game/diver.ts';

export type How = 'careful' | 'careless' | 'clumsy' | 'hold' | 'mash';
export interface Mind { wait: number; up: boolean; skill: number; seed: number; bed: number }
export interface Want { x: number; z: number; up: boolean; down: boolean; run: boolean; bite: boolean }
export const mind = (how: How): Mind => ({ wait: 0, up: false, seed: 7, bed: -1, skill: { careful: 1, careless: 0.6, clumsy: 0.2, hold: 1, mash: 1 }[how] });
/** What a player would press now. It stands by itself, so that `tools/madagascar.cjs` can hand it to the page. */
export function think(G: Diver, how: How, c: Mind, t: number, dt: number): Want {
  const s: Want = { x: 0, z: 0, up: false, down: false, run: false, bite: false }, m = G.me, { rift, shore, BEDS, CLEAR } = G.lie, S = G.stage, chance = () => (c.seed = (c.seed * 16807) % 2147483647) / 2147483647, to = (x: number, z: number, near = 0) => { const a = x - m.x, b = z - m.z, d = Math.hypot(a, b); if (d > near) { s.x = a / d; s.z = b / d; } return d; }; c.wait -= dt;
  if (how === 'hold') return { ...s, z: 1, down: true }; if (how === 'mash') { const q = Math.floor(t * 5); return { ...s, x: q % 3 ? 0.7 : -0.7, z: q % 7 < 4 ? 0.7 : -0.7, up: q % 2 === 0, down: q % 5 === 0, bite: q % 3 === 0, run: q % 4 === 0 }; }
  const slack = 1 - c.skill, W = G.storm;
  if (W) { // The last dive: from clear place to clear place, holding on in every surge, and up for air right after one.
    const i = CLEAR.findIndex((q) => q.z < m.z - 60), goal = CLEAR[i < 0 ? CLEAR.length - 1 : i], floor = rift(m.x, m.z), climb = -m.y / (m.L * 0.9), grip = W.part === 'surge' || (W.part === 'warn' && W.left < 1 - slack * 0.9); if (m.breath < 0.25 || (m.breath < 0.9 && c.up)) c.up = true; if (m.breath > 0.97) c.up = false;
    if (c.up && (climb < W.left + (W.part === 'still' ? 1.5 : 0) || m.breath < 0.18)) { s.up = true; return s; } if (grip || m.y > floor + m.L * 0.3) s.down = true; if (!grip) to(goal.x, goal.z - 100); return s; }
  const q = G.hunter, after = q.mood === 'chase' || q.mood === 'aim' || q.mood === 'rush'; if (m.breath < 0.3 - slack * 0.08) c.up = true; if (m.y > -m.L * 0.16 && m.breath > 0.97) c.up = false; if (c.up) { s.up = true; s.run = false; return s; }
  if (after && chance() > slack * 0.5) { if (m.y < -350 && m.breath > 0.5) { s.down = true; to(m.x, m.z + 400); } else { to(m.x, shore(m.x)); s.run = true; } return s; }
  const need = [0, 6, 7, 9][S]; if (S && G.stones < need) { if (c.bed < 0) c.bed = BEDS.reduce((p, b, i) => (Math.hypot(b.x - m.x, b.z - m.z) < Math.hypot(BEDS[p].x - m.x, BEDS[p].z - m.z) ? i : p), 0); const b = BEDS[c.bed]; if (to(b.x, b.z, 40) < 110) s.down = true; return s; }
  const f = G.target(); if (!f) return s; const g = G.shoals[f.shoal], d = G.reach(f); if (d < G.span * (0.95 + slack * 0.5) && c.wait < 0) { s.bite = true; c.wait = 0.35; }
  if (S === 0) { to(f.x, f.z, 3); s.down = m.y > f.y + 4; return s; }
  // Up in the light until it is above the shoal, and then down on it.
  const far = Math.hypot(g.x - m.x, g.z - m.z); if (far > g.wide * 0.9) { to(g.x, g.z); s.up = m.y < g.y + 200 && m.y < -60; s.down = slack > 0.6 && chance() > 0.5; return s; }
  to(f.x, f.z, 5); if (m.y < g.y - g.wide * 0.6) s.up = true; else if (G.drift(m.y) > -m.L * 0.1 && m.y > f.y) s.down = true; return s;
}
export function play(G: Diver, seconds: number, o: { how?: How; done?: (G: Diver) => boolean; trace?: boolean } = {}): { time: number; said: Record<string, number>; deaths: number } {
  const said: Record<string, number> = {}, how = o.how ?? 'careful', c = mind(how), dt = 1 / 30; let t = 0, deaths = 0, down = false;
  for (; t < seconds && !o.done?.(G); t += dt) { if (!G.life.alive) { deaths++; G.begin(); c.up = false; } const w = think(G, how, c, t, dt); G.update(dt, { ...w, bite: w.bite && !down }, true); down = w.bite; for (const n of G.news.splice(0)) { said[n] = (said[n] ?? 0) + 1; if (o.trace) console.log(t.toFixed(1), n, [G.me.x, G.me.y, G.me.z].map(Math.round).join(), 'breath', G.me.breath.toFixed(2), 'stones', G.stones, G.life.food); } }
  return { time: t, said, deaths };
}
