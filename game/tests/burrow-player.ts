import { wrapAngle } from '../src/core/noise.ts';
import type { Diictodon } from '../src/game/diictodon.ts';
import type { Wish } from '../src/game/dimetrodon.ts';

export const DT = 1 / 30;
export type How = 'careful' | 'careless' | 'clumsy' | 'hold' | 'mash';
export const mind = () => ({ t: 0, DT, bit: -9, late: 0, turn: 0, side: 1, back: 0, dig: 0, keep: 0, held: 0, wrap: wrapAngle, was: { x: 0, z: 0, n: 0 } });
/** What a player of this kind would press now. It uses nothing from outside, so that a browser tool can run it inside the real game. */
export function think(G: Diictodon, how: How, c: ReturnType<typeof mind>): Wish {
  const m = G.me, k: Wish = { x: 0, z: 0, run: false, hold: false, bite: false }, clumsy = how === 'clumsy', careless = how === 'careless', far = (q: { x: number; z: number }) => Math.hypot(q.x - m.x, q.z - m.z), way = (a: number) => { k.x = Math.sin(a); k.z = Math.cos(a); }, go = (q: { x: number; z: number }) => { way(Math.atan2(q.x - m.x, q.z - m.z) + (clumsy ? 0.25 * Math.sin(c.t * 1.9) : 0)); return far(q); }, bite = () => { if (c.t - c.bit > (clumsy ? 0.7 : 0.45)) { k.bite = true; c.bit = c.t; } };
  if (how === 'hold') return { x: 0, z: 1, run: true, hold: true, bite: false }; if (how === 'mash') return { x: Math.sin(c.t / 5), z: Math.cos(c.t / 5), run: false, hold: Math.floor(c.t * 2) % 2 === 0, bite: Math.floor(c.t * 3) !== Math.floor((c.t - c.DT) * 3) };
  const delay = clumsy ? 0.75 : 0.3, T = G.town, D = G.home.door;
  /** One step along the tunnels, towards this place in them, or out of the door. */
  const walk = (q: { x: number; z: number } | null) => { const b = G.inside!, p = b.at(m.x, m.z), far_ = G.stage === 3 ? 38 : 11; if (!q) { if (p.run < 9) way(b.yaw + Math.PI); else { const u = b.nodes[p.i].from; go(p.run - b.nodes[u].run < 5 ? b.along(p.run - far_, u) : b.along(p.run - far_, p.i)); } return 99; } const e = b.at(q.x, q.z), line = new Set<number>(); for (let i = e.i; i > 0; i = b.nodes[i].from) line.add(i); if (line.has(p.i)) { if (e.run - p.run < m.L * 0.5 + 4) return 0; go(b.along(Math.min(e.run, p.run + far_), e.i)); } else { const u = b.nodes[p.i].from; go(p.run - b.nodes[u].run < 5 ? b.along(p.run - far_, u) : b.along(p.run - far_, p.i)); } return 99; };
  if (G.stage === 0) {
    const scared = (G.care === 'watch' || T.small.after) && !careless; c.late = scared ? c.late + c.DT : 0; if (G.inside) { if (scared || (c.back += c.DT) < 0.6) { if (scared) c.back = 0; if (G.at && G.at.run < 24) way(G.inside.yaw); } else walk(null); return k; }
    if (c.late > delay) { k.run = true; c.back = 0; if (go(D) < 20) way(G.home.yaw); return k; } const t = G.target(); if (!t) return k; if (G.bite) { bite(); return k; } let q = t; const a = c.wrap(Math.atan2(t.x - D.x, t.z - D.z) - G.home.yaw); if (Math.abs(a) < 1.2 && far(D) < 60) q = { x: D.x + Math.sin(G.home.yaw + 1.7 * Math.sign(a || 1)) * 45, z: D.z + Math.cos(G.home.yaw + 1.7 * Math.sign(a || 1)) * 45 }; go(q); k.run = far(t) > 60; return k;
  }
  if (G.stage === 1) {
    const b = G.own, danger = (T.gorgon.after || !!T.siege) && !careless; c.late = danger ? c.late + c.DT : 0;
    if (c.late > delay) { const h = b ?? G.home; if (G.inside) { const p = G.at!; if (p.run < (G.inside.length - 12)) go(G.inside.along(p.run + 10)); return k; } k.run = true; if (go(h.door) < 24) way(h.yaw); return k; }
    if (!b) { if (G.inside) { walk(null); return k; } const t = G.target(); if (!t) return k; if (careless && c.t % 60 < 30) { k.hold = true; return k; } if (go(t) < 14) { k.x = k.z = 0; k.hold = true; } else k.run = true; return k; }
    if (!G.inside) { if (G.load > 0.3) { const d = far(b.door); if (d < (careless ? 20 : 85)) { way(b.yaw + Math.PI); } else k.hold = true; return k; } if (go(b.door) < 24) way(b.yaw); return k; }
    if (G.load >= 1) { walk(null); return k; } if (b.tip.run >= 150) { if (walk(b.tip) !== 0 && G.at!.run < b.tip.run - 12) return k; k.x = k.z = 0; k.hold = true; for (let s = 0; s < 6; s++) if (!G.sides.has(s)) { way(((s + 0.5) / 6) * Math.PI * 2 - Math.PI); break; } return k; }
    const tip = b.tip; if (G.at!.run < b.tip.run - 10) { go(b.along(G.at!.run + 10)); return k; } k.hold = true; c.was.n += c.DT; if (c.was.n > (clumsy ? 1.6 : 1.1)) { if (Math.hypot(tip.x - c.was.x, tip.z - c.was.z) < 2) c.turn = Math.min(1.5, Math.abs(c.turn) + 0.5) * (c.side = -c.side); else c.turn *= 0.6; c.was = { x: tip.x, z: tip.z, n: 0 }; } way(b.along(b.tip.run - 3).yaw + c.turn); return k;
  }
  if (G.stage === 2) {
    const E = G.ear, quiet = (E.mood === 'listens' || E.mood === 'rears' || (E.mood === 'comes' && Math.hypot(T.gorgon.body.x - m.x, T.gorgon.body.z - m.z) < 260)) && !careless; c.late = quiet ? c.late + c.DT : 0; if (E.mood === 'rears' && c.late > delay) { walk(null); k.run = true; return k; } if (c.late > delay) return k; const t = G.target(); if (!t) return k; if (!G.inside) { if (go(t) < 30) way(G.own!.yaw); return k; } if (G.bite) { bite(); return k; }
    c.keep -= c.DT; if (c.keep > 0 && c.dig <= 0) { way(c.held); return k; } c.dig -= c.DT; if (c.dig > 0 || walk(t) === 0) { if (c.dig <= 0) c.dig = 2; k.hold = true; c.was.n += c.DT; if (c.was.n > (clumsy ? 1.6 : 1.1)) { if (Math.hypot(m.x - c.was.x, m.z - c.was.z) < 2) c.turn = Math.min(1.5, Math.abs(c.turn) + 0.5) * (c.side = -c.side); else c.turn *= 0.6; c.was = { x: m.x, z: m.z, n: 0 }; } way(Math.atan2(t.x - m.x, t.z - m.z) + c.turn); } else { const a = Math.atan2(k.x, k.z); if (Math.abs(c.wrap(a - c.held)) > 1.4) c.keep = 0.45; c.held = a; } return k;
  }
  if (G.stage === 3) {
    const N = G.night, b = G.own!, slow = clumsy && Math.floor(c.t / 1.3) % 3 === 0, X = N.exit, end = X ?? b.tip; if (!N.on || N.done || slow) return k; if (!G.inside) { if (N.held) { if (N.grip(G.mouth, false)) bite(); else go(N.dry); } else if (X && go(X) < 26) way(X.yaw + Math.PI); return k; }
    if (N.held) { if (walk(X) === 0) way(X!.yaw); return k; } if (X) { const y = N.young.find((o) => o.state === 'nest'); if (!y) return k; if (N.grip(G.mouth, true)) { bite(); return k; } if (far(N.nest) < 40 || walk(y) === 0) go(y); return k; }
    if (G.load >= 1 || (c.dig === 1 && G.load > 0.05) || (N.plug < 0.3 && G.load > 0.5)) { c.dig = 1; if (G.at!.run < 54) { k.x = k.z = 0; k.hold = true; } else if (!careless || N.plug <= 0) walk(b.along(40, G.at!.i)); else walk(b.along(40, G.at!.i)); return k; } c.dig = 0;
    if (walk(N.up > 0 ? end : N.nest as never) === 0 || (N.up > 0 && G.at!.i >= b.nodes.length - 2)) { k.hold = true; way(N.way + c.turn); c.was.n += c.DT; if (c.was.n > 1.6) { if (Math.hypot(end.x - c.was.x, end.z - c.was.z) < 2 && G.load > 0.3) c.turn = Math.min(0.9, Math.abs(c.turn) + 0.35) * (c.side = -c.side); else c.turn *= 0.5; c.was = { x: end.x, z: end.z, n: 0 }; } } return k;
  }
  return k;
}
