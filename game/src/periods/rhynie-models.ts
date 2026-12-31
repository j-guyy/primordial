import * as THREE from 'three/webgpu';
import { rhynie, type RhynieAnimal, type RhynieId } from '../creature/rhynie.ts';
import type { Model } from '../ui/studio.ts';
import { cross, type V3 } from '../world/footing.ts';

/** What an animal on the turntable is doing, by the seconds since it was put there. */
interface How { long?: number; size?: number; act?: (t: number) => Partial<RhynieAnimal>; /** How high it is off the ground, in lengths. */ high?: (t: number) => number }
/** One animal on the turntable. All are shown at about one size: the real one is in the text beside them. */
const turning = (id: RhynieId, how: How = {}) => (): Model => {
  const kind = rhynie(id, 1, 2), group = new THREE.Group(), a = kind.animal(), L = how.long ?? 5; let t = 0; group.add(kind.troupe.mesh); a.length = L; const y = 2.2; a.place([0, y, 0]);
  return { group, size: how.size ?? 4.4, mid: y, live: (dt) => { t += dt; Object.assign(a, how.act?.(t)); a.y = y + (how.high?.(t) ?? 0) * L; a.update(dt, (p) => [p[0], y - a.ride * L, p[2]]); kind.troupe.show(0, a.pose); } };
};
export interface Moving { speed: number; turn: number; youth: number; soft: number; acts: Partial<RhynieAnimal>; /** Half the width of an upright stem to climb, in lengths, or 0 for level ground. */ stem: number; /** Climbs down, head first. */ down: boolean; /** Goes round the stem, in lengths a second. */ round: number; long: number; mid: number; size: number }
/** One animal on the move over ground or up a stem, with the camera keeping up, for checking how it walks: see tools/models.ts. */
export const travelling = (id: RhynieId, o: Moving): Model => {
  const kind = rhynie(id, 1, 2), group = new THREE.Group(), a = kind.animal(), L = o.long, y0 = 2.2, r = o.stem * L; group.add(kind.troupe.mesh); a.length = L; a.youth = o.youth; Object.assign(a, o.acts); let t = 0;
  const skin = new THREE.MeshStandardMaterial({ color: r ? 0x3f5a2a : 0x3a332a, roughness: 0.85 }), floor = y0 - a.ride * L; let go = 0, turn = 0, x = 0, z = 0;
  const base = r ? new THREE.Mesh(new THREE.CylinderGeometry(r, r, 60, 48), skin) : new THREE.Mesh(new THREE.PlaneGeometry(90, 90).rotateX(-Math.PI / 2), skin); base.receiveShadow = true; if (r) base.position.set(0, y0, 0); else base.position.y = floor; group.add(base);
  const put = (dt: number) => {
    if (r) { go += o.speed * L * dt * (o.down ? -1 : 1); turn += ((o.round * L) / (r + a.ride * L)) * dt; const up: V3 = [Math.sin(turn), 0, Math.cos(turn)], across = cross([0, 1, 0], up), way: V3 = o.speed || !o.round ? [0, o.down ? -1 : 1, 0] : across; [a.x, a.y, a.z] = [up[0] * (r + a.ride * L), y0 + go, up[2] * (r + a.ride * L)]; a.up = up; a.ahead = way; }
    else { turn += o.turn * dt; x += Math.sin(turn) * o.speed * L * dt; z += Math.cos(turn) * o.speed * L * dt; [a.x, a.y, a.z] = [x, y0, z]; a.ahead = [Math.sin(turn), 0, Math.cos(turn)]; }
  };
  put(0); a.place([a.x, a.y, a.z]); const foot = (p: V3): V3 => { if (!r) return [p[0], floor, p[2]]; const d = Math.hypot(p[0], p[2]) || 1; return [(p[0] / d) * r, p[1], (p[2] / d) * r]; };
  return { group, size: o.size, mid: y0 + o.mid, live: (dt) => { t += dt; put(dt); a.update(dt, foot); kind.troupe.show(0, a.pose, o.soft); group.rotation.y = r ? 0 : -turn; group.position.set(r ? 0 : -(x * Math.cos(turn) - z * Math.sin(turn)), r ? -go : 0, r ? 0 : -(x * Math.sin(turn) + z * Math.cos(turn))); } };
};
const on = (x: number) => (x > 0 ? 1 : 0);
/** How far it is through a leap, once every five seconds. */ const hop = (t: number) => Math.min(1, Math.max(0, ((t + 3.4) % 5) - 4) / 0.8) % 1;
export const rhynieModels = (): Record<RhynieId, () => Model> => ({
  palaeocharinus: turning('palaeocharinus', { act: (t) => ({ reach: on(Math.sin(t * 0.8 - 1.9) - 0.75), grip: on(Math.sin(t * 0.8 - 2.6) - 0.5), feed: on(Math.sin(t * 0.8 - 3.4) - 0.3), groom: on(Math.sin(t * 0.8 + 1.4) - 0.9) }) }),
  crussolum: turning('crussolum', { long: 6, act: (t) => ({ search: on(Math.sin(t * 0.6) - 0.2), reach: on(Math.sin(t * 0.6 - 2) - 0.8), grip: on(Math.sin(t * 0.6 - 2.5) - 0.8) }) }),
  rhyniella: turning('rhyniella', { size: 5.5, act: (t) => ({ feed: on(Math.sin(t * 1.26 + 0.6) - 0.6), jump: on(0.4 - hop(t)) * on(hop(t)), tumble: hop(t) * Math.PI * 2 }), high: (t) => 2.4 * hop(t) * (1 - hop(t)) }),
  heterocrania: turning('heterocrania', { long: 6, act: (t) => ({ swim: on(Math.sin(t * 0.5 - 1)) }) }),
  protacarus: turning('protacarus', { act: (t) => ({ feed: on(Math.sin(t * 1.1 + 0.5) - 0.4) }) }),
  eophalangium: turning('eophalangium', { long: 2.1, size: 7, act: (t) => ({ search: on(Math.sin(t * 0.7 - 1) - 0.2), feed: on(Math.sin(t * 0.7 + 1.6) - 0.5) }) }),
  giant: turning('giant', { long: 5.4, size: 5, act: (t) => ({ search: on(Math.sin(t * 0.7 + 0.4) - 0.3), reach: on(Math.sin(t * 0.7 - 1.7) - 0.6), grip: on(Math.sin(t * 0.7 - 2.3) - 0.6), feed: on(Math.sin(t * 0.7 - 3) - 0.6) }) }),
});
