import * as THREE from 'three/webgpu';
import { attribute, cameraViewMatrix, float, mix, smoothstep, texture, varying, vec3, vec4 } from 'three/tsl';
import type { V3 } from '../world/footing.ts';
import { Shape, Troupe, type Look, type Pose } from './rig.ts';
import { palaeocharinusPlan, Palaeocharinus } from './rhynie-tarbid.ts';
import { Crussolum, crussolumPlan } from './rhynie-centipede.ts';
import { Rhyniella, rhyniellaPlan } from './rhynie-springtail.ts';
import { Heterocrania, heterocraniaPlan } from './rhynie-euthy.ts';
import { Protacarus, protacarusPlan } from './rhynie-mite.ts';
import { Eophalangium, eophalangiumPlan } from './rhynie-harvestman.ts';
import { Giant, giantPlan } from './rhynie-giant.ts';
import { Crawler, dice, type Plan } from './rhynie-walk.ts';

/**
 * The animals of the Rhynie chert, Scotland, 407 million years ago: the trigonotarbid that is played, the centipede that hunts it, a springtail to catch, a
 * euthycarcinoid of the pools, a mite that lives in crowds, a harvestman whose young climb the stems, and a large trigonotarbid without a name. What fossils show and what we chose is said beside each. All of them can stand on any surface: see rhynie-walk.ts.
 */
export type RhynieId = 'palaeocharinus' | 'crussolum' | 'rhyniella' | 'heterocrania' | 'protacarus' | 'eophalangium' | 'giant';
export interface RhynieAnimal { readonly pose: Pose; length: number; /** 1 for the youngest, 0 when grown. */ youth: number; x: number; y: number; z: number; ahead: V3; up: V3; feed: number; reach: number; crouch: number; tuck: number; jump: number; grip: number; groom: number; swim: number; search: number; tumble: number; readonly speed: number; readonly ride: number; readonly planted: boolean[]; /** Its limbs and the bones of its body, for the checks. */ readonly plan: Plan; place(p: V3, ahead?: V3, up?: V3): void; /** Moves a foot out of the way of something between it and its hip. */ comb: ((foot: V3, hip: V3) => V3) | null; update(dt: number, foot?: (p: V3, hip?: V3) => V3): void }
export interface RhynieKind { troupe: Troupe; animal(): RhynieAnimal }

interface Entry { plan: Plan; look: Look & { /** How strongly the small scales of the skin show, and how many there are along one tile of the grain. */ scale: number; tiles: number }; make(shape: Shape): Crawler }
const KINDS: Record<RhynieId, Entry> = {
  palaeocharinus: { plan: palaeocharinusPlan, look: { grain: 0.4, roughness: 0.46, scale: 0.4, tiles: 5 }, make: (s: Shape) => new Palaeocharinus('palaeocharinus', s, palaeocharinusPlan) },
  crussolum: { plan: crussolumPlan, look: { grain: 0.35, roughness: 0.44, scale: 0.22, tiles: 6 }, make: (s: Shape) => new Crussolum('crussolum', s, crussolumPlan) },
  rhyniella: { plan: rhyniellaPlan, look: { grain: 0.3, roughness: 0.3, scale: 0.26, tiles: 9 }, make: (s: Shape) => new Rhyniella('rhyniella', s, rhyniellaPlan) },
  heterocrania: { plan: heterocraniaPlan, look: { grain: 0.4, roughness: 0.36, scale: 0.25, tiles: 6 }, make: (s: Shape) => new Heterocrania('heterocrania', s, heterocraniaPlan) },
  protacarus: { plan: protacarusPlan, look: { grain: 0.2, roughness: 0.26, scale: 0.08, tiles: 6 }, make: (s: Shape) => new Protacarus('protacarus', s, protacarusPlan) },
  eophalangium: { plan: eophalangiumPlan, look: { grain: 0.4, roughness: 0.48, scale: 0.3, tiles: 4 }, make: (s: Shape) => new Eophalangium('eophalangium', s, eophalangiumPlan) },
  giant: { plan: giantPlan, look: { grain: 0.6, roughness: 0.42, scale: 0.55, tiles: 3.4 }, make: (s: Shape) => new Giant('giant', s, giantPlan) },
};
export const rhynieIds = Object.keys(KINDS) as RhynieId[];

