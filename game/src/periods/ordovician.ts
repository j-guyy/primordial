import { Walker } from '../creature/walker.ts';
import { isotelus } from '../creature/isotelus.ts';
import { amorphognathusFlock } from '../creature/conodonts.ts';
import { farawayFlock } from '../creature/faraway.ts';
import { ambonychiaFlock, carneyellaFlock, graptoliteFlock } from '../creature/settlers.ts';
import { FARAWAY } from '../data/faraway.ts';
import { OHIO } from '../data/ohio.ts';
import { SeaScorpion } from '../creature/megalograptus.ts';
import { giantFlock, jawedWorms, treptocerasFlock } from '../creature/treptoceras.ts';
import { clamFlock, FLEXI_CURL, flexiFlock, lampFlock, snailFlock, starFlock } from '../creature/residents.ts';
import { coil } from '../creature/kit.ts';
import { IsotelusLife } from '../game/isotelus-life.ts';
import { ISOTELUS_STAGES, MEGALOGRAPTUS_STAGES, TREPTOCERAS_STAGES } from '../game/life.ts';
import { Ending } from '../game/ending.ts';
import { STAGES_OF } from '../game/free.ts';
import { EndoceridFree } from '../game/free-endocerid.ts';
import { CAESAR_CREEK, OHIO_STORY } from '../game/ohio-story.ts';
import { Flourish } from '../ui/flourish.ts';
import { FossilScene } from '../ui/fossil.ts';
import { MegalograptusLife } from '../game/megalograptus-life.ts';
import { TreptocerasLife } from '../game/treptoceras-life.ts';
import { standing } from '../ui/studio.ts';
import { buildOhio, stander } from '../world/ohio.ts';
import { OHIO_FLOOR } from '../world/ohio-floor.ts';
import { onShow } from '../world/garden.ts';
import type { Climate } from '../world/water.ts';
import type { Period } from './period.ts';
import * as THREE from 'three/webgpu';

/** A warm sea 20 to 25 m deep, hazy with mud that storms stir up. How green it was is our guess. */
const BRIGHT: Climate = {
  below: [0.018, 0.066, 0.062], level: [0.036, 0.175, 0.182], above: [0.25, 0.72, 0.64], haze: 0.0088, absorb: [1.6, 0.9, 0.94], glow: 0.55, sun: 0xffedc6, sunlight: 3.5, sky: 0x9adfcf, bounce: 0x80714f, skylight: 0.68, fill: 0.55,
  mirror: [[0.07, 0.07, 0.05], [0.12, 0.3, 0.26], [0.9, 1.35, 1.15]], exposure: 1.06, ripple: 0.8, shafts: 0.1, snow: [0.75, 0.85, 0.7], lamp: 0.5,
};
const EDGE = 1500;

