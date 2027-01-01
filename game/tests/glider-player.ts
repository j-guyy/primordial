import { wrapAngle } from '../src/core/noise.ts';
import { Glider, type Say, type Steer } from '../src/game/glider.ts';
import { rift, stem, thick, TOP, TREES, around } from '../src/game/rift.ts';

/** A player that only does what a person can: it looks, climbs, leaps and swings upright. `skill` is how well it times that, from 0 to 1. */
export function play(G: Glider, seconds: number, o: { skill?: number; done?: (G: Glider) => boolean; trace?: boolean } = {}): { time: number; said: Record<string, number>; deaths: number } {
  const said: Record<string, number> = {}, skill = o.skill ?? 1, dt = 1 / 30; let look = 0, t = 0, deaths = 0, press = false, wait = 0, lag = 0;
  for (; t < seconds && !(o.done?.(G)); t += dt) {
    const m = G.me, s: Steer = { side: 0, ahead: 0, look, leap: false, jump: false, run: false, bite: false }; wait -= dt;
    if (!G.life.alive) { deaths++; G.begin(); continue; }
    const f = G.target(), goal = G.life.adult ? G.far && { ...stem(G.far, 600) } : f; if (!goal) break; const way = Math.atan2(goal.x - m.x, goal.z - m.z), turn = (w: number, v = 2.6) => { look = wrapAngle(look + Math.max(-v * dt, Math.min(v * dt, wrapAngle(w - look)))); };
    if (G.state === 'cling') {
      const d = f ? G.reach(f) : 1e9, far = Math.hypot(goal.x - m.x, goal.z - m.z), rival = G.rivals.some((q) => q.tree === G.tree && (q.mood === 'warns' || q.mood === 'charges')), top = G.h > G.tree!.tall * TOP - 4;
      if (f && f.tree === G.tree && f.kind === 'sits') { const side = Math.atan2(f.x - stem(G.tree!, f.h).x, f.z - stem(G.tree!, f.h).z); turn(side - 1.2); s.ahead = Math.abs(f.h - G.h) < m.L * 0.3 ? 0 : Math.sign(f.h - G.h); if (d < G.span * 0.9 && wait < 0) { s.bite = true; wait = 0.5; } }
      else { turn(way); const need = far / G.wing.ratio * 1.2 + (f?.kind === 'flies' ? Math.max(0, goal.y - m.y + far / G.wing.ratio) * 1.1 : 0), enough = f?.kind === 'flies' ? m.y - far / G.wing.ratio > goal.y - 20 : m.y - rift(m.x, m.z) > need + m.L * 3, a = G.ahead(look); s.ahead = top ? 0 : 1; if ((enough || top || rival) && Math.abs(wrapAngle(way - look)) < 0.25 && (a || top) && wait < 0) { s.jump = true; wait = 0.8; } }
    } else if (G.state === 'air') {
      const a = G.ahead(m.yaw, m, 0.5), w = f && f.kind === 'flies' && Math.hypot(f.x - m.x, f.z - m.z) > 30 && Math.abs(wrapAngle(way - m.yaw)) < 0.9 && !(a && a.far < 190) ? way : a ? Math.atan2(a.tree.x - m.x, a.tree.z - m.z) : way; look = m.yaw; s.side = Math.max(-1, Math.min(1, -wrapAngle(w - m.yaw) * 3)); if (f?.kind === 'flies' && w === way) s.ahead = f.y < m.y - Math.hypot(f.x - m.x, f.z - m.z) / G.wing.ratio - 40 ? 0.6 : 0; if (f && G.reach(f) < G.span && wait < 0) { s.bite = true; wait = 0.4; }
      let near = Infinity; for (const q of around(m.x, m.z, 400)) { const dx = q.x - m.x, dz = q.z - m.z, along = Math.cos(wrapAngle(Math.atan2(dx, dz) - m.yaw)) * Math.hypot(dx, dz), miss = Math.abs(Math.sin(wrapAngle(Math.atan2(dx, dz) - m.yaw))) * Math.hypot(dx, dz); if (along > 0 && miss < thick(q, 200) + m.L * 0.3 && G.aloft > 0.4) near = Math.min(near, along); }
      const late = near / Math.max(m.speed, 1); if (late < 0.42) { lag += dt; if (lag > (1 - skill) * 0.55) s.leap = true; } else lag = 0;
    } else if (G.state === 'fall') { s.jump = !press && G.fell > 0.3 + (1 - skill) * 0.5; } else { const q = TREES.reduce((p, c) => (Math.hypot(c.x - m.x, c.z - m.z) < Math.hypot(p.x - m.x, p.z - m.z) ? c : p)); turn(Math.atan2(q.x - m.x, q.z - m.z), 5); s.ahead = 1; s.run = true; }
    press = s.jump; G.update(dt, s, true); for (const n of G.news.splice(0)) { said[n] = (said[n] ?? 0) + 1; if (o.trace) console.log(t.toFixed(1), n, G.state, Math.round(m.y - rift(m.x, m.z)), (n as Say) === 'ate' ? G.life.food : ''); }
  } return { time: t, said, deaths };
}
