import * as THREE from 'three/webgpu';
import { Herd } from '../creature/flesh.ts';
import { Limbed, LimbedHide, type Age, type Going, type LimbedKind } from '../creature/greenland-limbed.ts';
import { Fish, FishHide, type Gliding } from '../creature/greenland-fish.ts';
import type { Model } from '../ui/studio.ts';

/** The animals of East Greenland's rivers. No level uses them yet: they are seen with tools/models.cjs only, with `land=1` or `swim=1`, `speed`, `jaw`, `turn` and `prop` to make them do one thing. */
export const COAT = { ichthyostega: { scales: 110, blotch: [17, 0.42] as [number, number], roughness: 0.46 }, acanthostega: { scales: 130, blotch: [21, 0.24] as [number, number], roughness: 0.42 }, brittagnathus: { scales: 100, blotch: [23, 0.32] as [number, number], roughness: 0.42 } };
const limbed = (kind: LimbedKind, age: Age, act: (t: number) => Going, wet?: number) => (): Model => {
  const hide = new LimbedHide(kind, age), herd = new Herd(hide, 1, COAT[kind]), a = new Limbed(hide, kind), group = new THREE.Group(); let t = 0; group.add(herd.mesh); a.stance.length = 8; a.y = 2.2;
  return { group, size: 4.4, mid: act(0).land ? 1.1 : 2.2, live: (dt) => { t += dt; const go = act(t); a.update(dt, go, () => 0.35); herd.show(0, a.stance, wet ?? go.land); group.position.set(-a.x, 0, -a.z); } };
};
export const FISH = { eusthenodon: { scales: 92, blotch: [15, 0.26] as [number, number], roughness: 0.4, rim: 1.2 }, holoptychius: { scales: 40, blotch: [13, 0.24] as [number, number], roughness: 0.38, rim: 0.8 }, oervigia: { scales: 66, blotch: [18, 0.26] as [number, number], roughness: 0.42 }, remigolepis: { scales: 60, blotch: [20, 0.3] as [number, number], roughness: 0.5 } };
export const fish = (kind: keyof typeof FISH, act: (t: number) => Gliding) => (): Model => {
  const hide = new FishHide(kind), herd = new Herd(hide, 1, FISH[kind]), a = new Fish(hide, kind), group = new THREE.Group(); let t = 0; group.add(herd.mesh); a.stance.length = 8; a.y = 2.2;
  return { group, size: 4.4, mid: 2.2, live: (dt) => { t += dt; a.update(dt, act(t)); herd.show(0, a.stance, 0); group.position.set(-a.x, 2.2 - a.y, -a.z); } };
};
/** Swims, comes to rest, then hauls itself along. */
const day = (t: number): Going => { const u = t % 16; return u < 6 ? { speed: 0.55, land: 0, jaw: u > 4 && u < 4.4 ? 1 : 0 } : u < 7 ? { speed: 0, land: 0 } : u < 14 ? { speed: 0.16, land: 1 } : { speed: 0, land: 1, prop: 1 }; };
export const greenlandModels = (_ = 512, o?: Going & { wet?: number }): Record<string, () => Model> => { const act = o ? () => o : day; return {
  ichthyostega: limbed('ichthyostega', 'grown', act, o?.wet), halfichthyostega: limbed('ichthyostega', 'half', act, o?.wet), youngichthyostega: limbed('ichthyostega', 'young', act, o?.wet),
  acanthostega: limbed('acanthostega', 'half', o ? act : () => ({ speed: 0.5, land: 0 }), o?.wet), youngacanthostega: limbed('acanthostega', 'young', o ? act : () => ({ speed: 0.5, land: 0 }), o?.wet), brittagnathus: limbed('brittagnathus', 'grown', act, o?.wet),
  ...Object.fromEntries((['eusthenodon', 'holoptychius', 'oervigia', 'remigolepis'] as const).map((k) => [k, fish(k, o ? () => o : () => ({ speed: 0.4 }))])),
}; };
