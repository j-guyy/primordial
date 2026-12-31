import * as THREE from 'three/webgpu';
import { attribute, cameraViewMatrix, normalView, normalWorld, positionLocal, smoothstep, texture, uniform, uv, vec2, vec3, vec4, float, mix, positionViewDirection, vertexColor } from 'three/tsl';
import { clamp, damp, lerp, smooth, wrapAngle } from '../core/noise.ts';
import { cuticleTexture } from '../world/textures.ts';
import { EYE, HIDE, hollow, SOFT } from '../world/wet.ts';
import { buildGill, buildPodomere, type Plate } from './shell.ts';
import { watch } from '../core/watch.ts';
import { LEG_SEGMENTS, solveLeg } from './chain.ts';
import type { Lumps, Solids } from '../world/solid.ts';
import { jointed, wholeOf } from '../core/thrift.ts';

const SWING = 0.36, WAVE = 0.13;
/** Room to work in, used again for every leg, so that a crowd leaves nothing to clear up. */
const vec = () => new THREE.Vector3(), B = vec(), HIP = vec(), AIM = vec(), V1 = vec(), V2 = vec(), V3 = vec(), V4 = vec(), V5 = vec(), V6 = vec(), V7 = vec(), V8 = vec(), M = new THREE.Matrix4(), INVERSE = new THREE.Matrix4();

/** Everything that makes one many-legged animal differ from another. Lengths are cm at full model size. */
export interface Anatomy {
  half: number; width: number; // half the body length, half the greatest width
  plates(): Plate[]; eyes(): THREE.BufferGeometry[];
  /** One entry per pair of legs, front to back. */
  legs: { z: number; size: number; hipX: number; hipY: number; restX: number; restZ: number; fore: boolean; gill: boolean }[];
  legLength: number; legWidth: number; gillLength: number; ride: number; stride: number;
  belly: { x: number; y: number; z: number; lift: number; /** How far ahead of the middle of the body. */ along?: number };
  feelers: { root: [number, number, number]; dir: [number, number, number]; length: number; radius: number; rings: number }[]; // right side; mirrored
  limb: number; gill: number;
  /** For an animal that pushes through the mud: how fast it cuts down (cm/s), how much of its speed that costs, and how wide the furrow is. */
  plough?: { rate: number; drag: number; radius: number; ahead: number };
  /** For an animal that can roll up: the height its joints turn at, how far it bends in all (radians), and how the ball is moved to rest on the mud. */
  curl?: { hinge: number; turn: number; back: number; lift: number };
  /** The rim of a flat back that the legs must not come up through: how high it is, and how wide. */ lid?: { y: number; wide: number };
  walk: number; run: number; swim: number; turn: number; // cm/s and radians/s at full size
}

export interface Input { x: number; z: number; run: boolean; swim: boolean; dig: boolean; back?: boolean }
/** What a walking animal cannot pass through: the sponges, and any other animals in its way. */
export interface Firm { sponges: Solids; others: Lumps[]; /** Come to rest against things instead of being turned aside. */ press?: boolean; /** Solid things low enough to walk over. */ low?: ReadonlySet<Lumps> }
export interface Ground { height(x: number, z: number): number; dig(x: number, z: number, r: number, amount: number, most?: number): void }
export type Limit = (p: THREE.Vector3, radius: number) => void;
export type Puff = (x: number, y: number, z: number, strength: number) => void;

interface Leg {
  side: number; z: number; size: number; fore: boolean; gill: boolean; hip: THREE.Vector3; rest: THREE.Vector3;
  foot: THREE.Vector3; from: THREE.Vector3; t: number; phase: number; last: number;
}

/** A walking, digging, swimming arthropod. The player and the hunters share this body, and differ in anatomy and in who steers. */
export class Walker {
  readonly group = new THREE.Group();
  readonly position = new THREE.Vector3();
  readonly velocity = new THREE.Vector3();
  yaw = 0; altitude = 0; stamina = 1; digging = 0; swimming = 0; steps = 0;
  /** Size against the full model, and a multiplier on speed for animals that are hurt or soft. */
  size = 1; pace = 1; nimble = 1; feeding = 0; tremble = 0;
  /** Nobody plays it, so its legs may change their pace little by little instead of at once. */ alone = false;
  /** How far it is rolled up into a ball, 0 to 1. Only an animal with `curl` can. */
  rolled = 0;
  /** 1 just after a moult, when the shell is pale and soft; and how large the bite scar is. */
  readonly soft = uniform(0); readonly scar = uniform(0);
  private body = new THREE.Group(); private belly!: THREE.Mesh; private core?: THREE.Mesh;
  private plates: { mesh: THREE.Object3D; z: number }[] = [];
  private legs: Leg[] = [];
  private podomeres: THREE.InstancedMesh[] = [];
  private gills: THREE.InstancedMesh;
  private feelers: Feeler[] = [];
  private gait = 0; private step = 1; private time = 0; private rise = 0; private turn = 0; private bendYaw = 0; private bendPitch = 0;
  private up = new THREE.Vector3(0, 1, 0);
  private joints = new Float32Array(16);
  /** Whether it was in the last picture. Out of view it walks on, but its limbs are only worked out again when it comes back into view: `behind` is the last step they missed. */
  private view = { seen: true }; private behind = 0; private striding = false;

