import type { Glider, Say } from '../src/game/glider.ts';
import { rift } from '../src/game/rift.ts';

export type How = 'careful' | 'careless' | 'clumsy' | 'hold' | 'mash';
export interface Mind { lag: number; wait: number; fell: number; miss: number; skill: number; seed: number }
export interface Want { side: number; ahead: number; turn: number; leap: boolean; jump: boolean; run: boolean; bite: boolean }
export const mind = (how: How): Mind => ({ lag: 0, wait: 0, fell: 0, miss: 0, seed: 7, skill: { careful: 1, careless: 0.6, clumsy: 0.2, hold: 1, mash: 1 }[how] });
/** What a player would press now. It only does what a person can: it looks, climbs, leaps and swings upright. It stands by itself, so that `tools/madagascar.cjs` can hand it to the page. */
export function think(G: Glider, how: How, c: Mind, look: number, t: number, dt: number): Want {
  const s: Want = { side: 0, ahead: 0, turn: 0, leap: false, jump: false, run: false, bite: false }, m = G.me, { stem, thick, around, TREES, TOP } = G.lie, wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a)), chance = () => (c.seed = (c.seed * 16807) % 2147483647) / 2147483647; c.wait -= dt;
  if (how === 'hold') return { ...s, ahead: 1, leap: true }; if (how === 'mash') { const q = Math.floor(t * 5); return { ...s, ahead: q % 3 ? 1 : 0, side: q % 7 < 2 ? 1 : 0, leap: q % 2 === 0, jump: q % 2 === 0, bite: q % 3 === 0, run: q % 5 === 0 }; }
  const ground = (x: number, z: number) => around(x, z, 900)[0]?.foot ?? 0, f = G.target(), to = G.life.adult ? G.far && stem(G.far, 600) : f; if (!to) return s; const far = Math.hypot(to.x - m.x, to.z - m.z), way = Math.atan2(to.x - m.x, to.z - m.z), turn = (w: number, v = 2.6) => { s.turn = Math.max(-v * dt, Math.min(v * dt, wrap(w - look))); };
  if (G.state !== 'fall') c.fell = 0; if (G.state !== 'air') c.lag = 0;
  if (G.state === 'cling') {
    const T = G.tree!, d = f ? G.reach(f) : 1e9, rival = (G.storm && G.tree!.fall) || G.rivals.some((q) => q.tree === T && (q.mood === 'warns' || q.mood === 'charges')), top = G.h > T.tall * TOP - 4;
    if (f && f.tree === T && f.kind === 'sits' && f.flit <= 0) { const o = stem(T, f.h), side = Math.atan2(f.x - o.x, f.z - o.z); turn(side - 2.45 * (wrap(side - look) > 0 ? 1 : -1)); s.ahead = Math.abs(f.h - G.h) < m.L * 0.3 ? 0 : Math.sign(f.h - G.h); s.run = c.skill < 0.5; if (d < G.span * (0.9 + 0.5 * (1 - c.skill)) && c.wait < 0) { s.bite = true; c.wait = 0.5; } }
    else { turn(way); const R = G.wing.ratio, flies = f?.kind === 'flies', need = (far / R) * 1.2 + (flies ? Math.max(0, to.y - m.y + far / R) * 1.1 : 0), enough = flies ? m.y - far / R > to.y - 20 : m.y - ground(m.x, m.z) > need + m.L * 3, a = G.ahead(look); s.ahead = top ? 0 : 1; if ((enough || top || rival) && Math.abs(wrap(way - look)) < 0.25 && (a || top) && c.wait < 0 && !(G.storm && G.storm.part !== 'still' && !G.storm.helps && !(T.fall! > 0.4 * c.skill))) { s.jump = true; c.wait = 0.8; } }
  } else if (G.state === 'air') {
    const a = G.ahead(m.yaw, m, 0.5), flies = f?.kind === 'flies', w = flies && far > 30 && Math.abs(wrap(way - m.yaw)) < 0.9 && !(a && a.far < 190) ? way : a ? Math.atan2(a.tree.x - m.x, a.tree.z - m.z) : way; s.side = Math.max(-1, Math.min(1, -wrap(w - m.yaw) * 3)); if (flies && w === way) s.ahead = to.y < m.y - far / G.wing.ratio - 40 ? 0.6 : 0; if (f && G.reach(f) < G.span && c.wait < 0) { s.bite = true; c.wait = 0.4; }
    let near = Infinity; for (const q of around(m.x, m.z, 400)) { const dx = q.x - m.x, dz = q.z - m.z, r = Math.hypot(dx, dz), b = wrap(Math.atan2(dx, dz) - m.yaw); if (Math.cos(b) > 0 && Math.abs(Math.sin(b)) * r < thick(q, 200) + m.L * 0.3 && G.aloft > 0.4) near = Math.min(near, Math.cos(b) * r); }
    if (near / Math.max(m.speed, 1) < 0.42) { c.lag += dt; if (c.lag > c.miss) s.leap = true; } else { c.lag = 0; c.miss = (1 - c.skill) * 0.55 * chance(); }
  } else if (G.state === 'fall') { c.fell += dt; s.jump = c.fell > 0.3 + (1 - c.skill) * 0.5 && Math.floor(c.fell * 15) % 2 === 0; }
  else { const q = TREES.filter((o) => !o.fall).reduce((p, o) => (Math.hypot(o.x - m.x, o.z - m.z) < Math.hypot(p.x - m.x, p.z - m.z) ? o : p)); turn(Math.atan2(q.x - m.x, q.z - m.z), 5); s.ahead = 1; s.run = true; } return s;
}
/** Plays the rules alone, without pictures. */
export function play(G: Glider, seconds: number, o: { how?: How; done?: (G: Glider) => boolean; trace?: boolean } = {}): { time: number; said: Record<string, number>; deaths: number } {
  const said: Record<string, number> = {}, how = o.how ?? 'careful', c = mind(how), dt = 1 / 30; let look = 0, t = 0, deaths = 0, down = false;
  for (; t < seconds && !o.done?.(G); t += dt) {
    if (!G.life.alive) { deaths++; G.begin(); } const w = think(G, how, c, look, t, dt), press = w.jump || w.leap, m = G.me; look = G.state === 'air' ? m.yaw : look + w.turn; if (G.state === 'cling') look -= w.side * 1.9 * dt;
    G.update(dt, { side: w.side, ahead: w.ahead, look, leap: press, jump: press && !down, run: w.run, bite: w.bite }, true); down = press; for (const n of G.news.splice(0)) { said[n] = (said[n] ?? 0) + 1; if (o.trace) console.log(t.toFixed(1), n, G.state, Math.round(m.y - rift(m.x, m.z)), (n as Say) === 'ate' ? G.life.food : ''); }
  } return { time: t, said, deaths };
}
