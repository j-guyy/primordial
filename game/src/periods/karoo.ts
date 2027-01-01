import { KAROO_ANIMALS } from '../data/karoo.ts';
import { INOSTRANCEVIA_STAGES } from '../game/inostrancevia.ts';
import { DAPTOCEPHALUS_STAGES } from '../game/daptocephalus.ts';
import { DaptocephalusLife } from '../game/daptocephalus-life.ts';
import { Ending } from '../game/ending.ts';
import { InostranceviaLife } from '../game/inostrancevia-life.ts';
import { LYSTROSAURUS_STAGES } from '../game/lystrosaurus.ts';
import { LystrosaurusLife } from '../game/lystrosaurus-life.ts';
import { REACH } from '../game/karoo.ts';
import { KAROO_MUDSTONE, KAROO_STORY } from '../game/karoo-story.ts';
import { FossilScene } from '../ui/fossil.ts';
import { buildKaroo, KAROO_AIR, KAROO_FLOOR } from '../world/karoo.ts';
import { karooModels } from './karoo-models.ts';
import type { Period } from './period.ts';

/** Nooitgedacht in South Africa, about 252 million years ago: a river valley that dries out while the greatest of all dyings begins. The rules are in `game/valley.ts` and `game/karoo.ts`. */
export const karooLevel: Period = {
  id: 'karoo', place: 'karoo', where: 'A valley that is drying out, in what is now South Africa', sea: 'the valley', growing: 'Letting the trees grow', rough: true,
  floor: KAROO_FLOOR, climate: KAROO_AIR, silt: { count: 420, color: 0xa8845c }, near: { edge: REACH + 400, current: 320 }, far: { edge: REACH + 400, current: 320 }, first: 'inostrancevia', creatures: KAROO_ANIMALS, calm: true, brink: 'The plain goes on for days, and nothing grows on it. Turn back to the river.', size: (l) => (l >= 100 ? `${(l / 100).toFixed(1).replace(/\.0$/, '')} m` : `${l} cm`),
  kinds: { inostrancevia: { make: InostranceviaLife, stages: INOSTRANCEVIA_STAGES, name: 'Inostrancevia', blurb: 'The last great saber-toothed hunter. Live on what a grown one leaves, learn to stalk with the wind in your face, and hunt on when there is almost nobody left to hunt.', verb: 'walk' },
    daptocephalus: { make: DaptocephalusLife, stages: DAPTOCEPHALUS_STAGES, name: 'Daptocephalus', blurb: 'The heaviest plant eater in the valley. Hide behind your elders, run down trees, dig for water in a dry river, and walk through a night with a hunter behind you.', verb: 'walk' },
    lystrosaurus: { make: LystrosaurusLife, stages: LYSTROSAURUS_STAGES, name: 'Lystrosaurus', blurb: 'The one that lives on. Run from hole to hole, dig for roots on a dying plain, and cross a wild river long after nearly everybody else is gone.', verb: 'walk' } },
  grow: (terrain, silt, preset) => buildKaroo(terrain, silt, preset.density, preset.texture), models: () => karooModels(),
  ending: (sea, scene, water, renderer, quality, texture, canvas) => { const ending: Ending = new Ending(sea, scene, water, quality === 'high' ? 1 : 0.6, () => new FossilScene(renderer, quality, texture, scene.environment, canvas, () => ending.inRock && !ending.aside, KAROO_MUDSTONE), KAROO_STORY); return ending; },
};
