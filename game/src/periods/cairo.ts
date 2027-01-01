import { CAIRO_ANIMALS } from '../data/cairo.ts';
import { EDGE } from '../game/drowned-wood.ts';
import { GroenlandaspisLife } from '../game/groenlandaspis-life.ts';
import { GROENLANDASPIS_STAGES } from '../game/groenlandaspis.ts';
import { buildCairo, CAIRO_FLOOR, WOOD_AIR } from '../world/cairo.ts';
import { cairoModels } from './cairo-models.ts';
import type { Period } from './period.ts';

/** One of the oldest forests, at Cairo, New York, about 385 million years ago, under water after a flood. So far a first piece with one life and no ending. */
export const cairo: Period = {
  id: 'cairo', place: 'cairo', rough: true, where: 'One of the oldest forests on Earth, under water after a flood, in what is now New York', sea: 'the flooded forest', growing: 'Letting the flood come in',
  floor: CAIRO_FLOOR, climate: WOOD_AIR, silt: { count: 260, color: 0x57503c }, near: { edge: EDGE, current: 260 }, far: { edge: EDGE, current: 260 }, first: 'groenlandaspis', creatures: CAIRO_ANIMALS, calm: true, calmName: 'Calm forest', brink: 'The flood pushes you back here. Turn round to find more life.',
  kinds: { groenlandaspis: { make: GroenlandaspisLife, stages: GROENLANDASPIS_STAGES, name: 'Groenlandaspis', blurb: 'An armoured fish in a forest under water. You are slow, but you turn on the spot. Dig shrimps out of drowned leaves, and keep a tree between you and the shark.', verb: 'swim' } },
  grow: (terrain, silt, preset) => buildCairo(terrain, silt, preset.density, preset.texture), models: () => cairoModels(),
};
