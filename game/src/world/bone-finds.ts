import * as THREE from 'three/webgpu';
import { float, mix, mx_noise_float, positionGeometry, uniform, vec3, vec4 } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Bone, Hunt } from '../data/greenland-bones.ts';
import { glow, type BoneHunt } from '../game/bones.ts';
import { Ring } from '../game/ring.ts';
import { clamp, damp, lerp, rng, smooth } from '../core/noise.ts';
import { Herd } from '../creature/flesh.ts';
import { Fish, FishHide } from '../creature/greenland-fish.ts';
import { Limbed, LimbedHide, palm } from '../creature/greenland-limbed.ts';
import type { P3 } from '../creature/kit.ts';
import { dotted, scatter, stays } from '../creature/known.ts';
import { rib, shaft, spool } from '../creature/loose-bones.ts';
import { cut } from '../creature/pieces.ts';
import { COAT, FISH } from '../periods/greenland-models.ts';

type Kind = 'acanthostega' | 'eusthenodon'; const V = THREE.Vector3, Z = new V(0, 0, 1);
/** Bones of one piece, put together from simple ones in the place where they grew. The animal is 1 long with its head towards +z. */
class Heap {
  private all: THREE.BufferGeometry[] = [];
  put(g: THREE.BufferGeometry, m: THREE.Matrix4): this { const q = g.index ? g.toNonIndexed() : g.clone(); for (const n of Object.keys(q.attributes)) if (n !== 'position' && n !== 'normal') q.deleteAttribute(n); this.all.push(q.applyMatrix4(m)); return this; }
  /** A long bone between two places, `wide` times as stout as usual. */
  rod(a: P3, b: P3, wide = 1, flat = 1): this { const p = new V(...a), d = new V(...b).sub(p), l = d.length(); return this.put(shaft(), new THREE.Matrix4().compose(p.addScaledVector(d, 0.5), new THREE.Quaternion().setFromUnitVectors(Z, d.normalize()), new V(l * wide, l * wide * flat, l))); }
  at(g: THREE.BufferGeometry, p: P3, size: P3, turn: P3 = [0, 0, 0]): this { return this.put(g, new THREE.Matrix4().compose(new V(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn, 'YXZ')), new V(...size))); }
  done(): THREE.BufferGeometry { return mergeGeometries(this.all); }
}
const plate = (): THREE.BufferGeometry => { const g = new THREE.SphereGeometry(0.5, 16, 10), p = g.attributes.position; for (let i = 0; i < p.count; i++) { p.setX(i, p.getX(i) * (1 - 0.5 * Math.abs(p.getZ(i)))); } g.computeVertexNormals(); return g; }, both = [1, -1] as const, mid3 = (a: P3, b: P3, t: number): P3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
/** A head as its bones: the skin of a skull like these is bone. The eyes are left out, and grooves show where the bones meet. */
function head(h: LimbedHide | FishHide, group: string[], neck: number, eye: P3, r: number, wide: number): THREE.BufferGeometry {
  const { hide } = cut(h, [group], (p) => p[2] > neck && Math.hypot(Math.abs(p[0]) - eye[0], p[1] - eye[1], p[2] - eye[2]) > r), { data, wide: W, index } = hide.raw, at: number[] = [], line = (d: number) => Math.exp(-((d / 0.0021) ** 2)), long = 0.5 - neck; for (let i = 0; i < data.length / W; i++) { const x = Math.abs(data[i * W]), y = data[i * W + 1], z = data[i * W + 2], t = (z - neck) / long, g = t < 0 || y < 0 ? 0 : Math.max(line(x), line(x - wide * (1 - 0.5 * t * t)), x < wide ? Math.max(line(z - neck - long * (0.2 + x * 1.5)), line(z - neck - long * (0.62 - x * 2))) : line(z - neck - long * (0.36 + x))); at.push(data[i * W], y - 0.0034 * g, z); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setIndex([...index]); g.computeVertexNormals(); return g;
}
/** Acanthostega, by the numbers of its own body: short ribs, eight fingers on each hand, and long rays in its tail. */
function limbed(h: LimbedHide): Record<string, THREE.BufferGeometry> {
  const P = h.plan, r = rng(8), spine = (z: number): P3 => [0, P.mid(z) + P.up(z) * 0.3, z], ribs = new Heap(), tail = new Heap(), E = P.eye, back = (to: Heap, from: number, until: number) => { for (let z = from; z > until;) { const thin = clamp((P.hip - z) / 0.42), long = lerp(0.0165, 0.008, thin), w = long * lerp(1.25, 0.8, thin); to.at(spool(), spine(z), [w, w, long]); z -= long * 1.12; } };
  back(ribs, P.neck - 0.012, P.hip + 0.012); back(tail, P.hip - 0.014, -0.487);
  for (let z = P.neck - 0.03; z > P.hip + 0.03; z -= 0.0185) for (const s of both) { const long = 0.026 + 0.021 * Math.exp(-(((z - 0.17) / 0.08) ** 2)), y = spine(z)[1]; ribs.put(rib(), new THREE.Matrix4().compose(new V(s * (0.007 + long * 0.4), y - long * 0.3, z - 0.006), new THREE.Quaternion().setFromEuler(new THREE.Euler(s * 1.35, s > 0 ? 0.3 : Math.PI - 0.3, s > 0 ? -0.72 : -0.72, 'YZX')), new V(long, long * 1.7, long))); }
  const F = P.fin, span = F.from + 0.497; for (let i = 0; i < 46; i++) { const t = (i + 0.5) / 46, z = F.from - span * t, [, y] = spine(z); for (const [s, high, edge] of [[1, F.top(t), P.up(z)], [-1, F.low(t), P.down(z)]] as const) if (high > 0.006) tail.rod([0, y + s * edge * 0.55, z], [(r() - 0.5) * 0.002, P.mid(z) + s * (edge + high * 0.96), z - high * 0.7], 0.2 * (0.05 / Math.max(0.03, high + edge * 0.5)) ** 0.5); }
  const limb = (to: Heap, l: typeof P.arm, arm: boolean, thick: number) => { for (const s of both) {
    const q = (p: P3): P3 => [s * p[0], p[1], p[2]], [a, b, c] = [q(l.root), q(l.joint), q(l.end)], [f, way, across] = palm(l, s, arm), gap = l.hand.wide * 0.36; to.rod(a, b, thick * 1.35, 0.8);
    for (const d of [-1, 1]) to.rod([b[0] + across[0] * gap * d * 0.5, b[1], b[2] + across[2] * gap * d * 0.5], [c[0] + across[0] * gap * d, c[1], c[2] + across[2] * gap * d], thick * (d > 0 ? 1.1 : 0.9), 0.75);
    for (let i = 0; i < 5; i++) { const t = i / 4 - 0.5; to.at(new THREE.SphereGeometry(0.5, 8, 6), [lerp(c[0], f[0], 0.65) + across[0] * t * l.hand.wide * 1.2, lerp(c[1], f[1], 0.65), lerp(c[2], f[2], 0.65) + across[2] * t * l.hand.wide * 1.2], [0.0085, 0.005, 0.0085]); }
    const n = l.hand.toes.length; l.hand.toes.forEach((k, i) => { const t = i / (n - 1) - 0.5, turn = t * (arm ? 1.25 : 1.05), W = l.hand.wide * 1.42, R: P3 = [f[0] + across[0] * t * W, f[1], f[2] + across[2] * t * W], L = l.hand.long * k, d: P3 = [way[0] * Math.cos(turn) + across[0] * Math.sin(turn), 0, way[2] * Math.cos(turn) + across[2] * Math.sin(turn)], tip: P3 = [R[0] + d[0] * L, R[1] - 0.003, R[2] + d[2] * L], parts = k > 0.9 ? 4 : 3; for (let j = 0; j < parts; j++) to.rod(mid3(R, tip, j / parts + 0.015), mid3(R, tip, (j + 1) / parts - 0.015), 1.15 * (4 / parts) ** -0.3); });
  } };
  const arms = new Heap(), leg = new Heap(); limb(arms, P.arm, true, 1.15); limb(leg, P.leg, false, 1); for (const s of both) { arms.at(plate(), [s * 0.041, -0.012, P.arm.root[2] + 0.008], [0.012, 0.062, 0.03], [0.25, 0, s * 0.35]); leg.at(plate(), [s * 0.019, -0.008, P.hip], [0.014, 0.046, 0.036], [-0.3, 0, s * 0.3]); } arms.at(plate(), [0, -0.041, P.arm.root[2] - 0.006], [0.046, 0.006, 0.06]); leg.at(plate(), [0, -0.029, P.hip], [0.036, 0.008, 0.044]);
  return { skull: head(h, ['neck', 'jaw'], P.neck + 0.004, [E.x * 1.02, P.mid(E.z) + P.up(E.z) * 0.86, E.z], E.r * 1.1, 0.02), ribs: ribs.done(), hands: arms.done(), leg: leg.done(), tail: tail.done() };
}
/** Eusthenodon: the head, and the little that is known of its shoulder and front fin. */
function finned(h: FishHide): Record<string, THREE.BufferGeometry> {
  const P = h.plan, E = P.eye, O = P.oars[0], eye: P3 = [P.wide(E.z) * Math.sqrt(1 - E.high ** 2) * 0.93, P.mid(E.z) + P.up(E.z) * E.high * 0.93, E.z], fin = new Heap(), x = P.wide(O.z) * 0.8, a: P3 = [x, P.mid(O.z) - P.down(O.z) * O.low * 0.9, O.z], l = Math.hypot(...O.out), d = O.out.map((v) => v / l) as P3, on = (t: number, side = 0): P3 => [a[0] + d[0] * t, a[1] + d[1] * t + side * 0.5, a[2] + d[2] * t + side];
  fin.at(plate(), [x * 0.98, -0.014, O.z + 0.012], [0.012, 0.11, 0.032], [0.28, 0, 0.3]).rod(on(0), on(0.032), 1.5, 0.7).rod(on(0.034, 0.005), on(0.058, 0.01), 1.2, 0.7).rod(on(0.034, -0.005), on(0.056, -0.009), 1.2, 0.7).rod(on(0.06, 0.01), on(0.074, 0.014), 1.2, 0.7).rod(on(0.059, -0.008), on(0.072, -0.01), 1.2, 0.7);
  return { skull: head(h, ['head'], 0.232, eye, E.r * 1.04, 0.03), jaw: head(h, ['jaw'], 0.232, [9, 9, 9], 0, 9), fin: fin.done() };
}

interface Piece { bone: Bone; lying: THREE.Mesh; drawn: THREE.Mesh; middle: THREE.Vector3; rest: THREE.Quaternion; low: number; /** Its radius, if the animal is 1 long. */ wide: number; rise: number; kick: number; /** Seconds since it came free, or -1. */ fly: number; from: THREE.Vector3; had: boolean }
/** How a piece lies in the mud: on its side if it is tall. */ const LAID: Record<string, [number, number, number]> = { tail: [0, 0, 1.45], ribs: [0.06, 0, 0.5], skull: [-0.08, 0, 0.16], jaw: [0.1, 0, -0.2], fin: [0.1, 0, 1.1], leg: [0.05, 0, 0.14], hands: [-0.05, 0, -0.1] };
/** Seconds that the outline hovers after a find, and after the last one. */ export const SHOWN = 7, WHOLE = 7.5;

/** The bones in the mud, and above each place where one was found the outline of the whole animal with all that is known of it so far. */
export class BoneFinds {
  readonly root = new THREE.Group(); private pieces: Piece[]; private ghost = new THREE.Group(); private clear = uniform(0); private flesh = uniform(0); private dots: THREE.InstancedMesh; private herd: Herd; private art: Limbed | Fish; private hoop = new Ring(); private age = 1e9; private whole = false; private yaw = 0; private place = new V(); private clock = 0; private hunt: Hunt; private v = new V(); private q = new THREE.Quaternion();
  constructor(hunt: BoneHunt, low: boolean) {
    this.hunt = hunt.hunt; const kind = hunt.hunt.of as Kind, h = kind === 'acanthostega' ? new LimbedHide(kind, 'half', low ? 0.8 : 1.5) : new FishHide(kind, low ? 0.7 : 1.3), made = h instanceof LimbedHide ? limbed(h) : finned(h), n = (k: number) => (mx_noise_float((positionGeometry as any).mul(k)) as any);
    const paint = mix(mix(vec3(0.36, 0.25, 0.14), vec3(0.78, 0.68, 0.49), n(38).add(0.75).clamp(0, 1) as any), vec3(0.2, 0.11, 0.065), n(150).sub(0.28).mul(2.2).clamp(0, 0.75) as any) as any, solid = new THREE.MeshStandardNodeMaterial({ roughness: 0.58, side: THREE.DoubleSide }); solid.colorNode = vec4(paint, 1) as any; solid.emissiveNode = paint.mul(0.05);
    const airy = new THREE.MeshStandardNodeMaterial({ roughness: 0.6, side: THREE.DoubleSide }); airy.colorNode = vec4(paint, 1) as any; airy.emissiveNode = paint.mul(0.42); airy.maskNode = stays((this.clear as any).oneMinus());
    this.pieces = hunt.hunt.bones.map((bone) => { const g = made[bone.id]; g.computeBoundingBox(); const middle = g.boundingBox!.getCenter(new V()), rest = new THREE.Quaternion().setFromEuler(new THREE.Euler(LAID[bone.id][0], bone.yaw, LAID[bone.id][2], 'YXZ')), lying = new THREE.Mesh(g, solid), drawn = new THREE.Mesh(g, airy), p = g.attributes.position; lying.castShadow = lying.receiveShadow = true; this.ghost.add(drawn); this.root.add(lying); let low = 0; for (let i = 0; i < p.count; i += 3) low = Math.min(low, this.v.fromBufferAttribute(p, i).sub(middle).applyQuaternion(rest).y); return { bone, lying, drawn, middle, rest, low, wide: 0, rise: 0, kick: 0, fly: -1, from: new V(), had: hunt.found.has(bone.id) }; });
    for (const p of this.pieces) { p.lying.geometry.computeBoundingSphere(); p.wide = p.lying.geometry.boundingSphere!.radius; } const { data, wide } = h.raw, all: THREE.Vector3[] = []; for (let i = 0; i < h.points; i++) all.push(new V(data[i * wide], data[i * wide + 1], data[i * wide + 2])); this.dots = dotted([...scatter(all, 0.0165)], (this.clear as any).mul(float(1).sub(this.flesh as any)).mul(0.8), 0.0019); this.ghost.add(this.dots);
    this.herd = new Herd(h, 1, h instanceof LimbedHide ? COAT.acanthostega : FISH.eusthenodon); this.herd.room = 0; this.art = h instanceof LimbedHide ? new Limbed(h, 'acanthostega') : new Fish(h, 'eusthenodon'); (this.herd.mesh.material as any).maskNode = stays((this.flesh as any).oneMinus()); this.root.add(this.ghost, this.herd.mesh, this.hoop.mesh);
  }
  /** Where the outline is shown: above the place of this piece, and side on to whoever looks. */
  free(b: Bone, eye: THREE.Vector3, ground: number, water: number, sunk: boolean, whole: boolean): void { const D = this.hunt.drawn, high = D * (sunk ? 0.22 : 0.34); this.place.set(b.x, sunk ? Math.min(ground + high + 10, Math.max(ground + high * 0.6, water - D * 0.16)) : Math.max(ground + high, water + D * 0.19), b.z); this.yaw = Math.atan2(eye.x - b.x, eye.z - b.z) + Math.PI / 2 + 0.3; this.age = 0; this.whole = whole; const p = this.pieces.find((q) => q.bone === b)!; p.fly = 0; }
  update(dt: number, hunt: BoneHunt, me: { x: number; z: number; L: number }, height: (x: number, z: number) => number, water: number, show: boolean): void {
    this.clock += dt; this.age += dt; const long = this.whole ? WHOLE : SHOWN, t = glow(this.age, long), { length: L, drawn: D } = this.hunt, sway = this.yaw + 0.45 * Math.sin(this.age * 0.5) + (this.whole ? 0.25 * this.age * smooth(3, 5, this.age) : 0), bob = 1.2 * Math.sin(this.clock * 1.4); this.clear.value = t * (this.whole ? 1 - smooth(3.4, 5, this.age) : 1); this.flesh.value = this.whole ? smooth(2.4, 4.4, this.age) * clamp((long - this.age) / 0.9) : 0; this.ghost.visible = t > 0.01; this.ghost.position.set(this.place.x, this.place.y + bob, this.place.z); this.ghost.rotation.set(0, sway, 0); this.ghost.scale.setScalar(D); this.ghost.updateMatrixWorld();
    for (const p of this.pieces) {
      const b = p.bone, got = hunt.found.has(b.id), m = p.lying; p.kick = Math.max(0, p.kick - dt * 2.2); p.rise = damp(p.rise, hunt.loose.get(b.id) ?? 0, 7, dt); p.drawn.visible = got && (p.fly < 0 || p.fly > 1.1); m.visible = !got || (p.fly >= 0 && p.fly <= 1.1); if (!m.visible) continue;
      const g = height(b.x, b.z); this.q.setFromEuler(new THREE.Euler(0.16 * p.kick * Math.sin(p.kick * 17) - 0.3 * p.rise, 0.2 * p.kick * Math.sin(p.kick * 13), 0)).multiply(p.rest); let size = L; const at = this.v.set(b.x, g - p.low * L * lerp(0.3, 1.15, p.rise) + 0.3, b.z);
      if (p.fly >= 0) { p.fly += dt; const u = smooth(0, 1.1, p.fly), to = p.middle.clone().multiplyScalar(D).applyQuaternion(this.ghost.quaternion).add(this.ghost.position); at.copy(p.from).lerp(to, u); at.y += Math.sin(u * Math.PI) * D * 0.1; this.q.slerp(this.ghost.quaternion, u); size = lerp(L, D, u); }
      m.quaternion.copy(this.q); m.scale.setScalar(size); m.position.copy(p.middle).multiplyScalar(-size).applyQuaternion(this.q).add(at); if (p.fly < 0) p.from.copy(at);
    }
    const f = this.flesh.value > 0.005; this.herd.mesh.visible = f; if (f) { const a = this.art, s = a.stance; s.length = D; Object.assign(a, { x: this.place.x, y: this.place.y, z: this.place.z, yaw: sway }); if (a instanceof Fish) a.update(dt, { speed: 0.5 }); else a.update(dt, { speed: 0.5, land: 0 }, () => -1e6); s.place.copy(this.ghost.position); this.herd.show(0, s, 0); }
    const n = hunt.next(me), near = n && show && Math.hypot(n.x - me.x, n.z - me.z) < me.L * 4.5; if (near) this.hoop.lay({ height: (x, z) => Math.max(height(x, z), height(n.x, n.z) - 4) }, n.x, n.z, clamp(L * this.pieces.find((p) => p.bone === n)!.wide * 0.62, 10, 46) + 0.8 * Math.sin(this.clock * 3.5), 1, hunt.near === n ? 0xffc65a : 0xfff0d0, hunt.near === n ? 0.95 : 0.5, 0.93); else this.hoop.hide();
  }
  /** While the outline hovers the view tilts to take it in, and then goes back. */ get shown(): boolean { return this.age < (this.whole ? WHOLE : SHOWN) - 0.6; } get fading(): boolean { return this.age < WHOLE + 3; }
  kick(b: Bone): void { const p = this.pieces.find((q) => q.bone === b); if (p) p.kick = 1; }
  dispose(): void { this.root.removeFromParent(); this.root.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose(); }); }
}
