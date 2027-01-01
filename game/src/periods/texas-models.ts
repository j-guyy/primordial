import * as THREE from 'three/webgpu';
import { Herd, type Coat } from '../creature/flesh.ts';
import { Beast, BeastHide, type BeastKind, type Pacing } from '../creature/redbed-beasts.ts';
import { Fish, FishHide, type Gliding } from '../creature/greenland-fish.ts';
import type { Model } from '../ui/studio.ts';

/** The animals of the Texas red beds, as they stand on their cards and on the sheets of tools/models.cjs (there with `speed`, `land`, `turn`, `jaw`, `nod`, `look`, `crouch`, `dig`, `down`). */
export const BEAST_COAT: Record<BeastKind, Coat> = {
  dimetrodon: { scales: 150, plates: 13, dust: 0.3, hide: 0.3, wades: true, blotch: [19, 0.2], roughness: 0.6, rim: 0.14 }, youngdimetrodon: { scales: 80, plates: 8, dust: 0.3, hide: 0.25, wades: true, blotch: [17, 0.2], roughness: 0.58, rim: 0.16 }, edaphosaurus: { scales: 150, blotch: [15, 0.24], roughness: 0.66 }, varanosaurus: { scales: 150, blotch: [21, 0.22], roughness: 0.58 },
  eryops: { scales: 90, blotch: [15, 0.36], roughness: 0.5 }, diplocaulus: { blotch: [22, 0.4], roughness: 0.42 }, youngdiplocaulus: { blotch: [17, 0.36], roughness: 0.42 }, trimerorhachis: { scales: 110, blotch: [19, 0.3], roughness: 0.42 },
};
export const SHARK_COAT: Coat = { blotch: [17, 0.28], roughness: 0.4, rim: 0.5 };
const afloat = (k: BeastKind) => k.includes('diplocaulus') || k === 'trimerorhachis';
const beast = (kind: BeastKind, act: (t: number) => Pacing, wet?: number) => (): Model => {
  const hide = new BeastHide(kind), herd = new Herd(hide, 1, BEAST_COAT[kind]), a = new Beast(hide), group = new THREE.Group(); let t = 0; group.add(herd.mesh); a.stance.length = 8; a.y = afloat(kind) ? 2.2 : 0;
  return { group, size: hide.plan.sail ? 5 : 4.4, mid: act(0).land ? (hide.plan.sail ? 1.7 : 1) : 2.2, live: (dt) => { t += dt; const go = act(t); a.update(dt, go, () => 0); a.prints.length = 0; herd.show(0, a.stance, wet ?? (afloat(kind) ? go.land : 1.9 * go.land)); group.position.set(-a.x, go.land ? 0 : 2.2 - a.y, -a.z); } };
};
const shark = (act: () => Gliding) => (): Model => {
  const hide = new FishHide('orthacanthus'), herd = new Herd(hide, 1, SHARK_COAT), a = new Fish(hide, 'orthacanthus'), group = new THREE.Group(); group.add(herd.mesh); a.stance.length = 8; a.y = 2.2;
  return { group, size: 4.4, mid: 2.2, live: (dt) => { a.update(dt, act()); herd.show(0, a.stance, 0); group.position.set(-a.x, 2.2 - a.y, -a.z); } };
};
/** Walks a little, then stands and looks about. */
const day = (t: number): Pacing => { const u = t % 11; return u < 5 ? { speed: 0.3, land: 1 } : { speed: 0, land: 1, look: 0.7 * Math.sin((u - 5) * 1.1), nod: 0.3 * Math.sin((u - 5) * 0.7), jaw: u > 8 && u < 8.6 ? 0.6 : 0 }; };
export const texasModels = (_ = 512, o?: Pacing & { wet?: number }): Record<string, () => Model> => ({
  ...Object.fromEntries((['dimetrodon', 'youngdimetrodon', 'edaphosaurus', 'varanosaurus', 'eryops', 'diplocaulus', 'youngdiplocaulus', 'trimerorhachis'] as const).map((k) => [k, beast(k, o ? () => o : afloat(k) ? () => ({ speed: 0.35, land: 0 }) : day, o?.wet)])),
  orthacanthus: shark(o ? () => ({ speed: o.speed, turn: o.turn, climb: o.climb, jaw: o.jaw }) : () => ({ speed: 0.45 })),
});
