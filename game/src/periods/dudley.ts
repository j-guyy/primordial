import { DUDLEY_ANIMALS } from '../data/dudley.ts';
import { LEPIDASTER_STAGES, REEFS_EDGE } from '../game/dudley.ts';
import { CALYMENE_STAGES } from '../game/calymene.ts';
import { CalymeneLife } from '../game/calymene-life.ts';
import { PHRAGMOCERAS_STAGES } from '../game/phragmoceras.ts';
import { PhragmocerasLife } from '../game/phragmoceras-life.ts';
import { LepidasterLife } from '../game/lepidaster-life.ts';
import { DUDLEY_STORY } from '../game/dudley-rock.ts';
import { StumpEnding } from '../game/stump-ending.ts';
import { buildReef, NOON, REEF_FLOOR } from '../world/dudley.ts';
import { dudleyModels } from './dudley-models.ts';
import type { Period } from './period.ts';

/**
 * Dudley in England, about 428 million years ago: patch reefs of coral and layered sponge on a warm, bright shelf, among meadows of sea lilies, and a swell that pushes everybody to and fro.
 * It has three lives. That the swell ran as strongly as this is our guess.
 */
export const dudley: Period = {
  id: 'dudley', place: 'dudley', rough: true, where: 'A coral reef in a warm shallow sea, in what is now Dudley, England', sea: 'the reef', growing: 'Building the reef',
  floor: REEF_FLOOR, climate: NOON, silt: { count: 400, color: 0xd8cfae }, near: { edge: REEFS_EDGE + 20, current: 60 }, far: { edge: REEFS_EDGE + 20, current: 120 }, first: 'lepidaster', creatures: DUDLEY_ANIMALS, calm: true,
  kinds: { lepidaster: { make: LepidasterLife, stages: LEPIDASTER_STAGES, name: 'Lepidaster', blurb: 'The oldest starfish known with so many arms. A swell rocks the whole reef: move with it, pounce when it rests, and climb sea lilies to step from crown to crown.', verb: 'climb' },
    phragmoceras: { make: PhragmocerasLife, stages: PHRAGMOCERAS_STAGES, name: 'Phragmoceras', blurb: 'A cephalopod in a bent shell. Let the swell carry you: drift among seed shrimps, steal up on young trilobites, and shut yourself in once your mouth has narrowed.', verb: 'swim' },
    calymene: { make: CalymeneLife, stages: CALYMENE_STAGES, name: 'Calymene', blurb: 'The trilobite that rolls up. Your legs are slow, but as a ball you go where the slope and the swell take you: up a reef with the waves, and down it into whoever sits at your meal.', verb: 'walk' } },
  grow: (terrain, _silt, preset) => buildReef(terrain, preset.density, preset.texture),
  models: () => dudleyModels(),
  ending: (sea, scene, water, renderer, quality, texture, canvas) => new StumpEnding(sea, water, renderer, quality, texture, canvas, scene, DUDLEY_STORY),
};
