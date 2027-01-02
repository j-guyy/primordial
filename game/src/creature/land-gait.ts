import { Quaternion, Vector3 as V } from 'three/webgpu';
import { clamp, damp, lerp, smooth } from '../core/noise.ts';
import type { Leg, Pacing, Plan, Print } from './redbed-beasts.ts';

const Q = () => new Quaternion(), Y = new V(0, 1, 0);
interface Location { x: number; z: number; yaw: number }
interface Foot { n: 'arm' | 'leg'; q: 1 | -1; leg: Leg; /** When in a round of four it steps. */ off: number; x: number; y: number; z: number; fx: number; fy: number; fz: number; tx: number; tz: number; up: number; /** Which way it points, and how far its heel is up. */ yaw: number; fyaw: number; heel: number; /** How the ground under it slopes. */ lie: Quaternion }
/** Share of a round that a foot stands on the ground. */ export const STAND = 0.66;

/** Ground contact lives in world space, independent of the spine and the stroke clock. */
export class LandGait {
  readonly feet: Foot[];
  readonly prints: Print[] = [];
  phase = 0;
  private afloat = false;
  constructor(P: Plan) {
    const f = (n: 'arm' | 'leg', q: 1 | -1, off: number): Foot => ({ n, q, leg: P[n], off, x: 0, y: 0, z: 0, fx: 0, fy: 0, fz: 0, tx: 0, tz: 0, up: -1, yaw: 0, fyaw: 0, heel: 0, lie: Q() }); this.feet = [f('leg', 1, 0), f('arm', 1, P.gait?.lag ?? 0.36), f('leg', -1, 0.5), f('arm', -1, 0.5 + (P.gait?.lag ?? 0.36))];
  }
  update(dt: number, at: Location & { y: number; stance: { length: number }; hide: { plan: Plan } }, was: Location,
    go: Pacing, ground: (x: number, z: number) => number, fresh: boolean, land: number, crouch: number, fast: number): void {
    // A submerged foot has no contact point. Replant on the first wading frame.
    if (land < 0.02) {
      this.afloat = true;
      for (const foot of this.feet) {
        foot.x = at.x; foot.z = at.z; foot.y = at.y;
        foot.yaw = at.yaw; foot.heel = 0; foot.up = -1;
      }
      return;
    }
    fresh ||= this.afloat;
    this.afloat = false;
    const P = at.hide.plan, L = at.stance.length, turn = go.turn ?? 0, c = Math.cos(at.yaw), f = Math.sin(at.yaw);
    // The beat: as fast as the ground goes by, and a few steps on the spot after a turn.
    const vx = (at.x - was.x) / Math.max(dt, 1e-4), vz = (at.z - was.z) / Math.max(dt, 1e-4), v = Math.hypot(vx, vz) / L, spin = Math.abs(Math.atan2(Math.sin(at.yaw - was.yaw), Math.cos(at.yaw - was.yaw))) / Math.max(dt, 1e-4), round = P.stride * (1 + (P.gait ? 0.36 : 0.55) * clamp(v / 1.6)); const home = (g: Foot, lead: number): [number, number] => { const x = g.q * lerp(g.leg.end[0], g.leg.end[0] * 1.06, crouch), z = g.leg.end[2]; return [at.x + (c * x + f * z) * L + vx * lead, at.z + (-f * x + c * z) * L + vz * lead]; };
    const astray = this.feet.some((g) => { const [x, z] = home(g, 0); return Math.hypot(g.x - x, g.z - z) > 0.035 * L; }), rate = land > 0.3 ? Math.max(v / round, clamp(spin * 0.55, 0, 1.4), v < 0.02 && astray ? 0.9 : 0) : 0, hold = STAND - (P.gait ? 0.2 : 0.12) * clamp(v / 1.6); if (!fresh) this.phase += dt * rate;
    for (const g of this.feet) {
      const u = (((this.phase - g.off) % 1) + 1) % 1, stepping = rate > 0 && u < 1 - hold; const [hx, hz] = home(g, rate > 0 ? hold / rate / 2 : 0); if (fresh || land < 0.3) { const [x, z] = home(g, 0); g.x = g.tx = x; g.z = g.tz = z; g.y = ground(x, z); g.up = -1; g.yaw = at.yaw; g.heel = 0; continue; }
      if (stepping) { if (g.up < 0) { g.fx = g.x; g.fy = g.y; g.fz = g.z; g.fyaw = g.yaw; g.up = 0; } const t = clamp(u / (1 - hold)); g.up = Math.max(g.up, t); g.tx = hx; g.tz = hz; const w = smooth(0.06, 0.94, t); g.x = lerp(g.fx, hx, w); g.z = lerp(g.fz, hz, w); g.yaw = g.fyaw + Math.atan2(Math.sin(at.yaw + turn * 0.12 - g.fyaw), Math.cos(at.yaw + turn * 0.12 - g.fyaw)) * w; g.y = lerp(g.fy, ground(hx, hz), w) + Math.sin(Math.PI * clamp(t)) * L * lerp(0.022, 0.038, fast); }
      else if (g.up >= 0) { g.up = -1; g.y = ground(g.x, g.z); if (land > 0.6 && this.prints.length < 24) this.prints.push({ x: g.x, z: g.z, yaw: g.yaw + g.q * g.leg.foot.way * 0.7, hind: g.n === 'leg', left: g.q > 0 }); }
      // The heel comes up before the toes leave the ground, and the foot comes down heel first.
      const G = P.gait; if (G) { const late = clamp((u - (1 - hold)) / hold), go = rate > 0 ? clamp(v / 0.12) : 0, aim = stepping ? lerp(G.toes, -0.22, smooth(0.1, 0.8, g.up)) : lerp(-0.22 * (1 - smooth(0, 0.1, late)), G.toes, smooth(0.7, 1, late)); g.heel = damp(g.heel, aim * go, 40, dt); }
    }
    if (!go.hug) { for (const g of this.feet) g.lie.identity(); return; }
    for (const g of this.feet) { const d = L * 0.03, n = new V((ground(g.x - d, g.z) - ground(g.x + d, g.z)) / (2 * d), 1, (ground(g.x, g.z - d) - ground(g.x, g.z + d)) / (2 * d)); n.normalize(); g.lie.slerp(Q().setFromUnitVectors(Y, n), fresh ? 1 : 1 - Math.exp(-18 * dt)); }
  }
}
