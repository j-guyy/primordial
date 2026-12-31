import { IOWA } from '../data/iowa.ts';
import { IOWAGNATHUS_STAGES, PENTECOPTERUS_STAGES } from '../game/crater.ts';
import { Ending } from '../game/ending.ts';
import { IOWA_STORY, WINNESHIEK } from '../game/iowa-story.ts';
import { IowagnathusLife } from '../game/iowagnathus-life.ts';
import { PentecopterusLife } from '../game/pentecopterus-life.ts';
import { FossilScene } from '../ui/fossil.ts';
import { buildIowa, CRATER_FLOOR, CRATER_WATER } from '../world/iowa.ts';
import { iowaModels } from './iowa-models.ts';
import type { Period } from './period.ts';

/** The drowned crater at Decorah, Iowa, about 464 million years ago: light and food at the top, black water without oxygen at the bottom. */
export const iowa: Period = {
  id: 'iowa', place: 'iowa', where: 'A drowned crater, under what is now Decorah in Iowa', sea: 'the crater at Decorah', growing: 'Tumbling broken rocks',
  floor: CRATER_FLOOR, climate: CRATER_WATER, silt: { count: 620, color: 0xa8b8a0 }, near: { edge: 880, current: 120 }, far: { edge: 880, current: 120 }, first: 'iowagnathus', creatures: IOWA, calm: true,
  kinds: {
    iowagnathus: { make: IowagnathusLife, stages: IOWAGNATHUS_STAGES, name: 'Iowagnathus', blurb: 'A giant conodont with a basket of teeth. Food and light are at the top, and so is the hunter. Dive into black water without oxygen to hide and to hunt, for as long as one breath lasts.', verb: 'swim' },
    pentecopterus: { make: PentecopterusLife, stages: PENTECOPTERUS_STAGES, name: 'Pentecopterus', blurb: 'A young sea scorpion, and a climber. Rake green threads for food, lie in wait on the edge of a rock, spring at whatever swims past, and pull the largest of them up out of the dark.', verb: 'walk' },
  },
  grow: (terrain, _silt, preset) => buildIowa(terrain, preset.density, preset.texture), models: iowaModels,
  ending: (sea, scene, water, renderer, quality, texture, canvas) => { const ending: Ending = new Ending(sea, scene, water, quality === 'high' ? 1 : 0.6, () => new FossilScene(renderer, quality, texture, scene.environment, canvas, () => ending.inRock && !ending.aside, WINNESHIEK), IOWA_STORY); return ending; },
};
