import * as THREE from 'three/webgpu';
import { Herd } from '../creature/flesh.ts';
import { Leavings } from '../creature/garnett-fish.ts';
import { Barks, Stingers } from '../creature/garnett-scorpion.ts';
import { Roaches } from '../creature/garnett-small.ts';
import { Bugs } from '../creature/joggins-small.ts';
import { Kit } from '../creature/kit.ts';
import { SailHide, SAIL_COAT } from '../creature/ianthasaurus.ts';
import { Beast } from '../creature/redbed-beasts.ts';
import { shaped } from '../world/garden.ts';
import { bark } from '../world/garnett.ts';
import { bole, tongues, walchia } from '../world/garnett-flora.ts';
import { calamite, cordaite, seedfern } from '../world/joggins-flora.ts';
import { leafy } from './joggins-models.ts';
import { Sprawler, SKIN, WalkerHide, type WalkerKind } from '../creature/joggins-walkers.ts';
import type { Model } from '../ui/studio.ts';

/** The animals of Garnett, for the database and the model sheets. */
const walker = (kind: WalkerKind, youth: number, go?: { speed?: number; jaw?: number }) => (): Model => {
  const hide = new WalkerHide(kind, youth, 1.3), herd = new Herd(hide, 1, SKIN[kind]), a = new Sprawler(hide), group = new THREE.Group(); let t = 0, z = 0; group.add(herd.mesh); herd.room = 0; a.stance.length = 8;
  return { group, size: 4.4, mid: 0.9, live: (dt) => { t += dt; const u = t % 9, v = go?.speed ?? (u < 4 ? 1.1 : u < 6 ? 4.5 : 0); z += v * 8 * dt; a.update(dt, { x: 0, y: 0, z, yaw: 0, jaw: go?.jaw ?? (u > 7 && u < 7.4 ? 1 : 0), reach: u > 7 && u < 7.4 ? 1 : 0 }, () => 0.3); herd.show(0, a.stance, 1); group.position.set(0, 0, -z); } };
};
/** It walks, lowers its head to turn something over, and stands. */
const sailed = (y: number, go?: { speed?: number; jaw?: number }) => (): Model => { const hide = new SailHide(y, 1.3), herd = new Herd(hide, 1, SAIL_COAT), a = new Beast(hide), group = new THREE.Group(); let t = 0; group.add(herd.mesh); herd.room = 0; a.stance.length = 8; a.put(0, a.standing, 0, 0); return { group, size: 4.6, mid: 1.1, live: (dt) => { t += dt; const u = t % 10, v = go?.speed ?? (u < 5 ? 0.9 : 0); a.update(dt, { speed: v, land: 1, jaw: go?.jaw ?? (u > 7 && u < 7.5 ? 1 : 0), nod: u > 6 && u < 8 ? -0.9 : 0 }, () => 0); herd.show(0, a.stance, 1); group.position.set(0, 0.3, -a.z); } }; };
const insect = (long: number) => (): Model => { const b = new Bugs(1, true, false), group = new THREE.Group(); let t = 0; group.add(b.group); return { group, size: 3.4, mid: 1.6, live: (dt) => { t += dt; const up = t % 8 > 5 ? 1 : 0; b.begin(); b.show(0, 1.2 + up * 0.6, 0, 0.4, long, up, t); b.end(); } }; };
/** It sits on a piece of bark with its head up. */
const roach = (): Model => { const r = new Roaches(1, false), group = new THREE.Group(); let t = 0; const log = new THREE.Mesh(bole(false), bark(512)); log.scale.set(2.6, 90, 2.6); log.position.set(0, -12, -2.5); group.add(r.mesh, log); return { group, size: 3.6, mid: 2.4, live: (dt) => { t += dt; r.begin(); r.show(0, 2.4, 0.05, 0, 3.4, 0.35 * Math.sin(t * 0.4)); r.end(); } }; };
/** It guards, warns with its tail high, and strikes. */
const scorpion = (): Model => { const o = new Stingers(1, false), b = new Barks(1, false), group = new THREE.Group(); let t = 0; group.add(o.group, b.group); return { group, size: 4.4, mid: 1, live: (dt) => { t += dt; const u = t % 6; o.begin(); o.show(0, 0.02, 0.4, 0, 5.4, u < 2 ? 0.75 : u < 3.2 ? 1 : u < 3.5 ? -0.4 : 0, t); o.end(); b.begin(); b.show(1.6, 0, -3.6, 1.2, 5, 0.25); b.end(); } }; };
const fish = (): Model => { const o = new Leavings(false, 1), group = new THREE.Group(); group.add(o.group); o.begin(); o.lay(0, 0, 0, 1.6, 7); o.bit(3.4, 0, 2.6, 0.5, 1.6, 0); o.bit(-3.1, 0, 2.4, 2, 1.4, 1); o.end(); return { group, size: 4, mid: 0.5, live: () => { /* it lies there */ } }; };
const plant = (make: (k: Kit, seed: number) => Kit, tall: number) => (): Model => { const group = new THREE.Group(), m = new THREE.Mesh(shaped(make(new Kit(1), 1)), leafy()); m.scale.setScalar(tall); group.add(m); return { group, size: tall * 0.62, mid: tall * 0.45, live: () => { /* it stands */ } }; };
const conifer = (): Model => { const group = new THREE.Group(), t = new THREE.Mesh(bole(false), bark(512)), c = new THREE.Mesh(shaped(walchia(new Kit(1), 1, 0.3)), leafy()); t.scale.set(0.17, 8, 0.17); c.scale.setScalar(8); group.add(t, c); return { group, size: 5, mid: 4, live: () => { /* it stands */ } }; };
export const garnettModels = (_ = 512, o?: { speed?: number; jaw?: number }): Record<string, () => Model> => ({ petrolacosaurus: walker('petrolacosaurus', 0, o), youngPetrolacosaurus: walker('petrolacosaurus', 1, o), haptodus: walker('haptodus', 0, o), youngHaptodus: walker('haptodus', 1, o), ianthasaurus: sailed(0, o), youngIanthasaurus: sailed(1, o), halfIanthasaurus: sailed(0.5, o), garnettius: scorpion, synaptotylus: fish, 'garnett-ophiacodont': walker('ophiacodon', 0, o), euchoroptera: insect(6.4), 'garnett-swarm': insect(4.2), 'garnett-roach': roach, walchia: conifer, neuropteris: plant(seedfern, 6), taeniopteris: plant(tongues, 5), cordaites: plant(cordaite, 6), calamites: plant(calamite, 7) });
