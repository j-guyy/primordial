import * as THREE from 'three/webgpu';
import { cameraViewMatrix, normalView, normalWorld, positionLocal, texture, uv, vec3, vec4, float, mix, positionViewDirection, vertexColor } from 'three/tsl';
import { clamp, damp, lerp, smooth, wrapAngle } from '../core/noise.ts';
import { cuticleTexture } from '../world/textures.ts';
import { OLENOIDES } from '../data/olenoides.ts';
import { axisHalf, buildEye, buildGill, buildPlates, buildPodomere, HALF, halfWidth, HEAD_Z, SEGMENT_LENGTH, TAIL_Z } from './shell.ts';
import { LEG_SEGMENTS, solveLeg } from './chain.ts';

const LEG_LENGTH = 2.32, RIDE = 0.72, SWING = 0.36, WAVE = 0.13;
const WALK = OLENOIDES.walkSpeed.value;

export interface Input { x: number; z: number; run: boolean; swim: boolean; dig: boolean }
export interface Ground { height(x: number, z: number): number; dig(x: number, z: number, r: number, amount: number): void }
export type Puff = (x: number, y: number, z: number, strength: number) => void;

interface Leg {
  side: number; z: number; size: number; hip: THREE.Vector3; rest: THREE.Vector3;
  foot: THREE.Vector3; from: THREE.Vector3; t: number; phase: number; last: number;
}

export class Trilobite {
  readonly group = new THREE.Group();
  readonly position = new THREE.Vector3();
  readonly velocity = new THREE.Vector3();
  yaw = 0; altitude = 0; stamina = 1; digging = 0; swimming = 0; steps = 0;
  private body = new THREE.Group();
  private plates: { mesh: THREE.Object3D; z: number }[] = [];
  private legs: Leg[] = [];
  private podomeres: THREE.InstancedMesh[] = [];
  private gills: THREE.InstancedMesh;
  private feelers: Feeler[] = [];
  private gait = 0; private time = 0; private rise = 0; private turn = 0; private bendYaw = 0; private bendPitch = 0;
  private up = new THREE.Vector3(0, 1, 0);
  private joints = new Float32Array(16);

