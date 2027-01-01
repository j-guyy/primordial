import { NUWEVELD_ANIMALS } from '../data/nuweveld.ts';
import { DIICTODON_STAGES } from '../game/diictodon.ts';
import { DiictodonLife } from '../game/diictodon-life.ts';
import { SCYLLACERTA_STAGES } from '../game/scyllacerta.ts';
import { ScyllacertaLife } from '../game/scyllacerta-life.ts';
import { GORGONOPS_STAGES } from '../game/gorgonops.ts';
import { GorgonopsLife } from '../game/gorgonops-life.ts';
import { Ending } from '../game/ending.ts';
import { NUWEVELD_MUDSTONE, NUWEVELD_STORY } from '../game/nuweveld-story.ts';
import { FossilScene } from '../ui/fossil.ts';
import { REACH } from '../game/leeukloof.ts';
import { buildNuweveld, NUWEVELD_AIR, NUWEVELD_FLOOR } from '../world/nuweveld.ts';
import { nuweveldModels } from './nuweveld-models.ts';
import type { Period } from './period.ts';

/** Leeukloof in South Africa, about 258 to 257 million years ago: a river bank full of burrows. The rules are in `game/town.ts`, `game/burrow.ts` and `game/leeukloof.ts`. */
export const nuweveld: Period = {
  id: 'nuweveld', place: 'nuweveld', rough: true, where: 'A river bank full of burrows, in what is now South Africa', sea: 'the river bank', growing: 'Digging the burrows',
  floor: NUWEVELD_FLOOR, climate: NUWEVELD_AIR, silt: { count: 420, color: 0x8a7350 }, near: { edge: REACH + 400, current: 320 }, far: { edge: REACH + 400, current: 320 }, first: 'diictodon', creatures: NUWEVELD_ANIMALS, calm: true, brink: 'Nobody you know lives out here. Turn back to the burrows.', size: (l) => (l >= 100 ? `${(l / 100).toFixed(1).replace(/\.0$/, '')} m` : `${l} cm`),
  kinds: { diictodon: { make: DiictodonLife, stages: DIICTODON_STAGES, name: 'Diictodon', blurb: 'A digger with a beak. Grow up at the door of a burrow, dig a home of your own round hard lumps of lime, and follow roots in the dark while a hunter listens above.', verb: 'walk' },
    scyllacerta: { make: ScyllacertaLife, stages: SCYLLACERTA_STAGES, name: 'Scyllacerta', blurb: 'A small reptile that cannot dig. Leap at insects from behind, creep past the sleeping owner of a burrow, and lead your group from hole to hole while the ground burns.', verb: 'walk' },
    gorgonops: { make: GorgonopsLife, stages: GORGONOPS_STAGES, name: 'Gorgonops', blurb: 'The big hunter of the river bank. Cut reptiles off from their holes, break into burrows from above, dodge the tusks of a pair, and drive an armored giant onto hollow ground.', verb: 'walk' } },
  grow: (terrain, silt, preset) => buildNuweveld(terrain, silt, preset.density, preset.texture), models: () => nuweveldModels(),
  ending: (sea, scene, water, renderer, quality, texture, canvas) => { const ending: Ending = new Ending(sea, scene, water, quality === 'high' ? 1 : 0.6, () => new FossilScene(renderer, quality, texture, scene.environment, canvas, () => ending.inRock && !ending.aside, NUWEVELD_MUDSTONE), NUWEVELD_STORY); return ending; },
};
