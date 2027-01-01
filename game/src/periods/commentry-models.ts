import * as THREE from 'three/webgpu';
import { AT_REST, Flies, GIANT_TONE, type FlyKind, type Pose } from '../creature/griffenfly.ts';
import { Bugs } from '../creature/joggins-small.ts';
import type { Model } from '../ui/studio.ts';

/** The insects of Commentry, for the database and the model sheets. They fly on the spot, reach out as if to catch something, and glide. */
const fly = (kind: FlyKind, tone?: Pose['tone'], o: Partial<Pose> = {}) => (): Model => { const f = new Flies(kind, 1, false), group = new THREE.Group(); let t = 0, flap = 0; group.add(f.group); return { group, size: 4.3, mid: 2, live: (dt) => { t += dt; const u = t % 8, beat = u > 5.5 ? 0.06 : 0.55; flap += dt * (5 + 20 * beat); f.begin(); f.show({ ...AT_REST, x: 0, y: 2 + 0.15 * Math.sin(t * 1.3), z: 0, yaw: 0, span: 7.4, flap, beat, pitch: 0.06 + 0.05 * Math.sin(t * 0.9), bank: 0.14 * Math.sin(t * 0.7), look: 0.35 * Math.sin(t * 0.8), nod: 0.15 * Math.sin(t * 1.1), bend: 0.4 * Math.sin(t * 0.7), arch: 0.15 * Math.sin(t), grasp: kind === 'griffenfly' && u > 2.5 && u < 3.4 ? 1 : 0, tone, ...o }); f.end(); } }; };
const small = (): Model => { const b = new Bugs(1, true, false, true), group = new THREE.Group(); let t = 0; group.add(b.group); return { group, size: 3.4, mid: 1.8, live: (dt) => { t += dt; b.begin(); b.show(0, 1.8, 0, 0.4, 4.2, 1, t); b.end(); } }; };
export const commentryModels = (_ = 512, o: Partial<Pose> = {}): Record<string, () => Model> => ({ meganeurites: fly('griffenfly', undefined, o), meganeura: fly('griffenfly', GIANT_TONE, o), lamproptilia: fly('sucker', undefined, o), homaloneura: small });