  constructor(private ground: Ground, private puff: Puff, texSize: number) {
    const shell = this.shellMaterial(texSize), soft = this.limbMaterial(0x6d5733, 0.35), gill = this.limbMaterial(0x7a4b36, 0.8);
    gill.side = THREE.DoubleSide;
    this.group.add(this.body);
    for (const p of buildPlates()) {
      const mesh = new THREE.Mesh(p.geometry, shell); mesh.castShadow = mesh.receiveShadow = true;
      const holder = new THREE.Group(); holder.add(mesh);
      this.body.add(holder); this.plates.push({ mesh: holder, z: p.pivotZ });
    }
    const eye = new THREE.MeshPhysicalNodeMaterial({ vertexColors: true, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.08 });
    for (const s of [1, -1]) { const e = new THREE.Mesh(buildEye(s), eye); e.castShadow = true; this.plates[0].mesh.add(e); }

    // Soft underside that the legs hang from.
    const belly = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24).scale(0.62, 0.3, HALF * 0.86).translate(0, 0.24, 0), soft);
    belly.castShadow = true; this.body.add(belly);

    const { head, thorax, tail } = OLENOIDES.legPairs.value;
    const rows: [number, number][] = [];
    for (let i = 0; i < head; i++) rows.push([HEAD_Z + 1.35 - i * 0.44, 0.8 + i * 0.07]);
    for (let i = 0; i < thorax; i++) rows.push([HEAD_Z - (i + 0.5) * SEGMENT_LENGTH, 1]);
    for (let i = 0; i < tail; i++) rows.push([TAIL_Z - 0.2 - i * 0.3, lerp(0.9, 0.42, i / (tail - 1))]);
    rows.forEach(([z, size], i) => {
      for (const side of [1, -1]) {
        const hip = new THREE.Vector3(side * axisHalf(z) * 0.72, 0.1, z);
        const rest = new THREE.Vector3(side * (halfWidth(z) * 0.8 + 0.34 * size), 0, z - 0.12 + (z > HEAD_Z ? 0.35 : z < TAIL_Z ? -0.25 : 0));
        this.legs.push({ side, z, size, hip, rest, foot: new THREE.Vector3(), from: new THREE.Vector3(), t: -1, last: 0, phase: i * WAVE + (side > 0 ? 0 : 0.5) });
      }
    });
    for (let i = 0; i < LEG_SEGMENTS.length; i++) {
      const m = new THREE.InstancedMesh(buildPodomere(i < 5), soft, this.legs.length);
      m.castShadow = m.receiveShadow = true; m.frustumCulled = false;
      this.podomeres.push(m); this.group.add(m);
    }
    this.gills = new THREE.InstancedMesh(buildGill(), gill, this.legs.length);
    this.gills.frustumCulled = false; this.gills.castShadow = true; this.group.add(this.gills);

    for (const s of [1, -1]) {
      this.feelers.push(new Feeler(soft, new THREE.Vector3(s * 0.5, -0.03, HALF - 0.6), new THREE.Vector3(s * 0.55, 0.1, 1), 4.6, 0.07, s));
      this.feelers.push(new Feeler(soft, new THREE.Vector3(s * 0.16, 0.16, -HALF + 0.35), new THREE.Vector3(s * 0.32, 0.02, -1), 2.7, 0.065, s));
    }
    for (const f of this.feelers) this.group.add(f.mesh);
  }

  private shellMaterial(size: number): THREE.Material {
    const m = new THREE.MeshPhysicalNodeMaterial({ vertexColors: true, clearcoat: 0.28, clearcoatRoughness: 0.42, metalness: 0 });
    const t = texture(cuticleTexture(size), uv().mul(3)), f = texture(cuticleTexture(size), uv().mul(0.9));
    m.roughnessNode = t.a.mul(-0.2).add(0.68);
    const n = t.xy.sub(0.5).mul(0.3).add(f.xy.sub(0.5).mul(0.22));
    m.normalNode = normalView.add(cameraViewMatrix.mul(vec4(n.x, 0, n.y, 0)).xyz).normalize();
    m.colorNode = vec4(vertexColor().rgb.mul(t.a.mul(0.8).add(0.6)), 1);
    return m;
  }

  /** Thin limbs let some light through, so their edges glow a little. */
  private limbMaterial(color: number, glow: number): THREE.Material {
    const m = new THREE.MeshPhysicalNodeMaterial({ color, roughness: 0.42, clearcoat: 0.4, clearcoatRoughness: 0.3 });
    const tint = vec3(...new THREE.Color(color).toArray()), rim = float(1).sub(normalView.dot(positionViewDirection).abs()).pow(2.5);
    m.emissiveNode = tint.mul(rim).mul(glow * 0.28).mul(mix(float(0.35), float(1), normalWorld.y.mul(0.5).add(0.5)));
    m.colorNode = vec4(tint.mul(mix(float(0.7), float(1.15), positionLocal.x.clamp(0, 1))), 1);
    return m;
  }

  place(x: number, z: number, yaw: number): void {
    this.position.set(x, this.ground.height(x, z) + RIDE, z); this.yaw = yaw;
    this.pose(); for (const l of this.legs) this.target(l, 0, l.foot);
  }

  /** Where a foot wants to stand, in world space, allowing for how far the body moves during the stance. */
  private target(l: Leg, lead: number, out: THREE.Vector3): THREE.Vector3 {
    out.copy(l.rest); this.bend(out, l.z); this.body.localToWorld(out);
    out.x += this.velocity.x * lead; out.z += this.velocity.z * lead;
    out.y = this.ground.height(out.x, out.z) + 0.03;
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
    const front = h(2.4, 0), back = h(-2.4, 0), right = h(0, 1.8), left = h(0, -1.8);
    const flat = 1 - this.swimming * 0.85;
    const pitch = clamp(Math.atan2(front - back, 4.8), -0.6 + 0.35 * this.digging, 0.6) * flat - this.digging * 0.1 + this.swimming * 0.08;
    const roll = Math.atan2(right - left, 3.6) * flat;
    const f = new THREE.Vector3(Math.sin(this.yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(this.yaw) * Math.cos(pitch));
    const r = new THREE.Vector3(Math.cos(this.yaw), Math.tan(roll), -Math.sin(this.yaw)).normalize();
    const u = new THREE.Vector3().crossVectors(f, r).normalize();
    this.up.copy(u); r.crossVectors(u, f).normalize();
    const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(r, u, f));
    this.body.quaternion.copy(q); this.body.position.copy(this.position); this.body.updateMatrixWorld(true);
  }

  update(dt: number, input: Input, limit: (p: THREE.Vector3) => void): void {
    this.time += dt;
    const amount = Math.min(1, Math.hypot(input.x, input.z)), moving = amount > 0.05;
    const swim = input.swim && this.stamina > 0.02 && !input.dig;
    this.swimming = damp(this.swimming, swim || this.altitude > 0.5 ? 1 : 0, 6, dt);
    this.digging = damp(this.digging, input.dig && this.altitude < 0.4 ? 1 : 0, 5, dt);
    this.stamina = clamp(this.stamina + (swim ? -dt / 5 : this.altitude < 0.2 ? dt / 6 : 0));

    // Turn towards the direction asked for, then move along the body axis.
    let speed = 0;
    if (moving) {
      const diff = wrapAngle(Math.atan2(input.x, input.z) - this.yaw), rate = lerp(2.6, 1.9, this.swimming);
      const spin = clamp(diff * 4, -rate, rate); this.turn = damp(this.turn, spin, 8, dt);
      speed = amount * lerp(input.run ? WALK * 1.75 : WALK, 9.5, this.swimming) * (1 - 0.72 * this.digging) * Math.max(0.12, Math.cos(diff));
    } else this.turn = damp(this.turn, 0, 8, dt);
    this.yaw += this.turn * dt;
    const k = this.swimming > 0.5 ? 2 : 7;
    this.velocity.x = damp(this.velocity.x, Math.sin(this.yaw) * speed, k, dt);
    this.velocity.z = damp(this.velocity.z, Math.cos(this.yaw) * speed, k, dt);
    this.position.x += this.velocity.x * dt; this.position.z += this.velocity.z * dt;
    limit(this.position);

    this.rise = damp(this.rise, swim ? (6.5 - this.altitude) * 1.7 : -3.4, swim ? 4 : 2, dt);
    this.altitude = Math.max(0, this.altitude + this.rise * dt); if (this.altitude === 0) this.rise = Math.max(0, this.rise);
    const g = this.ground, x = this.position.x, z = this.position.z, fx = Math.sin(this.yaw) * 2.2, fz = Math.cos(this.yaw) * 2.2;
    const floor = (g.height(x, z) * 2 + g.height(x + fx, z + fz) + g.height(x - fx, z - fz)) / 4;
    const bob = this.swimming * Math.sin(this.time * 2.1) * 0.12;
    const wantY = floor + RIDE - 0.3 * this.digging + this.altitude + bob;
    this.position.y = this.altitude > 0.05 ? wantY : damp(this.position.y, wantY, 14, dt);

    this.bendYaw = damp(this.bendYaw, clamp(this.turn * 0.028, -0.07, 0.07), 6, dt);
    const flex = this.swimming * (0.028 + 0.03 * Math.sin(this.time * 7)) - this.digging * 0.05;
    this.bendPitch = damp(this.bendPitch, flex, 12, dt);
    this.pose();

    if (this.digging > 0.5) {
      const ahead = 1.1, dx = x + Math.sin(this.yaw) * ahead, dz = z + Math.cos(this.yaw) * ahead;
      g.dig(dx, dz, 2.1, dt * 0.75);
      if (Math.random() < dt * 34) {
        const s = Math.random() < 0.5 ? -1 : 1, w = 1.5 + Math.random() * 1.2, l = (Math.random() - 0.5) * 5;
        const px = x + Math.cos(this.yaw) * s * w + Math.sin(this.yaw) * l, pz = z - Math.sin(this.yaw) * s * w + Math.cos(this.yaw) * l;
        this.puff(px, g.height(px, pz) + 0.15, pz, 1);
      }
    }
    this.updateLegs(dt); this.updatePlates(); this.updateFeelers(dt);
  }

  private updatePlates(): void {
    for (const p of this.plates) {
      const v = new THREE.Vector3(0, 0, p.z); this.bend(v, p.z);
      p.mesh.position.copy(v); p.mesh.rotation.set(this.bendPitch * p.z, this.bendYaw * p.z, 0);
    }
  }

  private updateLegs(dt: number): void {
    const speed = Math.hypot(this.velocity.x, this.velocity.z) + Math.abs(this.turn) * 1.6;
    const active = speed > 0.35 && this.swimming < 0.5, shovel = this.digging > 0.4;
    const freq = this.swimming > 0.5 ? 2.6 : shovel ? 2.4 : clamp(speed / 1.55, 0.9, 4.4);
    this.gait += dt * freq;
    const swingTime = SWING / freq, lead = active ? ((1 - SWING) / freq) * 0.5 : 0;
    const a = new THREE.Vector3(), b = new THREE.Vector3(), hip = new THREE.Vector3(), aim = new THREE.Vector3();
    const out = new THREE.Vector3(), upv = new THREE.Vector3(), side = new THREE.Vector3(), m = new THREE.Matrix4();

    const back = new THREE.Vector3(0, 0, -1).applyQuaternion(this.body.quaternion);
    this.legs.forEach((l, n) => {
      const phase = (((this.gait - l.phase) % 1) + 1) % 1, crossed = phase < l.last; l.last = phase;
      this.target(l, lead, aim);
      if (this.swimming > 0.5) {
        // Paddle: power stroke back, recovery forwards, passing along the body as a wave.
        const s = phase * Math.PI * 2;
        aim.copy(l.rest); aim.x *= 0.92; aim.z += Math.cos(s) * 0.62 - 0.35; aim.y = -0.5 + Math.sin(s) * 0.24;
        this.bend(aim, l.z); this.body.localToWorld(aim);
        l.foot.lerp(aim, 1 - Math.exp(-18 * dt)); l.t = -1;
      } else if (shovel && Math.abs(l.z) < 2.6) {
        const s = phase * Math.PI * 2;
        aim.x -= Math.sin(this.yaw) * Math.cos(s) * -0.5; aim.z -= Math.cos(this.yaw) * Math.cos(s) * -0.5; aim.x += Math.cos(this.yaw) * l.side * 0.35; aim.z -= Math.sin(this.yaw) * l.side * 0.35; aim.y += Math.max(0, Math.sin(s)) * 0.4 - 0.12;
        l.foot.lerp(aim, 1 - Math.exp(-20 * dt)); l.t = -1;
      } else {
        const off = Math.hypot(l.foot.x - aim.x, l.foot.z - aim.z);
        if (l.t < 0 && ((active && crossed) || off > (active ? 1.5 : 0.5) * l.size)) { l.t = 0; l.from.copy(l.foot); }
        if (l.t >= 0) {
          l.t += dt / swingTime;
          const t = Math.min(1, l.t), e = t * t * (3 - 2 * t);
          l.foot.lerpVectors(l.from, aim, e); l.foot.y += Math.sin(Math.PI * t) * 0.42 * l.size;
          if (l.t >= 1) {
            l.t = -1; this.steps++;
            if (speed > 5.5 && n % 4 === 0) this.puff(aim.x, aim.y + 0.05, aim.z, 0.3);
          }
        } else l.foot.y = this.ground.height(l.foot.x, l.foot.z) + 0.03;
      }

      a.copy(l.hip); this.bend(a, l.z); hip.copy(a); this.body.localToWorld(hip);
      const length = LEG_LENGTH * l.size;
      // Never let a planted foot stretch the leg: slide it back within reach.
      // On heaped-up mud, fold the leg under the shell instead of through it.
      b.copy(l.foot); this.body.worldToLocal(b); if (b.y > -0.16) { b.y = -0.16; this.body.localToWorld(b); } else b.copy(l.foot);
      b.sub(hip); if (b.length() > length * 0.985) { b.setLength(length * 0.985); l.foot.copy(hip).add(b); }
      // The leg bends in a plane that leans further back the more it is folded, so the knees stay under the shell.
      const reach = Math.max(b.length(), length * 0.35), lean = lerp(1.5, 0.75, smooth(0.6, 0.97, reach / length));
      out.copy(b).normalize();
      upv.copy(this.up).multiplyScalar(Math.cos(lean)).addScaledVector(back, Math.sin(lean) * (l.z > HEAD_Z ? -1 : 1));
      upv.addScaledVector(out, -upv.dot(out)).normalize();
      side.crossVectors(out, upv).normalize();
      solveLeg(reach, 0, length, this.joints);
      const J = this.joints, at = (i: number, v: THREE.Vector3) => v.copy(hip).addScaledVector(out, J[i * 2]).addScaledVector(upv, J[i * 2 + 1]);
      for (let i = 0; i < LEG_SEGMENTS.length; i++) {
        at(i, a); at(i + 1, b);
        const dir = b.clone().sub(a), len = dir.length(); dir.divideScalar(len);
        const nrm = new THREE.Vector3().crossVectors(side, dir), w = 0.235 * l.size * lerp(1, 0.32, i / 6);
        m.makeBasis(dir.multiplyScalar(len * 1.04), nrm.multiplyScalar(w * 1.25), side.clone().multiplyScalar(w)).setPosition(a);
        this.podomeres[i].setMatrixAt(n, m);
      }
      // Gill branch: hinged on the first leg joint, lying back over the leg and beating with it.
      at(1, a);
      const beat = Math.sin((phase - 0.15) * Math.PI * 2) * (0.1 + 0.3 * this.swimming + (active ? 0.08 : 0)) + Math.sin(this.time * 1.7 - n * 0.35) * 0.05;
      const g = new THREE.Vector3(l.side * 0.94, -0.02 + Math.max(-0.1, beat) * 0.35, -0.75 + beat).normalize().applyQuaternion(this.body.quaternion);
      const gn = new THREE.Vector3(0, 1, 0.1).applyQuaternion(this.body.quaternion), gs = new THREE.Vector3().crossVectors(g, gn).normalize(); gn.crossVectors(gs, g);
      if (l.side < 0) gs.negate();
      const gl = 1.12 * l.size;
      m.makeBasis(g.multiplyScalar(gl), gn.multiplyScalar(gl), gs.multiplyScalar(gl)).setPosition(a);
      this.gills.setMatrixAt(n, m);
    });
    for (const p of this.podomeres) p.instanceMatrix.needsUpdate = true;
    this.gills.instanceMatrix.needsUpdate = true;
  }

  private updateFeelers(dt: number): void {
    const trail = smooth(0.2, 1, this.swimming), speed = Math.hypot(this.velocity.x, this.velocity.z);
    for (const f of this.feelers) f.update(dt, this.time, this.body, this.ground, trail, speed, (p, z) => this.bend(p, z));
  }
}

