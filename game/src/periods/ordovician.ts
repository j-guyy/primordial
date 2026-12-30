import { Walker } from '../creature/walker.ts';
import { isotelus } from '../creature/isotelus.ts';
import { OHIO } from '../data/ohio.ts';
import { ISOTELUS_STAGES, IsotelusLife } from '../game/isotelus-life.ts';
import { standing } from '../ui/studio.ts';
import { buildOhio } from '../world/ohio.ts';
import { OHIO_FLOOR } from '../world/ohio-floor.ts';
import type { Climate } from '../world/water.ts';
import type { Period } from './period.ts';

/** A warm sea 20 to 25 m deep, hazy with mud that storms stir up. How green it was is our guess. */
const BRIGHT: Climate = {
  below: [0.03, 0.085, 0.075], level: [0.065, 0.235, 0.225], above: [0.27, 0.72, 0.62], haze: 0.0105, sun: 0xfff0cf, sunlight: 3.3, sky: 0x9adfcf, bounce: 0x80714f, skylight: 0.8, fill: 0.62,
  mirror: [[0.07, 0.07, 0.05], [0.12, 0.3, 0.26], [0.9, 1.35, 1.15]], exposure: 1.18, ripple: 0.8, shafts: 0.1, snow: [0.75, 0.85, 0.7], lamp: 0.5,
};
const EDGE = 1500;

/** Ohio, about 446 million years ago: a shallow, bright sea floor covered in shells. */
export const ordovician: Period = {
  id: 'ordovician', place: 'ohio', where: 'A warm, shallow sea over what is now Ohio', sea: 'the Ordovician sea', growing: 'Scattering shells',
  floor: OHIO_FLOOR, climate: BRIGHT, silt: { count: 440, color: 0x8f8d7c }, near: { edge: EDGE, current: 45 }, far: { edge: EDGE, current: 45 }, first: 'isotelus', creatures: OHIO, calm: false,
  kinds: { isotelus: { make: IsotelusLife, stages: ISOTELUS_STAGES, name: 'Isotelus', blurb: 'A giant trilobite. Walk, and plough through the shells. More of its life is still to come.', verb: 'walk' } },
  grow: (terrain, _silt, preset) => buildOhio(terrain, preset.density, preset.texture, EDGE),
  models: (texture) => ({ isotelus: () => standing(new Walker(isotelus, { height: () => 0, dig: () => {} }, () => {}, texture)) }),
};
