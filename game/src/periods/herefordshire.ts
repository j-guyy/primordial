import { REEF_ANIMALS } from '../data/herefordshire-reef.ts';
import { AshEnding } from '../game/ash-ending.ts';
import { PaulineLife } from '../game/pauline-life.ts';
import { PAULINE_STAGES, REEF } from '../game/stir.ts';
import { buildReef, NIGHT, REEF_FLOOR } from '../world/herefordshire.ts';
import { herefordshireModels } from './herefordshire-models.ts';
import type { Period } from './period.ts';

/**
 * Herefordshire in England, about 430 million years ago: a dead reef too deep for sunlight, where the water shines wherever something moves.
 * This is a first rough piece to try out how it plays: one mound, one life, one hunter. It has no place on the globe yet, and opens only by its address.
 */
export const herefordshire: Period = {
  id: 'herefordshire', place: 'herefordshire', rough: true, where: 'A drowned reef in the dark, over what is now England', sea: 'the dark reef', growing: 'Putting out the light',
  floor: REEF_FLOOR, climate: NIGHT, silt: { count: 500, color: 0x8d897d }, near: { edge: REEF, current: 130 }, far: { edge: REEF, current: 220 }, first: 'pauline', creatures: REEF_ANIMALS, calm: true, size: (l) => `${l} mm`,
  kinds: { pauline: { make: PaulineLife, stages: PAULINE_STAGES, name: 'Pauline', blurb: 'A seed shrimp in the dark. Every stroke makes the water shine: move, and you see. Move, and you are seen. Throw a flash of light, and vanish.', verb: 'swim' } },
  grow: (terrain, _silt, preset) => buildReef(terrain, preset.density, preset.texture),
  models: () => { const m = herefordshireModels(); return { ...m, pauline: m.pauline2, rhamphoverritor: m.rhamphoverritor0 }; },
  ending: (sea, scene, water, renderer, quality, _texture, canvas) => new AshEnding(sea, water, renderer, quality, canvas, scene),
};
