import { GOGO_ANIMALS } from '../data/gogo.ts';
import { AustroptyctodusLife } from '../game/austroptyctodus-life.ts';
import { OnychodusLife } from '../game/onychodus-life.ts';
import { ONY_STAGES } from '../game/ambush.ts';
import { AUSTRO_STAGES, WALL } from '../game/tide.ts';
import { EastmanosteusLife } from '../game/eastmanosteus-life.ts';
import { EAST_STAGES } from '../game/open-water.ts';
import { LimeEnding } from '../game/lime-ending.ts';
import { buildWall, DUSK, WALL_FLOOR } from '../world/gogo.ts';
import { gogoModels } from './gogo-models.ts';
import type { Period } from './period.ts';

/**
 * Gogo in Western Australia, about 380 million years ago: the steep front of a reef built by sponges, above a basin of poisoned water.
 * This is a first rough piece to try out how it plays: one stretch of wall, one life, a poison that comes and goes. It has no place on the globe yet, and opens only by its address.
 */
export const gogo: Period = {
  id: 'gogo', place: 'gogo', unlit: true, rough: true, where: 'The front of a great reef, in what is now Western Australia', sea: 'the reef', growing: 'Building the reef',
  floor: WALL_FLOOR, climate: DUSK, silt: { count: 500, color: 0xb9ab8c }, near: { edge: WALL, current: 160 }, far: { edge: WALL, current: 260 }, first: 'austroptyctodus', creatures: GOGO_ANIMALS, calm: true,
  kinds: { austroptyctodus: { make: AustroptyctodusLife, stages: AUSTRO_STAGES, name: 'Austroptyctodus', blurb: 'An armoured fish with jaws that crack shells. Poisoned water climbs the reef and drains away. Follow its edge: it brings your food, and it hides you, for one breath.', verb: 'swim' },
    onychodus: { make: OnychodusLife, stages: ONY_STAGES, name: 'Onychodus', blurb: 'A long fish with a whorl of tusks in its jaw. Wait in a hole, open your mouth slowly, and strike once. Then find a hole where nobody knows you yet.', verb: 'swim' },
    eastmanosteus: { make: EastmanosteusLife, stages: EAST_STAGES, name: 'Eastmanosteus', blurb: 'One of the largest hunters of the reef. Grow up hidden in a shoal, come back to it from the dark below, and learn to cut down prey in passing.', verb: 'swim' } },
  grow: (terrain, _silt, preset) => buildWall(terrain, preset.density, preset.texture),
  models: () => gogoModels(),
  ending: (sea, scene, water, renderer, quality, _texture, canvas) => new LimeEnding(sea, water, renderer, quality, canvas, scene),
};
