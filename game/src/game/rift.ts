import { clamp, fbm, lerp, rng, smooth } from '../core/noise.ts';

/**
 * The lie of the land by the rift lake of Madagascar, in cm: a wooded shore at the foot of a steep valley wall, with two headlands and a cove between them.
 * The lake lies towards +z and its surface is at 0. Rift, lake and woods are in the rocks; this bay, its slopes and where each tree stands are ours. No graphics here.
 */
/** The cove: where its middle is, half its width at the mouth, and how far it cuts into the land. */
export const COVE = { x: 3900, half: 1250, deep: 2300 };
/** Where the water begins, for each place along the shore. */
export const shore = (x: number): number => 260 * Math.sin(x / 1150 + 0.6) + 120 * Math.sin(x / 430) + 420 * Math.exp(-(((x - COVE.x + 1950) / 620) ** 2)) + 420 * Math.exp(-(((x - COVE.x - 1950) / 620) ** 2)) - COVE.deep * Math.exp(-((Math.abs(x - COVE.x) / COVE.half) ** 4));
/** How far inland a place is, and below 0 how far out on the lake. Only a rough distance where the shore runs towards the lake. */
export const inland = (x: number, z: number): number => shore(x) - z;
export function rift(x: number, z: number): number {
  const X = x + 30000, Z = z + 30000, d = inland(x, z), bumps = (fbm(X / 340, Z / 340, 3, 3) - 0.5) * 60 + (fbm(X / 70, Z / 70, 2, 7) - 0.5) * 9;
  if (d < 0) { const o = -d, far = smooth(15000, 26000, z) * 4200 * (0.3 + 1.1 * fbm(X / 4200, Z / 4200, 3, 31)); return Math.max(-1500, -4 - 0.16 * o - 320 * smooth(500, 2600, o) - 700 * smooth(2400, 7000, o)) * (1 - smooth(15000, 17500, z)) + bumps * 0.25 * smooth(0, 200, o) + far; }
  // A low bank, woods that rise gently, and then the wall of the valley.
  const wall = smooth(3600, 15000, d) ** 1.25 * 12500 * (0.62 + 0.75 * fbm(X / 2600, Z / 2600, 3, 41)) + smooth(3800, 9000, d) * (fbm(X / 900, Z / 900, 3, 43) - 0.5) * 1500; return 24 * smooth(0, 90, d) + 170 * smooth(40, 2600, d) + bumps * smooth(20, 380, d) + wall - 3;
}

export type Wood = 'glossopteris' | 'conifer' | 'young';
/** A tree that can be climbed. Its stem is straight and leans a little: `ax` and `az` are how far it goes sideways for each unit up. */
export interface Tree { i: number; x: number; z: number; foot: number; tall: number; ax: number; az: number; yaw: number; kind: Wood; /** In the storm: how far it has come down, in radians, and which way. Nothing else leans like that. */ fall?: number; way?: number; /** It is no rooted tree and can be put anywhere, at this share of its size. */ loose?: number }
/** Half the width of the stem, as a share of the height of the tree, by the share of the way up. The pictures use the same numbers. */
export const girth = (t: number): number => 0.0175 * (1 - 0.78 * clamp(t)) + 0.009 * Math.exp(-Math.max(0, t) * 34);
export const thick = (t: Tree, h: number): number => t.tall * girth(h / t.tall);
/** The middle of the stem at a height above its foot. */
export const stem = (t: Tree, h: number): { x: number; y: number; z: number } => { if (!t.fall) return { x: t.x + t.ax * h, y: t.foot + h, z: t.z + t.az * h }; const s = Math.sin(t.fall) * h, c = Math.cos(t.fall) * h; return { x: t.x + t.ax * c + Math.sin(t.way!) * s, y: t.foot + c, z: t.z + t.az * c + Math.cos(t.way!) * s }; };
/** How high the stem can be climbed: above that there are only twigs. */ export const TOP = 0.84;
/** Where the smallest ones live: a thicket of young trees close to the water. */ export const NURSERY = { x: -1500, z: -820, r: 640 };
/** The bounds of the woods that can be reached. */ export const LAND = { west: -4200, east: 7600, deep: 3500 };
export const TREES: Tree[] = (() => {
  const r = rng(256), all: Tree[] = [], put = (x: number, z: number, tall: number, gap: number, kind: Wood, lean = 0.05): boolean => {
    if (inland(x, z) < 45 || all.some((t) => Math.hypot(t.x - x, t.z - z) < gap * (t.kind === 'young' && kind !== 'young' ? 1.1 : 1))) return false; const a = r() * 6.283, l = lean * r(); all.push({ i: all.length, x, z, foot: rift(x, z) - 3, tall, ax: Math.sin(a) * l, az: Math.cos(a) * l, yaw: r() * 6.283, kind }); return true;
  };
  for (let i = 0; i < 900 && all.length < 66; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * NURSERY.r; put(NURSERY.x + Math.sin(a) * d, NURSERY.z + Math.cos(a) * d, 260 + 240 * r() ** 1.4, 105, 'young', 0.09); }
  // Tall ones on both sides of the cove, for whoever wants to cross it.
  for (const s of [-1, 1]) for (const [dx, dz] of [[1330, -420], [1420, -900], [1700, -150], [1560, -1400], [1900, 210]]) { const x = COVE.x + s * dx; put(x, Math.min(dz, shore(x) - 70), 1650 + 250 * r(), 200, 'glossopteris', 0.03); }
  for (let i = 0; i < 5200 && all.length < 330; i++) { const x = lerp(LAND.west, LAND.east, r()), z = shore(x) - 60 - r() ** 1.15 * LAND.deep; if (Math.hypot(x - NURSERY.x, z - NURSERY.z) < NURSERY.r + 90) continue; put(x, z, 950 + 850 * r(), 330 + 170 * r(), r() < 0.24 ? 'conifer' : 'glossopteris'); } return all;
})();
/** The trees near a place, without going through all of them. */
const CELL = 600, grid = new Map<string, Tree[]>(); for (const t of TREES) { const k = `${Math.floor(t.x / CELL)} ${Math.floor(t.z / CELL)}`; (grid.get(k) ?? grid.set(k, []).get(k)!).push(t); }
export function* around(x: number, z: number, r: number): Generator<Tree> { for (let i = Math.floor((x - r) / CELL); i <= Math.floor((x + r) / CELL); i++) for (let j = Math.floor((z - r) / CELL); j <= Math.floor((z + r) / CELL); j++) for (const t of grid.get(`${i} ${j}`) ?? []) if (Math.hypot(t.x - x, t.z - z) <= r) yield t; }
/** Keeps somebody inside the part of the world that can be played. */
export const within = (o: { x: number; z: number }): boolean => { const x = clamp(o.x, LAND.west - 300, LAND.east + 300), s = shore(x), z = clamp(o.z, s - LAND.deep - 300, s + 3200 + COVE.deep), out = x !== o.x || z !== o.z; o.x = x; o.z = z; return out; };
