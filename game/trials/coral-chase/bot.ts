/** Test players for the chase. Run with `node trials/coral-chase/bot.ts` in `game`. They see and act a little late, as people do. */
declare const process: { argv: string[] };
import { rng, wrapAngle } from '../../src/core/noise.ts';
import { Chase, type Order } from './chase.ts';

export interface Style { name: string; nerve: number; late: number; wobble: number; full: number }
export const STYLES: Style[] = [
  { name: 'careful', nerve: 0.55, late: 0.25, wobble: 0.15, full: 7 },
  { name: 'average', nerve: 0.95, late: 0.35, wobble: 0.3, full: 12 },
  { name: 'clumsy', nerve: 1.5, late: 0.9, wobble: 0.7, full: 14 },
  { name: 'greedy', nerve: 2, late: 0.45, wobble: 0.35, full: 99 },
];
export function play(seed: number, style: Style, limit = 1200): Chase & { log: Record<string, number> } {
  const c = new Chase(seed) as Chase & { log: Record<string, number> }, rand = rng(seed + 99), dt = 1 / 60; c.log = {};
  let flee = -1, order: Order = { x: 0, z: 0, dash: false }, think = 0, wait = 0, off = 0, stuck = 0, lx = 0, lz = 0, nudge = 0, prey: any = null, best_ = 0, seenAt = 0;
  const route = (goal: (room: number) => boolean, exit: boolean): { x: number; z: number } | null => {
    // Breadth first through the gaps that fit.
    const start = c.me.room, from = new Map<number, [number, any]>(), q = [start], fit = c.wide(); from.set(start, [-9, null]); let end: any = null;
    for (const r of q) { if (!exit && goal(r)) { end = [r, null]; break; } for (const g of c.maze.gaps) { if (g.w < fit) continue; if (g.a === r && g.b < 0) { if (exit && goal(-1 - c.maze.gaps.indexOf(g))) { end = [r, g]; break; } continue; } const o = g.a === r ? g.b : g.b === r ? g.a : -1; if (o >= 0 && !from.has(o)) { from.set(o, [r, g]); q.push(o); } } if (end) break; }
    if (!end) return null; let g = end[1], r = end[0]; while (from.get(r)![0] !== -9) { g = from.get(r)![1]; r = from.get(r)![0]; }
    if (!g) return c.maze.rooms[start]; const s = g.a === start ? 1 : -1, before = (c.me.x - g.x) * g.nx * s + (c.me.z - g.z) * g.nz * s, side = Math.abs((c.me.x - g.x) * g.nz - (c.me.z - g.z) * g.nx);
    return side > 1.2 && before < -c.now.r - 3 ? { x: g.x - g.nx * s * (c.now.r + 3), z: g.z - g.nz * s * (c.now.r + 3) } : { x: g.x + g.nx * s * 8, z: g.z + g.nz * s * 8 };
  };
  while (!c.over && c.time < limit) {
    think -= dt; wait -= dt; const g = c.giant, me = c.me, danger = ['stalk', 'windup', 'charge', 'turn'].includes(g.mood) && c.gapGiant() < 170; seenAt = danger ? seenAt + dt : 0;
    if (think <= 0) {
      think = 0.1; off = (rand() - 0.5) * 2 * style.wobble; let to: { x: number; z: number } | null = null, dash = false; if (Math.hypot(me.x - lx, me.z - lz) < 1.5 && order.x) stuck++; else stuck = 0; lx = me.x; lz = me.z; if (stuck > 5) { nudge = 4; stuck = 0; }
      if (!me.inside) {
        if (flee < 0 && (c.belly >= style.full * (1 + c.size) || c.alert > style.nerve || seenAt > style.late)) flee = 1;
        if (flee > 0) {
          let best = Infinity; for (const p of c.maze.gaps) if (p.b < 0 && p.w >= c.wide()) { const d = Math.hypot(p.x - me.x, p.z - me.z); if (d < best) { best = d; to = best > 14 ? { x: p.x + p.nx * 9, z: p.z + p.nz * 9 } : { x: p.x - p.nx * 8, z: p.z - p.nz * 8 }; } }
          dash = danger || c.alert > 0.9; if (g.mood === 'charge' && c.gapGiant() < 42) { const a = Math.atan2(me.x - g.x, me.z - g.z) + (wrapAngle(Math.atan2(to!.x - me.x, to!.z - me.z) - g.h) > 0 ? 1.4 : -1.4); to = { x: me.x + Math.sin(a) * 30, z: me.z + Math.cos(a) * 30 }; }
        } else {
          if (!prey || prey.life <= 0 || rand() < 0.02) { let best = Infinity; for (const f of c.foods) if (f.patch >= -1 && f.y < 6 && (f.kind !== 'trilobite' || c.size)) { const d = Math.hypot(f.x - me.x, f.z - me.z) + (f.kind === 'scrap' && Math.hypot(f.x - g.x, f.z - g.z) < 38 ? 400 : 0) + (c.maze.open(me.x, me.z, f.x, f.z, 1) ? 0 : 400); if (d < best) { best = d; prey = f; } } best_ = best; }
          if (best_ > 390) flee = 1; else if (prey) { to = prey; dash = prey.kind === 'shrimp' && Math.hypot(prey.x - me.x, prey.z - me.z) < 25 || prey.kind === 'trilobite' && Math.hypot(prey.x - me.x, prey.z - me.z) < 30; if (prey.cool > 0.05 && prey.kind === 'trilobite') to = { x: me.x + me.vx, z: me.z + me.vz }; }
        }
      } else {
        if (flee > 0) { flee = -1; wait = 0.8; }
        const near = !['away', 'feed'].includes(g.mood) ; if (near || wait > 0 || c.alert > style.nerve * 0.6) to = route((r) => r === c.maze.home, false);
        else { // out by the side that is nearest to good food
          let best = Infinity, door = -1; for (let i = 0; i < c.maze.gaps.length; i++) { const p = c.maze.gaps[i]; if (p.b >= 0 || p.w < c.wide()) continue; for (const f of c.foods) if (f.patch >= -1 && f.kind !== 'trilobite') { const d = Math.hypot(f.x - p.x, f.z - p.z) + Math.hypot(p.x - me.x, p.z - me.z) * 0.6 - (f.kind === 'scrap' ? 60 : 0); if (d < best) { best = d; door = i; } } }
          to = route((r) => r === -1 - door, true) ?? route((r) => r < 0, true);
        }
      }
      const a = to ? Math.atan2(to.x - me.x, to.z - me.z) + off + (nudge > 0 ? (nudge--, 1.5) : 0) : 0; order = to ? { x: Math.sin(a), z: Math.cos(a), dash } : { x: 0, z: 0, dash: false };
    }
    c.update(dt, order); for (const e of c.events) { c.log[e.type] = (c.log[e.type] ?? 0) + 1; if (e.type === 'grow') c.log[`size${e.size}`] = Math.round(c.time); } c.events.length = 0;
  }
  return c;
}
if (process.argv[1]?.endsWith('bot.ts')) for (const s of STYLES) {
  const why: Record<string, number> = {}; let line = '';
  for (let i = 1; i <= 12; i++) { const c = play(i, s); line += `  ${c.over ? Math.round(c.time) : 'stuck@' + c.size + ':' + Math.round(c.grown)}s/${c.caught.length}`; for (const w of c.caught) why[w.slice(0, 34)] = (why[w.slice(0, 34)] ?? 0) + 1; if (i < 3) console.log(s.name, JSON.stringify(c.log)); }
  console.log(s.name, 'time/caught', line, '\n', why);
}
