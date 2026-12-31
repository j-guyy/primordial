import { onShow } from '../world/garden.ts';
import * as THREE from 'three/webgpu';
import { bertie, type BertieId } from '../creature/bertie.ts';
import { Shore } from '../world/flats.ts';
import type { Model } from '../ui/studio.ts';

/** What an animal on the turntable is doing, by the seconds since it was put there. */
interface How { y?: number; mid?: number; long?: number; size?: number; youth?: number; soft?: number; act?: (t: number) => Record<string, number | boolean> }
/** One animal on the turntable. All are shown at about one size: the real one is in the text beside them. */
const turning = (id: BertieId, how: How = {}) => (): Model => {
  const kind = bertie(id, 1, 2, false), group = new THREE.Group(), a = kind.animal(), y = how.y ?? 2.2, long = how.long ?? 8; let t = 0; group.add(kind.troupe.mesh); a.length = long; a.youth = how.youth ?? 0; a.place(0, y, 0, 0);
  return { group, size: how.size ?? 4.4, mid: how.mid ?? y, live: (dt) => { t += dt; Object.assign(a, how.act?.(t)); a.update(dt); kind.troupe.show(0, a.pose, how.soft ?? 0); } };
};
/** One animal on the move, with the camera keeping up, for checking how it walks and swims at any age: see tools/models.ts. */
export const travelling = (id: BertieId, o: { speed: number; swim: number; youth: number; soft: number; feed: number; turn: number; husk: boolean; reach: number }): Model => {
  const kind = bertie(id, 1, 2, o.husk), group = new THREE.Group(), a = kind.animal() as any; group.add(kind.troupe.mesh); a.length = 8; a.youth = o.youth; a.dead = o.husk; a.place(0, 2.2, 0, 0); if (a.stroke !== undefined) a.stroke = 0;
  return { group, size: 4.4, mid: 2.2, live: (dt) => { a.swim = o.swim; a.feed = o.feed; a.reach = o.reach; a.yaw += o.turn * dt; a.x += Math.sin(a.yaw) * o.speed * 8 * dt; a.z += Math.cos(a.yaw) * o.speed * 8 * dt; a.update(dt, () => 2.2 - (a.ride ?? 0.07) * 8); kind.troupe.show(0, a.pose, o.soft); group.rotation.y = -a.yaw; group.position.set(-(a.x * Math.cos(a.yaw) - a.z * Math.sin(a.yaw)), 0, -(a.x * Math.sin(a.yaw) + a.z * Math.cos(a.yaw))); } };
};
/** On its feet for a while, then off the mud and rowing. */
const upAndDown = (extra: (t: number) => Record<string, number> = () => ({})) => (t: number) => { const swim = Math.sin(t * 0.45 - 1.2) > 0 ? 1 : 0; return { swim, ...extra(t) }; };

export const bertieModels = (): Record<string, () => Model> => ({
  eurypterus: turning('eurypterus', { act: upAndDown((t) => ({ feed: Math.sin(t * 0.45 - 1.2) < -0.5 ? 1 : 0 })) }),
  acutiramus: turning('acutiramus', { act: upAndDown((t) => ({ reach: Math.sin(t * 0.9) > 0.55 ? 1 : 0, grip: Math.sin(t * 0.9 - 0.35) > 0.7 ? 1 : 0.3 })) }), dolichopterus: turning('dolichopterus', { act: upAndDown((t) => ({ feed: Math.sin(t * 0.45 - 1.2) < -0.4 ? 1 : 0 })) }),
  pterygotus: turning('pterygotus', { act: (t) => ({ swim: 1, reach: Math.sin(t * 0.7) > 0.5 ? 1 : 0, grip: Math.sin(t * 0.7 - 0.3) > 0.7 ? 1 : 0.3 }) }), buffalopterus: turning('buffalopterus', { act: (t) => ({ feed: Math.sin(t * 0.5) > 0.2 ? 1 : 0 }) }), diploaspis: turning('diploaspis', { act: upAndDown() }),
  ceratiocaris: turning('ceratiocaris', { act: (t) => ({ swim: 1, feed: Math.sin(t * 0.5) > 0.4 ? 1 : 0 }) }), naraoia: turning('naraoia', { act: (t) => ({ feed: Math.sin(t * 0.5) > 0.3 ? 1 : 0 }) }), proscorpius: turning('proscorpius', { act: (t) => ({ feed: Math.sin(t * 0.4) > 0.6 ? 1 : 0, reach: Math.sin(t * 0.4) < -0.75 ? 1 : 0 }) }),
  leperditia: () => { const shore = new Shore(() => 0, 1, 1, false), bean = { x: 0, z: 0, yaw: 0, length: 5.4, open: 1, gone: 0, up: 0.6 }; let t = 0; return { group: shore.root, size: 4, mid: 2, live: (dt) => { t += dt; bean.open = 0.5 + 0.5 * Math.sin(t * 0.8); shore.update(dt, [bean], []); } }; },
  medusaegraptus: onShow('medusaegraptus'), mound: turning('mound', { y: 1.4, mid: 2 }), cooksonia: turning('cooksonia', { y: 0, mid: 3.2, long: 7 }), bertratis: turning('bertratis', { long: 6, act: () => ({ swim: 1 }) }), dawsonoceras: turning('dawsonoceras', { act: (t) => ({ swim: 1, reach: Math.sin(t * 0.5) > 0.6 ? 1 : 0 }) }),
});
