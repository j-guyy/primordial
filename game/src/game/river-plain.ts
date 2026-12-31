import { clamp, fbm, lerp, smooth } from '../core/noise.ts';

/** The lie of the land on East Greenland's river plain, in cm: the river, the flat with its hollows, and the still side arm. No graphics here. */
export const PLAIN = 1700;
/** Water over the whole flat, and the river back in its bed. */ export const FULL = 25, LOW = 0;

/** A hollow in the flat. It shelves gently on the side that `way` points to, and is steep and deep on the other. */
export interface Hollow { x: number; z: number; r: number; low: number; way: number }
export const HOLLOWS: Hollow[] = [
  { x: 95, z: 10, r: 140, low: -27, way: 3.4 }, { x: -215, z: -300, r: 165, low: -30, way: 0.6 }, { x: -255, z: 290, r: 170, low: -31, way: 2.2 },
  { x: -590, z: -20, r: 215, low: -36, way: 4.4 }, { x: -540, z: -610, r: 190, low: -34, way: 5.4 }, { x: -620, z: 600, r: 205, low: -34, way: 1.2 },
];
/** Where the flat ends and the bed of the river begins. */
export const brink = (z: number): number => 380 + 60 * Math.sin(z / 420) + 25 * Math.sin(z / 170 + 1);
/** How far out in the river the bed falls away. */ export const LEDGE = 200;
/** A side arm of the river, still and full of weed, where the young of many animals grow up. It winds from the river towards -x and ends blind. */
export const ARM_END = -470; export const armZ = (x: number): number => 1000 + 85 * Math.sin(x / 270 + 0.6);
/** How far a place is from the middle of the arm: 0 there, 1 at its bank. */
export const armAt = (x: number, z: number): number => { const over = Math.max(0, ARM_END - x), half = lerp(120, 175, smooth(ARM_END, -150, x)); return Math.hypot(over, z - armZ(Math.max(ARM_END, x))) / half; };
/** The plain as the last flood left it. The river runs along z, and the land rises slowly towards -x. */
export function plain(x: number, z: number): number {
  const X = x + 9000, Z = z + 9000, out = x - brink(z), wide = 1260, far = wide - out;
  let h = out > 0 ? 1.5 - 33 * smooth(0, 190, out) * smooth(0, 60, far) - 150 * smooth(170, 420, out) * smooth(90, 460, far) : 1.5 + 27 * smooth(0, 1500, -out) + 4 * Math.exp(-(((out + 70) / 60) ** 2)) + 95 * smooth(1150, 2000, -out);
  if (far < 0) h = 4 + 60 * smooth(0, 700, -far); h += (fbm(X / 210, Z / 210, 2, 7) - 0.5) * 7 + (fbm(X / 46, Z / 46, 2, 17) - 0.5) * 2.4;
  for (const p of HOLLOWS) {
    const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz) / p.r; if (d > 1.25) continue; const a = Math.atan2(dx, dz), lobe = d * (1 + 0.09 * Math.sin(a * 3 + p.x) + 0.05 * Math.sin(a * 5 + p.z)), side = d > 0 ? Math.cos(a - p.way) : 0;
    const share = (1 - smooth(0.32 - 0.24 * side, 1.02, lobe)); h = lerp(h, Math.min(h, p.low), clamp(share));
  }
  if (z > 700 && x < brink(z) + 200) { const d = armAt(x, z); if (d < 1.1) h = lerp(h, Math.min(h, -50 + 9 * (fbm(X / 90, Z / 90, 2, 23) - 0.5)), 1 - smooth(0.3, 1.02, d)); }
  return h;
}
export type Bed = (x: number, z: number) => number;

