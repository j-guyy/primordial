import { PLAIN_LIFE } from '../data/ischigualasto.ts';
import { HerrerasaurusLife } from '../game/herrerasaurus-life.ts';
import { HERRERASAURUS_STAGES } from '../game/herrerasaurus.ts';
import { REACH } from '../game/ischigualasto.ts';
import { buildIschigualasto, PLAIN_AIR, PLAIN_FLOOR } from '../world/ischigualasto.ts';
import { ischigualastoModels } from './ischigualasto-models.ts';
import type { Period } from './period.ts';

/**
 * A river plain in what is now Ischigualasto in Argentina, about 230 million years ago, when dinosaurs were still few among larger reptiles. It is the first open world: one large map with its own weather, days and
 * nights, and herds that follow the rain. A first piece: one animal, from hatchling to nearly grown. The rules are in `game/open-plain.ts` and `game/herrerasaurus.ts`.
 */
export const ischigualasto: Period = {
  id: 'ischigualasto', place: 'ischigualasto', rough: true, where: 'A river plain in what is now Ischigualasto, Argentina', sea: 'the plain', growing: 'Waiting for the rain',
  floor: PLAIN_FLOOR, climate: PLAIN_AIR, silt: { count: 420, color: 0xc49a72 }, near: { edge: REACH * 1.5, current: 320 }, far: { edge: REACH * 1.5, current: 320 }, first: 'herrerasaurus', creatures: PLAIN_LIFE, calm: true, calmName: 'No hunters, hunger or thirst', brink: 'Nothing grows out here for days. Turn round, back to the plain.',
  kinds: { herrerasaurus: { make: HerrerasaurusLife, stages: HERRERASAURUS_STAGES, name: 'Herrerasaurus', blurb: 'One of the oldest known dinosaurs, and not yet the strongest. Hatch on an open plain, find food and water, follow the herds and the rain, and live as many days as you can.', verb: 'walk' } },
  grow: (terrain, silt, preset) => buildIschigualasto(terrain, silt, preset.density, preset.texture), models: (texture) => ischigualastoModels(texture),
};
