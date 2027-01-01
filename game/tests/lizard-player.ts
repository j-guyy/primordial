import { wrapAngle } from '../src/core/noise.ts';
import type { Scyllacerta } from '../src/game/scyllacerta.ts';
import type { Wish } from '../src/game/dimetrodon.ts';
import { HOLLOW } from '../src/game/leeukloof.ts';
import { DT, type How } from './burrow-player.ts';

export const lizardMind = () => ({ t: 0, DT, bit: -9, late: 0, rest: 0, wrap: wrapAngle, hollow: HOLLOW });
/** What a player of this kind would press now, as Scyllacerta. It uses nothing from outside, so that a browser tool can run it inside the real game. */
export function thinkLizard(G: Scyllacerta, how: How, c: ReturnType<typeof lizardMind>): Wish {
  const m = G.me, k: Wish = { x: 0, z: 0, run: false, hold: false, bite: false }, clumsy = how === 'clumsy', careless = how === 'careless', far = (q: { x: number; z: number }) => Math.hypot(q.x - m.x, q.z - m.z), way = (a: number) => { k.x = Math.sin(a); k.z = Math.cos(a); }, go = (q: { x: number; z: number }) => { way(Math.atan2(q.x - m.x, q.z - m.z) + (clumsy ? 0.25 * Math.sin(c.t * 1.9) : 0)); return far(q); }, bite = () => { if (c.t - c.bit > (clumsy ? 0.9 : 0.6)) { k.bite = true; c.bit = c.t; } };
  if (how === 'hold') return { x: 0, z: 1, run: true, hold: false, bite: true }; if (how === 'mash') return { x: Math.sin(c.t / 5), z: Math.cos(c.t / 5), run: false, hold: Math.floor(c.t / 2) % 4 === 0, bite: Math.floor(c.t * 3) !== Math.floor((c.t - c.DT) * 3) };
  const delay = clumsy ? 0.75 : 0.3, H = G.hunter, dens = G.town.dens, out = () => { const b = G.inside!, p = b.at(m.x, m.z); if (p.run < 9) way(b.yaw + Math.PI); else go(b.along(p.run - 10, p.i)); }, enter = (b: (typeof dens)[number]) => { if (go(b.door) < 20 && (m.x - b.door.x) * Math.sin(b.yaw) + (m.z - b.door.z) * Math.cos(b.yaw) < 4) way(b.yaw); }, at = (q: { x: number; z: number }) => dens.find((b) => b.door.x === q.x && b.door.z === q.z);
  const scared = H.after && !careless; c.late = scared ? c.late + c.DT : 0;
  if (G.stage === 3) {
    if (G.life.legacy) return k; const B = H.body, d = Math.hypot(B.x - m.x, B.z - m.z); if (G.inside) { const p = G.at!, b = G.inside; if (G.trouble) out(); else if (p.run < b.nodes[b.nest].run - 12) go(b.along(p.run + 10, b.nest)); return k; }
    if (!careless && (d < 380 || H.after) && G.life.grace <= 0) { c.late += c.DT; if (c.late > delay) { k.hold = true; return k; } } const t = G.target(); if (!t) { k.hold = true; return k; } if (!G.goal && far(c.hollow) < c.hollow.r * 0.6) { k.hold = true; return k; }
    const tail = G.mates.filter((q) => q.state === 'line' && q.run < 0).map((q) => far(q.body)), b = at(t); if (!careless && tail.length && Math.max(...tail) > 130) return k; if (b) enter(b); else go(t); return k;
  }
  if (c.late > delay) { if (G.inside) { const p = G.at!; if (p.run < 30) go(G.inside.along(p.run + 10)); return k; } const t = G.target(); if (!t) return k; k.run = true; const b = at(t); if (b) enter(b); else go(t); return k; }
  const t = G.target(); if (G.stage === 0) { if (G.inside) { out(); return k; } const q = t as never as { x: number; z: number; yaw: number }; if (!q) return k; if (q.yaw === undefined) { go(q); return k; } if (G.bite) { bite(); return k; } /* Round to its tail end, and then up to it. */ const d = far(q), s = Math.sin(q.yaw), e = Math.cos(q.yaw), behind = (m.x - q.x) * s + (m.z - q.z) * e; k.run = d > 75; if (careless || behind < -d * 0.55) go(q); else if (d > 45) go({ x: q.x - s * 32, z: q.z - e * 32 }); else { const a = Math.atan2(m.x - q.x, m.z - q.z), n = a + 0.5 * Math.sign(c.wrap(q.yaw + Math.PI - a) || 1); go({ x: q.x + Math.sin(n) * 34, z: q.z + Math.cos(n) * 34 }); } return k; }
  if (G.stage === 1) {
    const host = G.hosts.find((o) => dens[o.den] === G.inside); if (G.inside) { if (host?.mood === 'up') { c.late = 0; out(); k.run = true; return k; } const g = G.bugs.find((b) => dens[b.den] === G.inside); if (!g) { if (G.heat > 0.25 && !careless && host?.mood === 'sleep' && G.at!.run > 30) { return k; } out(); return k; }
      if (host && !careless) { if (host.wake > 0.55) c.rest = clumsy ? 0.6 : 1; if (c.rest > 0) { c.rest -= c.DT; if (host.wake > 0.08) return k; c.rest = 0; } } if (G.bite) { bite(); return k; } const p = G.at!, n = G.inside.nodes[G.inside.nest]; if (p.run < n.run - 24) { go(G.inside.along(p.run + 10, G.inside.nest)); k.run = careless && p.run < n.run - 50; } else go(g); return k; }
    if (!t) return k; const b = at(t); if (b) { enter(b); k.run = far(t) > 120; } else go(t); return k;
  }
  if (G.inside) { if (t) out(); else if (G.at!.run < 44) go(G.inside.along(G.at!.run + 10)); return k; } if (!t) return k; const b = at(t); if (b) { enter(b); k.run = far(t) > 60; return k; }
  const low = G.bugs.filter((f) => f.mood === 'low').sort((p, q) => far(p) - far(q))[0]; if (G.bite) { bite(); return k; } if (low && far(low) < 110) { go(low); return k; } if (far(t) > 52) { go(t); k.run = far(t) > 130; } return k;
}
