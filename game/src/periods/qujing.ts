import { QUJING } from '../data/qujing.ts';
import { BAY, ENTELOGNATHUS_STAGES } from '../game/bay.ts';
import { EntelognathusLife } from '../game/entelognathus-life.ts';
import { DunyuLife } from '../game/dunyu-life.ts';
import { MegamastaxLife } from '../game/megamastax-life.ts';
import { MEGAMASTAX_STAGES } from '../game/jaws.ts';
import { DUNYU_STAGES } from '../game/glide.ts';
import { BAY_FLOOR, BAY_WATER, buildQujing } from '../world/qujing.ts';
import { qujingModels } from './qujing-models.ts';
import { Ending } from '../game/ending.ts';
import { kuanti, QUJING_STORY } from '../game/qujing-story.ts';
import { FossilScene } from '../ui/fossil.ts';
import type { Period } from './period.ts';

/** Qujing in China, about 423 million years ago: a warm, green bay where corals stand in thickets on the mud and fish have grown jaws. */
export const qujing: Period = {
  id: 'qujing', place: 'qujing', where: 'A warm bay in the tropics, over what is now southern China', sea: 'the bay at Qujing', growing: 'Setting out corals',
  floor: BAY_FLOOR, climate: BAY_WATER, silt: { count: 760, color: 0x8f9466 }, near: { edge: BAY, current: 110 }, far: { edge: BAY, current: 200 }, first: 'entelognathus', creatures: QUJING, calm: true,
  kinds: {
    entelognathus: { make: EntelognathusLife, stages: ENTELOGNATHUS_STAGES, name: 'Entelognathus', blurb: 'One of the first fish with a face like ours. Hide between corals, bite trilobites open, steal from a giant, and win a home.', verb: 'swim' },
    dunyu: { make: DunyuLife, stages: DUNYU_STAGES, name: 'Dunyu', blurb: 'A fish without jaws, under a wide shield. Gather speed, hold still, and glide over ribbons of food. Then slip across the channel past a giant.', verb: 'swim' },
    megamastax: { make: MegamastaxLife, stages: MEGAMASTAX_STAGES, name: 'Megamastax', blurb: 'The giant itself. Creep up, rush, and hold on with long fangs. Hide from your own kind, steal from it, and fight for the channel.', verb: 'swim' },
  },
  grow: (terrain, _silt, preset) => buildQujing(terrain, preset.density, preset.texture), models: qujingModels,
  ending: (sea, scene, water, renderer, quality, texture, canvas) => { const ending: Ending = new Ending(sea, scene, water, quality === 'high' ? 1 : 0.6, (id) => new FossilScene(renderer, quality, texture, scene.environment, canvas, () => ending.inRock && !ending.aside, kuanti(id)), QUJING_STORY); return ending; },
};
