import { POOL_ANIMALS } from '../data/texas.ts';
import { DIMETRODON_STAGES } from '../game/dimetrodon.ts';
import { DimetrodonLife } from '../game/dimetrodon-life.ts';
import { DIPLOCAULUS_STAGES } from '../game/diplocaulus.ts';
import { DiplocaulusLife } from '../game/diplocaulus-life.ts';
import { Ending } from '../game/ending.ts';
import { ORTHACANTHUS_STAGES } from '../game/orthacanthus.ts';
import { OrthacanthusLife } from '../game/orthacanthus-life.ts';
import { RED_MUDSTONE, TEXAS_STORY } from '../game/texas-story.ts';
import { FossilScene } from '../ui/fossil.ts';
import { REACH } from '../game/redbed.ts';
import { buildTexas, RED_AIR, TEXAS_FLOOR } from '../world/texas.ts';
import type { Period } from './period.ts';
import { texasModels } from './texas-models.ts';

/** The Craddock bone bed in Texas, somewhere between 283 and 274 million years ago: a river channel that dries out to one pool, and then floods. The rules are in `game/basin.ts` and `game/redbed.ts`. */
export const texas: Period = {
  id: 'texas', place: 'texas', rough: true, where: 'A river that is drying out, in what is now Texas', sea: 'the last pool', growing: 'Letting the river dry',
  floor: TEXAS_FLOOR, climate: RED_AIR, silt: { count: 420, color: 0x8a4a30 }, near: { edge: REACH + 400, current: 260 }, far: { edge: REACH + 400, current: 260 }, first: 'dimetrodon', creatures: POOL_ANIMALS, calm: true, brink: 'There is nothing but dry ground out here. Turn round to find more life.', size: (l) => (l >= 100 ? `${(l / 100).toFixed(1).replace(/\.0$/, '')} m` : `${l} cm`),
  kinds: { dimetrodon: { make: DimetrodonLife, stages: DIMETRODON_STAGES, name: 'Dimetrodon', blurb: 'The hunter with the sail. Hatch under a leaf and run from your own kind, track animals to their holes in the mud, and stand in the flood when the rain comes back.', verb: 'walk' },
    diplocaulus: { make: DiplocaulusLife, stages: DIPLOCAULUS_STAGES, name: 'Diplocaulus', blurb: 'The one with a head like a boomerang. Wait under your food, let the river throw you up at it, turn your horns to sharks, and dig yourself in before the last water is gone.', verb: 'swim' },
    orthacanthus: { make: OrthacanthusLife, stages: ORTHACANTHUS_STAGES, name: 'Orthacanthus', blurb: 'The shark of the river. Hide from your elders in a stream, be in the right pool when the river falls apart, and ride the flood to the sea, past everybody who waits for you.', verb: 'swim' } },
  grow: (terrain, silt, preset) => buildTexas(terrain, silt, preset.density, preset.texture), models: () => texasModels(),
  ending: (sea, scene, water, renderer, quality, texture, canvas) => { const ending: Ending = new Ending(sea, scene, water, quality === 'high' ? 1 : 0.6, () => new FossilScene(renderer, quality, texture, scene.environment, canvas, () => ending.inRock && !ending.aside, RED_MUDSTONE), TEXAS_STORY); return ending; },
};