  constructor(readonly anatomy: Anatomy, private ground: Ground, private puff: Puff, texSize: number) {
    const A = anatomy;
    const shell = this.shellMaterial(texSize), soft = this.limbMaterial(A.limb, 0.35), gill = this.limbMaterial(A.gill, 0.8);
    gill.side = THREE.DoubleSide;
    this.group.add(this.body);
    for (const p of A.plates()) {
      const mesh = new THREE.Mesh(p.geometry, shell); mesh.castShadow = mesh.receiveShadow = true;
      const holder = new THREE.Group(); holder.add(mesh);
      this.body.add(holder); this.plates.push({ mesh: holder, z: p.pivotZ });
    }
    const eye = new THREE.MeshPhysicalNodeMaterial({ vertexColors: true, roughness: 0.12, ior: EYE });
    for (const g of A.eyes()) { const e = new THREE.Mesh(g, eye); e.castShadow = true; this.plates[0].mesh.add(e); }

    // Soft underside that the legs hang from.
    const belly = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24).scale(A.belly.x, A.belly.y, A.belly.z).translate(0, A.belly.lift, A.belly.along ?? 0), soft);
    belly.castShadow = true; this.body.add(belly); this.belly = belly;
    // Rolled up, the folded legs and gills fill the ball. From outside they are only a dark mass in the gap.
    if (A.curl) { this.core = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 20), new THREE.MeshStandardNodeMaterial({ color: 0x1c130c, roughness: 0.75 })); this.core.visible = false; this.body.add(this.core); }

    A.legs.forEach((g, i) => {
      for (const side of [1, -1]) {
        this.legs.push({ side, z: g.z, size: g.size, fore: g.fore, gill: g.gill, hip: new THREE.Vector3(side * g.hipX, g.hipY, g.z), rest: new THREE.Vector3(side * g.restX, 0, g.restZ), foot: new THREE.Vector3(), from: new THREE.Vector3(), t: -1, last: 0, phase: i * WAVE + (side > 0 ? 0 : 0.5) });
      }
    });
    for (let i = 0; i < LEG_SEGMENTS.length; i++) {
      const m = new THREE.InstancedMesh(buildPodomere(i < 5), soft, this.legs.length);
      m.castShadow = m.receiveShadow = true; m.frustumCulled = false;
      this.podomeres.push(m); this.group.add(m);
    }
    this.gills = new THREE.InstancedMesh(buildGill(), gill, this.legs.length);
    this.gills.frustumCulled = false; this.gills.castShadow = true; this.group.add(this.gills);

    for (const f of A.feelers) for (const s of [1, -1]) {
      this.feelers.push(new Feeler(soft, new THREE.Vector3(s * f.root[0], f.root[1], f.root[2]), new THREE.Vector3(s * f.dir[0], f.dir[1], f.dir[2]), f.length, f.radius, s, f.rings));
    }
    for (const f of this.feelers) this.group.add(f.mesh);
    this.view = jointed(this.group, this.body, Math.max(2 * A.half, A.half + Math.max(0, ...A.feelers.map((f) => f.length))), A.half, () => { if (this.behind) { this.drawLegs(); this.updateFeelers(this.behind); this.behind = 0; } });
  }

  /** The head plate and the last one, for whatever is fastened to them. */
  get head(): THREE.Object3D { return this.plates[0].mesh; }
  /** Its feelers and gills, which hardly any fossil keeps. */ get uncertain(): THREE.Object3D[] { return [this.gills, ...this.feelers.map((f) => f.mesh)]; }
  get tail(): THREE.Object3D { return this.plates[this.plates.length - 1].mesh; }

  private shellMaterial(size: number): THREE.Material {
    const m = new THREE.MeshPhysicalNodeMaterial({ vertexColors: true, ior: HIDE, metalness: 0 });
    const t = texture(cuticleTexture(size), uv().mul(3)), f = texture(cuticleTexture(size), uv().mul(0.9));
    m.roughnessNode = t.a.mul(-0.2).add(0.6);
    const n = t.xy.sub(0.5).mul(0.3).add(f.xy.sub(0.5).mul(0.22));
    m.normalNode = normalView.add(cameraViewMatrix.mul(vec4(n.x, 0, n.y, 0)).xyz).normalize();
    // A fresh shell is pale and slightly see-through at the edges until it hardens.
    const hard = vertexColor().rgb.mul(t.a.mul(0.8).add(0.6)).mul(hollow(t.b, 0.7)), pale = mix(vec3(0.72, 0.6, 0.46), hard, 0.15);
    const z = positionLocal.z.add(attribute('bodyZ', 'float')), bite = vec2(positionLocal.x.sub(this.anatomy.width * 1.04), z.add(this.anatomy.half * 0.16)).length();
    const edge = this.scar.mul(this.anatomy.width * 0.31).mul(t.a.mul(0.35).add(0.82));
    const healed = float(1).sub(smoothstep(edge, edge.add(0.22), bite)).mul(this.scar.greaterThan(0.01).select(float(1), float(0)));
    m.colorNode = vec4(mix(mix(hard, pale, this.soft), vec3(0.035, 0.022, 0.014), healed.mul(0.85)), 1);
    m.emissiveNode = pale.mul(float(1).sub(normalView.dot(positionViewDirection).abs()).pow(2)).mul(this.soft).mul(0.2);
    m.maskNode = bite.greaterThan(edge).or(this.scar.lessThan(0.01));
    return m;
  }

  /** Thin limbs let some light through, so their edges glow a little. */
  private limbMaterial(color: number, glow: number): THREE.Material {
    const m = new THREE.MeshPhysicalNodeMaterial({ color, roughness: 0.4, ior: SOFT });
    const tint = vec3(...new THREE.Color(color).toArray()), rim = float(1).sub(normalView.dot(positionViewDirection).abs()).pow(2.5);
    m.emissiveNode = tint.mul(rim).mul(glow * 0.28).mul(mix(float(0.35), float(1), normalWorld.y.mul(0.5).add(0.5)));
    m.colorNode = vec4(tint.mul(mix(float(0.7), float(1.15), positionLocal.x.clamp(0, 1))), 1);
    return m;
  }

  place(x: number, z: number, yaw: number): void {
    this.position.set(x, this.ground.height(x, z) + this.anatomy.ride * this.size, z); this.yaw = yaw; this.velocity.set(0, 0, 0); this.altitude = this.rise = this.turn = this.digging = this.swimming = 0; this.stamina = 1;
    this.pose(); for (const l of this.legs) { l.t = -1; this.target(l, 0, l.foot); }
    for (const f of this.feelers) f.reset();
  }

  /** Where a foot wants to stand, in world space, allowing for how far the body moves during the stance. */
  private target(l: Leg, lead: number, out: THREE.Vector3): THREE.Vector3 {
    out.copy(l.rest); this.bend(out, l.z); out.applyMatrix4(this.body.matrixWorld);
    out.x += this.velocity.x * lead; out.z += this.velocity.z * lead;
    out.y = this.ground.height(out.x, out.z) + 0.03 * this.size;
    return out;
  }

  /** Moves a body-space point with the flexing body. */
  private bend(p: THREE.Vector3, z: number): void {
    const ay = this.bendYaw * z, ap = this.bendPitch * z, dz = p.z - z;
    p.x += (this.bendYaw * z * z) / 2 + Math.sin(ay) * dz;
    p.y -= (this.bendPitch * z * z) / 2 + Math.sin(ap) * dz;
  }

  private pose(): void {
    const h = (f: number, s: number) => this.ground.height(this.position.x + Math.sin(this.yaw) * f + Math.cos(this.yaw) * s, this.position.z + Math.cos(this.yaw) * f - Math.sin(this.yaw) * s);
    const reach = this.anatomy.half * 0.667 * this.size, wide = this.anatomy.width * 0.78 * this.size;
    const front = h(reach, 0), back = h(-reach, 0), right = h(0, wide), left = h(0, -wide);
    const flat = 1 - this.swimming * 0.85;
    const pitch = clamp(Math.atan2(front - back, reach * 2), -0.6 + 0.35 * this.digging, 0.6) * flat - this.digging * 0.1 + this.swimming * 0.08;
    const roll = Math.atan2(right - left, wide * 2) * flat;
    const f = new THREE.Vector3(Math.sin(this.yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(this.yaw) * Math.cos(pitch));
    const r = new THREE.Vector3(Math.cos(this.yaw), Math.tan(roll), -Math.sin(this.yaw)).normalize();
    const u = new THREE.Vector3().crossVectors(f, r).normalize();
    this.up.copy(u); r.crossVectors(u, f).normalize();
    const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(r, u, f));
    this.body.quaternion.copy(q); this.body.position.copy(this.position); this.body.scale.setScalar(this.size);
    if (this.tremble > 0) { this.body.rotateZ(Math.sin(this.time * 31) * 0.035 * this.tremble); this.body.rotateX(Math.sin(this.time * 9) * 0.05 * this.tremble); }
    this.body.updateMatrixWorld(true);
  }

  /** Its shape as a row of round lumps, for other animals to bump into. */
  lumps(): Float32Array {
    const A = this.anatomy, w = A.width * this.size * 0.8, h = Math.min(w, A.half * this.size * 0.35), a = A.half * this.size - h, s = Math.sin(this.yaw), c = Math.cos(this.yaw), out = new Float32Array(20), p = this.position;
    for (let i = 0; i < 5; i++) { const t = (i / 2 - 1) * a; out.set([p.x + s * t, p.y, p.z + c * t, h], i * 4); } return out;
  }

  /**
   * The player's way of meeting something solid: it comes to rest right against it, or slides along it. Nothing turns it, throws it
   * back or carries it on afterwards. Only the part of its speed that goes into the thing is lost.
   */
  private press(dt: number, firm: Firm, from: THREE.Vector3, was: number): void {
    const A = this.anatomy, S = this.size, p = this.position, v = this.velocity, free = { x: p.x, z: p.z };
    const hold = (q: { x: number; z: number }, yaw: number, others: Lumps[]) => firm.sponges.brace(q, yaw, A.half * S, A.width * S, p.y - 0.6 * S, p.y + 1.1 * S, others, true, firm.low);
    const held = hold(p, this.yaw, firm.others); if (!held.hit) { this.slid.x = this.slid.z = 0; return; }
    // Wedged between two things: stay where there was room, and turn only if there is room to turn.
    if (!held.fits) { const q = { x: from.x, z: from.z }; if (hold(q, this.yaw, []).fits) { p.x = q.x; p.z = q.z; } else { q.x = from.x; q.z = from.z; if (hold(q, was, []).fits) { p.x = q.x; p.z = q.z; this.yaw = was; this.turn = 0; } } }
    let nx = p.x - free.x, nz = p.z - free.z; const n = Math.hypot(nx, nz); if (n < 1e-6) return; nx /= n; nz /= n;
    // An overlap that came from growing, or from something walking into it, is eased out rather than thrown out.
    const most = Math.max(Math.hypot(v.x, v.z) * 1.05, A.walk * Math.pow(S, 0.35) * 0.6) * dt; if (n > most) { p.x = free.x + nx * most; p.z = free.z + nz * most; }
    const into = v.x * nx + v.z * nz; if (into < 0) { v.x -= nx * into; v.z -= nz * into; }
    // Pushed back and forth between two branches, it stands still instead of shivering.
    const mx = p.x - from.x, mz = p.z - from.z; if (mx * this.slid.x + mz * this.slid.z < 0 && hold({ x: from.x, z: from.z }, this.yaw, firm.others).fits) { p.x = from.x; p.z = from.z; } else { this.slid.x = mx; this.slid.z = mz; }
  }
  /** The last step taken along something solid. */
  private slid = { x: 0, z: 0 };

  /** Keeps every part of the body, nose to tail, out of whatever is solid. */
  private brace(dt: number, firm: Firm, from: THREE.Vector3, was: number): void {
    if (firm.press) { this.press(dt, firm, from, was); return; }
    const A = this.anatomy, S = this.size, p = this.position, free = { x: p.x, z: p.z }, most = 0.9 * dt;
    const hold = (q: { x: number; z: number }, yaw: number, others: Lumps[], stiff = false) => firm.sponges.brace(q, yaw, A.half * S, A.width * S, p.y - 0.6 * S, p.y + 1.1 * S, others, stiff);
    let held = hold(p, this.yaw, firm.others); if (!held.hit) return;
    // Never swung round in one go: what turning cannot do in time, stepping aside does.
    if (Math.abs(held.yaw - this.yaw) > most) { p.x = free.x; p.z = free.z; held = hold(p, this.yaw + clamp(held.yaw - this.yaw, -most, most), firm.others, true); }
    // Too narrow a gap, or pressed by another animal: stay where there was room.
    if (!held.fits) { const q = { x: from.x, z: from.z }, r = hold(q, was, []); if (r.fits) { p.x = q.x; p.z = q.z; held = r; } }
    // Stop leaning on it: a turn that was blocked dies away, and the legs step only as far as the body really moved.
    if ((held.yaw - this.yaw) * this.turn < 0) this.turn *= Math.exp(-30 * dt); this.yaw = held.yaw;
    const k = 1 - Math.exp(-12 * dt), top = A.run * 1.2; this.velocity.x += ((p.x - from.x) / dt - this.velocity.x) * k; this.velocity.z += ((p.z - from.z) / dt - this.velocity.z) * k; const v = Math.hypot(this.velocity.x, this.velocity.z); if (v > top) this.velocity.multiplyScalar(top / v);
  }

  /** `show` false moves the animal without working out its limbs, for one that is out of view. */
  update(dt: number, input: Input, limit: Limit, show = true, firm?: Firm): void {
    this.time += dt; const S = this.size, A = this.anatomy, quick = Math.pow(S, 0.35) * this.pace;
    const amount = Math.min(1, Math.hypot(input.x, input.z)), moving = amount > 0.05;
    const swim = input.swim && this.stamina > 0.02 && !input.dig;
    this.swimming = damp(this.swimming, swim || this.altitude > 0.5 ? 1 : 0, 6, dt);
    this.digging = damp(this.digging, input.dig && this.altitude < 0.4 ? 1 : 0, 5, dt);
    this.stamina = clamp(this.stamina + (swim ? -dt / 5 : this.altitude < 0.2 ? dt / 6 : 0));

    // Turn towards the direction asked for, then move along the body axis.
    let speed = 0;
    if (moving) {
      const diff = wrapAngle(Math.atan2(input.x, input.z) - this.yaw), rate = lerp(A.turn, A.turn * 0.73, this.swimming);
      const spin = clamp(diff * 4, -rate, rate) * this.nimble; this.turn = damp(this.turn, spin, 8, dt);
      speed = amount * quick * lerp(input.run ? A.run : A.walk, A.swim, this.swimming) * (1 - (A.plough?.drag ?? 0.72) * this.digging) * Math.max(0.12, Math.cos(diff)); if (input.back) speed = -amount * quick * A.walk * 0.7;
    } else this.turn = damp(this.turn, 0, 8, dt);
    const was = this.yaw; this.yaw += this.turn * dt;
    const k = this.swimming > 0.5 ? 2 : 7;
    this.velocity.x = damp(this.velocity.x, Math.sin(this.yaw) * speed, k, dt);
    this.velocity.z = damp(this.velocity.z, Math.cos(this.yaw) * speed, k, dt);
    const from = this.position.clone(); this.position.x += this.velocity.x * dt; this.position.z += this.velocity.z * dt;
    if (firm) this.brace(dt, firm, from, was); limit(this.position, A.width * 0.82 * S);

    this.rise = damp(this.rise, swim ? (6.5 * Math.sqrt(S) - this.altitude) * 1.7 : -3.4, swim ? 4 : 2, dt);
    this.altitude = Math.max(0, this.altitude + this.rise * dt); if (this.altitude === 0) this.rise = Math.max(0, this.rise);
    const g = this.ground, x = this.position.x, z = this.position.z, fx = Math.sin(this.yaw) * A.half * 0.61 * S, fz = Math.cos(this.yaw) * A.half * 0.61 * S;
    const floor = (g.height(x, z) * 2 + g.height(x + fx, z + fz) + g.height(x - fx, z - fz)) / 4;
    const bob = this.swimming * Math.sin(this.time * 2.1) * 0.12 * S;
    const wantY = floor + (A.ride - 0.3 * this.digging - 0.12 * this.feeding + (A.curl?.lift ?? 0) * this.rolled) * S + this.altitude + bob;
    this.position.y = this.altitude > 0.05 ? wantY : damp(this.position.y, wantY, 14, dt);

    this.bendYaw = damp(this.bendYaw, clamp(this.turn * 0.028, -0.07, 0.07), 6, dt);
    const flex = this.tremble * 0.06 * Math.sin(this.time * 4) + this.swimming * (0.028 + 0.03 * Math.sin(this.time * 7)) - this.digging * 0.05;
    this.bendPitch = damp(this.bendPitch, flex, 12, dt);
    this.pose();

    if (this.digging > 0.5) {
      // An animal that stays put works its whole length into the mud; one that walks cuts with its head.
      const plough = A.plough, still = plough ? 1 - clamp(Math.hypot(this.velocity.x, this.velocity.z) / (A.walk * quick * 0.3)) : 0, ahead = lerp(plough?.ahead ?? 1.1, 1.9 * Math.sin(this.time * 7), still) * S, dx = x + Math.sin(this.yaw) * ahead, dz = z + Math.cos(this.yaw) * ahead;
      g.dig(dx, dz, Math.max(1.15, (plough?.radius ?? 2.1) * S), dt * (plough ? plough.rate * Math.sqrt(Math.min(1, S / 5)) : 0.75), plough ? 0.3 + 0.75 * S : undefined);
      if (Math.random() < dt * 34) {
        const s = Math.random() < 0.5 ? -1 : 1, w = (1.5 + Math.random() * 1.2) * S, l = (Math.random() - 0.5) * 5 * S;
        const px = x + Math.cos(this.yaw) * s * w + Math.sin(this.yaw) * l, pz = z - Math.sin(this.yaw) * s * w + Math.cos(this.yaw) * l;
        this.puff(px, g.height(px, pz) + 0.15 * S, pz, 0.35 + 0.65 * S);
      }
    }
    watch.see?.(this, 0, { x: this.position.x, y: this.position.y, z: this.position.z, length: show ? A.half * 2 * S : 0, yaw: this.yaw, pitch: 0, phase: this.gait * 6.283, effort: this.swimming, act: this.rolled, bend: this.bendYaw * 5, roll: 0 });
    if (!show) return;
    this.updateLegs(dt); this.updatePlates(); if (this.view.seen) { this.drawLegs(); this.updateFeelers(dt, firm); this.behind = 0; } else { this.behind = dt; for (const f of this.feelers) f.reset(); }
  }

  /** The empty shell this animal leaves behind when it moults, as a still object. */
  shed(material: THREE.Material): THREE.Group {
    const g = new THREE.Group(); g.position.copy(this.body.position); g.quaternion.copy(this.body.quaternion); g.scale.copy(this.body.scale);
    this.plates.forEach((p, i) => {
      const m = new THREE.Mesh(wholeOf(p.mesh.children[0] as THREE.Mesh), material); m.castShadow = m.receiveShadow = true;
      // The head comes loose first and tips forwards, which is how the animal gets out.
      m.position.copy(p.mesh.position); m.rotation.copy(p.mesh.rotation); if (i === 0) { m.position.y += 0.25; m.position.z += 0.35; m.rotation.x -= 0.5; } else m.position.y -= 0.3;
      g.add(m);
    });
    return g;
  }

  private updatePlates(): void {
    const show = this.rolled < 0.45; this.gills.visible = show; for (const p of this.podomeres) p.visible = show; for (const f of this.feelers) f.mesh.visible = show; this.belly.scale.setScalar(Math.max(0.01, 1 - this.rolled * 1.3)); this.belly.visible = this.rolled < 0.75; if (this.core) this.core.visible = this.rolled > 0.6;
    if (this.anatomy.curl && this.rolled > 0.002) { this.coil(this.anatomy.curl, this.rolled); return; }
    for (const p of this.plates) {
      const v = new THREE.Vector3(0, 0, p.z); this.bend(v, p.z);
      p.mesh.scale.z = 1; p.mesh.position.copy(v); p.mesh.rotation.set(this.bendPitch * p.z, this.bendYaw * p.z, 0);
    }
  }

  /** Bends the body joint by joint until the tail shield closes against the head from below. */
  private coil(c: NonNullable<Anatomy['curl']>, k: number): void {
    const P = this.plates, n = P.length - 1, step = (c.turn * k) / n, first = P[0].z, seg = (first - P[n].z) / (n - 1); let a = (c.turn - Math.PI) * 0.5 * k, y = c.hinge, z = first - c.back * k;
    const set = (i: number, py: number, pz: number) => { P[i].mesh.position.set(0, py - Math.cos(a) * c.hinge, pz - Math.sin(a) * c.hinge); P[i].mesh.rotation.set(a, 0, 0); };
    set(0, y, z);
    for (let i = 1; i < n; i++) { a -= step; const y2 = y + Math.sin(a) * seg, z2 = z - Math.cos(a) * seg; set(i, (y + y2) / 2, (z + z2) / 2); P[i].mesh.scale.z = 1 + 0.6 * k; y = y2; z = z2; }
    a -= step; set(n, y, z);
    const top = P[0].mesh.position, low = P[n].mesh.position, A = this.anatomy, full = smooth(0.6, 1, k); this.core!.position.set(0, (top.y + low.y) / 2 + c.hinge * 0.1, (top.z + low.z) / 2 + A.half * 0.16); this.core!.scale.set(A.width * 0.76, Math.max(0.05, Math.abs(top.y - low.y) * 0.5 + c.hinge * 0.35), A.half * 0.29).multiplyScalar(Math.max(0.01, full));
  }

  private updateLegs(dt: number): void {
    const S = this.size, A = this.anatomy, speed = (Math.hypot(this.velocity.x, this.velocity.z) / S) + Math.abs(this.turn) * A.width * 0.7;
    const active = speed > 0.35 && this.swimming < 0.5, shovel = this.digging > 0.4;
    let freq = this.swimming > 0.5 ? 2.6 : shovel ? 2.4 : clamp(speed / A.stride, 0.9, 5.5);
    this.step = damp(this.step, freq, 5, dt); if (this.alone) freq = this.step; this.gait += dt * freq;
    const swingTime = SWING / freq, lead = active ? ((1 - SWING) / freq) * 0.5 : 0;
    const b = B, hip = HIP, aim = AIM, world = this.body.matrixWorld, inverse = INVERSE.copy(world).invert(); this.striding = active;
    this.legs.forEach((l, n) => {
      const phase = (((this.gait - l.phase) % 1) + 1) % 1, crossed = phase < l.last; l.last = phase;
      this.target(l, lead, aim);
      if (this.swimming > 0.5) {
        // Paddle: power stroke back, recovery forwards, passing along the body as a wave.
        const s = phase * Math.PI * 2;
        aim.copy(l.rest); aim.x *= 0.92; aim.z += Math.cos(s) * 0.62 - 0.35; aim.y = -0.5 + Math.sin(s) * 0.24;
        this.bend(aim, l.z); aim.applyMatrix4(world);
        l.foot.lerp(aim, 1 - Math.exp(-18 * dt)); l.t = -1;
      } else if ((shovel || (this.feeding > 0.4 && l.z > 0)) && Math.abs(l.z) < A.half * 0.72) {
        const s = phase * Math.PI * 2;
        const out = shovel ? 0.35 : -0.75; // digging throws mud outwards, feeding pulls food in to the midline
        aim.x += (Math.sin(this.yaw) * Math.cos(s) * 0.5 + Math.cos(this.yaw) * l.side * out) * S; aim.z += (Math.cos(this.yaw) * Math.cos(s) * 0.5 - Math.sin(this.yaw) * l.side * out) * S; aim.y += (Math.max(0, Math.sin(s)) * 0.4 - (shovel ? 0.12 : 0)) * S;
        l.foot.lerp(aim, 1 - Math.exp(-20 * dt)); l.t = -1;
      } else {
        const off = Math.hypot(l.foot.x - aim.x, l.foot.z - aim.z);
        if (l.t < 0 && ((active && crossed) || off > (active ? A.stride * 0.97 : 0.5) * l.size * S)) { l.t = 0; l.from.copy(l.foot); }
        if (l.t >= 0) {
          l.t += dt / swingTime;
          const t = Math.min(1, l.t), e = t * t * (3 - 2 * t);
          l.foot.lerpVectors(l.from, aim, e); l.foot.y += Math.sin(Math.PI * t) * 0.42 * l.size * S * (A.ride / 0.72);
          if (l.t >= 1) {
            l.t = -1; this.steps++;
            if (speed > 5.5 && n % 4 === 0) this.puff(aim.x, aim.y + 0.05, aim.z, 0.3 * Math.min(1.4, S * A.half / 3.6));
          }
        } else l.foot.y = this.ground.height(l.foot.x, l.foot.z) + 0.03 * S;
      }

      hip.copy(l.hip); this.bend(hip, l.z); hip.applyMatrix4(world);
      const length = A.legLength * l.size * S;
      // Never let a planted foot stretch the leg: slide it back within reach.
      // On heaped-up mud, fold the leg under the shell instead of through it.
      this.planted(l, hip, inverse, b); if (b.length() > length * 0.985) { b.setLength(length * 0.985); l.foot.copy(hip).add(b); }
    });
  }

  /** The way from the hip of a leg to its foot. */
  private planted(l: Leg, hip: THREE.Vector3, inverse: THREE.Matrix4, b: THREE.Vector3): void { b.copy(l.foot).applyMatrix4(inverse); if (b.y > -0.16) { b.y = -0.16; b.applyMatrix4(this.body.matrixWorld); } else b.copy(l.foot); b.sub(hip); }

  /** Bends every leg between its hip and its foot, and lays its gill over it. */
  private drawLegs(): void {
    const S = this.size, A = this.anatomy, active = this.striding, world = this.body.matrixWorld, inverse = INVERSE.copy(world).invert(), a = V1, b = B, hip = HIP, out = V2, upv = V3, side = V4, m = M, dir = V5, nrm = V6, thick = V7;
    const back = V8.set(0, 0, -1).applyQuaternion(this.body.quaternion), J = this.joints;
    // Under a broad flat back the joints stay below its rim, and rise only once they are out from under it.
    const at = (l: Leg, i: number, v: THREE.Vector3) => { v.copy(hip).addScaledVector(out, J[i * 2]).addScaledVector(upv, J[i * 2 + 1]); if (A.lid) { v.applyMatrix4(inverse); v.y = Math.min(v.y, A.lid.y - A.legWidth * l.size * 0.6 - this.swimming * 0.1 - (this.bendPitch * v.z * v.z) / 2 /* the back bends */ + Math.max(0, Math.abs(v.x) - A.lid.wide) * 0.45 * (1 - this.swimming)); v.applyMatrix4(world); } return v; };
    this.legs.forEach((l, n) => {
      const phase = l.last, length = A.legLength * l.size * S; hip.copy(l.hip); this.bend(hip, l.z); hip.applyMatrix4(world); this.planted(l, hip, inverse, b); if (b.length() > length * 0.985) b.setLength(length * 0.985);
      // The leg bends in a plane that leans further back the more it is folded, so the knees stay under the shell.
      const reach = Math.max(b.length(), length * 0.35), lean = lerp(1.5, 0.75, smooth(0.6, 0.97, reach / length));
      out.copy(b).normalize();
      upv.copy(this.up).multiplyScalar(Math.cos(lean)).addScaledVector(back, Math.sin(lean) * (l.fore ? -1 : 1));
      upv.addScaledVector(out, -upv.dot(out)).normalize();
      side.crossVectors(out, upv).normalize();
      solveLeg(reach, 0, length, this.joints);
      at(l, 0, a);
      for (let i = 0; i < LEG_SEGMENTS.length; i++) {
        at(l, i + 1, b);
        const len = dir.copy(b).sub(a).length(); dir.divideScalar(len);
        nrm.crossVectors(side, dir); const w = A.legWidth * S * l.size * lerp(1, 0.32, i / 6);
        m.makeBasis(dir.multiplyScalar(len * 1.04), nrm.multiplyScalar(w * 1.25), thick.copy(side).multiplyScalar(w)).setPosition(a);
        this.podomeres[i].setMatrixAt(n, m); a.copy(b);
      }
      // Gill branch: hinged on the first leg joint, lying back over the leg and beating with it.
      at(l, 1, a);
      const beat = Math.sin((phase - 0.15) * Math.PI * 2) * (0.1 + 0.3 * this.swimming + (active ? 0.08 : 0)) + Math.sin(this.time * 1.7 - n * 0.35) * 0.05;
      const g = V5.set(l.side * 0.94, -0.02 + Math.max(-0.1, beat) * 0.35, -0.75 + beat).normalize().applyQuaternion(this.body.quaternion);
      const gn = V6.set(0, 1, 0.1).applyQuaternion(this.body.quaternion), gs = V7.crossVectors(g, gn).normalize(); gn.crossVectors(gs, g);
      if (l.side < 0) gs.negate();
      const gl = l.gill ? A.gillLength * l.size * S : 0;
      m.makeBasis(g.multiplyScalar(gl), gn.multiplyScalar(gl), gs.multiplyScalar(gl)).setPosition(a);
      this.gills.setMatrixAt(n, m);
    });
    for (const p of this.podomeres) p.instanceMatrix.needsUpdate = true;
    this.gills.instanceMatrix.needsUpdate = true;
  }

  private updateFeelers(dt: number, firm?: Firm): void {
    const trail = smooth(0.2, 1, this.swimming), speed = Math.hypot(this.velocity.x, this.velocity.z), p = this.position, reach = this.anatomy.half * this.size * 2.4;
    // The feelers bend aside where they touch a sponge.
    const touch: number[] = []; if (firm) for (const l of firm.sponges.near(p, reach)) for (let i = 0; i < l.length; i += 4) if (Math.hypot(l[i] - p.x, l[i + 2] - p.z) < reach + l[i + 3] && Math.abs(l[i + 1] - p.y) < 3 * this.size + l[i + 3]) touch.push(l[i], l[i + 1], l[i + 2], l[i + 3]);
    for (const f of this.feelers) f.update(dt, this.time, this.body, this.ground, trail, speed, this.size, (p, z) => this.bend(p, z), touch);
  }
}

