import { BLIND, corner, FEEDS, onWay, riverWay, WAY, wayAt } from '../src/game/cairo-map.ts';
import { floor, HEAPS, nearest, TREES } from '../src/game/drowned-wood.ts';
import { type Groenlandaspis, IDLE, type Wish } from '../src/game/groenlandaspis.ts';

/**
 * What a test player of Groenlandaspis wants to do just now, in the pool, the river, the wood and on the way out. tools/cairo.cjs runs the same one inside the real game.
 * `clumsy` reacts late and aims badly, `careless` never looks out for a hunter, `open` dodges but never uses a trunk, `lost` tries every dead end, and `hold`, `rise`, `circle` and `mash` only press keys.
 */
export type How = 'careful' | 'clumsy' | 'careless' | 'open' | 'lost' | 'hold' | 'rise' | 'circle' | 'mash';
type Spot = { x: number; z: number };
/** Goes round the foot of a trunk that is in the way. */
function around(G: Groenlandaspis, p: Spot, go: (p: Spot, dash?: boolean) => Wish, dash: boolean): Wish { const m = G.me, k = TREES.find((t) => { const vx = p.x - m.x, vz = p.z - m.z, l = vx * vx + vz * vz || 1, u = Math.max(0, Math.min(1, ((t.x - m.x) * vx + (t.z - m.z) * vz) / l)); return Math.hypot(m.x + vx * u - t.x, m.z + vz * u - t.z) < t.r + 2; }); if (!k) return go(p, dash); const a = Math.atan2(m.x - k.x, m.z - k.z), b = Math.atan2(p.x - k.x, p.z - k.z), d = Math.atan2(Math.sin(b - a), Math.cos(b - a)), c = a + Math.sign(d) * Math.min(Math.abs(d), 0.6); return go({ x: k.x + Math.sin(c) * (k.r + 10), z: k.z + Math.cos(c) * (k.r + 10) }, dash); }
export function mind(how: How, r: () => number): (G: Groenlandaspis, dt: number) => Wish {
  const late: Wish[] = [], seen = new Set<number>(); let err = 0, wind = 0, side = 1, chase = 0;
  const want = (G: Groenlandaspis): Wish => {
    const m = G.me, go = (p: Spot, dash = false): Wish => { const a = Math.atan2(p.x - m.x, p.z - m.z) + err; return { x: Math.sin(a), z: Math.cos(a), dig: false, rise: false, dash }; };
    if (how === 'hold') return G.place === 'wood' && !G.way ? { x: 0.7, z: 0.7, dig: false, rise: false, dash: true } : { x: 0, z: 1, dig: false, rise: false, dash: true }; if (how === 'rise') return { x: 0.5, z: 0.8, dig: false, rise: true, dash: false }; if (how === 'mash') return { x: r() - 0.5, z: r() - 0.5, dig: r() < 0.5, rise: r() < 0.35, dash: r() < 0.5 };
    if (how === 'circle') { const k = nearest(m.x, m.z, TREES), a = Math.atan2(m.x - k.x, m.z - k.z) + 0.6; return go({ x: k.x + Math.sin(a) * (k.r + 12), z: k.z + Math.cos(a) * (k.r + 12) }, true); }
    if (G.place === 'pool') { const P = G.pool, f = P.food(m), h = P.hunter; if (h.after && how !== 'careless') return P.hidden ? IDLE : go(P.shelter(m), true); if (!f) return IDLE; chase = f.label === 'Food' ? 1 : 0; const d = Math.hypot(f.x - m.x, f.z - m.z); return !chase && P.under >= 0 && P.roofs[P.under].left > 0 && d < 12 ? { ...IDLE, rise: true } : go(f, chase > 0 && d > 6); }
    if (G.place === 'river') {
      const R = G.river, f = R.food(m), up = riverWay(m.z) + Math.PI, face: Wish = { x: Math.sin(up) * 0.5, z: Math.cos(up) * 0.5, dig: false, rise: false, dash: false }, h = R.nearest(m); if (h.after && how !== 'careless') return face;
      if (R.at >= 0 && R.tables[R.at].left + R.bits.filter((b) => b.z < m.z + 5 && Math.abs(b.z - m.z) < 110).length > 0) { const b = R.bits.filter((q) => q.z < m.z + 2 && m.z - q.z < 110).sort((a, c) => c.z - a.z)[0]; return b ? { ...face, x: face.x + Math.max(-0.5, Math.min(0.5, (b.x - m.mouth.x) / 8 + err)) } : Math.abs(FEEDS[R.at].x - m.x) > 20 ? go(FEEDS[R.at]) : face; }
      if (!f) return IDLE; const a = Math.atan2(f.x - m.x, (f.z - m.z) * 0.5); return { x: Math.sin(a + err), z: Math.cos(a + err), dig: false, rise: false, dash: false };
    }
    if (G.way) {
      const W = G.way, h = W.shark, s = wayAt(m.x, m.z), g = onWay(Math.min(WAY, s.s + (s.d > 30 ? 10 : 45))), i = how === 'lost' ? BLIND.findIndex((b, n) => !seen.has(n) && Math.abs(corner(b.at) - W.best) < 40) : -1; if (i >= 0) { const e = BLIND[i].to[1]; if (Math.hypot(e.x - m.x, e.z - m.z) < 50 || W.lost > 14) seen.add(i); return go(e); }
      if (h.after && how !== 'careless' && !W.hidden && W.left > 6) { let best: Spot = g, d = 1e9; for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.28, p = { x: m.x + Math.sin(a) * 30, z: m.z + Math.cos(a) * 30 }, depth = W.level - floor(p.x, p.z); if (depth > 6 && depth < 13) { const k = Math.hypot(p.x - g.x, p.z - g.z); if (k < d) { d = k; best = p; } } } return go(best, true); }
      return h.after && W.hidden && how !== 'careless' && W.left > 8 ? IDLE : go(g, how !== 'careless' && m.stamina > 0.5);
    }
    const s = G.shark, f = G.food(), away = Math.atan2(m.x - s.x, m.z - s.z), aside = (): Wish => go({ x: m.x + Math.cos(away) * 90 * side, z: m.z - Math.sin(away) * 90 * side }, true), rush = s.mood === 'aim' || s.mood === 'rush';
    if (s.after && how !== 'careless') { const q = G.shelter, far = Math.hypot(q.x - m.x, q.z - m.z); return how === 'open' ? (rush ? aside() : go({ x: m.x + Math.sin(away) * 90, z: m.z + Math.cos(away) * 90 })) : rush && !G.hidden && far > 45 ? aside() : far < 6 ? IDLE : around(G, q, go, true); }
    if (!f) return IDLE; const d = Math.hypot(f.x - m.x, f.z - m.z), h = HEAPS[G.at]; return f.label === 'Food' ? around(G, f, go, d > 30) : h && G.stores[G.at].left > 0 ? { ...IDLE, dig: true } : around(G, f, go, false);
  };
  return (G, dt) => { if ((wind -= dt) < 0) { wind = 0.5 + r(); err = how === 'clumsy' ? (r() - 0.5) * 0.75 : 0; if (r() < 0.3) side = -side; } const o = want(G); if (how !== 'clumsy') return o; late.push(o); return late.length > 8 ? late.shift()! : IDLE; };
}
