import * as THREE from 'three/webgpu';
import { Herd } from '../creature/flesh.ts';
import { NUWEVELD_COAT, NuweveldHide, type NuweveldKind } from '../creature/nuweveld-beasts.ts';
import { Beast, type Pacing } from '../creature/redbed-beasts.ts';
import type { Model } from '../ui/studio.ts';
import { fern, horsetail } from '../world/karoo-plants.ts';
import * as flora from '../world/rift-plants.ts';
import { still, tree } from './plant-models.ts';

/** The animals of the burrow town, as they stand on their cards and on the sheets of tools/models.cjs. */
const beast = (kind: NuweveldKind, o: Partial<Pacing>) => (): Model => {
  const hide = new NuweveldHide(kind), herd = new Herd(hide, 1, NUWEVELD_COAT[kind]), a = new Beast(hide), group = new THREE.Group(); group.add(herd.mesh); a.stance.length = 8;
  return { group, size: 4.4, mid: 1.5, live: (dt) => { a.update(dt, { speed: 0.35, land: 1, ...o }, () => 0); a.prints.length = 0; herd.show(0, a.stance, 1.9); group.position.set(-a.x, 0, -a.z); } };
};
const PLANTS: Record<string, () => Model> = { nuweveldglossopteris: tree((k, s) => flora.glossopteris(k, s, 1)), nuweveldschizoneura: still(flora.schizoneura, 4.4, 2.6, [[0, 0, 5.4], [1.5, -1, 4.4], [-1.4, -0.8, 4.8]]), nuweveldhorsetail: still((k, s) => horsetail(k, s), 4.4, 2.6, [[0, 0, 5.2], [1.3, -1, 4.2], [-1.3, -0.8, 4.6]]), nuweveldfern: still((k, s) => fern(k, s), 4.4, 1.5, [[0, 0, 4.6]]) };
export const nuweveldModels = (_ = 512, o: Partial<Pacing> = {}): Record<string, () => Model> => ({ ...PLANTS, ...Object.fromEntries((['diictodon', 'newbornDiictodon', 'gorgonops', 'charassognathus', 'endothiodon', 'scyllacerta', 'youngscyllacerta', 'tropidostoma', 'microwhaitsia', 'lophorhinus', 'pareiasaurus', 'rhinesuchus'] as NuweveldKind[]).map((k) => [k, beast(k, o)])) });
