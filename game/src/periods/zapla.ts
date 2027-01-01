import { ZAPLA_LIFE } from '../data/zapla.ts';
import { FLAT } from '../game/mudflat.ts';
import { SproutLife } from '../game/sprout-life.ts';
import { SPROUT_STAGES } from '../game/sprout.ts';
import { StumpEnding } from '../game/stump-ending.ts';
import { ZAPLA_STORY } from '../game/zapla-ending.ts';
import { buildZapla, ZAPLA_AIR, ZAPLA_FLOOR } from '../world/zapla.ts';
import type { Period } from './period.ts';
import { zaplaModels } from './zapla-models.ts';

/** A tidal mudflat in the Sierra de Zapla, Argentina, about 472 million years ago, where packets of early plant spores were found. One unit is a millimetre. */
export const zapla: Period = {
  id: 'zapla', place: 'zapla', rough: true, where: 'On bare, cracked mud by the sea, in what is now Argentina. No animal is known to live on land yet', sea: 'the mudflat', growing: 'Drying the mud',
  floor: ZAPLA_FLOOR, climate: ZAPLA_AIR, silt: { count: 60, color: 0xc89a80 }, near: { edge: FLAT * 1.4, current: 0 }, far: { edge: FLAT * 1.4, current: 0 }, first: 'sprout', creatures: ZAPLA_LIFE, calm: true, calmName: 'Mild days', size: (l) => `${l} mm`,
  kinds: { sprout: { make: SproutLife, stages: SPROUT_STAGES, name: 'An early land plant', blurb: 'You start as a packet of spores on the wind, too small to see. Find damp mud, chase the edge between sun and shade, and let the rain throw you over the cracks.', verb: 'move' } },
  grow: (_terrain, _silt, preset) => buildZapla(preset.density, preset.texture), models: (t) => zaplaModels(t),
  ending: (sea, scene, water, renderer, quality, texture, canvas) => new StumpEnding(sea, water, renderer, quality, texture, canvas, scene, ZAPLA_STORY),
};
