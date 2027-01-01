import * as THREE from 'three/webgpu';
import { Herd } from '../creature/flesh.ts';
import { KAROO_COAT, KarooHide, type KarooKind } from '../creature/karoo-beasts.ts';
import { Beast, type Pacing } from '../creature/redbed-beasts.ts';
import type { Model } from '../ui/studio.ts';
import { clubmoss, fern, horsetail, trizygia } from '../world/karoo-plants.ts';
import * as flora from '../world/rift-plants.ts';
import { still, tree } from './plant-models.ts';

/** The animals of the drying valley, as they stand on their cards and on the sheets of tools/models.cjs. */
const beast = (kind: KarooKind, o: Partial<Pacing>) => (): Model => {
  const hide = new KarooHide(kind), herd = new Herd(hide, 1, KAROO_COAT[kind]), a = new Beast(hide), group = new THREE.Group(); group.add(herd.mesh); a.stance.length = 8;
  return { group, size: 4.4, mid: 1.5, live: (dt) => { a.update(dt, { speed: 0.35, land: 1, ...o }, () => 0); a.prints.length = 0; herd.show(0, a.stance, 1.9); group.position.set(-a.x, 0, -a.z); } };
};
/** The plants and the insect, in their own colors. */
const PLANTS: Record<string, () => Model> = {
  karooglossopteris: tree((k, s) => flora.glossopteris(k, s, 1)), karootree: tree((k, s) => flora.conifer(k, s, 0)), paracalamites: still((k, s) => horsetail(k, s), 4.4, 2.6, [[0, 0, 5.2], [1.3, -1, 4.2], [-1.3, -0.8, 4.6]]), trizygia: still(trizygia, 4.2, 1.6, [[0, 0, 4.4], [1.5, -1, 3.4], [-1.4, -0.8, 3.8]]), karoofern: still((k, s) => fern(k, s), 4.4, 1.5, [[0, 0, 4.6]]), clubmoss: still(clubmoss, 4.2, 1.8, [[0, 0, 4], [1.6, -1, 3.2], [-1.5, -0.7, 3.4]]), grylloblattid: still((k) => flora.sitter(k), 4.2, 0.6, [[0, 0, 6]]),
};
export const karooModels = (_ = 512, o: Partial<Pacing> = {}): Record<string, () => Model> => ({ inostrancevia: beast('inostrancevia', o), younginostrancevia: beast('younginostrancevia', o), lystrosaurus: beast('lystrosaurus', o), younglystrosaurus: beast('younglystrosaurus', o), daptocephalus: beast('daptocephalus', o), youngdaptocephalus: beast('youngdaptocephalus', o), moschorhinus: beast('moschorhinus', o), laterlystrosaurus: beast('laterlystrosaurus', o), proterosuchus: beast('proterosuchus', o), dicynodontoides: beast('dicynodontoides', o), ictidosuchoides: beast('ictidosuchoides', o), olivierosuchus: beast('olivierosuchus', o), karoocynodont: beast('karoocynodont', o), ...PLANTS });
