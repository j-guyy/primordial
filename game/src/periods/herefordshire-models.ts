import * as THREE from 'three/webgpu';
import { herefordshireFlock, STAND } from '../creature/herefordshire.ts';
import type { Model } from '../ui/studio.ts';

interface How { y?: number; mid?: number; pitch?: number; effort?: (t: number) => number; act?: (t: number) => number; bend?: (t: number) => number; beat?: number; size?: number; long?: number; yaw?: number }
/** One animal on the turntable. All are shown at about one size: the real one is in data/herefordshire.ts. */
const turning = (id: string, how: How = {}) => (): Model => { const f = herefordshireFlock(id, 1, 2), group = new THREE.Group(), y = how.y ?? 2.4; let t = 0; group.add(f.mesh); return { group, size: how.size ?? 5, mid: how.mid ?? y, live: (dt) => { t += dt; f.set(0, { x: 0, y, z: 0 }, how.long ?? 7, how.yaw ?? 0, how.pitch ?? 0, t * (how.beat ?? 6), how.effort?.(t) ?? 1, how.act?.(t) ?? 0, how.bend?.(t) ?? 0, 0); } }; };
/** One that walks, with its feet on the disc. */
const standing = (kind: keyof typeof STAND, long: number, how: How = {}, id: string = kind) => ({ [id]: turning(id, { y: STAND[kind] * long, mid: STAND[kind] * long * 0.8, long, ...how }) });
/** Now and then it shuts itself for a moment. */
const shut = (t: number) => Math.min(1, Math.max(0, Math.sin(t * 0.7) * 5 - 4));

export const herefordshireModels = (): Record<string, () => Model> => ({
  pauline0: turning('pauline0', { act: shut, beat: 9 }), pauline1: turning('pauline1', { act: shut, beat: 7 }), pauline2: turning('pauline2', { act: shut }), nymphatelina: turning('nymphatelina', { act: shut }),
  haliestes: turning('haliestes', { long: 4, y: 2.5, beat: 4, size: 6, act: shut }), ...standing('aquilonifer', 5.6, { size: 5.2, mid: 1.4 }), ...standing('aquilonifer', 5.6, { size: 5.2, mid: 1.4 }, 'aquilonifer0'),
  ...standing('sollasina', 4, { size: 4.6, beat: 3, bend: (t) => t * 0.3, act: shut }), ...standing('offacolus', 6.4, { size: 4.4, beat: 7, mid: 1.4, act: shut }), ...standing('tanazios', 8.4, { size: 5, beat: 6 }), ...standing('kenostrychus', 8.4, { size: 5, beat: 6 }), graptolite: turning('graptolite', { long: 8, pitch: 0.5 }), carduispongia: turning('carduispongia', { long: 5, y: 0.5, mid: 2.9 }),
});
