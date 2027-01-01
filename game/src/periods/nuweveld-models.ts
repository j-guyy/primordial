import * as THREE from 'three/webgpu';
import { Herd } from '../creature/flesh.ts';
import { NUWEVELD_COAT, NuweveldHide, type NuweveldKind } from '../creature/nuweveld-beasts.ts';
import { Beast, type Pacing } from '../creature/redbed-beasts.ts';
import type { Model } from '../ui/studio.ts';

/** The animals of the burrow town, as they stand on their cards and on the sheets of tools/models.cjs. */
const beast = (kind: NuweveldKind, o: Partial<Pacing>) => (): Model => {
  const hide = new NuweveldHide(kind), herd = new Herd(hide, 1, NUWEVELD_COAT[kind]), a = new Beast(hide), group = new THREE.Group(); group.add(herd.mesh); a.stance.length = 8;
  return { group, size: 4.4, mid: 1.5, live: (dt) => { a.update(dt, { speed: 0.35, land: 1, ...o }, () => 0); a.prints.length = 0; herd.show(0, a.stance, 1.9); group.position.set(-a.x, 0, -a.z); } };
};
export const nuweveldModels = (_ = 512, o: Partial<Pacing> = {}): Record<string, () => Model> => Object.fromEntries((['diictodon', 'newbornDiictodon', 'gorgonops', 'charassognathus', 'endothiodon', 'scyllacerta', 'youngscyllacerta', 'tropidostoma', 'microwhaitsia', 'lophorhinus', 'pareiasaurus', 'rhinesuchus'] as NuweveldKind[]).map((k) => [k, beast(k, o)]));
