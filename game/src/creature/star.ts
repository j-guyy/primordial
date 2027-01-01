import * as THREE from 'three/webgpu';
import { attribute, cameraViewMatrix, float, mix, normalView, positionViewDirection, texture, uv, vec4 } from 'three/tsl';
import { clamp, damp, lerp, smooth, wrapAngle } from '../core/noise.ts';
import { cuticleTexture } from '../world/textures.ts';
import { HIDE, hollow } from '../world/wet.ts';

/**
 * Lepidaster grayi, a starfish with thirteen arms, the oldest one known with so many. From fossils: the wide disc, which takes up four to five tenths of the way to the tips, the stout arms that taper from it, and the rows of small plates
 * that cover both. Its colours are ours, and so is every movement: the arms drape over whatever it walks on, as those of living sunflower stars do. Each point is worked out here and not on the graphics card, because each arm lies on the reef by itself.
 */
export interface V3 { x: number; y: number; z: number }
/** What the arms lie on: the ground, or the stem of a sea lily that they are wound round. */
export type Hold = { ground: (x: number, z: number) => number } | { stem: (y: number) => { x: number; z: number }; round: number; side: number; /** Lowest place an arm can lie. */ foot: number };
export interface Gait { /** Which way it goes, and how much of its usual speed. */ way: number; pace: number; /** 1 while it is humped over a meal. */ hump: number; /** 1 pressed flat. */ flat: number; /** 1 drooping and dead. */ limp?: number; /** 1 up on the tips of its arms, with the disc high above the ground. */ rise?: number }
const DISC = 0.45, K = 11, MOST = 13, IN = 0.26, TAU = Math.PI * 2, UP = new THREE.Vector3(0, 1, 0);
type Shade = [number, number, number];
const mixed = (a: Shade, b: Shade, t: number): Shade => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const BRICK: Shade = [0.4, 0.06, 0.02], AMBER: Shade = [0.74, 0.25, 0.045], CREAM: Shade = [0.9, 0.6, 0.27], DUSKY: Shade = [0.17, 0.05, 0.05], BELLY: Shade = [0.84, 0.62, 0.4];

/** How thick the skin stands out at a place on an arm: a row of large plates down each side, a ridge of knobs along the middle and small ones between. */
function relief(s: number, side: number, top: number): { out: number; plate: number } {
  const n = 17, edge = Math.exp(-(((Math.abs(side) - 0.86) / 0.16) ** 2)) * smooth(-0.5, 0, top), mid = Math.exp(-((side / 0.17) ** 2)) * smooth(0.2, 0.7, top), a = Math.abs(Math.sin(s * n * Math.PI)) ** 0.7, b = Math.abs(Math.sin(s * n * Math.PI + 1.2)) ** 0.7, small = Math.abs(Math.sin(s * 27 * Math.PI + side * 4) * Math.sin(side * 9)) * smooth(0, 0.4, top);
  const plate = Math.max(edge * a, mid * b, small * 0.6 * (1 - edge) * (1 - mid)); return { out: 0.24 * edge * a + 0.2 * mid * b + 0.1 * small, plate };
}

