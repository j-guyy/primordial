import { REEF_ANIMALS } from '../data/south-china.ts';
import { ASH_STORY } from '../game/ash-bed.ts';
import { CUTTER_STAGES, EDGE } from '../game/reef-edge.ts';
import { SinohelicoprionLife } from '../game/sinohelicoprion-life.ts';
import { StumpEnding } from '../game/stump-ending.ts';
import { BLOOM, buildReef, REEF_FLOOR } from '../world/south-china.ts';
import type { Period } from './period.ts';
import { southChinaModels } from './south-china-models.ts';

/**
 * The edge of a sponge reef in South China, about 252 million years ago, in the last clear sea before the end of the Permian. It is put together from several reefs there, most of all Jiantianba in Hubei. So far it has one
 * life, from pup to fossil. The rules are in `game/reef-edge.ts` and `game/cutter.ts`.
 */
export const southChina: Period = {
  id: 'southchina', place: 'southchina', rough: true, where: 'The edge of a sponge reef, in what is now South China', sea: 'the reef', growing: 'Building the reef',
  floor: REEF_FLOOR, climate: BLOOM, silt: { count: 420, color: 0xd8cfb4 }, near: { edge: EDGE, current: 220 }, far: { edge: EDGE, current: 300 }, first: 'sinohelicoprion', creatures: REEF_ANIMALS, calm: true,
  kinds: { sinohelicoprion: { make: SinohelicoprionLife, stages: CUTTER_STAGES, name: 'Sinohelicoprion', blurb: 'A swift hunter with a saw of teeth in its mouth. It never stops swimming. Come at an ammonoid from its open side, cut it out in passing, and be on your way to the next.', verb: 'swim' } },
  grow: (terrain, _silt, preset) => buildReef(terrain, preset.density, preset.texture), models: () => southChinaModels(),
  ending: (sea, scene, water, renderer, quality, texture, canvas) => new StumpEnding(sea, water, renderer, quality, texture, canvas, scene, ASH_STORY),
};