/** A tile of many-sided scales: the slope of each in red and green, and how near the seam between them a point is in blue. */
let scales: THREE.DataTexture | null = null;
function scaleTexture(): THREE.DataTexture {
  if (scales) return scales; const N = 256, C = 11, data = new Uint8Array(N * N * 4), at = (i: number, j: number) => { const a = ((i % C) + C) % C, b = ((j % C) + C) % C; return [i + 0.5 + (b % 2) * 0.5 + (dice(a * 13 + b * 7) - 0.5) * 0.5, j + 0.5 + (dice(a * 5 + b * 29) - 0.5) * 0.45]; };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = (x / N) * C, v = (y / N) * C; let one = 9, two = 9, dx = 0, dy = 0; for (let i = Math.floor(u) - 2; i <= Math.floor(u) + 1; i++) for (let j = Math.floor(v) - 1; j <= Math.floor(v) + 1; j++) { const p = at(i, j), d = Math.hypot(u - p[0], v - p[1]); if (d < one) { two = one; one = d; dx = u - p[0]; dy = v - p[1]; } else if (d < two) two = d; }
    const seam = Math.max(0, 1 - (two - one) / 0.22), o = (y * N + x) * 4; data.set([128 + 127 * Math.max(-1, Math.min(1, dx * 1.1 * (0.35 + seam))), 128 + 127 * Math.max(-1, Math.min(1, dy * 1.1 * (0.35 + seam))), 255 * seam, 255], o);
  }
  const t = new THREE.DataTexture(data, N, N, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return (scales = t);
}
/** rig.ts paints animals for life under water, where skin hardly shines. In air it bends light more, and here it is also covered in fine scales. */
function inAir(troupe: Troupe, look: Entry['look']): Troupe {
  const m = troupe.mesh.material as any, paint = varying(attribute('aColor', 'vec4') as any) as any, dark = smoothstep(0.075, 0.035, paint.xyz.dot(vec3(0.33))) as any, s = texture(scaleTexture(), (varying(attribute('aSkin', 'vec2') as any) as any).mul(look.tiles)) as any, k = dark.oneMinus().mul(look.scale);
  const tilt = s.xy.sub(0.5).mul(k); m.normalNode = m.normalNode.add((cameraViewMatrix as any).mul((vec4 as any)(tilt.x, 0, tilt.y, 0)).xyz).normalize();
  m.colorNode = (vec4 as any)(m.colorNode.xyz.mul(s.z.mul(k).mul(0.6).oneMinus()), 1); m.roughnessNode = m.roughnessNode.add(s.z.mul(k).mul(0.25)); m.iorNode = mix(float(1.42), float(1.6), dark); return troupe;
}

const shapes = new Map<string, Shape>(), shapeOf = (id: RhynieId, detail: number): Shape => { const key = `${id} ${detail}`; let s = shapes.get(key); if (!s) shapes.set(key, (s = new Shape(KINDS[id].plan.build, detail))); return s; };
/** One animal to steer or measure, without drawing it. */
export const rhynieAnimal = (id: RhynieId, detail = 1): RhynieAnimal => KINDS[id].make(shapeOf(id, detail));
/** Any number of one kind, in one draw call. */
export const rhynie = (id: RhynieId, count: number, detail = 1): RhynieKind => ({ troupe: inAir(new Troupe(shapeOf(id, detail), count, KINDS[id].look), KINDS[id].look), animal: () => rhynieAnimal(id, detail) });