export class Star {
  readonly root = new THREE.Group(); readonly mesh: THREE.Mesh; private feet: THREE.InstancedMesh | null = null; private geometry = new THREE.BufferGeometry(); private pos: Float32Array; private bump: Float32Array; private NU: number; private NV: number; private ND: number; private NA: number;
  private line: THREE.Vector3[][] = Array.from({ length: MOST }, () => Array.from({ length: K }, () => new THREE.Vector3())); private ups: THREE.Vector3[][] = Array.from({ length: MOST }, () => Array.from({ length: K }, () => new THREE.Vector3(0, 1, 0)));
  private angles = new Float32Array(MOST); private grown = new Float32Array(MOST).fill(-1); private was: V3 | null = null; private clock = Math.random() * 40; private stride = 0; private up = new THREE.Vector3(0, 1, 0); /** Which way the first arm points. It does not turn to walk: any arm can lead. */ spin = Math.random() * TAU;
  constructor(detail = 1, feet = true) {
    const NU = this.NU = Math.max(9, Math.round(24 * detail)), NV = this.NV = Math.max(7, Math.round(16 * detail)), ND = this.ND = Math.max(5, Math.round(12 * detail)), NA = this.NA = Math.max(39, Math.round(117 * detail)), per = (NU + 1) * (NV + 1), n = MOST * per + 2 * (ND + 1) * (NA + 1); this.pos = new Float32Array(n * 3); this.bump = new Float32Array(n);
    const col = new Float32Array(n * 4), at = new Float32Array(n * 2), index: number[] = [], paint = (o: number, c: Shade, thin: number) => { col.set([...c, thin], o * 4); };
    for (let i = 0; i < MOST; i++) for (let u = 0; u <= NU; u++) for (let v = 0; v <= NV; v++) {
      const o = i * per + u * (NV + 1) + v, a = (v / NV) * TAU, side = -Math.sin(a), top = -Math.cos(a), s = u / NU, r = relief(s, side, top); this.bump[o] = r.out; at[o * 2] = s * 2.2 + i * 0.37; at[o * 2 + 1] = (v / NV) * 1.1;
      const band = smooth(0.1, 0.7, Math.sin(s * 15 + 0.4 * Math.sin(i * 2.1))) * smooth(0.25, 0.5, s), skin = mixed(mixed(AMBER, BRICK, 0.35 + 0.65 * band), DUSKY, 0.5 * (1 - r.plate) * smooth(0, 0.5, top)); paint(o, top < -0.35 ? mixed(BELLY, AMBER, 0.3 * s) : mixed(mixed(skin, CREAM, 0.72 * r.plate * r.plate), BRICK, 0.6 * smooth(0.93, 1, s)), 0.25 + 0.5 * smooth(0.5, 1, s));
      if (u < NU && v < NV) { const b = o + 1, c = o + NV + 1; index.push(o, b, c, b, c + 1, c); }
    }
    const from = MOST * per; for (let j = 0; j <= ND; j++) for (let k = 0; k <= NA; k++) {
      const o = from + j * (NA + 1) + k, t = j / ND, a = (k / NA) * TAU, x = Math.cos(a) * t, z = Math.sin(a) * t, knob = Math.abs(Math.sin(x * 23 + Math.sin(z * 11)) * Math.sin(z * 23 + Math.sin(x * 11))) ** 0.8; this.bump[o] = knob; at[o * 2] = x * 0.9; at[o * 2 + 1] = z * 0.9;
      const star = smooth(0.2, 0.9, Math.cos(a * MOST)) * smooth(0.25, 0.8, t), sieve = Math.exp(-(((x - 0.36) ** 2 + (z - 0.1) ** 2) / 0.008)); paint(o, mixed(mixed(mixed(mixed(BRICK, DUSKY, 0.45 * (1 - t)), AMBER, 0.5 * star + 0.2 * t), mixed(DUSKY, CREAM, knob), 0.5), CREAM, sieve), 0.2);
      if (j < ND && k < NA) { const b = o + 1, c = o + NA + 1; index.push(o, b, c, b, c + 1, c); }
    }
    // The underside of the disc: pale, with a dark mouth in the middle and a groove from it to every arm.
    const below = from + (ND + 1) * (NA + 1); for (let j = 0; j <= ND; j++) for (let k = 0; k <= NA; k++) { const o = below + j * (NA + 1) + k, t = j / ND, a = (k / NA) * TAU, groove = smooth(0.55, 0.95, Math.cos(a * MOST)) * smooth(0.16, 0.3, t); this.bump[o] = -groove + 0.5 * Math.abs(Math.sin(t * 34)) * (1 - groove); at[o * 2] = Math.cos(a) * t * 0.9; at[o * 2 + 1] = Math.sin(a) * t * 0.9; paint(o, mixed(mixed(BELLY, AMBER, 0.25 + 0.5 * groove), DUSKY, smooth(0.2, 0.12, t)), 0.1); if (j < ND && k < NA) { const b = o + 1, c = o + NA + 1; index.push(o, c, b, b, c, c + 1); } }
    const g = this.geometry; g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('paint', new THREE.BufferAttribute(col, 4)); g.setAttribute('uv', new THREE.BufferAttribute(at, 2)); g.setIndex(index);
    const m = new THREE.MeshPhysicalNodeMaterial({ roughness: 0.5, side: THREE.DoubleSide }), c = attribute('paint', 'vec4') as any, pits = texture(cuticleTexture(512), (uv() as any).mul(1.6)) as any, dent = pits.xy.sub(0.5).mul(0.55), rim = float(1).sub((normalView as any).dot(positionViewDirection).abs()).pow(2) as any, skin = c.xyz.mul(mix(float(1), pits.a.mul(1.1).add(0.42).mul(hollow(pits.b, 0.6)), 0.7));
    m.normalNode = (normalView as any).add((cameraViewMatrix as any).mul(vec4(dent.x, 0, dent.y, 0)).xyz).normalize(); m.colorNode = vec4(skin, 1); m.roughnessNode = float(0.62).sub(pits.a.mul(0.2)); m.iorNode = float(HIDE + 0.04); m.emissiveNode = skin.mul(rim.mul(0.22).add(c.w.mul(0.08)));
    this.mesh = new THREE.Mesh(g, m); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; this.root.add(this.mesh);
    if (feet) { const f = new THREE.CylinderGeometry(0.5, 0.72, 1, 6, 3), p = f.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) < -0.49) { p.setX(i, p.getX(i) * 1.75); p.setZ(i, p.getZ(i) * 1.75); } f.computeVertexNormals(); this.feet = new THREE.InstancedMesh(f, new THREE.MeshPhysicalNodeMaterial({ color: 0xf0b878, roughness: 0.4, emissive: 0x6a3a18, emissiveIntensity: 0.25 }), MOST * FEET * 2); this.feet.frustumCulled = false; this.feet.receiveShadow = true; this.root.add(this.feet); }
  }
  /** Put down somewhere else: the arms do not trail behind. */ jump(): void { this.was = null; this.grown.fill(-1); }
  /** Where the tip of an arm is. */ tip(i: number): THREE.Vector3 { return this.line[i][K - 1]; }

  /** `size` is how far it is across. `share` says how much of each arm is there. */
  pose(dt: number, at: V3, size: number, arms: { count: number; share: ArrayLike<number> }, hold: Hold, g: Gait): void {
    const R = size / 2, { line, ups, angles, grown } = this, first = !this.was, was = this.was ?? at, n = arms.count, limp = g.limp ?? 0, tall = smooth(0, 1, g.rise ?? 0); this.clock += dt; this.stride += (dt * g.pace * 6) / Math.sqrt(Math.max(1, size / 4));
    const mx = at.x - was.x, my = at.y - was.y, mz = at.z - was.z, c = new THREE.Vector3(at.x, at.y, at.z), want = TMP[0], n3 = TMP[1]; this.was = { x: at.x, y: at.y, z: at.z };
    // The way the disc faces: up from the ground below it, or away from the stem.
    if ('ground' in hold) { const e = R * 0.4, h = hold.ground; n3.set(h(at.x - e, at.z) - h(at.x + e, at.z), 2 * e, h(at.x, at.z - e) - h(at.x, at.z + e)).normalize(); } else { const q = hold.stem(at.y); n3.set(at.x - q.x, 0, at.z - q.z).normalize(); }
    this.up.lerp(n3, first ? 1 : 1 - Math.exp(-9 * dt)).normalize(); const up = this.up, east = TMP[2].set(1, 0, 0).addScaledVector(up, -up.x).normalize(), north = TMP[3].crossVectors(east, up), thick = R * 0.085, hump = R * (0.05 + 0.26 * g.hump - 0.05 * g.flat + 0.5 * tall), body = TMP[4].copy(c).addScaledVector(up, hump);
    for (let i = 0; i < MOST; i++) {
      const goal = (Math.min(i, n) / n) * TAU; angles[i] = first || grown[i] < 0 ? goal : angles[i] + (goal - angles[i]) * (1 - Math.exp(-1.6 * dt)); const has = i < n ? arms.share[i] : 0; grown[i] = grown[i] < 0 || first ? has : has < grown[i] - 0.3 ? has : damp(grown[i], has, 2, dt);
      const L = R * (1 - IN) * lerp(0.16, 1, grown[i]) * (i < n || grown[i] > 0.02 ? 1 : 0.1) * (1 - 0.16 * tall), a = angles[i] + this.spin, lead = Math.cos(wrapAngle(a - g.way)) * clamp(g.pace), sway = 0.1 * Math.sin(this.clock * 0.9 + i * 1.9) + 0.07 * clamp(g.pace) * Math.sin(this.stride * 0.5 + i * 2.4), ds = L / (K - 1); let x = 0, z = 0, s0 = R * IN, yOn = 0;
      for (let k = 0; k < K; k++) {
        const s = k / (K - 1), q = a + sway * s * s * 2, P = line[i][k], U = ups[i][k];
        if ('ground' in hold) {
          const h = hold.ground, dx = Math.cos(q), dz = Math.sin(q); if (!k) { x = at.x + dx * s0; z = at.z + dz * s0; yOn = h(x, z); } else { const ask = Math.max(0.15, ds * 0.5), rise = (h(x + dx * ask, z + dz * ask) - yOn) / ask, step = ds / Math.sqrt(1 + rise * rise); x += dx * step; z += dz * step; yOn = h(x, z); }
          const e = Math.max(0.2, R * 0.07); n3.set(h(x - e, z) - h(x + e, z), 2 * e, h(x, z - e) - h(x, z + e)).normalize(); const lift = thick * 0.5 + hump * (1 - s) ** lerp(2, 1.15, tall) * (1 + 0.25 * tall * Math.sin(Math.PI * s)) + R * s ** 3 * (0.2 * Math.max(0, lead) + 0.07 * (1 + Math.sin(this.clock * 1.3 + i * 2.3)) * (1 - g.flat)) * (1 - g.hump * 0.8) * (1 - limp) * (1 - tall); want.set(x, yOn, z).addScaledVector(n3, lift);
          // Close to the disc an arm leaves it level and comes down in a bow, over small bumps and not into them.
          const stiff = (1 - s) ** 3; n3.lerp(up, stiff).normalize(); TMP[5].copy(body).addScaledVector(east, dx * (s0 + L * s)).addScaledVector(north, dz * (s0 + L * s)).addScaledVector(up, thick * 0.3); want.lerp(TMP[5], stiff * 0.8);
        } else {
          // Round the stem: what goes sideways on the disc goes round, and what goes up goes along.
          const out = hold.round + thick * (0.7 + 0.5 * g.hump * (1 - s)), far = s0 + L * s, rnd = Math.cos(q) * far, along = Math.sin(q) * far, near = smooth(0, 0.55, s), y = Math.max(hold.foot, at.y + along), C = hold.stem(y), b = hold.side + (rnd / out) * Math.min(1, 0.3 + near), flatOut = out + (1 - near) * Math.abs(rnd) * 0.15; n3.set(Math.cos(b), 0, Math.sin(b)); want.set(C.x + n3.x * flatOut, y, C.z + n3.z * flatOut); TMP[5].copy(body).addScaledVector(north, 0); const stiff = (1 - s) ** 4; TMP[5].set(at.x - Math.sin(hold.side) * rnd, at.y + along, at.z + Math.cos(hold.side) * rnd).addScaledVector(up, thick * 0.3); want.lerp(TMP[5], stiff * 0.85); n3.lerp(up, stiff).normalize();
        }
        if (first || (i >= n && grown[i] < 0.02)) { P.copy(want); U.copy(n3); } else { const w = 1 - Math.exp(-dt * lerp(26, 9, s)), on = lerp(1, 0.72, s); P.x += mx * on; P.y += my * on; P.z += mz * on; P.lerp(want, w); U.lerp(n3, w).normalize(); }
      }
    }
    this.skin(R, n, body, up, east, north, g); if (this.feet) this.walk(R, n, hold, g);
  }

  private skin(R: number, n: number, body: THREE.Vector3, up: THREE.Vector3, east: THREE.Vector3, north: THREE.Vector3, g: Gait): void {
    const { NU, NV, ND, NA, pos, bump, line, ups, grown } = this, per = (NU + 1) * (NV + 1), W = R * Math.min(0.125, (DISC * Math.PI * 1.04) / n), t = TMP[5], U = TMP[6], S = TMP[7], p = TMP[8];
    for (let i = 0; i < MOST; i++) {
      const share = grown[i], off = i >= n && share < 0.02, bud = W * lerp(0.5, 1, Math.sqrt(clamp(share * 1.6))), P = line[i], V = ups[i]; for (let u = 0; u <= NU; u++) {
        const s = u / NU, f = s * (K - 1), a = Math.min(K - 2, Math.floor(f)), e = f - a, p0 = P[Math.max(0, a - 1)], p1 = P[a], p2 = P[a + 1], p3 = P[Math.min(K - 1, a + 2)], e2 = e * e, e3 = e2 * e, c0 = -0.5 * e3 + e2 - 0.5 * e, c1 = 1.5 * e3 - 2.5 * e2 + 1, c2 = -1.5 * e3 + 2 * e2 + 0.5 * e, c3 = 0.5 * e3 - 0.5 * e2;
        p.set(p0.x * c0 + p1.x * c1 + p2.x * c2 + p3.x * c3, p0.y * c0 + p1.y * c1 + p2.y * c2 + p3.y * c3, p0.z * c0 + p1.z * c1 + p2.z * c2 + p3.z * c3); t.subVectors(p2, p1).addScaledVector(p3, 0.25).addScaledVector(p0, -0.25).normalize(); U.copy(V[a]).lerp(V[a + 1], e); U.addScaledVector(t, -U.dot(t)).normalize(); S.crossVectors(t, U);
        const end = Math.sqrt(clamp((1.002 - s) / 0.09)), w = off ? 0 : bud * lerp(1, 0.36, s ** 1.15) * end, h = w * lerp(0.86, 0.95, s) * (1 - 0.2 * g.flat);
        for (let v = 0; v <= NV; v++) { const o = i * per + u * (NV + 1) + v, q = (v / NV) * TAU, x = -Math.sin(q), y = -Math.cos(q), b = 1 + bump[o], X = x * w * b, Y = y > 0 ? y * h * b : y * h * 0.42; pos[o * 3] = p.x + S.x * X + U.x * Y; pos[o * 3 + 1] = p.y + S.y * X + U.y * Y; pos[o * 3 + 2] = p.z + S.z * X + U.z * Y; }
      }
    }
    const from = MOST * per, D = R * DISC; for (let j = 0; j <= ND; j++) for (let k = 0; k <= NA; k++) { const o = from + j * (NA + 1) + k, s = j / ND, q = (k / NA) * TAU, r = D * s, y = R * (0.155 * Math.sqrt(1 - 0.9 * s * s) - 0.03 * (1 - s) ** 2 * (1 - g.hump) + 0.016 * bump[o]) * (1 - 0.25 * g.flat) - R * 0.1 * smooth(0.9, 1, s), x = Math.cos(q + this.spin) * r, z = Math.sin(q + this.spin) * r; pos[o * 3] = body.x + east.x * x + north.x * z + up.x * y; pos[o * 3 + 1] = body.y + east.y * x + north.y * z + up.y * y; pos[o * 3 + 2] = body.z + east.z * x + north.z * z + up.z * y; }
    const below = from + (ND + 1) * (NA + 1); for (let j = 0; j <= ND; j++) for (let k = 0; k <= NA; k++) { const o = below + j * (NA + 1) + k, s = j / ND, q = (k / NA) * TAU, r = D * 1.01 * s, y = R * (-0.02 - 0.022 * bump[o] + 0.05 * smooth(0.2, 0.05, s) - 0.01 * s), x = Math.cos(q + this.spin) * r, z = Math.sin(q + this.spin) * r; pos[o * 3] = body.x + east.x * x + north.x * z + up.x * y; pos[o * 3 + 1] = body.y + east.y * x + north.y * z + up.y * y; pos[o * 3 + 2] = body.z + east.z * x + north.z * z + up.z * y; }
    const A = this.geometry.attributes; A.position.needsUpdate = true; this.geometry.computeVertexNormals(); A.normal.needsUpdate = true;
  }
  /** Rows of sucking feet along each arm: each holds on while the body moves over it, lets go and reaches forwards again. Starfish of today walk so. */
  private walk(R: number, n: number, hold: Hold, g: Gait): void {
    const M = TMPM, a = TMP[5], b = TMP[6], S = TMP[7], t = TMP[8], q = TMPQ, W = R * 0.1, go = clamp(g.pace), stride = R * 0.13 * go; let c = 0;
    for (let i = 0; i < n; i++) { if (this.grown[i] < 0.4) continue; const P = this.line[i], V = this.ups[i]; for (let k = 0; k < FEET; k++) for (const s of [-1, 1]) {
      const at = 2 + Math.round((k / (FEET - 1)) * (K - 4)), u = at / (K - 1); t.subVectors(P[at + 1], P[at]).normalize(); S.crossVectors(t, V[at]).normalize(); const w = W * lerp(1, 0.45, u), f = (((this.stride * 0.16 + i * 0.37 + k * 0.29 + (s > 0 ? 0.5 : 0)) % 1) + 1) % 1, swing = f > 0.7, e = swing ? (f - 0.7) / 0.3 : f / 0.7, on = swing ? lerp(-1, 1, e) : lerp(1, -1, e), up = swing ? Math.sin(e * Math.PI) * R * 0.05 * go : 0;
      a.copy(P[at]).addScaledVector(S, s * w * 0.75); b.copy(P[at]).addScaledVector(S, s * (w * 1.15 + R * 0.014)).addScaledVector(V[at], up - R * 0.045); if ('ground' in hold) { b.x += Math.cos(g.way) * stride * on; b.z += Math.sin(g.way) * stride * on; b.y = Math.max(hold.ground(b.x, b.z) + up, b.y - R * 0.05); } else b.y += Math.sin(g.way) * stride * on;
      S.subVectors(a, b); const l = S.length() || 1e-3; q.setFromUnitVectors(UP, S.divideScalar(l)); this.feet!.setMatrixAt(c++, M.compose(t.addVectors(a, b).multiplyScalar(0.5), q, b.set(R * 0.017, l, R * 0.017)));
    } }
    this.feet!.count = c; this.feet!.instanceMatrix.needsUpdate = true;
  }
}
const FEET = 7, TMP = Array.from({ length: 9 }, () => new THREE.Vector3()), TMPM = new THREE.Matrix4(), TMPQ = new THREE.Quaternion();
