import { SHALE_ANIMALS } from '../data/cleveland.ts';
import { CladoselacheLife } from '../game/cladoselache-life.ts';
import { DunkleosteusLife } from '../game/dunkleosteus-life.ts';
import { CLADO_STAGES } from '../game/fleet.ts';
import { ShaleEnding } from '../game/shale-ending.ts';
import { DUNK_STAGES, metres, SEA } from '../game/shale-sea.ts';
import { buildShale, OPEN_SEA, SHALE_FLOOR } from '../world/cleveland.ts';
import { shaleModels } from './cleveland-models.ts';
import type { Period } from './period.ts';

/**
 * The open sea over what is now Cleveland, Ohio, about 361 million years ago: green water full of fish above, black water without oxygen below. One unit here is ten
 * centimetres, as its animals are measured in metres. Its rules are in game/shale-sea.ts and game/titan.ts, its animals in creature/cleveland.ts.
 */
export const cleveland: Period = {
  id: 'cleveland', place: 'cleveland', rough: true, unlit: true, where: 'The open sea south of the equator, over what is now Ohio', sea: 'the open sea', growing: 'Setting the logs adrift',
  floor: SHALE_FLOOR, climate: OPEN_SEA, silt: { count: 200, color: 0x6a675c }, near: { edge: SEA, current: 190 }, far: { edge: SEA, current: 190 }, first: 'dunkleosteus', creatures: SHALE_ANIMALS, calm: true, size: metres,
  kinds: { dunkleosteus: { make: DunkleosteusLife, stages: DUNK_STAGES, name: 'Dunkleosteus', blurb: 'The armored giant. Strike up out of the dark at schools, creep up behind sharks, break armor at full speed, and bring down an animal larger than yourself.', verb: 'swim' },
    cladoselache: { make: CladoselacheLife, stages: CLADO_STAGES, name: 'Cladoselache', blurb: 'A swift early relative of sharks. Dive into poison water on one breath, run fish down, drive whole schools together, and feed while giants burst up from below.', verb: 'swim' } },
  grow: (terrain, _silt, preset) => buildShale(terrain, preset.density, preset.texture),
  ending: (sea, scene, water, renderer, quality, texture, canvas) => new ShaleEnding(sea, water, renderer, quality, texture, canvas, scene),
  models: (texture) => shaleModels(texture),
};
