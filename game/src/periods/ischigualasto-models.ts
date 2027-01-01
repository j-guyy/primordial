import * as THREE from 'three/webgpu';
import { Herd } from '../creature/flesh.ts';
import { HERRERASAURUS_COAT, herrerasaurus } from '../creature/herrerasaurus.ts';
import { PLAIN_COAT, plainHide, type PlainKind } from '../creature/ischigualasto-beasts.ts';
import { Beast } from '../creature/redbed-beasts.ts';
import { Strider, StriderHide, type Striding } from '../creature/strider.ts';
import { shrub } from '../world/plain-plants.ts';
import { still } from './plant-models.ts';
import type { Model } from '../ui/studio.ts';

/** The animals of the plain in Argentina, as they stand on their cards and on the sheets of tools/models.cjs. */
const strider = (young: number, o: Partial<Striding>) => (): Model => {
  const hide = new StriderHide(herrerasaurus(young)), herd = new Herd(hide, 1, HERRERASAURUS_COAT), a = new Strider(hide), group = new THREE.Group(); group.add(herd.mesh); a.stance.length = 8;
  return { group, size: 4.4, mid: 1.9, live: (dt) => { a.update(dt, { speed: 0.5, land: 1, ...o }, () => 0); a.prints.length = 0; herd.show(0, a.stance, 1.9); group.position.set(-a.x, 0, -a.z); } };
};
const beast = (kind: PlainKind, o: Partial<Striding>) => (): Model => {
  const hide = plainHide(kind), herd = new Herd(hide, 1, PLAIN_COAT[kind]), a = new Beast(hide), group = new THREE.Group(); group.add(herd.mesh); a.stance.length = 8;
  return { group, size: 4.4, mid: 1.4, live: (dt) => { a.update(dt, { speed: 0.35, land: 1, ...o }, () => 0); a.prints.length = 0; herd.show(0, a.stance, 1.9); group.position.set(-a.x, 0, -a.z); } };
};
export const ischigualastoModels = (_ = 512, o: Partial<Striding> = {}): Record<string, () => Model> => ({ herrerasaurus: strider(0, o), youngherrerasaurus: strider(1, o), hyperodapedon: beast('hyperodapedon', o), younghyperodapedon: beast('younghyperodapedon', o), exaeretodon: beast('exaeretodon', o), ischigualastia: beast('ischigualastia', o), saurosuchus: beast('saurosuchus', o), plainshrub: still((k, s) => shrub(k, s), 4.4, 1.6, [[0, 0, 4], [1.8, -1, 3.2]]) });
