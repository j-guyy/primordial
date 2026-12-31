import * as THREE from 'three/webgpu';
import { attribute, vec3, vec4 } from 'three/tsl';
import { tinyFlock } from '../creature/orsten.ts';
import { ORSTEN } from '../data/orsten.ts';
import { AgnostusLife } from '../game/agnostus-life.ts';
import { HenningsmoenicarisLife } from '../game/henningsmoenicaris-life.ts';
import { RehbachiellaLife } from '../game/rehbachiella-life.ts';
import { OrstenEnding } from '../game/orsten-ending.ts';
import { AGNOSTUS_STAGES, HENNINGSMOENICARIS_STAGES, mm, REHBACHIELLA_STAGES } from '../game/tiny.ts';
import type { Model } from '../ui/studio.ts';
import { buildOrsten, ORSTEN_FLOOR, tuft } from '../world/orsten.ts';
import type { Climate } from '../world/water.ts';
import type { Period } from './period.ts';

/** Bright above and black below: light from the surface dies out in the last few millimetres over the mud. The colours are our guess. */
const OLIVE: Climate = {
  below: [0.022, 0.026, 0.014], level: [0.085, 0.125, 0.062], above: [0.55, 0.78, 0.46], haze: 0.0085, absorb: [1.2, 0.88, 1.4], glow: 0.55, sun: 0xfff2d0, sunlight: 3.4, sky: 0xb4d8a4, bounce: 0x5a4a2c, skylight: 0.85, fill: 0.6,
  mirror: [[0.05, 0.05, 0.03], [0.17, 0.24, 0.13], [1.05, 1.3, 0.9]], exposure: 1.2, ripple: 0.35, shafts: 0.12, snow: [0.72, 0.78, 0.55], lamp: 0.55,
};
const EDGE = 1500;
/** A few bundles of threads, still, as there is no water on the turntable. */
const bundles = (): Model => { const group = new THREE.Group(), skin = new THREE.MeshStandardNodeMaterial({ roughness: 0.45 }), shade = attribute('shade', 'float') as any; skin.colorNode = vec4(vec3(0.3, 0.36, 0.14).mul(shade), 1); [[0, 0, 5], [1.3, -0.8, 3.8], [-1.2, -0.5, 3.4]].forEach(([x, z, s], i) => { const m = new THREE.Mesh(tuft(11 + i, 40), skin); m.position.set(x, 0, z); m.scale.setScalar(s); m.castShadow = m.receiveShadow = true; group.add(m); }); return { group, size: 4, mid: 2.2 }; };
/** Lengths of the models on the turntable are all the same: what differs is in the text beside them. */
const turning = (id: string, how: { y?: number; roll?: number; effort?: number; act?: (t: number) => number; beat?: number; size?: number } = {}) => (): Model => { const f = tinyFlock(id, 1, 1.8), group = new THREE.Group(); let t = 0; group.add(f.mesh); return { group, size: how.size ?? 5, mid: how.y ?? 3, live: (dt) => { t += dt; f.set(0, { x: 0, y: (how.y ?? 3) + 0.15 * Math.sin(t * 0.8), z: 0 }, 9, 0, 0.06, t * (how.beat ?? 5), how.effort ?? 0.7, how.act?.(t) ?? 0, 0, 0); } }; };
const now = (t: number, pace: number) => Math.min(1, Math.max(0, Math.sin(t * pace) * 2.4 - 0.9));

/** Sweden, about 498 million years ago: airless mud under a sea that storms stir up, seen by animals the size of a grain of sand. One unit is a tenth of a millimetre. */
export const orsten: Period = {
  id: 'orsten', place: 'orsten', where: 'The bottom of a stormy sea over what is now Sweden', sea: 'the sea over Sweden', growing: 'Spinning threads of bacteria', tiny: (id, stage) => tinyFlock(id === 'rehbachiella' ? `${id}${stage}` : id, 1, 2), size: mm,
  floor: ORSTEN_FLOOR, climate: OLIVE, silt: { count: 440, color: 0x4d4630 }, near: { edge: EDGE, current: 120 }, far: { edge: EDGE, current: 120 }, first: 'henningsmoenicaris', creatures: ORSTEN, calm: true,
  kinds: {
    henningsmoenicaris: { make: HenningsmoenicarisLife, stages: HENNINGSMOENICARIS_STAGES, name: 'Henningsmoenicaris', blurb: 'A hunter 2.5 mm long with an eye on each of two stalks. Hold still to measure the distance, then grab in one dart.', verb: 'swim' },
    rehbachiella: { make: RehbachiellaLife, stages: REHBACHIELLA_STAGES, name: 'Rehbachiella', blurb: 'Hatch at 0.16 mm with three pairs of limbs. Row after your food, and grow legs until you can sieve it.', verb: 'swim' },
    agnostus: { make: AgnostusLife, stages: AGNOSTUS_STAGES, name: 'Agnostus', blurb: 'Slow, blind and safe. Graze through the fluff on the mud, shut yourself like a clam, and mind your oxygen.', verb: 'swim' },
  },
  grow: (terrain, _silt, preset) => buildOrsten(terrain, preset.density, preset.texture, EDGE),
  models: () => ({
    henningsmoenicaris: turning('henningsmoenicaris', { act: (t) => now(t, 0.5) }), rehbachiella: turning('rehbachiella5'), agnostus: turning('agnostus', { act: (t) => now(t, 0.45) }), cambropachycope: turning('cambropachycope'), skara: turning('skara'), oelandocaris: turning('oelandocaris', { size: 6 }), martinssonia: turning('martinssonia'),
    hesslandona: turning('hesslandona', { act: (t) => now(t, 0.4) }), shadow: turning('shadow', { beat: 2 }), oscillatoriopsis: bundles,
  }),
  ending: (sea, _scene, water, renderer, _quality, _texture, canvas) => new OrstenEnding(sea, water, renderer, canvas),
};
