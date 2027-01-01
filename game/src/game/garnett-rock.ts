import { BURIALS, type Resting, dateText, epoch, PLACE, PLACE_SOURCE, REST, TOLD, YEARS } from '../data/garnett-burial.ts';
import { JointedBones } from '../creature/jointed-bones.ts';
import * as THREE from 'three/webgpu';
import { mix, uniform, vec3, vec4 } from 'three/tsl';
import { Herd } from '../creature/flesh.ts';
import { SAIL_COAT, SailHide } from '../creature/ianthasaurus.ts';
import type { Turning } from '../creature/known-body.ts';
import { Beast } from '../creature/redbed-beasts.ts';
import { SailBones } from '../creature/sail-bones.ts';
import type { Rock } from '../ui/fossil.ts';
import { TideYears } from '../ui/tide-years.ts';
import { KnownWalker } from './joggins-rock.ts';
import type { Story } from './stump-ending.ts';

/** Ianthasaurus on the last screen: it stands and looks about. */
class KnownSail implements Turning {
  readonly group = new THREE.Group(); private bare = uniform(0); private herd: Herd; private art: Beast; private was = 0; private t = 0;
  constructor(high: boolean) { const hide = new SailHide(0, high ? 1.8 : 1); this.art = new Beast(hide); this.herd = new Herd(hide, 1, SAIL_COAT); this.herd.room = 0; const m = this.herd.mesh.material as THREE.MeshPhysicalNodeMaterial, c = m.colorNode as any; m.colorNode = (vec4 as any)(mix(c.xyz, (vec3 as any)(0.62, 0.56, 0.45).mul(c.xyz.dot(vec3(0.3, 0.5, 0.2)).mul(1.6).add(0.2)), this.bare as any), 1); this.group.add(this.herd.mesh); }
  set(at: { x: number; y: number; z: number }, size: number, yaw: number, bare: number): void { const now = performance.now() / 1000, dt = Math.min(0.05, Math.max(0.004, now - this.was)), L = Math.max(0.01, size), y = at.y - size * 0.06; this.was = now; this.t += dt; this.art.stance.length = L; this.art.put(at.x, y, at.z, yaw); this.art.update(dt, { speed: 0, land: 1, look: 0.2 * Math.sin(this.t * 0.6), at: { x: at.x, y, z: at.z, yaw } }, () => y); this.herd.show(0, this.art.stance, 0); this.bare.value = bare; }
}
/** Mud that quiet tides laid down in thin sheets, as stone: brown-grey shale, with a whole skeleton on it. */
export const SHALE: Rock = {
  drawn: { petrolacosaurus: 9.8, haptodus: 9.6, ianthasaurus: 11.5 }, sideways: new Set(), soft: new Set(), relief: { petrolacosaurus: 0.6, haptodus: 0.75, ianthasaurus: 0.6 }, face: [[0.1, 0.092, 0.078], [0.235, 0.215, 0.18]], edge: [[0.065, 0.06, 0.05], [0.26, 0.235, 0.19]], stain: [0.27, 0.17, 0.085], film: [[0.014, 0.011, 0.009], [0.6, 0.45, 0.27]], shine: 0.03, floor: [[0.1, 0.09, 0.07], [0.27, 0.24, 0.19]], hills: true, rise: 0.12, turns: true, halo: 0.25, span: { petrolacosaurus: 10, haptodus: 9, ianthasaurus: 8.6 },
  press(scene, remains, size) { if (remains.id === 'ianthasaurus') { const o = new SailBones(size, true).group; o.rotation.y = 1.35; o.position.set(-0.3, 0, 0.9); scene.add(o); return; } const own = remains.id === 'haptodus', o = new JointedBones(size, true, own ? 'haptodus' : 'petrolacosaurus').group; o.rotation.y = own ? 1.2 : 2.05; o.position.set(own ? 0 : 0.5, 0, 0); scene.add(o); },
  known: (id, high) => id === 'ianthasaurus' ? new KnownSail(high) : new KnownWalker(id === 'haptodus' ? 'haptodus' : 'petrolacosaurus', high),
};
export const GARNETT: Story = { burials: BURIALS, dateText, epoch, place: PLACE, source: PLACE_SOURCE, rest: REST, years: YEARS, told: TOLD, rock: SHALE, back: 'Back to the shore', film: (renderer, quality, environment, id) => new TideYears(renderer, quality, environment, id as Resting) };
