import type { Runner } from '../src/game/runner.ts';

export type How = 'careful' | 'careless' | 'clumsy' | 'hold' | 'mash';
export interface Mind { wait: number; skill: number; seed: number; bask: boolean }
export const mind = (how: How): Mind => ({ wait: 0, seed: 11, bask: false, skill: { careful: 1, careless: 0.55, clumsy: 0.2, hold: 1, mash: 1 }[how] });
/** What a player would press now. It stands by itself, so that `tools/madagascar.cjs` can hand it to the page. */
export function think(G: Runner, how: How, c: Mind, t: number, dt: number): { x: number; z: number; up: boolean; down: boolean; run: boolean; bite: boolean } {
  const s = { x: 0, z: 0, up: false, down: false, run: false, bite: false }, m = G.me, { shore } = G.lie, slack = 1 - c.skill, chance = () => (c.seed = (c.seed * 16807) % 2147483647) / 2147483647, to = (p: { x: number; z: number }, near = 0) => { let a = p.x - m.x, b = p.z - m.z; const d = Math.hypot(a, b); if (d > near) { if (t % 6 < 0.8) [a, b] = [a * 0.4 - b * 0.92, a * 0.92 + b * 0.4]; /* round whatever stands in the way */ s.x = a / d; s.z = b / d; } return d; }; c.wait -= dt;
  if (how === 'hold') return { ...s, z: 1, run: true }; if (how === 'mash') { const q = Math.floor(t * 5); return { ...s, x: q % 3 ? 0.7 : -0.7, z: q % 7 < 4 ? 0.7 : -0.7, bite: q % 3 === 0, run: q % 4 === 0 }; }
  const foe = G.foes.filter((f) => f.mood === 'chase' || f.mood === 'aim' || f.mood === 'rush').sort((a, b) => Math.hypot(a.x - m.x, a.z - m.z) - Math.hypot(b.x - m.x, b.z - m.z))[0];
  if (foe && chance() > slack * 0.45) { const hide = G.refuge(), d = Math.hypot(hide.x - m.x, hide.z - m.z), w = { x: m.x, z: shore(m.x) + 130 }; if (foe.wet) to({ x: m.x, z: shore(m.x) - 60 }); else if (d < Math.abs(w.z - m.z) || G.stage === 0) to(hide, 4); else to(w, 8); s.run = true; return s; }
  if (G.held) { to(G.refuge()); s.run = G.stamina > 0.3; return s; }
  if (G.stage === 0) { if (m.warm < 0.42 + slack * -0.15) c.bask = true; if (m.warm > 0.95) c.bask = false; if (c.bask) { to(G.sunspot(), 8); return s; } }
  const f = G.target(); if (!f) { to(G.refuge(), 6); return s; } const d = G.reach(f); to(f, 2); s.run = d < 220 + slack * 200 && G.stamina > 0.15; if (d < G.span * (1 + slack * 0.6) && c.wait < 0) { s.bite = true; c.wait = 0.3 + slack * 0.3; } return s;
}
export function play(G: Runner, seconds: number, o: { how?: How; done?: (G: Runner) => boolean; trace?: boolean } = {}): { time: number; said: Record<string, number>; deaths: number } {
  const said: Record<string, number> = {}, how = o.how ?? 'careful', c = mind(how), dt = 1 / 30; let t = 0, deaths = 0, down = false;
  for (; t < seconds && !o.done?.(G); t += dt) { if (!G.life.alive) { deaths++; G.begin(); } const w = think(G, how, c, t, dt); G.update(dt, { x: w.x, z: w.z, run: w.run, bite: w.bite && !down }, true); down = w.bite; for (const n of G.news.splice(0)) { said[n] = (said[n] ?? 0) + 1; if (o.trace) console.log(t.toFixed(1), n, [G.me.x, G.me.y, G.me.z].map(Math.round).join(), G.life.food, G.me.warm.toFixed(2)); } }
  return { time: t, said, deaths };
}
