import * as THREE from 'three/webgpu';
import { mix, uniform, vec3, vec4 } from 'three/tsl';
import { BURIALS, dateText, epoch, PLACE, PLACE_SOURCE, REST, TOLD, YEARS } from '../data/dudley-burial.ts';
import type { Turning } from '../creature/known-body.ts';
import { dudleyFlock } from '../creature/dudley.ts';
import { calymeneFlock, rolled } from '../creature/calymene.ts';
import { Known, only } from '../creature/known.ts';
import { shellFossil } from '../creature/shell-fossil.ts';
import { Star } from '../creature/star.ts';
import { starFossil } from '../creature/star-fossil.ts';
import type { Rock } from '../ui/fossil.ts';
import { BallYears } from '../ui/ball-years.ts';
import { HillYears } from '../ui/hill-years.ts';
import { ShellYears } from '../ui/shell-years.ts';
import type { Story } from './stump-ending.ts';

/** The starfish on the last screen. Its colours drain away, and so do its feet. */
class KnownStar implements Turning {
  readonly group = new THREE.Group(); private bare = uniform(0); private star: Star; private was = 0; private share = new Array(13).fill(1); private t = 0;
  constructor(high: boolean) { this.star = new Star(high ? 1.5 : 1, true); this.group.add(this.star.root); this.star.root.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.MeshPhysicalNodeMaterial | undefined; if (!m?.colorNode) return; const c = m.colorNode as any; m.colorNode = (vec4 as any)(mix(c.xyz, (vec3 as any)(0.62, 0.56, 0.45).mul(c.xyz.dot(vec3(0.3, 0.5, 0.2)).pow(0.7).mul(1.5).add(0.12)), this.bare as any), 1); m.emissiveNode = (m.emissiveNode as any)?.mul((this.bare as any).oneMinus()) ?? null; }); }
  set(at: { x: number; y: number; z: number }, size: number, yaw: number, bare: number): void {
    const now = performance.now() / 1000, dt = Math.min(0.05, Math.max(0.004, now - this.was)); this.was = now; this.t += dt; this.bare.value = bare; for (const o of this.star.root.children) if (o !== this.star.mesh) o.visible = bare < 0.5; if (size < 0.1) return; this.star.spin = -yaw;
    this.star.pose(dt, { x: at.x, y: at.y, z: at.z }, size, { count: 13, share: this.share }, { ground: () => at.y - size * 0.04 }, { way: 0, pace: 0, hump: 0.4 + 0.3 * Math.sin(this.t * 0.8), flat: 0 });
  }
}
/** Pale limestone that set from limy mud, with the fossil in the colour of old bone. */
export const LIMESTONE: Rock = {
  drawn: { lepidaster: 9.4, phragmoceras: 9, calymene: 13 }, sideways: new Set(), soft: new Set(), relief: { lepidaster: 1.05, phragmoceras: 0.75, calymene: 0.95 }, face: [[0.17, 0.165, 0.15], [0.36, 0.345, 0.3]], edge: [[0.12, 0.115, 0.1], [0.4, 0.375, 0.315]], stain: [0.36, 0.25, 0.13], film: [[0.035, 0.026, 0.018], [0.66, 0.52, 0.33]], shine: 0.02, floor: [[0.13, 0.125, 0.105], [0.37, 0.345, 0.29]], hills: true, rise: 0.3, turns: true, lean: { lepidaster: 0.75, phragmoceras: 0, calymene: 0.5 }, halo: 0.16, span: { lepidaster: 7.6, phragmoceras: 7, calymene: 7.4 },
  press(scene, remains, size) {
    if (remains.id === 'calymene') { // The ball, and the empty shell of a smaller one, stretched out, without legs and feelers.
      const L = size, f = only(calymeneFlock(2, 2.4), (c, g) => !c.some((i) => (g.userData.made as number[])[i])), q = rolled({ x: 1.7, y: 0.1, z: 0.9 }, L, 2.5, 1, 1.15, 0); f.exact.add(0).add(1); f.room = 0; f.set(0, q, L, 2.5, q.pitch, 0, 0, 1, 0, 0); f.set(1, { x: -3.5, y: 0.05, z: -2 }, size * 0.34, 0.7, 0, 0, 0, 0, 0, 0); scene.add(f.mesh);
    } else if (remains.id === 'phragmoceras') { const o = shellFossil(size); o.rotation.y = 0.5; o.position.set(-0.4, 0, 0.5); scene.add(o); } else
    scene.add(starFossil(size)); // Small neighbours that the same mud took.
    for (const [id, x, z, l, yaw] of [['lampshell', -5.2, 3.2, 1.5, 0.6], ['lampshell', 4.9, -4.3, 1.2, 2.4], ['snail', 5.3, 2.9, 0.9, 1.2]] as [string, number, number, number, number][]) { const f = dudleyFlock(id, 1, 1.4); f.exact.add(0); f.set(0, { x, y: 0.1, z }, l, yaw, 0, 0, 0, 0, 0, 0); scene.add(f.mesh); }
  },
  known: (id, high) => id === 'calymene' ? new Known(calymeneFlock(1, high ? 2.4 : 1.6), {}) : id === 'phragmoceras' ? new Known(dudleyFlock('phragmoceras', 1, high ? 2.4 : 1.6), {}) : new KnownStar(high),
};
export const DUDLEY_STORY: Story = { burials: BURIALS, dateText, epoch, place: PLACE, source: PLACE_SOURCE, rest: REST, years: YEARS, told: TOLD, rock: LIMESTONE, back: 'Back to the reef', mud: 0.7, film: (renderer, quality, environment, id) => id === 'phragmoceras' ? new ShellYears(renderer, quality, environment) : id === 'calymene' ? new BallYears(renderer, quality, environment) : new HillYears(renderer, quality, environment) };
