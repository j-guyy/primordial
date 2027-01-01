import { RHYNIE_ANIMALS } from '../data/rhynie.ts';
import { MORE_RHYNIE } from '../data/rhynie-more.ts';
import { ChertEnding } from '../game/chert-ending.ts';
import { CrussolumLife } from '../game/crussolum-life.ts';
import { CRUSSOLUM_STAGES } from '../game/long-run.ts';
import { PalaeocharinusLife } from '../game/palaeocharinus-life.ts';
import { RHYNIELLA_STAGES } from '../game/fork.ts';
import { RhyniellaLife } from '../game/rhyniella-life.ts';
import { PALAEOCHARINUS_STAGES, THICKET } from '../game/thicket.ts';
import { RHYNIE_AIR } from '../world/rhynie-air.ts';
import { RHYNIE_FLOOR } from '../world/rhynie-ground.ts';
import { buildThicket } from '../world/rhynie.ts';
import type { Period } from './period.ts';
import { rhynieModels } from './rhynie-models.ts';

/**
 * Rhynie in Scotland, about 407 million years ago: the hot springs that turned one of the oldest communities on land to stone. One unit is a millimetre.
 * This is a first rough piece to try out how it plays: one whole life, to its end in the chert. It opens only by its address until Justin lets it go live.
 */
export const rhynieLevel: Period = {
  id: 'rhynie', place: 'rhynie', rough: true, unlit: true, where: 'Among the stems beside a hot spring, over what is now Scotland', sea: 'the thicket beside the hot spring', growing: 'Growing the stems',
  floor: RHYNIE_FLOOR, climate: RHYNIE_AIR, silt: { count: 160, color: 0xb8a684 }, near: { edge: THICKET, current: 0 }, far: { edge: THICKET, current: 0 }, first: 'palaeocharinus', creatures: [...RHYNIE_ANIMALS, ...MORE_RHYNIE], calm: true, size: (l) => `${l} mm`,
  kinds: { palaeocharinus: { make: PalaeocharinusLife, stages: PALAEOCHARINUS_STAGES, name: 'Palaeocharinus', blurb: 'A cousin of spiders, 4 mm long. A stem is your web: hold on, feel who walks below, and drop on them.', verb: 'walk' },
    rhyniella: { make: RhyniellaLife, stages: RHYNIELLA_STAGES, name: 'Rhyniella', blurb: 'A springtail, 1.5 mm long. Everybody here eats you, and you bite nobody. Graze, hold still, and leap at the last moment.', verb: 'walk' },
    crussolum: { make: CrussolumLife, stages: CRUSSOLUM_STAGES, name: 'Crussolum', blurb: 'A centipede, 35 mm long, and fast. Run prey down on open ground, hold it in your long legs, and do not dry out.', verb: 'walk' } },
  grow: (terrain, _silt, preset) => buildThicket(terrain, preset.density, preset.texture), models: () => rhynieModels(),
  ending: (sea, scene, _water, renderer, quality, _texture, canvas) => new ChertEnding(sea, renderer, quality, canvas, scene),
};
