import { FOREST_ANIMALS } from '../data/joggins.ts';
import { WOOD } from '../game/coal-forest.ts';
import { HYLONOMUS_STAGES } from '../game/hollow-trees.ts';
import { StumpEnding } from '../game/stump-ending.ts';
import { HylonomusLife } from '../game/hylonomus-life.ts';
import { buildJoggins, FOREST_AIR, JOGGINS_FLOOR } from '../world/joggins.ts';
import { jogginsModels } from './joggins-models.ts';
import type { Period } from './period.ts';

/** A first piece of the forest at Joggins, Nova Scotia, about 318 million years ago: scale trees, black pools, and hollow stumps to sleep in. One life so far, with its ending. */
export const joggins: Period = {
  id: 'joggins', place: 'joggins', rough: true, where: 'A wet forest by a river near the equator, in what is now Nova Scotia', sea: 'the forest', growing: 'Letting the trees grow',
  floor: JOGGINS_FLOOR, climate: FOREST_AIR, silt: { count: 160, color: 0xb9b08a }, near: { edge: WOOD, current: 260 }, far: { edge: WOOD, current: 260 }, first: 'hylonomus', creatures: FOREST_ANIMALS, calm: true, calmName: 'Calm forest', brink: 'This is as far as you know the forest. Turn round to find more life.',
  kinds: { hylonomus: { make: HylonomusLife, stages: HYLONOMUS_STAGES, name: 'Hylonomus', blurb: 'Small, quick and soon out of breath. Creep up on insects, take millipedes by the head, and sleep in a hollow tree whose doorway is too narrow for anyone who wants to eat you.', verb: 'walk' } },
  grow: (terrain, silt, preset) => buildJoggins(terrain, silt, preset.density, preset.texture), models: () => jogginsModels(),
  ending: (sea, scene, water, renderer, quality, texture, canvas) => new StumpEnding(sea, water, renderer, quality, texture, canvas, scene),
};
