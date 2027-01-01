import { WOOD, height, keepOut, type Flat } from './coal-forest.ts';

/** Ways through the forest round trunks and logs, on a grid of squares, free of graphics. */
const CELL = 15, N = Math.ceil((WOOD * 2) / CELL), at = (v: number) => Math.min(N - 1, Math.max(0, Math.floor((v + WOOD) / CELL))), mid = (i: number) => (i + 0.5) * CELL - WOOD;
const open = new Map<number, Uint8Array>();
/** The squares that somebody can stand in who wades no deeper than `deep`. */
function ground(deep: number, room = 5): Uint8Array {
  const key = deep * 100 - room; let g = open.get(key); if (g) return g; g = new Uint8Array(N * N); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const p = { x: mid(i), z: mid(j) }; if (Math.hypot(p.x, p.z) < WOOD - 20 && height(p.x, p.z) > deep && !keepOut(p, room, false)) g[j * N + i] = 1; }
  open.set(key, g); return g;
}
const AROUND = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
/** The way to one place from everywhere. It is worked out again once the place has moved. */
export class Way {
  private far = new Int32Array(N * N); private goal = -1; private deep: number; private room: number; private shut?: ((p: Flat) => boolean) | null;
  /** `shut` names squares that are closed for now, besides trunks and deep water; `room` is the space it needs to each side. */ constructor(deep = -40, shut?: ((p: Flat) => boolean) | null, room = 5) { this.room = room; this.deep = deep; this.shut = shut; }
  /** Where to walk next to get from `p` to `goal`. */
  next(p: Flat, goal: Flat): Flat {
    if (Math.hypot(p.x - goal.x, p.z - goal.z) < CELL * 2.5) return goal; const g = at(goal.z) * N + at(goal.x); if (g !== this.goal) { this.goal = g; this.spread(g); }
    let c = at(p.z) * N + at(p.x); const F = this.far; for (let k = 0; k < 3; k++) { let best = c, least = F[c] < 0 ? 1e9 : F[c]; const i = c % N, j = (c / N) | 0; for (const [a, b] of AROUND) { const x = i + a, z = j + b, q = z * N + x; if (x < 0 || z < 0 || x >= N || z >= N || F[q] < 0) continue; /* not across the corner of a trunk */ if (a && b && (F[j * N + x] < 0 || F[z * N + i] < 0)) continue; if (F[q] < least) { least = F[q]; best = q; } } if (best === c) { /* off the map of ways: straight on */ if (!k) return goal; break; } c = best; }
    return { x: mid(c % N), z: mid((c / N) | 0) };
  }
  /** Spreads out from the goal in steps of 10 straight on and 14 aslant. */
  private spread(goal: number): void {
    const F = this.far.fill(-1), G = ground(this.deep, this.room), rings: number[][] = [[goal]]; F[goal] = 0;
    for (let d = 0; d < rings.length; d++) for (const c of rings[d] ?? []) { if (F[c] !== d) continue; const i = c % N, j = (c / N) | 0; for (const [a, b] of AROUND) { const x = i + a, z = j + b, q = z * N + x; if (x < 0 || z < 0 || x >= N || z >= N || !G[q] || (a && b && (!G[j * N + x] || !G[z * N + i]))) continue; if (this.shut?.({ x: mid(x), z: mid(z) })) continue; const e = d + (a && b ? 14 : 10); if (F[q] < 0 || F[q] > e) { F[q] = e; (rings[e] ??= []).push(q); } } }
  }
}