const SIDES = 7, ROUND = Float64Array.from({ length: (SIDES + 1) * 2 }, (_, i) => (i % 2 ? Math.sin : Math.cos)(((i >> 1) / SIDES) * Math.PI * 2));
/** An antenna or tail feeler: a springy chain of many short rings. */
class Feeler {
  readonly mesh: THREE.Mesh;
  private pts: THREE.Vector3[] = []; private old: THREE.Vector3[] = [];
  private pos: THREE.BufferAttribute; private nor: THREE.BufferAttribute;
  private readonly links = 24; private readonly sides = SIDES;
  private ready = false;

  constructor(material: THREE.Material, private root: THREE.Vector3, private dir: THREE.Vector3, private length: number, private radius: number, private side: number, private rings: number) {
    dir.normalize();
    for (let i = 0; i <= this.links; i++) { this.pts.push(new THREE.Vector3()); this.old.push(new THREE.Vector3()); }
    const g = new THREE.BufferGeometry(), count = (this.rings + 1) * (this.sides + 1), idx: number[] = [];
    this.pos = new THREE.BufferAttribute(new Float32Array(count * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.nor = new THREE.BufferAttribute(new Float32Array(count * 3), 3).setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < this.rings; i++) for (let k = 0; k < this.sides; k++) {
      const a = i * (this.sides + 1) + k, b = a + 1, c = a + this.sides + 1, d = c + 1; idx.push(a, b, c, b, d, c);
    }
    g.setAttribute('position', this.pos); g.setAttribute('normal', this.nor); g.setIndex(idx);
    this.mesh = new THREE.Mesh(g, material); this.mesh.castShadow = true; this.mesh.frustumCulled = false;
  }

  reset(): void { this.ready = false; }

  update(dt: number, time: number, body: THREE.Object3D, ground: Ground, trail: number, speed: number, size: number, bend: (p: THREE.Vector3, z: number) => void, touch: number[]): void {
    const n = this.links, step = (this.length * size) / n, front = this.dir.z > 0, goal = V1, root = V2.copy(this.root), v = V3, loose = Math.pow(0.02, dt);
    bend(root, root.z); root.applyMatrix4(body.matrixWorld);
    const sweep = Math.sin(time * 0.9 + this.side * 1.3) * 0.22 + Math.sin(time * 2.3 + this.side) * 0.07;
    // The rest shape: arching out and forwards, or streaming back along the body when swimming.
    const shape = V4.copy(root), d = V5;
    for (let i = 0; i <= n; i++) {
      const t = i / n, spread = this.side * ((front ? 0.42 : 0.28) + sweep + t * (front ? 0.75 : 0.25)) * (1 - trail * 0.35);
      const back = front ? trail * smooth(0, 0.6, t) * 2.0 : 0;
      d.set(Math.sin(spread + this.side * back), front ? smooth(0.1, 0.35, t) * (0.3 * Math.sin(t * 3 + time * 1.4) + 0.3) - 0.03 - t * 0.35 : 0.08, Math.cos(spread + this.side * back) * (front ? 1 : -1)).normalize();
      d.applyQuaternion(body.quaternion);
      if (i > 0) shape.addScaledVector(d, step);
      goal.copy(shape);
      const p = this.pts[i], o = this.old[i];
      if (!this.ready) { p.copy(goal); o.copy(goal); continue; }
      if (i === 0) { p.copy(root); continue; }
      v.copy(p).sub(o).multiplyScalar(loose); o.copy(p); p.add(v);
      p.lerp(goal, 1 - Math.exp(-lerp(26, 6 + speed * 0.3, t) * dt));
      const floor = ground.height(p.x, p.z) + 0.08 * size; if (p.y < floor) p.y = floor;
      for (let k = 0; k < touch.length; k += 4) { v.set(p.x - touch[k], p.y - touch[k + 1], p.z - touch[k + 2]); const l = v.length(), r = touch[k + 3] + 0.05; if (l < r && l > 1e-4) p.addScaledVector(v, (r - l) / l); }
    }
    this.ready = true;
    for (let i = 1; i <= n; i++) { v.copy(this.pts[i]).sub(this.pts[i - 1]).setLength(step); this.pts[i].copy(this.pts[i - 1]).add(v); }
    this.skin(size);
  }

  private skin(size: number): void {
    const P = this.pos.array as Float32Array, Nn = this.nor.array as Float32Array;
    const p = V1, t = V2, a = V3, b = V4, up = V5.set(0, 1, 0), ring = ROUND;
    for (let i = 0; i <= this.rings; i++) {
      const u = i / this.rings, f = Math.min(this.links - 1e-6, u * this.links), k0 = Math.floor(f), w = f - k0, W = this.pts;
      // The point and the slope of a Catmull-Rom curve, as shares of the four links around it.
      const p0 = W[Math.max(0, k0 - 1)], p1 = W[k0], p2 = W[k0 + 1], p3 = W[Math.min(this.links, k0 + 2)], w2 = w * w, w3 = w2 * w;
      const q0 = -w / 2 + w2 - w3 / 2, q1 = 1 - 2.5 * w2 + 1.5 * w3, q2 = w / 2 + 2 * w2 - 1.5 * w3, q3 = (w3 - w2) / 2, s0 = -0.5 + 2 * w - 1.5 * w2, s1 = -5 * w + 4.5 * w2, s2 = 0.5 + 4 * w - 4.5 * w2, s3 = 1.5 * w2 - w;
      p.set(p0.x * q0 + p1.x * q1 + p2.x * q2 + p3.x * q3, p0.y * q0 + p1.y * q1 + p2.y * q2 + p3.y * q3, p0.z * q0 + p1.z * q1 + p2.z * q2 + p3.z * q3); t.set(p0.x * s0 + p1.x * s1 + p2.x * s2 + p3.x * s3, p0.y * s0 + p1.y * s1 + p2.y * s2 + p3.y * s3, p0.z * s0 + p1.z * s1 + p2.z * s2 + p3.z * s3);
      a.crossVectors(up, t).normalize(); b.crossVectors(t, a);
      const r = this.radius * size * lerp(1, 0.16, u) * (i % 2 ? 1 : 0.8);
      for (let k = 0; k <= this.sides; k++) {
        const x = ring[k * 2], y = ring[k * 2 + 1], o = (i * (this.sides + 1) + k) * 3, nx = a.x * x + b.x * y, ny = a.y * x + b.y * y, nz = a.z * x + b.z * y;
        Nn[o] = nx; Nn[o + 1] = ny; Nn[o + 2] = nz; P[o] = p.x + nx * r; P[o + 1] = p.y + ny * r; P[o + 2] = p.z + nz * r;
      }
    }
    this.pos.needsUpdate = this.nor.needsUpdate = true;
  }
}
