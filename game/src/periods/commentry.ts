import { DUSK_ANIMALS } from '../data/commentry.ts';
import { HawkerLife } from '../game/hawker-life.ts';
import { MEGANEURITES_STAGES } from '../game/hawker.ts';
import { buildCommentry, COMMENTRY_FLOOR, DUSK_AIR } from '../world/commentry.ts';
import { commentryModels } from './commentry-models.ts';
import type { Period } from './period.ts';

/** A lake among mountains at Commentry, France, about 300 million years ago, where the largest insects hunt each other in the evening light. */
export const commentry: Period = {
  id: 'commentry', place: 'commentry', rough: true, where: 'A lake among mountains near the equator, in what is now France', sea: 'the air over the lake', growing: 'Letting the evening come',
  floor: COMMENTRY_FLOOR, climate: DUSK_AIR, silt: { count: 160, color: 0xffcf8a }, near: { edge: 20000, current: 260 }, far: { edge: 20000, current: 260 }, first: 'meganeurites', creatures: DUSK_ANIMALS, calm: true, calmName: 'Calm evening', brink: 'This is as far as you know the lake. Turn round to find more life.',
  kinds: { meganeurites: { make: HawkerLife, stages: MEGANEURITES_STAGES, name: 'Meganeurites', blurb: 'The hunter of the evening sky. Fly low over the lake, come up at your prey from below, and stay under the giant that hunts you the same way.', verb: 'move' } },
  grow: (terrain, _silt, preset) => buildCommentry(terrain, preset.density, preset.texture), models: () => commentryModels(),
};
