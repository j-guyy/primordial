import { BERTIE } from '../data/bertie.ts';
import { BERTIE_STORY, DOLOMITE } from '../game/bertie-story.ts';
import { Ending } from '../game/ending.ts';
import { AcutiramusLife } from '../game/acutiramus-life.ts';
import { ACUTIRAMUS_STAGES } from '../game/acutiramus.ts';
import { EurypterusLife } from '../game/eurypterus-life.ts';
import { PROSCORPIUS_STAGES } from '../game/flats.ts';
import { ProscorpiusLife } from '../game/proscorpius-life.ts';
import { EURYPTERUS_STAGES } from '../game/lagoon.ts';
import { FossilScene } from '../ui/fossil.ts';
import { buildBertie, LAGOON_FLOOR, LAGOON_WATER } from '../world/bertie.ts';
import { bertieModels } from './bertie-models.ts';
import type { Period } from './period.ts';

/** Passage Gulf in New York, about 420 million years ago: a pale, shallow lagoon, often too salty for most animals, where sea scorpions came in crowds to shed their skins. */
export const bertie: Period = {
  id: 'bertie', place: 'bertie', where: 'A shallow, salty lagoon, over what is now New York', sea: 'the lagoon at Passage Gulf', growing: 'Laying out empty skins',
  floor: LAGOON_FLOOR, climate: LAGOON_WATER, silt: { count: 620, color: 0xc4bb98 }, near: { edge: 880, current: 60 }, far: { edge: 880, current: 80 }, first: 'eurypterus', creatures: BERTIE, calm: true,
  kinds: {
    eurypterus: { make: EurypterusLife, stages: EURYPTERUS_STAGES, name: 'Eurypterus', blurb: 'A sea scorpion that has to shed its skin to grow. Live off the crumbs of giants, raid pools of brine, lie soft in the dark while claws feel about for you, and hold your place in the great gathering.', verb: 'swim' },
    acutiramus: { make: AcutiramusLife, stages: ACUTIRAMUS_STAGES, name: 'Acutiramus', blurb: 'The giant of the lagoon. Creep up on shy shrimps, glide without a sound into a crowd, find what hides in the dark, and get off the shelf before the water does.', verb: 'swim' },
    proscorpius: { make: ProscorpiusLife, stages: PROSCORPIUS_STAGES, name: 'Proscorpius', blurb: 'A scorpion no longer than your finger is wide. Walk out of the water, where nothing can follow you, but never for long: your skin dries. Sting what is bigger than you, and cross the open mud before the sun is high.', verb: 'walk' },
  },
  grow: (terrain, _silt, preset) => buildBertie(terrain, preset.density, preset.texture), models: bertieModels,
  ending: (sea, scene, water, renderer, quality, texture, canvas) => { const ending: Ending = new Ending(sea, scene, water, quality === 'high' ? 1 : 0.6, () => new FossilScene(renderer, quality, texture, scene.environment, canvas, () => ending.inRock && !ending.aside, DOLOMITE), BERTIE_STORY); return ending; },
};
