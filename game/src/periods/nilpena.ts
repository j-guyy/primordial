import { MAT_ANIMALS } from '../data/nilpena.ts';
import { DickinsoniaLife } from '../game/dickinsonia-life.ts';
import { DICKINSONIA_STAGES } from '../game/quilted.ts';
import { IkariaLife } from '../game/ikaria-life.ts';
import { IKARIA_STAGES } from '../game/taster.ts';
import { KimberellaLife } from '../game/kimberella-life.ts';
import { KIMBERELLA_STAGES } from '../game/raker.ts';
import { buildNilpena, MATLIGHT, NILPENA_FLOOR } from '../world/nilpena.ts';
import { nilpenaModels } from './nilpena-models.ts';
import { Ending } from '../game/ending.ts';
import { NILPENA_STONE, NILPENA_STORY } from '../game/nilpena-story.ts';
import { FossilScene } from '../ui/fossil.ts';
import type { Period } from './period.ts';

/** Nilpena in South Australia, about 560 to 550 million years ago: a sunlit sea floor under a skin of microbes, and the first big animals. Nobody hunts here. */
export const nilpena: Period = {
  id: 'nilpena', place: 'nilpena', rough: true, where: 'A shallow sea floor covered in microbes, in what is now South Australia', sea: 'the sea', growing: 'Letting the mats grow',
  floor: NILPENA_FLOOR, climate: MATLIGHT, silt: { count: 520, color: 0xd6bd8c }, size: (l) => (l < 1 ? `${(l * 10).toFixed(1)} mm` : `${l} cm`), near: { edge: 3200, current: 300 }, far: { edge: 3200, current: 300 }, first: 'dickinsonia', creatures: MAT_ANIMALS, calm: false,
  kinds: { dickinsonia: { make: DickinsoniaLife, stages: DICKINSONIA_STAGES, name: 'Dickinsonia', blurb: 'Flat, ribbed, and without a mouth. Lie down on living mat and lay print beside print, hold on when the sea pulls, and ride the storm that carries you off.', verb: 'move' },
    kimberella: { make: KimberellaLife, stages: KIMBERELLA_STAGES, name: 'Kimberella', blurb: 'The one with a cape and two small rakes. Stand still and rake the mat into fans, left and right in turn, lean against the surges, and climb out when a storm buries you.', verb: 'move' },
    ikaria: { make: IkariaLife, stages: IKARIA_STAGES, name: 'Ikaria', blurb: 'One of the oldest known animals with a front and a back, no longer than a grain of rice. Crawl through a thin sheet of sand, taste your way to food, and keep out of the dark, where there is no oxygen.', verb: 'move' } },
  ending: (sea, scene, water, renderer, quality, texture, canvas) => { const ending: Ending = new Ending(sea, scene, water, quality === 'high' ? 1 : 0.6, () => new FossilScene(renderer, quality, texture, scene.environment, canvas, () => ending.inRock && !ending.aside, NILPENA_STONE), NILPENA_STORY); return ending; },
  grow: (terrain, _silt, preset) => buildNilpena(terrain, preset.density, preset.texture), models: () => nilpenaModels(),
};
