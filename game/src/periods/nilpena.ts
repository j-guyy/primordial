import { MAT_ANIMALS } from '../data/nilpena.ts';
import { DickinsoniaLife } from '../game/dickinsonia-life.ts';
import { DICKINSONIA_STAGES } from '../game/quilted.ts';
import { buildNilpena, MATLIGHT, NILPENA_FLOOR } from '../world/nilpena.ts';
import { nilpenaModels } from './nilpena-models.ts';
import type { Period } from './period.ts';

/** Nilpena in South Australia, about 560 to 550 million years ago: a sunlit sea floor under a skin of microbes, and the first big animals. Nobody hunts here. */
export const nilpena: Period = {
  id: 'nilpena', place: 'nilpena', rough: true, where: 'A shallow sea floor covered in microbes, in what is now South Australia', sea: 'the sea', growing: 'Letting the mats grow',
  floor: NILPENA_FLOOR, climate: MATLIGHT, silt: { count: 520, color: 0xd6bd8c }, near: { edge: 3200, current: 300 }, far: { edge: 3200, current: 300 }, first: 'dickinsonia', creatures: MAT_ANIMALS, calm: false,
  kinds: { dickinsonia: { make: DickinsoniaLife, stages: DICKINSONIA_STAGES, name: 'Dickinsonia', blurb: 'Flat, ribbed, and without a mouth. Lie down on living mat and lay print beside print, hold on when the sea pulls, and ride the storm that carries you off.', verb: 'move' } },
  grow: (terrain, _silt, preset) => buildNilpena(terrain, preset.density, preset.texture), models: () => nilpenaModels(),
};
