import * as THREE from 'three/webgpu';
import { Herd } from '../creature/flesh.ts';
import { bertie } from '../creature/bertie.ts';
import { Sprawler, SKIN, WalkerHide, type WalkerKind } from '../creature/joggins-walkers.ts';
import { Fish, FishHide } from '../creature/greenland-fish.ts';
import { joints, Plated } from '../creature/arthropleura.ts';
import { Path } from '../game/long-body.ts';
import { Bugs, Rings, Shrimps } from '../creature/joggins-small.ts';
import type { Model } from '../ui/studio.ts';

/** The animals of Joggins, for the database and the model sheets (tools/models.cjs, with `speed` and `jaw`). */
const walker = (kind: WalkerKind, youth: number, go?: { speed?: number; jaw?: number }) => (): Model => {
  const hide = new WalkerHide(kind, youth, 1.3), herd = new Herd(hide, 1, SKIN[kind]), a = new Sprawler(hide), group = new THREE.Group(); let t = 0, z = 0; group.add(herd.mesh); herd.room = 0; a.stance.length = 8;
  return { group, size: 4.4, mid: 0.9, live: (dt) => { t += dt; const u = t % 9, v = go?.speed ?? (u < 4 ? 1.1 : u < 6 ? 4.5 : 0); z += v * 8 * dt; a.update(dt, { x: 0, y: 0, z, yaw: 0, jaw: go?.jaw ?? (u > 7 && u < 7.4 ? 1 : 0) }, () => 0.3); herd.show(0, a.stance, 1); group.position.set(0, 0, -z); } };
};
const insect = (winged: boolean) => (): Model => { const b = new Bugs(1, winged, false), group = new THREE.Group(); let t = 0; group.add(b.group); return { group, size: 3.4, mid: 1.6, live: (dt) => { t += dt; const up = winged && t % 8 > 5 ? 1 : 0; b.begin(); b.show(0, 1.2 + up * 0.6, 0, 0.4, 6.4, up, t); b.end(); } }; };
const millipede = (): Model => { const r = new Rings(1, false), group = new THREE.Group(); let t = 0; group.add(r.mesh); return { group, size: 4.2, mid: 0.8, live: (dt) => { t += dt; r.begin(); r.show(Array.from({ length: 30 }, (_, i) => { const z = 4 - i * 0.27, x = Math.sin(z * 0.7 + t) * 0.6; return { x, y: 0.3, z, yaw: Math.cos(z * 0.7 + t) * 0.42 }; }), 0.62, t * 3, 1); r.end(); } }; };
const scorpion = (): Model => { const k = bertie('proscorpius', 1, 1), a = k.animal(), group = new THREE.Group(); group.add(k.troupe.mesh); k.troupe.room = 0; a.length = 7; let t = 0, z = 0; return { group, size: 4, mid: 1, live: (dt) => { t += dt; z += (t % 6 < 3 ? 4 : 0) * dt; a.x = 0; a.z = z; a.y = 0.3 + a.ride * 7; a.update(dt, () => 0.3); k.troupe.show(0, a.pose, 0); group.position.z = -z; } }; };
const shrimp = (): Model => { const s = new Shrimps(1, false), group = new THREE.Group(); let t = 0; group.add(s.mesh); return { group, size: 3.6, mid: 1, live: (dt) => { t += dt; s.begin(); s.show(0, 0.9 + 0.06 * Math.sin(t * 7), 0, 0.3 * Math.sin(t * 0.5), 6.4, 0.06 * Math.sin(t * 7)); s.end(); } }; };
const shark = (): Model => { const hide = new FishHide('orthacanthus'), herd = new Herd(hide, 1, { blotch: [17, 0.28], roughness: 0.4, rim: 0.5 }), a = new Fish(hide, 'orthacanthus'), group = new THREE.Group(); group.add(herd.mesh); herd.room = 0; a.stance.length = 8; a.y = 2.2; return { group, size: 4.4, mid: 2.2, live: (dt) => { a.update(dt, { speed: 0.45 }); herd.show(0, a.stance, 0); group.position.set(-a.x, 2.2 - a.y, -a.z); } }; };
const plated = (plates: number, o?: { jaw?: number }) => (): Model => { const P = new Plated(1, plates, 1), path = new Path(), group = new THREE.Group(); let t = 0, far = 0, yaw = 0, x = 0, z = 0; path.lay(0, 0, 0, 8); group.add(P.group); return { group, size: 4.4, mid: 0.6, live: (dt) => { t += dt; const u = t % 10, v = u < 7 ? 2.4 : 0; yaw = 0.35 * Math.sin(t * 0.55); x += Math.sin(yaw) * v * dt; z += Math.cos(yaw) * v * dt; far += v * dt; path.move(x, z, 8); P.begin(); P.show(joints(path, () => 0, 8), 8, far, o?.jaw ?? (u > 8 ? 1 : 0), t); P.end(); const m = path.at(3.6); group.position.set(-m.x, 0, -m.z); } }; };
export const jogginsModels = (_ = 512, o?: { speed?: number; jaw?: number }): Record<string, () => Model> => ({ hylonomus: walker('hylonomus', 0, o), youngHylonomus: walker('hylonomus', 1, o), dendrerpeton: walker('dendrerpeton', 0, o), dendrerpetonLarva: walker('dendrerpeton', 1, o), calligenethlon: walker('calligenethlon', 0, o), arthropleura: plated(30, o), youngArthropleura: plated(22, o), pygocephalus: shrimp, 'channel-shark': shark, brodia: insect(true), 'litter-insect': insect(false), 'joggins-millipede': millipede, 'joggins-scorpion': scorpion });
