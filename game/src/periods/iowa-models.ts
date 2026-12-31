import * as THREE from 'three/webgpu';
import { craterFlock } from '../creature/iowa.ts';
import { pentecopterusTroupe } from '../creature/pentecopterus.ts';
import { onShow } from '../world/garden.ts';
import type { Model } from '../ui/studio.ts';

/** The animals of the crater at Decorah, Iowa. */
interface How { y?: number; mid?: number; pitch?: number; effort?: number; act?: (t: number) => number; beat?: number; size?: number; long?: number; bend?: (t: number) => number; upright?: boolean }
/** One animal on the turntable. All are shown at about one size: the real one is in the text beside them. */
const turning = (id: string, how: How = {}) => (): Model => { const f = craterFlock(id, 1, 2), group = new THREE.Group(), y = how.y ?? 2.4; let t = 0; group.add(f.mesh); return { group, size: how.size ?? 4.4, mid: how.mid ?? y, live: (dt) => { t += dt; f.set(0, { x: 0, y, z: 0 }, how.long ?? 8, 0, how.pitch ?? 0.03, t * (how.beat ?? 4), how.effort ?? 0.7, how.act?.(t) ?? 0, how.bend?.(t) ?? 0, 0); } }; };
/** Shut for most of the time, and open for a moment now and then. */
const now = (often: number, long: number) => (t: number) => Math.min(1, Math.max(0, Math.sin(t * often) * 4 - 4 + long * 4));

/** The sea scorpion on the move, with the camera keeping up. `act` says what it does, by the seconds since it was put there. */
export interface Going { speed?: number; swim?: number; reach?: number; grip?: number; feed?: number; turn?: number; soft?: number; dead?: boolean }
const going = (youth: number, act: (t: number) => Going) => (): Model => {
  const husk = !!act(0).dead, kind = pentecopterusTroupe(1, 2, husk), group = new THREE.Group(), a = kind.animal(); let t = 0; group.add(kind.troupe.mesh); a.length = 8; a.youth = youth; a.dead = husk; a.place(0, 2.2, 0, 0);
  return { group, size: 4.4, mid: 2.2, live: (dt) => { t += dt; const o = act(t); a.swim = o.swim ?? 0; a.reach = o.reach ?? 0; a.grip = o.grip ?? 0; a.feed = o.feed ?? 0; a.yaw += (o.turn ?? 0) * dt; a.x += Math.sin(a.yaw) * (o.speed ?? 0) * 8 * dt; a.z += Math.cos(a.yaw) * (o.speed ?? 0) * 8 * dt; a.update(dt, () => 2.2 - a.ride * 8); kind.troupe.show(0, a.pose, o.soft ?? 0); group.rotation.y = -a.yaw; group.position.set(-(a.x * Math.cos(a.yaw) - a.z * Math.sin(a.yaw)), 0, -(a.x * Math.sin(a.yaw) + a.z * Math.cos(a.yaw))); } };
};
/** Waits, throws its limbs out, shuts them, feeds, and then swims off. */
const day = (t: number): Going => { const u = t % 14; return u < 3 ? { speed: 0.25 } : u < 4 ? {} : u < 4.35 ? { reach: 1 } : u < 5.2 ? { grip: 1 } : u < 7.5 ? { feed: 1 } : u < 12.5 ? { swim: 1, speed: 0.9 } : { swim: 0, speed: 0.2 }; };

/** With `o` the sea scorpion does only that, for checking how it moves: see tools/models.ts. */
export const iowaModels = (_ = 512, o?: Going): Record<string, () => Model> => ({
  pentecopterus: going(0, o ? () => o : day), youngpentecopterus: going(1, o ? () => o : day), halfpentecopterus: going(0.5, o ? () => o : day),
  iowagnathus: turning('iowagnathus', { act: now(1.1, 0.5), bend: (t) => 0.12 * Math.sin(t * 0.7) }), younggiant: turning('younggiant', { act: now(1.4, 0.5), beat: 7 }), archeognathus: turning('archeognathus', { act: now(0.9, 0.5), beat: 3 }),
  decoracaris: turning('decoracaris', { act: now(1, 0.35), beat: 9, long: 7 }), iowaceratiocaris: turning('ceratiocaris', { act: now(1.2, 0.3), beat: 10 }), iosuperstes: turning('iosuperstes', { beat: 10, long: 6 }), leperditicopid: turning('leperditicopid', { beat: 6, long: 5.5 }),
  winneshiekia: turning('winneshiekia', { beat: 6, long: 7, pitch: 0 }), iowafish: turning('astraspis', { beat: 5 }), linguloid: turning('linguloid', { pitch: Math.PI / 2, long: 6, mid: 2.4, effort: 0.6, beat: 1.5 }), iowathreads: onShow('iowathreads'),
});
