import * as THREE from 'three/webgpu';
import { clamp, damp, lerp, smooth } from '../core/noise.ts';
import { Stance } from './flesh.ts';
import type { P3 } from './kit.ts';
import { aim, BeastHide, type Leg, type Pacing, type Plan, type Print } from './redbed-beasts.ts';

/**
 * Animals that go on two legs, such as the early dinosaurs. The body hangs on the hips like a seesaw, with the tail as its counterweight. A leg has four parts: a thigh, a shin, a long raised foot and the toes. Each foot is
 * set down and stays where it is, while the body goes over it. Above a walk there is a moment with both feet in the air, as in running birds.
 */
const TAU = Math.PI * 2, V = THREE.Vector3, X = new V(1, 0, 0), Y = new V(0, 1, 0), Q = () => new THREE.Quaternion();
export interface Striding extends Pacing { /** Reaches out with both hands and holds on. */ grab?: number }
export class StriderHide extends BeastHide {
  /** Where the ball of the foot touches the ground. */ readonly pad: P3;
  constructor(plan: Plan, detail = 1) { super({ ...plan, rolls: true, hands: true, paws: false }, detail); const l = plan.leg; this.pad = [l.end[0] + Math.sin(l.foot.way) * l.foot.long * 0.5, plan.low + 0.007, l.end[2] + Math.cos(l.foot.way) * l.foot.long * 0.5]; for (const q of [1, -1]) this.bones[this.id(`leg${q > 0 ? 'L' : 'R'}3`)].at = [q * this.pad[0], this.pad[1], this.pad[2]]; }
}
interface Foot { q: 1 | -1; x: number; y: number; z: number; fx: number; fy: number; fz: number; yaw: number; fyaw: number; /** How far through its step, or below 0 on the ground. */ up: number; tilt: number; toes: number }
export class Strider {
  readonly hide: StriderHide; readonly stance: Stance; x = 0; y = 0; z = 0; yaw = 0; phase = 0; readonly prints: Print[] = []; private feet: [Foot, Foot]; private v = 0; private pitch = 0; private bend = 0; private lean = 0; private jaw = 0; private nod = 0; private look = 0; private crouch = 0; private shake = 0; private down = 0; private grab = 0; private high = 0; private t: number; private fresh = true; private slope = 0;
  constructor(hide: StriderHide, seed = 0) { this.hide = hide; this.stance = new Stance(hide); this.t = seed * 7.3; this.phase = seed % 1; const f = (q: 1 | -1): Foot => ({ q, x: 0, y: 0, z: 0, fx: 0, fy: 0, fz: 0, yaw: 0, fyaw: 0, up: -1, tilt: 0, toes: 0 }); this.feet = [f(1), f(-1)]; }
  put(x: number, y: number, z: number, yaw: number): void { this.x = x; this.y = y; this.z = z; this.yaw = yaw; this.fresh = true; }
  get standing(): number { return -this.hide.plan.low * this.stance.length; }
  update(dt: number, go: Striding, ground: (x: number, z: number) => number): void {
    const S = this.stance, L = S.length, P = this.hide.plan, turn = go.turn ?? 0, led = go.at, was = { x: this.x, z: this.z, yaw: this.yaw }, k = this.fresh ? 1e3 : 1; this.t += dt;
    if (led) { this.x = led.x; this.z = led.z; this.yaw = led.yaw; } else { this.yaw += turn * dt; this.x += Math.sin(this.yaw) * go.speed * L * dt; this.z += Math.cos(this.yaw) * go.speed * L * dt; }
    if (Math.hypot(this.x - was.x, this.z - was.z) > L * 1.5) this.fresh = true; const far = this.fresh ? 0 : Math.hypot(this.x - was.x, this.z - was.z) / Math.max(dt, 1e-4) / L; this.v = damp(this.v, this.fresh ? go.speed : far, 12 * k, dt); const v = this.v, run = smooth(0.9, 2.4, v);
    this.bend = damp(this.bend, clamp(turn * 0.34, -0.8, 0.8), 5 * k, dt); this.lean = damp(this.lean, clamp(-turn * v * 0.055, -0.34, 0.34), 5 * k, dt); this.jaw = damp(this.jaw, go.jaw ?? 0, 22, dt); this.nod = damp(this.nod, go.nod ?? 0, (go.nod ?? 0) < -0.3 ? 9 : 6, dt); this.look = damp(this.look, go.look ?? 0, 6, dt); this.crouch = damp(this.crouch, go.crouch ?? 0, 6, dt); this.shake = damp(this.shake, go.shake ?? 0, 9, dt); this.down = damp(this.down, go.down ?? 0, 2.6, dt); this.grab = damp(this.grab, go.grab ?? 0, 10, dt);
    // Steps grow longer with speed rather than much faster, and the faster it goes the shorter a foot is down.
    const round = 0.42 + 0.27 * v, hold = clamp(0.34 / round, 0.17, 0.62), f = Math.sin(this.yaw), c = Math.cos(this.yaw), ball = this.hide.pad, spin = Math.abs(Math.atan2(Math.sin(this.yaw - was.yaw), Math.cos(this.yaw - was.yaw))) / Math.max(dt, 1e-4), vx = f * v * L, vz = c * v * L;
    const home = (g: Foot, lead: number): [number, number] => { const x = g.q * ball[0] * (1 - 0.5 * run) + this.lean * 0.1, z = ball[2] + 0.012; return [this.x + (c * x + f * z) * L + vx * lead, this.z + (-f * x + c * z) * L + vz * lead]; }, astray = this.feet.some((g) => { const [x, z] = home(g, 0); return Math.hypot(g.x - x, g.z - z) > 0.06 * L; });
    const rate = this.down > 0.3 ? 0 : Math.max(v > 0.05 ? v / round : 0, clamp(spin * 0.5, 0, 1.6), v <= 0.05 && astray ? 1.1 : 0); this.phase += dt * rate;
    for (const g of this.feet) {
      const u = (((this.phase - (g.q > 0 ? 0 : 0.5)) % 1) + 1) % 1, swing = 1 - hold, stepping = rate > 0 && u < swing, [hx, hz] = home(g, rate > 0 ? hold / rate / 2 : 0); if (this.fresh) { const [x, z] = home(g, 0); g.x = g.fx = x; g.z = g.fz = z; g.y = ground(x, z); g.yaw = this.yaw; g.up = -1; g.tilt = g.toes = 0; continue; }
      if (stepping) { if (g.up < 0) { g.fx = g.x; g.fy = g.y; g.fz = g.z; g.fyaw = g.yaw; g.up = 0; } const t = (g.up = Math.max(g.up, clamp(u / swing))), w = lerp(smooth(0, 1, t), t, 0.35 * run), left = (1 - t) * (rate > 0 ? swing / rate : 0), lx = hx + vx * left, lz = hz + vz * left; g.x = lerp(g.fx, lx, w); g.z = lerp(g.fz, lz, w); g.y = lerp(g.fy, ground(lx, lz), w) + Math.sin(Math.PI * t ** 0.85) * L * lerp(0.035, 0.085, run) * (v < 0.05 ? 0.6 : 1); g.yaw = g.fyaw + Math.atan2(Math.sin(this.yaw - g.fyaw), Math.cos(this.yaw - g.fyaw)) * smooth(0.1, 0.9, t); }
      else if (g.up >= 0) { g.up = -1; g.y = ground(g.x, g.z); if (this.prints.length < 24) this.prints.push({ x: g.x, z: g.z, yaw: g.yaw, hind: true, left: g.q > 0 }); }
      const late = rate > 0 ? clamp((u - swing) / hold) : 0.3, deep = lerp(0.75, 1.25, run), want = stepping ? lerp(0.5 + 0.2 * run, 1, smooth(0, 0.3, g.up)) * deep * smooth(1, 0.62, g.up) - 0.22 * smooth(0.6, 1, g.up) : rate > 0 && v > 0.05 ? lerp(-0.22, 0.62 * lerp(0.7, 1.1, run), smooth(0.1, 1, late)) : 0; g.tilt = damp(g.tilt, want, 34, dt); g.toes = damp(g.toes, stepping ? Math.max(0, want) * 0.7 - 0.25 * smooth(0.6, 0.9, g.up) : 0, 30, dt);
    }
    const A = (0.008 + 0.011 * run) * smooth(0.1, 0.8, v), mid = 1 - hold / 2, bob = -A * Math.cos(2 * TAU * (this.phase - mid)) * lerp(-0.6, 1, run), low = 0.36 * this.crouch + 0.1 * run + 0.06 * clamp(-this.nod), tall = -P.low * (1 - low) * (1 - this.down) + this.down * P.wide(0.05) * 0.95;
    const gy = ground(this.x, this.z); this.high = damp(this.high, gy, this.fresh ? 1e3 : 14, dt); this.y = this.high + (tall + bob) * L; const d = 0.16 * L; this.slope = damp(this.slope, Math.atan2(ground(this.x + f * d, this.z + c * d) - ground(this.x - f * d, this.z - c * d), 2 * d), 8 * k, dt); this.pitch = damp(this.pitch, this.slope * 0.55 - 0.1 * run, 7 * k, dt); this.fresh = false; this.pose(run, smooth(0.15, 1, v));
  }
  private pose(run: number, go: number): void {
    const s = this.stance, h = this.hide, P = h.plan, id = (n: string) => h.id(n), e = new THREE.Euler(), W = this.phase * TAU, t = this.t, limp = this.down, own = (nod: number, side: number, roll = 0) => Q().setFromEuler(e.set(nod, side, roll, 'YXZ')), breath = Math.sin(t * 1.5), rest = (n: string) => h.bones[id(n)].at;
    s.place.set(this.x, this.y, this.z); s.aim.setFromEuler(e.set(0, this.yaw, this.lean + limp * 1.42, 'YXZ'));
    // The hips turn with the leg that swings, and the rest of the body turns against them, so that the head goes straight on.
    const swing = Math.sin(W - 0.5) * go, dip = Math.cos(2 * W) * go, feed = clamp(-this.nod), hang = feed * 0.52 + 0.1 * this.crouch, hip = id('hip'), lift = -this.pitch; s.at[hip].set(...h.bones[hip].at); s.at[hip].x += 0.006 * Math.cos(W) * go; s.turn[hip].copy(own(lift + hang * 0.42, 0.07 * swing, 0.05 * Math.cos(W) * go));
    const chain = (from: string, to: string, turn: THREE.Quaternion) => { const a = id(from), b = id(to), A = rest(from), B = rest(to); s.turn[b].copy(s.turn[a]).multiply(turn); const mid = Q().copy(s.turn[a]).slerp(s.turn[b], 0.5); s.at[b].copy(new V(B[0] - A[0], B[1] - A[1], B[2] - A[2]).applyQuaternion(mid)).add(s.at[a]); }, shake = this.shake * Math.sin(t * 24), up = clamp(this.nod), B = this.bend;
    chain('hip', 'loin', own(hang * 0.2, -0.04 * swing + B * 0.1, -0.03 * Math.cos(W) * go)); chain('loin', 'ribs', own(hang * 0.18, -0.03 * swing + B * 0.1)); chain('ribs', 'chest', own(hang * 0.16 - 0.012 * dip + 0.006 * breath, -0.02 * swing + B * 0.12));
    chain('chest', 'neck', own(feed * 0.5 - up * 0.3 + this.crouch * 0.26 + 0.2 * run + 0.02 * dip, B * 0.16 + this.look * 0.4 + shake * 0.16)); chain('neck', 'head', own(feed * 0.1 - up * 0.22 - this.crouch * 0.42 - 0.2 * run - lift * 0.7 - 0.03 * dip + 0.012 * breath, B * 0.14 + this.look * 0.5 + shake * 0.3, shake * 0.25 + limp * 0.3)); const jaw = id('jaw'); s.follow(jaw, own(this.jaw * 0.56 + 0.012 * (1 + breath), 0));
    ['tail1', 'tail2', 'tail3', 'tail4', 'tail5', 'tail6'].forEach((n, i) => { const a = i ? `tail${i}` : 'hip'; chain(a, n, own((i ? 0 : -hang * 0.42 - lift * 0.5) + 0.008 * dip * (i < 3 ? 1 : 2) + limp * 0.02, -0.05 * swing * (i ? 0.7 : 1.4) * Math.cos(i * 0.5) - B * (i < 3 ? 0.2 : 0.09) + 0.016 * Math.sin(t * 0.9 - i * 0.6) * (i + 1) * 0.5)); });
    const inv = s.aim.clone().invert(), l: Leg = P.leg, ball = h.pad;
    for (const g of this.feet) {
      const q = g.q, side = q > 0 ? 'L' : 'R', b = [0, 1, 2, 3].map((i) => id(`leg${side}${i}`)), m = (p: P3) => new V(q * p[0], p[1], p[2]), root = s.on(hip, [q * l.root[0], l.root[1], l.root[2]]); s.at[b[0]].copy(root); const level = inv.clone().multiply(Q().setFromAxisAngle(Y, g.yaw)), tilt = Q().setFromAxisAngle(X, g.tilt + this.crouch * -0.34);
      const foot = new V(g.x - this.x, g.y - this.y, g.z - this.z).divideScalar(s.length); foot.y += ball[1] - P.low; foot.applyQuaternion(inv); if (limp > 0.01) foot.lerp(new V(q * ball[0] * 0.6 + 0.02, -0.14 + q * 0.02, 0.06 + q * 0.05), limp); const back = m(l.end).sub(m(ball)).applyQuaternion(tilt).applyQuaternion(level), goal = foot.clone().add(back);
      const r0 = m(l.root), r1 = m(l.joint), r2 = m(l.end), A = r0.distanceTo(r1), C = r1.distanceTo(r2), to = goal.sub(root), D = clamp(to.length(), Math.abs(A - C) + 0.02, (A + C) * 0.995), long = to.length(); to.normalize(); s.at[b[2]].copy(root).addScaledVector(to, D); if (long > D) foot.copy(s.at[b[2]]).sub(back);
      const line0 = r2.clone().sub(r0), want = r1.clone().sub(r0), pole = new V(0, 0, 1).applyQuaternion(s.turn[hip]).addScaledVector(X, q * 0.16); pole.addScaledVector(to, -pole.dot(to)).normalize(); const ca = clamp((A * A + D * D - C * C) / (2 * A * D), -1, 1), knee = root.clone().addScaledVector(to, A * ca).addScaledVector(pole, A * Math.sqrt(1 - ca * ca)); s.at[b[1]].copy(knee);
      aim(s.turn[b[0]], want, line0, knee.clone().sub(root), to); aim(s.turn[b[1]], r2.clone().sub(r1), line0, s.at[b[2]].clone().sub(knee), to); s.turn[b[2]].copy(level).multiply(tilt); s.at[b[3]].copy(foot); s.turn[b[3]].copy(level).multiply(Q().setFromAxisAngle(X, g.up >= 0 ? g.toes : 0));
      // The arms are held to the chest and swing a little. When it seizes something they reach forward, palms facing each other.
      const a = [0, 1, 2, 3].map((i) => id(`arm${side}${i}`)), beat = 0.12 * Math.sin(W + (q > 0 ? Math.PI : 0)) * go, r = this.grab; s.follow(a[0], own(-0.25 * r * 3.2 + beat + 0.2 * this.crouch + limp * 0.3, q * (0.1 * r), q * 0.05)); s.follow(a[1], own(0.9 * r * 0.5 - beat * 0.5 - 0.1, 0)); s.follow(a[2], own(-0.35 * r + 0.1, q * -0.1 * r)); s.follow(a[3], own(0.16 + 0.3 * r + 0.06 * breath, 0));
    }
  }
}
