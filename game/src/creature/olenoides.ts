import { lerp } from '../core/noise.ts';
import { OLENOIDES } from '../data/olenoides.ts';
import { axisHalf, buildEye, buildPlates, HALF, halfWidth, HEAD_Z, SEGMENT_LENGTH, TAIL_Z, type Plate } from './shell.ts';
import type { Anatomy } from './walker.ts';

const { head, thorax, tail } = OLENOIDES.legPairs.value, rows: [number, number][] = [];
for (let i = 0; i < head; i++) rows.push([HEAD_Z + 1.5 - i * (1.35 / head), 0.76 + i * 0.06]);
for (let i = 0; i < thorax; i++) rows.push([HEAD_Z - (i + 0.5) * SEGMENT_LENGTH, 1]);
for (let i = 0; i < tail; i++) rows.push([TAIL_Z - 0.2 - i * 0.3, lerp(0.9, 0.42, i / (tail - 1))]);
const walk = OLENOIDES.walkSpeed.value, rings = OLENOIDES.antennaSegments.value * 2;
let made: Plate[] | null = null; // the game and the creature database share one set of plates

export const olenoides: Anatomy = {
  half: HALF, width: 2.32,
  plates: () => (made ??= buildPlates()), eyes: () => [buildEye(1), buildEye(-1)],
  legs: rows.map(([z, size]) => ({
    z, size, hipX: axisHalf(z) * 0.72, hipY: 0.1, restX: halfWidth(z) * 0.8 + 0.34 * size,
    restZ: z - 0.12 + (z > HEAD_Z ? 0.35 : z < TAIL_Z ? -0.25 : 0), fore: z > HEAD_Z, gill: true,
  })),
  legLength: 2.32, legWidth: 0.235, gillLength: 1.12, ride: 0.72, stride: 1.55,
  belly: { x: 0.62, y: 0.3, z: HALF * 0.86, lift: 0.24 },
  feelers: [
    { root: [0.5, -0.03, HALF - 0.6], dir: [0.55, 0.1, 1], length: 4.6, radius: 0.07, rings },
    { root: [0.16, 0.16, -HALF + 0.35], dir: [0.32, 0.02, -1], length: 2.7, radius: 0.065, rings },
  ],
  limb: 0x6d5733, gill: 0x7a4b36,
  walk, run: walk * 1.75, swim: 9.5, turn: 2.6,
};
