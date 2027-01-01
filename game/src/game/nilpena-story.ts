import * as THREE from 'three/webgpu';
import { attribute, mix, uniform, varying, vec3, vec4 } from 'three/tsl';
import { rng, smooth } from '../core/noise.ts';
import { Flock, Kit } from '../creature/kit.ts';
import { dotted, Known, stays } from '../creature/known.ts';
import type { Turning } from '../creature/known-body.ts';
import { costata, ikaria, obamus, Quilts, spriggina, tenuis, tribrachidium } from '../creature/nilpena.ts';
import { Rakes, stance } from '../creature/nilpena-rakers.ts';
import { type Mats, NILPENA_NOTES, NILPENA_PLACE, NILPENA_PROOF, NILPENA_REMAINS, NILPENA_TRUTH, nilpenaDate, nilpenaEpoch } from '../data/nilpena-burial.ts';
import type { Rock } from '../ui/fossil.ts';
import type { Story } from './ending.ts';
import type { Life } from './life.ts';

const many = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`, died = (life: Life) => `died ${many(life.deaths, 'time')} on the way here`;
const own = (who: Mats, told: (life: Life) => string): Partial<Story> => ({ epoch: nilpenaEpoch(who), dateText: nilpenaDate(who), notes: NILPENA_NOTES[who], source: NILPENA_PROOF[who], truth: NILPENA_TRUTH[who], told: (_, life) => told(life) });
/** The words of the endings at Nilpena. */
export const NILPENA_STORY: Story = {
  heading: 0, first: 'Years later another storm gathers. It is larger than any you have known.', firsts: { ikaria: 'Weeks later another storm gathers, far above you.' }, flow: 'Sand comes down from above, and there is no end to it.', under: 'This time nobody gets out.', storm: true, mud: [[0.36, 0.24, 0.12], [0.74, 0.55, 0.33]], remains: NILPENA_REMAINS, fine: 'Most animals left no fossil at all. This one is made from the animal you played, so its place in the rock is our invention.',
  epoch: nilpenaEpoch('dickinsonia'), dateText: nilpenaDate('dickinsonia'), notes: NILPENA_NOTES.dickinsonia, place: NILPENA_PLACE, source: NILPENA_PROOF.dickinsonia, truth: NILPENA_TRUTH.dickinsonia, told: (_, life) => `You ${died(life)}.`,
  each: {
    dickinsonia: own('dickinsonia', (life) => `You left ${many(life.eaten, 'print')} in the mat and ${died(life)}.`), kimberella: own('kimberella', (life) => `You raked ${many(life.eaten, 'time')} and ${died(life)}.`),
    ikaria: { ...own('ikaria', (life) => `You crawled through your sheet of sand and ${died(life)}.`), measure: (cm) => `${(cm * 10).toFixed(1)} millimeters long` },
  },
};

const SANDY = () => new THREE.MeshStandardNodeMaterial({ color: 0xa08a66, roughness: 0.9, side: THREE.DoubleSide });
/** One animal as the sand cast it. */
function lay(scene: THREE.Scene, make: (k: Kit) => Kit, x: number, z: number, size: number, yaw: number, flat = 1, y = 0): void { const d = (make(new Kit(1.8)) as any).data, k = make(new Kit(1.8)), g = new THREE.BufferGeometry(); void d; g.setAttribute('position', new THREE.Float32BufferAttribute((k as any).data.position, 3)); g.setIndex((k as any).index); g.computeVertexNormals(); const m = new THREE.Mesh(g, SANDY()); m.position.set(x, y, z); m.rotation.y = yaw; m.scale.set(size, size * flat, size); scene.add(m); }
/** A fan of scratches, two by two, as they stand out from the underside of the bed. */
function fan(scene: THREE.Scene, x: number, z: number, yaw: number, long: number, wide: number, seed: number): void {
  const r = rng(seed), at: number[] = [], index: number[] = [], n = 15; for (let i = 0; i < n; i++) for (const s of [-1, 1]) { const a = yaw + ((i + 0.5) / n - 0.5) * 2 * wide + s * 0.022 + (r() - 0.5) * 0.02, from = long * (0.26 + r() * 0.16), to = long * (0.86 + r() * 0.14), w = long * 0.0105, base = at.length / 3, M = 14; for (let k = 0; k <= M; k++) { const t = k / M, d = from + (to - from) * t, b = a + 0.05 * (1 - t) * s, e = Math.sin(Math.PI * Math.min(1, t * 1.15 + 0.02)) ** 0.5 || 0, X = x + Math.sin(b) * d, Z = z + Math.cos(b) * d, ox = Math.cos(b) * w * e, oz = -Math.sin(b) * w * e; at.push(X - ox, 0, Z - oz, X, 0.16 * e, Z, X + ox, 0, Z + oz); if (k < M) { const q = base + k * 3; index.push(q, q + 1, q + 3, q + 1, q + 4, q + 3, q + 1, q + 2, q + 4, q + 2, q + 5, q + 4); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setIndex(index); g.computeVertexNormals(); scene.add(new THREE.Mesh(g, SANDY()));
}
/** The winding trail of Ikaria: a furrow between two low banks, crossed by fine ridges. */
function trail(k: Kit): Kit { const way = (t: number): [number, number] => [0.95 + 2.3 * Math.sin(t * 4.3) * (1 - 0.25 * t) - 2.4 * t, 0.62 + 6.6 * t + 0.5 * Math.sin(t * 9) * t]; return k.surface(420, 14, (t, v) => { const [x, z] = way(t), [p, q] = way(Math.min(1.01, t + 0.004)), l = Math.hypot(p - x, q - z) || 1, nx = (q - z) / l, nz = -(p - x) / l, s = v * 2 - 1, w = 0.72, h = 0.3 * Math.exp(-(((Math.abs(s) - 0.68) / 0.17) ** 2)) + 0.07 * (1 + Math.sin(t * 330 - s * s * 2.2)) * smooth(0.6, 0.3, Math.abs(s)) + 0.02; return [x + nx * s * w, h * smooth(1, 0.94, Math.abs(s)) , z + nz * s * w]; }, { color: [0.5, 0.4, 0.3] }); }

/** What is known of one of them: it turns in the light while its colours drain away, and what no fossil shows thins out. */
class Cast implements Turning {
  readonly group = new THREE.Group(); private bare = uniform(0); private quilt: Quilts | null = null; private rakes: Rakes | null = null; private dots: THREE.InstancedMesh | null = null; private t = 0; private q = stance();
  constructor(id: Mats, high: boolean, texture: number) {
    const drain = (m: THREE.MeshPhysicalNodeMaterial) => { const c = (m.colorNode as any).xyz.max(0.002); m.colorNode = (vec4 as any)(mix(c, (vec3 as any)(0.62, 0.5, 0.36).mul(c.dot(vec3(0.4, 0.45, 0.15)).pow(0.6).mul(1.5).add(0.1)), this.bare as any), 1); };
    if (id === 'dickinsonia') { const q = this.quilt = new Quilts(1, high ? 120 : 80, high ? 36 : 24, texture); drain(q.mesh.material as THREE.MeshPhysicalNodeMaterial); (q.mesh.material as THREE.Material).side = THREE.DoubleSide; this.group.add(q.mesh); }
    else { const r = this.rakes = new Rakes(1, !high, texture), m = r.mesh(0).material as THREE.MeshPhysicalNodeMaterial; drain(m); (m as any).maskNode = (varying(attribute('made', 'float') as any) as any).lessThan(0.5).or(stays(this.bare)); this.group.add(r.root); }
  }
  set(at: { x: number; y: number; z: number }, size: number, yaw: number, bare: number): void {
    this.bare.value = Math.max(0, bare); this.t += 1 / 60; if (this.quilt) { this.quilt.mesh.scale.setScalar(size / 80); this.quilt.mesh.position.set(at.x, at.y, at.z); } this.quilt?.show(0, { x: 0, z: 0, yaw, length: 80, bend: 0.12 * Math.sin(this.t * 0.7), phase: this.t * 1.5, effort: 0.3, press: 0, flat: 0, stretch: 0, air: 0, y: 0, roll: 0, nose: 0, hue: 0.12, pale: 0, torn: 0 }, () => 0); this.quilt?.send();
    const r = this.rakes; if (!r) return; Object.assign(this.q, { x: at.x, y: at.y, z: at.z, yaw, length: size, phase: this.t * 2, effort: 0.3, bend: 0, head: 0, reach: 0.25, cape: 0, hump: 0, tip: 0, pale: 0 }); r.show(0, this.q);
    if (!this.dots) { const g = r.mesh(0).geometry, p = g.attributes.position, made = g.attributes.made, list: THREE.Vector3[] = []; for (let i = 0; i < p.count; i++) if (made.getX(i) > 0.5) { const v = new THREE.Vector3().fromBufferAttribute(p, i); if (list.every((o) => o.distanceTo(v) > 0.008)) list.push(v); } this.dots = dotted(list, this.bare, 0.0026); this.group.add(this.dots); }
    this.dots.position.set(at.x, at.y, at.z); this.dots.rotation.y = yaw; this.dots.scale.setScalar(size); this.dots.visible = bare > 0.02;
  }
}

/** Red-brown sandstone from the Flinders Ranges, turned over, in dry, stony hills. */
export const NILPENA_STONE: Rock = {
  drawn: { dickinsonia: 8.6, kimberella: 5.4, ikaria: 2.5 }, sideways: new Set(), soft: new Set(), relief: { dickinsonia: 0.5, kimberella: 0.55, ikaria: 0.55 }, face: [[0.27, 0.125, 0.07], [0.5, 0.27, 0.155]], edge: [[0.17, 0.075, 0.045], [0.52, 0.29, 0.17]], stain: [0.33, 0.17, 0.1], film: [[0.17, 0.08, 0.048], [0.6, 0.35, 0.21]], shine: 0.01, floor: [[0.25, 0.1, 0.055], [0.52, 0.27, 0.15]], hills: true, dry: true, rise: 0.5, turns: true, halo: 0.06, lean: { dickinsonia: 0.85, kimberella: 0.45, ikaria: 0.35 }, span: { dickinsonia: 8.4, kimberella: 7.4, ikaria: 7 },
  press(scene, { id, length }, size) {
    if (id === 'dickinsonia') { lay(scene, tenuis, 0.6, 0.4, size, 0.5, 0.9); const o = size * 1.03; lay(scene, tenuis, 0.6 - Math.sin(0.5) * o * 0.13 - Math.cos(0.5) * size * 0.42, 0.4 + Math.sin(0.5) * size * 0.42, size, 0.55, 0.3, -0.05); lay(scene, tenuis, 0.6 - Math.sin(0.5) * o, 0.4 - Math.cos(0.5) * o, size, 0.42, 0.3, -0.05); const k = size / length; lay(scene, tribrachidium, 4.9, 4.2, 4.4 * k, 1, 0.7); lay(scene, costata, 5, -1.6, 11 * k, 2.3, 0.9); lay(scene, obamus, 5.6, 1.6, 2 * k, 1, 0.8); lay(scene, spriggina, -5.1, 5.2, 4.8 * k * 1.3, 4.1, 0.9); return; }
    if (id === 'kimberella') { const r = new Rakes(1, false, 512), q = stance(), yaw = 2.6; Object.assign(q, { x: -0.7, y: 0, z: 1.3, yaw, length: size, phase: 1, effort: 0.1, bend: 0.1, head: 0.25, reach: 0.3, cape: 0, hump: 0, tip: 0 }); r.show(0, q); scene.add(r.root); fan(scene, -0.6, 1, yaw - 0.1, size * 1.18, 0.62, 3); fan(scene, 3.2, 4.6, yaw - 0.5, size * 1.1, 0.5, 5); fan(scene, -5, 1.4, yaw + 0.35, size * 1.05, 0.5, 8); const k = size / length; lay(scene, costata, 4.6, 4.8, 7 * k, 0.7, 0.9); lay(scene, tribrachidium, -5.3, 4.9, 3.2 * k, 2, 0.7); return; }
    const w = new Flock(1, ikaria(new Kit(2)), { wave: 9 }); w.room = 0; w.exact.add(0); w.set(0, { x: 0, y: -0.1, z: 0 }, size, -2.32, 0, 0, 0.4, 0, 0.25); scene.add(w.mesh); lay(scene, trail, 0, 0, 1, 0, 1); lay(scene, tenuis, 11.4, -4, 40, 0.14, 0.4, -0.15);
  },
  known: (id, high, texture) => (id === 'ikaria' ? new Known(new Flock(1, ikaria(new Kit(high ? 2.4 : 1.6)), { grain: 0.4, roughness: 0.3, wave: 9 }), {}) : new Cast(id as Mats, high, texture)),
};