/** An antenna or tail feeler: a springy chain of many short rings. */
class Feeler {
  readonly mesh: THREE.Mesh;
  private pts: THREE.Vector3[] = []; private old: THREE.Vector3[] = [];
  private pos: THREE.BufferAttribute; private nor: THREE.BufferAttribute;
  private readonly links = 24; private readonly rings = OLENOIDES.antennaSegments.value * 2; private readonly sides = 7;
  private ready = false;

  constructor(material: THREE.Material, private root: THREE.Vector3, private dir: THREE.Vector3, private length: number, private radius: number, private side: number) {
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

  update(dt: number, time: number, body: THREE.Object3D, ground: Ground, trail: number, speed: number, bend: (p: THREE.Vector3, z: number) => void): void {
    const n = this.links, step = this.length / n, front = this.dir.z > 0, goal = new THREE.Vector3(), root = this.root.clone(), v = new THREE.Vector3();
    bend(root, root.z); body.localToWorld(root);
    const sweep = Math.sin(time * 0.9 + this.side * 1.3) * 0.22 + Math.sin(time * 2.3 + this.side) * 0.07;
    // The rest shape: arching out and forwards, or streaming back along the body when swimming.
    const shape = root.clone(), d = new THREE.Vector3();
    for (let i = 0; i <= n; i++) {
      const t = i / n, spread = this.side * ((front ? 0.42 : 0.28) + sweep + t * (front ? 0.75 : 0.25)) * (1 - trail * 0.35);
      const back = front ? trail * smooth(0, 0.6, t) * 2.0 : 0;
      d.set(Math.sin(spread + this.side * back), front ? smooth(0.1, 0.35, t) * (0.3 * Math.sin(t * 3 + time * 1.4) + 0.3) - 0.03 - t * 0.35 : 0.08, Math.cos(spread + this.side * back) * (front ? 1 : -1)).normalize();
      d.applyQuaternion(body.getWorldQuaternion(new THREE.Quaternion()));
      if (i > 0) shape.addScaledVector(d, step);
      goal.copy(shape);
      const p = this.pts[i], o = this.old[i];
      if (!this.ready) { p.copy(goal); o.copy(goal); continue; }
      if (i === 0) { p.copy(root); continue; }
      v.copy(p).sub(o).multiplyScalar(Math.pow(0.02, dt)); o.copy(p); p.add(v);
      p.lerp(goal, 1 - Math.exp(-lerp(26, 6 + speed * 0.3, t) * dt));
      const floor = ground.height(p.x, p.z) + 0.08; if (p.y < floor) p.y = floor;
    }
    this.ready = true;
    for (let i = 1; i <= n; i++) { v.copy(this.pts[i]).sub(this.pts[i - 1]).setLength(step); this.pts[i].copy(this.pts[i - 1]).add(v); }
    this.skin();
  }

  private skin(): void {
    const c = new THREE.CatmullRomCurve3(this.pts), P = this.pos.array as Float32Array, Nn = this.nor.array as Float32Array;
    const p = new THREE.Vector3(), t = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i <= this.rings; i++) {
      const u = i / this.rings; c.getPoint(u, p); c.getTangent(u, t);
      a.crossVectors(up, t).normalize(); b.crossVectors(t, a);
      const r = this.radius * lerp(1, 0.16, u) * (i % 2 ? 1 : 0.8);
      for (let k = 0; k <= this.sides; k++) {
        const q = (k / this.sides) * Math.PI * 2, x = Math.cos(q), y = Math.sin(q), o = (i * (this.sides + 1) + k) * 3;
        for (let e = 0; e < 3; e++) { const w = a.getComponent(e) * x + b.getComponent(e) * y; Nn[o + e] = w; P[o + e] = p.getComponent(e) + w * r; }
      }
    }
    this.pos.needsUpdate = this.nor.needsUpdate = true;
  }
}
