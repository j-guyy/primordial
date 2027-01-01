import * as THREE from 'three/webgpu';
import { herefordshireFlock } from '../creature/herefordshire.ts';
import { STAND } from '../creature/herefordshire-parts.ts';
import { ludlowFlock, LUDLOW_IDS, LUDLOW_STAND } from '../creature/ludlow.ts';
import type { Model } from '../ui/studio.ts';

interface How { y?: number; mid?: number; pitch?: number; effort?: (t: number) => number; act?: (t: number) => number; bend?: (t: number) => number; beat?: number; size?: number; long?: number; yaw?: number }
/** One animal on the turntable. All are shown at about one size: the real one is in data/herefordshire.ts. */
const turning = (id: string, how: How = {}, flock = herefordshireFlock) => (): Model => { const f = flock(id, 1, 2), group = new THREE.Group(), y = how.y ?? 2.4; let t = 0; group.add(f.mesh); return { group, size: how.size ?? 5, mid: how.mid ?? y, live: (dt) => { t += dt; f.set(0, { x: 0, y, z: 0 }, how.long ?? 7, how.yaw ?? 0, how.pitch ?? 0, t * (how.beat ?? 6), how.effort?.(t) ?? 1, how.act?.(t) ?? 0, how.bend?.(t) ?? 0, 0); } }; };
/** One that walks, with its feet on the disc. */
const standing = (kind: keyof typeof STAND, long: number, how: How = {}, id: string = kind) => ({ [id]: turning(id, { y: STAND[kind] * long, mid: STAND[kind] * long * 0.8, long, ...how }) });
/** Now and then it shuts itself for a moment. */
const shut = (t: number) => Math.min(1, Math.max(0, Math.sin(t * 0.7) * 5 - 4));

export const herefordshireModels = (): Record<string, () => Model> => ({
  pauline0: turning('pauline0', { act: shut, beat: 9 }), pauline1: turning('pauline1', { act: shut, beat: 7 }), pauline2: turning('pauline2', { act: shut }), nymphatelina: turning('nymphatelina', { act: shut }),
  haliestes: turning('haliestes', { long: 4, y: 2.5, beat: 4, size: 6, act: shut }), ...standing('aquilonifer', 5.6, { size: 5.2, mid: 1.4 }), ...standing('aquilonifer', 5.6, { size: 5.2, mid: 1.4 }, 'aquilonifer0'),
  ...standing('sollasina', 4, { size: 4.6, beat: 3, bend: (t) => t * 0.3, act: shut }), ...standing('offacolus', 6.4, { size: 4.4, beat: 7, mid: 1.4, act: shut }), ...standing('tanazios', 8.4, { size: 5, beat: 6 }), ...standing('kenostrychus', 8.4, { size: 5, beat: 6 }), graptolite: turning('graptolite', { long: 8, pitch: 0.5 }), carduispongia: turning('carduispongia', { long: 5, y: 0.5, mid: 2.9 }),
  carimersa: turning('carimersa', { long: 6.4, act: shut }), carimersa1: turning('carimersa1', { long: 6.4, act: shut }), nautiloid: turning('nautiloid', { long: 6.4, act: shut }), ...standing('platyceras', 5, { size: 5, mid: 1.6 }), ...standing('xylokorys', 6.4, { size: 5.6, beat: 5, mid: 1.6 }), rhamphoverritor0: turning('rhamphoverritor0', { long: 5.6, act: shut }), rhamphoverritor1: turning('rhamphoverritor1', { long: 4.6, y: 0, mid: 2.5, beat: 3, act: shut }),
  ...standing('thanahita', 8, { size: 5, beat: 4, mid: 1.6 }), ...standing('punk', 7.4, { size: 5, beat: 3, mid: 1.2 }), ...standing('emo', 7.4, { size: 5, beat: 3, mid: 1.2 }), ...standing('dalmanites', 7, { size: 5.4, mid: 1.2 }), ...standing('bdellacoma', 7, { size: 5, beat: 4, bend: (t) => t * 0.2 }), ...standing('protaster', 6.4, { size: 5, beat: 4, bend: (t) => t * 0.2 }),
  ...Object.fromEntries(LUDLOW_IDS.map((id) => [id, turning(id, { long: 5.6, y: LUDLOW_STAND[id] * 5.6, mid: LUDLOW_STAND[id] * 5, size: 5.6, act: id === 'kampecarid' ? undefined : shut }, ludlowFlock)])),
});
