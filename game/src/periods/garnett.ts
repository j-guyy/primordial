import { TIDE_ANIMALS } from '../data/garnett.ts';
import { HaptodusLife } from '../game/haptodus-life.ts';
import { IanthasaurusLife } from '../game/ianthasaurus-life.ts';
import { PetrolacosaurusLife } from '../game/petrolacosaurus-life.ts';
import { StumpEnding } from '../game/stump-ending.ts';
import { GARNETT } from '../game/garnett-rock.ts';
import { IANTHASAURUS_STAGES } from '../game/sail-walker.ts';
import { HAPTODUS_STAGES } from '../game/tide-hunter.ts';
import { PETROLACOSAURUS_STAGES } from '../game/tide-runner.ts';
import { LAND } from '../game/tide-wood.ts';
import { buildGarnett, GARNETT_FLOOR, TIDE_AIR } from '../world/garnett.ts';
import { garnettModels } from './garnett-models.ts';
import type { Period } from './period.ts';

/** The coast at Garnett, Kansas, about 304 million years ago: a dry wood of the first conifers, beside a flat that the tide covers and uncovers. */
export const garnett: Period = {
  id: 'garnett', place: 'garnett', rough: true, where: 'A dry conifer wood by the sea near the equator, in what is now Kansas', sea: 'the shore', growing: 'Letting the tide go out',
  floor: GARNETT_FLOOR, climate: TIDE_AIR, silt: { count: 90, color: 0xd8c8a0 }, near: { edge: LAND, current: 260 }, far: { edge: LAND, current: 260 }, first: 'petrolacosaurus', creatures: TIDE_ANIMALS, calm: true, calmName: 'Calm shore', brink: 'This is as far as you know the shore. Turn round to find more life.',
  kinds: { petrolacosaurus: { make: PetrolacosaurusLife, stages: PETROLACOSAURUS_STAGES, name: 'Petrolacosaurus', blurb: 'Light, long-legged and always on the move. Run out over mud that swallows heavier animals, snap insects out of the air, and be back in the wood before the water is.', verb: 'walk' },
    haptodus: { make: HaptodusLife, stages: HAPTODUS_STAGES, name: '“Haptodus”', blurb: 'A strong hunter, but not a fast one, from our own side of the family tree. Steal scraps, lie in wait beside fallen trunks, and let the rising tide shut your food in.', verb: 'walk' },
    ianthasaurus: { make: IanthasaurusLife, stages: IANTHASAURUS_STAGES, name: 'Ianthasaurus', blurb: 'A slim insect hunter with a sail that grows with it. From in front you are a thin line, and from the side a wall. Which way you stand decides who sees you.', verb: 'walk' } },
  grow: (terrain, silt, preset) => buildGarnett(terrain, silt, preset.density, preset.texture), models: () => garnettModels(),
  ending: (sea, scene, water, renderer, quality, texture, canvas) => new StumpEnding(sea, water, renderer, quality, texture, canvas, scene, GARNETT),
};
