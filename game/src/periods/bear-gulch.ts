import { GULCH_ANIMALS } from '../data/bear-gulch.ts';
import { THRINACODUS_STAGES } from '../game/eel.ts';
import { FalcatusLife } from '../game/falcatus-life.ts';
import { MilkEnding } from '../game/milk-ending.ts';
import { FALCATUS_STAGES, GULCH } from '../game/rafts.ts';
import { ThrinacodusLife } from '../game/thrinacodus-life.ts';
import { TYPHLOESUS_STAGES } from '../game/reel.ts';
import { TyphloesusLife } from '../game/typhloesus-life.ts';
import { settlersModel, spongeModel, starfishModel, weedModel } from '../world/bear-gulch-growth.ts';
import { BAY_FLOOR, buildBay, SUNLIT } from '../world/bear-gulch.ts';
import { gulchModels } from './bear-gulch-models.ts';
import type { Period } from './period.ts';

/**
 * The bay at Bear Gulch in Montana, about 326 million years ago: sunlit shallows, stands of sponges, and a bare basin over which weed drifts.
 * Three whole lives, each from birth to fossil. It waits for Justin's word before it goes on the title page (see SOON in data/places.ts), and opens only by its address.
 */
export const bearGulch: Period = {
  id: 'beargulch', place: 'beargulch', unlit: true, rough: true, where: 'A shallow bay near the equator, in what is now Montana', sea: 'the bay', growing: 'Setting the weed adrift',
  floor: BAY_FLOOR, climate: SUNLIT, silt: { count: 500, color: 0xc6bb98 }, near: { edge: GULCH, current: 170 }, far: { edge: GULCH, current: 260 }, first: 'falcatus', creatures: GULCH_ANIMALS, calm: true,
  kinds: { falcatus: { make: FalcatusLife, stages: FALCATUS_STAGES, name: 'Falcatus', blurb: 'A small, slim shark of the open water. Feed and hide under drifting weed, swim up through the milky water that sinks after rain, and win over a female.', verb: 'swim' },
    thrinacodus: { make: ThrinacodusLife, stages: THRINACODUS_STAGES, name: 'Thrinacodus', blurb: 'A shark like an eel, up to a metre long. Shut shrimps in with your own body, strike from a hold on a sponge, and dive into bad water for stunned fish.', verb: 'swim' },
    typhloesus: { make: TyphloesusLife, stages: TYPHLOESUS_STAGES, name: 'Typhloesus', blurb: 'A soft swimmer that nobody can place. Drift from current to current, then shoot out a toothed mouthpart, reel conodonts in, and fill yourself from one great swarm.', verb: 'swim' } },
  grow: (terrain, _silt, preset) => buildBay(terrain, preset.density, preset.texture),
  ending: (sea, scene, water, renderer, quality, texture, canvas) => new MilkEnding(sea, water, renderer, quality, texture, canvas, scene),
  models: () => ({ ...gulchModels(), falcatus: gulchModels().falcatusmale, arborispongia: spongeModel, weed: weedModel, spinyshells: settlersModel, starfish: starfishModel }),
};
