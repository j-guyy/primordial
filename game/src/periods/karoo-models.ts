import * as THREE from 'three/webgpu';
import { Herd } from '../creature/flesh.ts';
import { KAROO_COAT, KarooHide, type KarooKind } from '../creature/karoo-beasts.ts';
import { Beast, type Pacing } from '../creature/redbed-beasts.ts';
import type { Model } from '../ui/studio.ts';

/** The animals of the drying valley, as they stand on their cards and on the sheets of tools/models.cjs. */
const beast = (kind: KarooKind, o: Partial<Pacing>) => (): Model => {
  const hide = new KarooHide(kind), herd = new Herd(hide, 1, KAROO_COAT[kind]), a = new Beast(hide), group = new THREE.Group(); group.add(herd.mesh); a.stance.length = 8;
  return { group, size: 4.4, mid: 1.5, live: (dt) => { a.update(dt, { speed: 0.35, land: 1, ...o }, () => 0); a.prints.length = 0; herd.show(0, a.stance, 1.9); group.position.set(-a.x, 0, -a.z); } };
};
export const karooModels = (_ = 512, o: Partial<Pacing> = {}): Record<string, () => Model> => ({ inostrancevia: beast('inostrancevia', o), younginostrancevia: beast('younginostrancevia', o), lystrosaurus: beast('lystrosaurus', o), younglystrosaurus: beast('younglystrosaurus', o), daptocephalus: beast('daptocephalus', o), youngdaptocephalus: beast('youngdaptocephalus', o), moschorhinus: beast('moschorhinus', o), laterlystrosaurus: beast('laterlystrosaurus', o), proterosuchus: beast('proterosuchus', o) });
