import * as THREE from 'three/webgpu';
import { attribute, mix, uniform, varying, vec3, vec4 } from 'three/tsl';
import type { River } from '../data/greenland-burial.ts';
import type { Pool } from '../data/texas-burial.ts';
import { COAT, FISH } from '../periods/greenland-models.ts';
import { BEAST_COAT, SHARK_COAT } from '../periods/texas-models.ts';
import { Beast, BeastHide } from './redbed-beasts.ts';
import { Herd, type Coat, type Hide, type Paint } from './flesh.ts';
import { Fish, FishHide } from './greenland-fish.ts';
import { Limbed, LimbedHide } from './greenland-limbed.ts';
import type { P3 } from './kit.ts';
import { dotted, scatter, stays } from './known.ts';
import type { Turning } from './known-body.ts';
import { mainBone } from './pieces.ts';

/**
 * What of each animal no fossil shows, by the bone a place hangs on and where it is on the body. Ichthyostega: its hands, as none has been found.
 * Acanthostega: the skin between its fingers and toes. Eusthenodon: all behind the skull, borrowed from relatives; of its fins only a few bones are known.
 * Dimetrodon: how far up its spines the skin of the sail reached. Diplocaulus: its fins and the flaps of skin. Orthacanthus: all behind the skull but the spine, borrowed from relatives.
 */
export const MADE: Record<River | Pool, (bone: string, p: P3, thin: NonNullable<Paint['thin']>) => boolean> = { ichthyostega: (b) => /^arm.2$/.test(b), acanthostega: (b, _p, thin) => /^(arm|leg).2$/.test(b) && thin > 0.4, eusthenodon: (_b, p) => p[2] < 0.232, dimetrodon: (_b, p, thin) => thin > 0.25 && p[1] > 0.19,
  diplocaulus: (_b, p, thin) => thin > 0.25 && p[2] < 0.36, orthacanthus: (_b, p) => p[2] < 0.3 && !(p[1] > 0.05 && Math.abs(p[0]) < 0.006 && p[2] > 0.2) };
/** Which corners of a skin are made up. */
export const madeUp = (id: River | Pool, h: Hide): Float32Array => { const { data, wide } = h.raw; return new Float32Array(h.points).map((_, i) => (MADE[id](h.bones[mainBone(h, i)].name, [data[i * wide], data[i * wide + 1], data[i * wide + 2]], data[i * wide + 9]) ? 1 : 0)); };

/** An animal of the river plain on the last screen: its colours drain away, and what is made up thins out to a dotted line. */
export class KnownFlesh implements Turning {
  readonly group = new THREE.Group(); protected bare = uniform(0); protected herd: Herd; private dots!: THREE.InstancedMesh; private at: number[] = []; protected art: Limbed | Fish | Beast; private was = 0; /** Whether the dotted line is drawn. */ traced = true;
  /** With `kit`, an animal that is made elsewhere. */
  constructor(id: string, high: boolean, kit?: { art: Beast; coat: Coat; made: Float32Array; step: number; dot: number }) {
    if (kit) { this.art = kit.art; this.herd = new Herd(kit.art.hide, 1, kit.coat); this.herd.room = 0; this.show(kit.made, kit.step, kit.dot); return; } const d = high ? 1.2 : 0.7; if (id === 'eusthenodon' || id === 'orthacanthus') { const h = new FishHide(id, d); this.art = new Fish(h, id); this.herd = new Herd(h, 1, id === 'orthacanthus' ? SHARK_COAT : FISH[id]); } else if (id === 'dimetrodon' || id === 'diplocaulus') { const h = new BeastHide(id, d); this.art = new Beast(h); this.herd = new Herd(h, 1, BEAST_COAT[id]); } else { const h = new LimbedHide(id as 'ichthyostega' | 'acanthostega', id === 'acanthostega' ? 'half' : 'grown', d); this.art = new Limbed(h, id as 'ichthyostega' | 'acanthostega'); this.herd = new Herd(h, 1, COAT[id as 'ichthyostega' | 'acanthostega']); } this.herd.room = 0;
    const fish = id === 'eusthenodon' || id === 'orthacanthus'; this.show(madeUp(id as River | Pool, this.art.hide), fish ? 0.017 : 0.0085, fish ? 0.0026 : 0.0018);
  }
  /** Gives its skin the means to drain and to thin out. */
  private show(made: Float32Array, step: number, dot: number): void {
    const h: Hide = this.art.hide, { data, wide } = h.raw, m = this.herd.mesh.material as THREE.MeshPhysicalNodeMaterial, col = m.colorNode as any, light = col.xyz.dot(vec3(0.3, 0.5, 0.2)), bare = this.bare as any; this.herd.mesh.geometry.setAttribute('aMade', new THREE.BufferAttribute(made, 1));
    m.colorNode = (vec4 as any)(mix(col.xyz, (vec3 as any)(0.62, 0.56, 0.45).mul(light.mul(1.8).add(0.2)), bare), 1); m.emissiveNode = (m.emissiveNode as any).mul(bare.mul(0.75).oneMinus()); (m as any).maskNode = (varying(attribute('aMade', 'float') as any) as any).lessThan(0.5).or(stays(bare));
    const name = (v: THREE.Vector3) => `${v.x},${v.y},${v.z}`, from = new Map<string, number>(), all: THREE.Vector3[] = []; made.forEach((x, i) => { if (!x) return; const v = new THREE.Vector3(data[i * wide], data[i * wide + 1], data[i * wide + 2]); from.set(name(v), i); all.push(v); });
    const kept = [...scatter(all, step)]; this.at = kept.map((v) => from.get(name(v))!); this.dots = dotted(kept, this.bare, dot); this.group.add(this.herd.mesh, this.dots);
  }
  /** How an animal with legs is held: here at a slow walk. */ protected gait: { speed: number; land: number; down?: number; soar?: number } = { speed: 0.22, land: 1 };
  /** `bare`: 0 for the whole animal as it was played, 1 for what fossils show. */
  set(at: { x: number; y: number; z: number }, size: number, yaw: number, bare: number): void {
    const a = this.art, now = performance.now() / 1000, dt = Math.min(0.05, Math.max(0.004, now - this.was)), s = a.stance; this.was = now; s.length = size; Object.assign(a, { x: at.x, y: at.y, z: at.z, yaw });
    if (a instanceof Fish) a.update(dt, { speed: 0.3 }); else if (a instanceof Beast) a.update(dt, { ...this.gait, at: { ...at, yaw } }, () => at.y + a.hide.plan.low * size); else a.update(dt, { speed: 0.3, land: 0 }, () => -1e6); s.place.set(at.x, at.y, at.z); this.herd.show(0, s, 0); this.bare.value = bare; this.dots.visible = this.traced && bare > 0.02;
    if (this.dots.visible) { const m = new THREE.Matrix4(), q: P3 = [0, 0, 0]; this.at.forEach((i, k) => { s.corner(i, q); this.dots.setMatrixAt(k, m.makeScale(size, size, size).setPosition(q[0], q[1], q[2])); }); this.dots.instanceMatrix.needsUpdate = true; }
  }
}
