import type * as THREE from 'three/webgpu';
import type { Preset, Quality } from '../core/view.ts';
import type { Flock } from '../creature/kit.ts';
import type { Creature } from '../data/creatures.ts';
import type { FarCard } from '../data/faraway.ts';
import type { Hunt } from '../data/greenland-bones.ts';
import type { Chapter, Company, Sea, Seen } from '../game/chapter.ts';
import type { Ending } from '../game/ending.ts';
import type { Stage } from '../game/life.ts';
import type { Flourish } from '../ui/flourish.ts';
import type { Model } from '../ui/studio.ts';
import type { Local } from '../world/community.ts';
import type { Obstacle } from '../world/flora.ts';
import type { Solids } from '../world/solid.ts';
import type { Floor, Terrain } from '../world/terrain.ts';
import type { Climate, Silt, Water } from '../world/water.ts';

/** An animal that can be played, and what the title says about it. */
export interface Kind { make: new (sea: any, saved: any) => Chapter<any>; stages: Stage[]; name: string; blurb: string; verb: 'walk' | 'swim' | 'move' | 'climb' }
/** `edge` in cm, `current` in cm/s; the current has to be faster than the animal. */
export interface Edge { edge: number; current: number }
/** The end of a life, from the last moments in the sea to the fossil. */
export type Finale = Pick<Ending, 'running' | 'inRock' | 'inDark' | 'danger' | 'begin' | 'show' | 'update' | 'render' | 'close' | 'onOver' | 'onBack' | 'onFound'> & Partial<Pick<Ending, 'knows' | 'onCard' | 'aside' | 'staying'>>;
/** Everything that stands or lives on the sea floor. */
export interface Growth { group: THREE.Object3D; obstacles: Obstacle[]; solids: Solids; company: Company; /** What grows here and has a page in the database. */ garden?: { near(p: { x: number; z: number }, r: number): Iterable<Local> }; update(eye: THREE.Vector3, player: Seen, camera?: THREE.PerspectiveCamera): void;
  /** A storm overhead: how muddy and dark the water is and how loud, each 0 to 1, and the current in cm/s. */
  weather?(): { murk: number; dark: number; roar: number; x: number; z: number; /** How brown the light is, 0 to 1, and how fast mud rains down, in cm/s. */ warm?: number; fall?: number; /** How far cloud or night has put out the dancing light, and how much of the light that is left comes from the moon. */ overcast?: number; moon?: number; /** The way to the sun, where it moves across the sky. */ sun?: [number, number, number]; /** How much of the usual haze is left, for a look from high up. */ clear?: number } }

/**
 * One level: a place at a time, with its own ground, water, life and database. Each is its own file, loaded only when it is
 * chosen, so adding a period costs the others nothing.
 */
export interface Period {
  id: PeriodId;
  /** Where on the ancient Earth it lies, for the way down from space. */
  place: 'burgess' | 'nilpena' | 'ohio' | 'orsten' | 'chengjiang' | 'fezouata' | 'iowa' | 'qujing' | 'bertie' | 'herefordshire' | 'dudley' | 'greenland' | 'rhynie' | 'gogo' | 'beargulch' | 'joggins' | 'garnett' | 'commentry' | 'texas' | 'madagascar' | 'karoo' | 'cairo' | 'southchina' | 'zapla' | 'cleveland' | 'ischigualasto';
  /** A first piece of a level, to try out: it has no place on the globe yet and opens only by its address. */ rough?: boolean;
  /** It starts with the lamp off, as its dark is part of the game. */ unlit?: boolean;
  where: string; sea: string; growing: string;
  floor: Floor; climate: Climate; silt: { count: number; color: number; /** Its colour in the dim half, if there is one. */ dim?: number };
  /** How far from the middle a small animal and a large one can go, and how fast the current at the edge carries them back. */
  near: Edge; far: Edge;
  /** How a length is written, where centimetres are too big. */
  size?(length: number): string;
  /** For animals so small that the way down goes on, past a fingertip and a grain of sand: the animal to show there. */
  tiny?(id: string, stage: number): Flock;
  /** What is said at its edge, where that is not a current in the sea. */ brink?: string;
  kinds: Record<string, Kind>;
  /** Animals without a life of their own to live here, that can be played freely once they are fully understood. */ sandbox?: Record<string, Kind>;
  first: string; creatures: Creature[]; /** Animals that open one by one here: whoever has finished a life looks for the bones of the next. */ hunts?: Hunt[];
  /** Animals that lived elsewhere in the same period, for cards of their own. */
  faraway?: FarCard[];
  /** Whether anything here hunts the player, so that a calm sea makes a difference. */
  calm: boolean; /** What the switch for that is called on dry land. */ calmName?: string;
  grow(terrain: Terrain, silt: Silt, preset: Preset, quality: Quality): Growth;
  models(texture: number): Record<string, () => Model>;
  /** A sea floor filling with life, for the way here from an earlier period. */
  flourish?(renderer: THREE.WebGPURenderer, quality: Quality, environment: () => THREE.Texture | null): Flourish;
  ending?(sea: Sea<any>, scene: THREE.Scene, water: Water, renderer: THREE.WebGPURenderer, quality: Quality, texture: number, canvas: HTMLElement): Finale;
}