/** Ohio, about 446 million years ago: a shallow, bright sea floor covered in shells. */
export const ordovician: Period = {
  id: 'ordovician', place: 'ohio', where: 'A warm, shallow sea over what is now Ohio', sea: 'the Ordovician sea', growing: 'Scattering shells',
  floor: OHIO_FLOOR, climate: BRIGHT, silt: { count: 440, color: 0x8f8d7c }, near: { edge: EDGE, current: 45 }, far: { edge: EDGE, current: 45 }, first: 'isotelus', creatures: OHIO, faraway: FARAWAY, calm: true,
  kinds: { isotelus: { make: IsotelusLife, stages: ISOTELUS_STAGES, name: 'Isotelus', blurb: 'A trilobite that grows from 4 cm to a giant. Follow worm burrows, roll up when danger drops from above, and dig in when a storm comes.', verb: 'walk' },
    treptoceras: { make: TreptocerasLife, stages: TREPTOCERAS_STAGES, name: 'Treptoceras', blurb: 'A relative of squid that hangs head down in a long, straight shell. Drift over your food, drop on it, and jet away from danger.', verb: 'swim' },
    megalograptus: { make: MegalograptusLife, stages: MEGALOGRAPTUS_STAGES, name: 'Megalograptus', blurb: 'A sea scorpion with long, spiny front limbs. Seize what is soft, keep hunger away, and hide from your own kind after each moult.', verb: 'walk' } },
  sandbox: { endocerid: { make: EndoceridFree, stages: STAGES_OF.endocerid, name: 'Endocerid', blurb: 'Two metres of shell, hanging head down. Drift up to smaller nautiloids and close your arms on them.', verb: 'swim' } },
  grow: (terrain, _silt, preset) => buildOhio(terrain, preset.density, preset.texture, EDGE),
  flourish: (renderer, quality, environment) => new Flourish(renderer, quality, environment),
  ending: (sea, scene, water, renderer, quality, texture, canvas) => { const ending: Ending = new Ending(sea, scene, water, quality === 'high' ? 1 : 0.6, () => new FossilScene(renderer, quality, texture, scene.environment, canvas, () => ending.inRock && !ending.aside, CAESAR_CREEK), OHIO_STORY); return ending; },
  models: (texture) => { const flat = { height: () => 0, dig: () => {} }; return {
    cyclocrinites: onShow('cyclocrinites'), tetradium: onShow('tetradium'), stromatocerium: onShow('stromatocerium'), batostoma: stander('batostoma', texture), cyphotrypa: stander('cyphotrypa', texture), grewingkia: stander('grewingkia', texture), glyptocrinus: stander('glyptocrinus', texture),
    isotelus: () => standing(new Walker(isotelus, flat, () => {}, texture)),
    megalograptus: () => { const w = new SeaScorpion(flat, () => {}, texture), m = standing(w); let t = 0; return { ...m, size: 7.6, live: (dt) => { t += dt; w.reach = Math.max(0, Math.sin(t * 0.55)) ** 6; w.pose2(dt); } }; },
    treptoceras: () => { const f = treptocerasFlock(1, 1.4), group = new THREE.Group(); let t = 0; group.add(f.mesh); return { group, size: 7, mid: 7.4, live: (dt) => { t += dt; f.set(0, { x: 0, y: 8.6 + 0.25 * Math.sin(t * 0.8), z: 0 }, 11, 0.4, -Math.PI / 2 + 0.05 * Math.sin(t * 0.6), t * 1.6, 1, 0.5 * Math.max(0, Math.sin(t * 0.5)) ** 4); } }; },
    endocerid: () => { const f = giantFlock(1, 1.4), group = new THREE.Group(); let t = 0; group.add(f.mesh); return { group, size: 7, mid: 7.4, live: (dt) => { t += dt; f.set(0, { x: 0, y: 8.6 + 0.15 * Math.sin(t * 0.5), z: 0 }, 11, 0.4, -Math.PI / 2 + 0.03 * Math.sin(t * 0.4), t * 1.1, 0.8, 0.4 * Math.max(0, Math.sin(t * 0.35)) ** 4); } }; },
    oenonites: () => { const f = jawedWorms(1, 1.6), group = new THREE.Group(); let t = 0; group.add(f.mesh); return { group, size: 5, live: (dt) => { t += dt; f.set(0, { x: 0, y: 0.45, z: 0 }, 11, 0, 0, t * 3.2, 0.9); } }; },
    flexicalymene: () => { const f = flexiFlock(1, 1.7), group = new THREE.Group(); let t = 0; group.add(f.mesh); return { group, size: 5, mid: 1.4, live: (dt) => { t += dt; const act = Math.min(1, Math.max(0, Math.sin(t * 0.5) * 2.4 - 0.9)); f.set(0, { x: 0, y: 0.1 + coil(FLEXI_CURL, act).sink * 9, z: 0 }, 9, 0, 0, t * 5, act > 0.05 ? 0 : 0.8, act); } }; },
    promopalaeaster: () => { const f = starFlock(1, 1.7), c = clamFlock(1, 1.6), group = new THREE.Group(); let t = 0; group.add(f.mesh, c.mesh); return { group, size: 5, mid: 1.2, live: (dt) => { t += dt; const act = Math.min(1, Math.max(0, 0.5 - Math.cos(t * 0.35) * 0.9)); f.set(0, { x: 0, y: act * 2.2, z: 0 }, 9.4, 0.3, 0, 0, 0, act); c.set(0, { x: 0, y: act * 0.4 - 1.2, z: 0 }, act > 0.5 ? 4.2 : 0, 0.9, 0, 0, 0, act * 0.25); } }; },
    cyclonema: () => { const f = snailFlock(1, 1.8), group = new THREE.Group(); let t = 0; group.add(f.mesh); return { group, size: 4, mid: 2.6, live: (dt) => { t += dt; f.set(0, { x: 0, y: 0, z: 0 }, 6, 0, 0, t, 1); } }; },
    rafinesquina: () => { const f = lampFlock(1, 1.8), group = new THREE.Group(); let t = 0; group.add(f.mesh); return { group, size: 4, mid: 1, live: (dt) => { t += dt; const k = t % 7; f.set(0, { x: 0, y: 0.1 + 0.9 * Math.max(0, Math.sin(Math.min(1, Math.max(0, k - 5) * 1.6) * Math.PI)), z: 0 }, 7, 0, 0, 0, 0, k < 5 ? Math.min(0.55, k * 0.4) : Math.max(0, 0.55 - (k - 5) * 8)); } }; },
    ambonychia: () => { const f = ambonychiaFlock(1, 1.8), d = carneyellaFlock(1, 1), group = new THREE.Group(); let t = 0; group.add(f.mesh, d.mesh); return { group, size: 4.6, mid: 2.9, live: (dt) => { t += dt; const a = Math.min(1, Math.max(0, 0.6 - Math.cos(t * 0.5) * 1.2)); f.set(0, { x: 0, y: 0.55, z: 0 }, 5.8, -0.55, 0, 0, 0, a); const w = 5.8 * (0.17 + a * 0.075); d.set(0, { x: Math.cos(-0.55) * w, y: 3.45, z: -Math.sin(-0.55) * w }, 1.35, -0.55, 0, 0, 0, a, 0, -Math.PI / 2); } }; },
    carneyella: () => { const f = carneyellaFlock(1, 2.2), group = new THREE.Group(); let t = 0; group.add(f.mesh); return { group, size: 4, mid: 0.6, live: (dt) => { t += dt; f.set(0, { x: 0, y: 0.05, z: 0 }, 7, 0, 0, 0, 0, Math.min(1, Math.max(0, 0.6 - Math.cos(t * 0.6) * 1.2))); } }; },
    graptolites: () => { const f = graptoliteFlock(3, 1.6), group = new THREE.Group(); let t = 0; group.add(f.mesh); return { group, size: 4.6, mid: 4.4, live: (dt) => { t += dt; [[0, 4.6, 0, 7], [-2.6, 5.6, -2, 5.6], [2.7, 3.6, -1.6, 5]].forEach(([x, y, z, L], i) => f.set(i, { x, y: y + 0.25 * Math.sin(t * 0.6 + i * 2), z }, L, i * 0.8 + t * 0.12, -1.45 + 0.1 * Math.sin(t * 0.5 + i), t * 3 + i, 1)); } }; },
    amorphognathus: () => { const f = amorphognathusFlock(1, 1.8), group = new THREE.Group(); let t = 0; group.add(f.mesh); return { group, size: 4.4, mid: 2.6, live: (dt) => { t += dt; f.set(0, { x: 0, y: 2.6 + 0.12 * Math.sin(t * 0.8), z: 0 }, 8.4, 0, 0.03 * Math.sin(t * 0.6), t * 5.5, 0.85); } }; },
    isotelusrex: () => standing(new Walker(isotelus, flat, () => {}, texture)),
    ...Object.fromEntries((['farPentecopterus', 'farAegirocassis', 'astraspis', 'sacabambaspis', 'promissum'] as const).map((id) => [id, () => { const f = farawayFlock(id, 1.5), group = new THREE.Group(), high = id === 'farPentecopterus' ? 1.5 : 3.2, long = 12; let t = 0; group.add(f.mesh); return { group, size: id === 'farPentecopterus' ? 6.6 : 5.4, mid: high, live: (dt: number) => { t += dt; f.set(0, { x: 0, y: high + (high > 2 ? 0.15 * Math.sin(t * 0.8) : 0), z: 0 }, long, 0, 0, t * 2.6, 0.9); } }; }])),
  }; },
};