export type PeriodId = 'commentry' | 'zapla' | 'nilpena' | 'cairo' | 'garnett' | 'cambrian' | 'chengjiang' | 'orsten' | 'fezouata' | 'iowa' | 'ordovician' | 'qujing' | 'bertie' | 'herefordshire' | 'dudley' | 'greenland' | 'rhynie' | 'gogo' | 'beargulch' | 'joggins' | 'texas' | 'madagascar' | 'karoo' | 'southchina' | 'cleveland' | 'ischigualasto';
/** Every level, oldest first, with what the title needs before any of it is loaded. */
export const PERIODS: Record<PeriodId, { name: string; ago: string; load(): Promise<Period> }> = {
  nilpena: { name: 'Ediacaran', ago: '555 million years ago', load: async () => (await import('./nilpena.ts')).nilpena },
  // Three places share the Cambrian, and each carries its period's name.
  chengjiang: { name: 'Cambrian', ago: '518 million years ago', load: async () => (await import('./chengjiang.ts')).chengjiang },
  cambrian: { name: 'Cambrian', ago: '505 million years ago', load: async () => (await import('./cambrian.ts')).cambrian },
  orsten: { name: 'Cambrian', ago: '498 million years ago', load: async () => (await import('./orsten.ts')).orsten },
  fezouata: { name: 'Ordovician', ago: '478 million years ago', load: async () => (await import('./fezouata.ts')).fezouata },
  zapla: { name: 'Ordovician', ago: '472 million years ago', load: async () => (await import('./zapla.ts')).zapla },
  iowa: { name: 'Ordovician', ago: '464 million years ago', load: async () => (await import('./iowa.ts')).iowa },
  ordovician: { name: 'Ordovician', ago: '446 million years ago', load: async () => (await import('./ordovician.ts')).ordovician },
  herefordshire: { name: 'Silurian', ago: '430 million years ago', load: async () => (await import('./herefordshire.ts')).herefordshire },
  dudley: { name: 'Silurian', ago: '428 million years ago', load: async () => (await import('./dudley.ts')).dudley },
  qujing: { name: 'Silurian', ago: '423 million years ago', load: async () => (await import('./qujing.ts')).qujing },
  bertie: { name: 'Silurian', ago: '420 million years ago', load: async () => (await import('./bertie.ts')).bertie },
  cairo: { name: 'Devonian', ago: '385 million years ago', load: async () => (await import('./cairo.ts')).cairo },
  cleveland: { name: 'Devonian', ago: '361 million years ago', load: async () => (await import('./cleveland.ts')).cleveland },
  greenland: { name: 'Devonian', ago: '360 million years ago', load: async () => (await import('./greenland.ts')).greenland },
  rhynie: { name: 'Devonian', ago: '407 million years ago', load: async () => (await import('./rhynie.ts')).rhynieLevel },
  gogo: { name: 'Devonian', ago: '380 million years ago', load: async () => (await import('./gogo.ts')).gogo },
  beargulch: { name: 'Carboniferous', ago: '326 million years ago', load: async () => (await import('./beargulch.ts')).bearGulch },
  joggins: { name: 'Carboniferous', ago: '318 million years ago', load: async () => (await import('./joggins.ts')).joggins },
  garnett: { name: 'Carboniferous', ago: '304 million years ago', load: async () => (await import('./garnett.ts')).garnett },
  commentry: { name: 'Carboniferous', ago: '300 million years ago', load: async () => (await import('./commentry.ts')).commentry },
  texas: { name: 'Permian', ago: '280 million years ago', load: async () => (await import('./texas.ts')).texas },
  madagascar: { name: 'Permian', ago: '256 million years ago', load: async () => (await import('./madagascar.ts')).madagascar },
  southchina: { name: 'Permian', ago: '252 million years ago', load: async () => (await import('./south-china.ts')).southChina },
  ischigualasto: { name: 'Triassic', ago: '230 million years ago', load: async () => (await import('./ischigualasto.ts')).ischigualasto },
  karoo: { name: 'Permian', ago: '252 million years ago', load: async () => (await import('./karoo.ts')).karooLevel },
};
