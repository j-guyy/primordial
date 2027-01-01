import { clamp, damp, lerp, smooth } from '../core/noise.ts';
import { add, cross, dot, sub, unit, type V3 } from '../world/footing.ts';
import type { P3 } from './kit.ts';
import { BoneKit, Bones, Pose, Reach, Shape, type Build } from './rig.ts';

/**
 * How the animals of the Rhynie chert stand and walk. They live on land and on the stems of plants, so nothing here takes for granted that up is +y:
 * the body is told where it is, which way is ahead and which way is out of whatever it stands on, and its feet are told by the level where the
 * nearest skin or ground is. A foot stays where it was put until it is its turn, and then swings to where the body is going.
 * One unit is the length of the animal, with its head towards +z.
 */
export const TAU = Math.PI * 2;
export const mix = (a: P3, b: P3, t: number): P3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
export const bump = (d: number, w: number): number => Math.exp(-((d / w) ** 2));
/** A smooth line through points, without the flat steps of an eased one. */
export const curve = (...p: [number, number][]) => (t: number): number => {
  const n = p.length - 1, x = clamp(t, p[0][0], p[n][0]); let i = 0; while (i < n - 1 && x > p[i + 1][0]) i++;
  const slope = (k: number) => (k <= 0 ? (p[1][1] - p[0][1]) / (p[1][0] - p[0][0]) : k >= n ? (p[n][1] - p[n - 1][1]) / (p[n][0] - p[n - 1][0]) : (p[k + 1][1] - p[k - 1][1]) / (p[k + 1][0] - p[k - 1][0]));
  const h = p[i + 1][0] - p[i][0], u = (x - p[i][0]) / h, a = u * u * (3 - 2 * u); return lerp(p[i][1], p[i + 1][1], a) + h * (u * (1 - u) ** 2 * slope(i) - u * u * (1 - u) * slope(i + 1));
};
/** Always the same scatter for the same number. */
export const dice = (n: number): number => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };

/**
 * The turns of a bone that lies along `ahead` with its back to `up`. Unlike `turns` of footing.ts it also holds where `ahead` points straight up or
 * down, as on an upright stem, because it reads the roll from both sides of the frame.
 */
export function frame(ahead: V3, up: V3): V3 {
  const nod = Math.asin(clamp(-ahead[1], -1, 1)), side = Math.hypot(ahead[0], ahead[2]) > 1e-5 ? Math.atan2(ahead[0], ahead[2]) : 0, s = Math.sin(nod), cy = Math.cos(side), sy = Math.sin(side);
  return [nod, side, Math.atan2(-(up[0] * cy - up[2] * sy), up[0] * sy * s + up[1] * Math.cos(nod) + up[2] * cy * s)];
}

/** One leg or palp: where it is fixed, which way it points at rest, and how it bends. */
export interface Limb {
  side: 1 | -1; /** Its place in the row, from the front. */ row: number; /** The bone it hangs from, its own first bone, and the first of the bones that bend. */ on: number; base: number; first: number; joints: number; share: number[];
  /** The way it points at rest, out from straight ahead. */ way: number; /** Where its foot stands, in the frame of the bone `rest`. */ rest: number; home: [P3, P3]; /** Its turn in the gait, 0 to 1. */ turn: number;
  /** Not for walking: its foot only goes where the animal puts it. */ arm?: boolean; /** How far its knee is held out to the side instead of up. */ out: number; most: number;
}
/** Adds the bones of a limb. `draw` is called once for each joint, in the frame of that joint, with its number and its length. */
export function limb(k: BoneKit, b: Bones, list: Limb[], o: Omit<Limb, 'base' | 'first' | 'joints' | 'home'> & { hip: P3; hold: number; lengths: number[]; home: P3; youth: number }, draw: (j: number, long: number) => void): void {
  const base = (k.bone = b.add(o.on, o.hip)); draw(-1, o.hold); let on = base, was = o.hold;
  o.lengths.forEach((l, j) => { on = k.bone = b.add(on, [0, 0, was]); was = l; draw(j, l); }); b.add(on, [0, 0, was]); // the last one is the foot itself
  const at = list.findIndex((l) => l.base === base), home: [P3, P3] = at < 0 ? [o.home, o.home] : [list[at].home[0], list[at].home[1]]; home[o.youth > 0.5 ? 1 : 0] = o.home; const { hip, hold, lengths, youth, home: _, ...rest } = o; void hip; void hold; void youth;
  const l: Limb = { ...rest, base, first: base + 1, joints: lengths.length, home }; if (at < 0) list.push(l); else list[at] = l;
}
export interface Plan { build: Build; limbs: Limb[]; /** The last bone that is not part of a limb. */ trunk: number; /** The bones of its body, which no leg may pass through. */ shell: number[] }

/** How a kind walks. Lengths are shares of its own, and time is in seconds. */
export interface Gait { /** Share of a round that a foot is in the air. */ swing: number; /** How far it gets in one round: standing about, and at most. */ stride: [number, number]; /** How much its stride grows with its speed. */ grow: number; /** How high a foot is lifted. */ lift: number; /** How far a foot swings out to the side, to pass its own body. */ bow?: number; /** How far a foot may be off its place while the animal stands still. */ slack: number; /** For legs far longer than the body: how many times further apart its steps may be than those of the others. */ leggy?: number }
interface Foot { /** How far off the ground its swing began, after a leap. */ high: V3; /** Where it stands, or where it is while it swings. */ p: V3; from: V3; /** How far along its swing, or -1 while it stands. */ t: number; last: number; /** Where it wants to stand, looked up now and then. */ aim: V3; far: boolean; /** How much it is led by something other than walking. */ w: number; led: V3; home: V3; v: V3; /** Seconds a swing takes that is not part of the gait. */ quick: number; /** Where the body was, so that a led foot goes with it. */ last0?: V3 }
/** The bend of a limb, and how near its foot can come to its hip. */ interface Bent extends Reach { near: number }
const reaches = new Map<string, Bent>();

/** What all of them share. Whoever steers one sets its place, `ahead` and `up`, and it works out its steps. */
export abstract class Crawler {
  readonly pose: Pose; readonly plan: Plan; readonly id: string; x = 0; y = 0; z = 0; ahead: V3 = [0, 0, 1]; up: V3 = [0, 1, 0]; length = 1; /** 1 for the youngest, 0 when grown. */ youth = 0;
  /** What it is doing, each 0 to 1. What they mean for each animal is said beside it. */ feed = 0; reach = 0; crouch = 0; tuck = 0; jump = 0; grip = 0; groom = 0; swim = 0; search = 0; /** Turned head over heels in the air, in radians. */ tumble = 0;
  /** Lengths a second over the surface, how fast it turns, and where it is in its steps. */ speed = 0; turning = 0; gait = Math.random(); /** The same without its jump when it sets off, for whatever sways with the steps. */ protected beat = Math.random(); clock = Math.random() * 20;
  /** Feet that stand still at this moment, for the checks and for footprints. */ get planted(): boolean[] { return this.feet.map((f, i) => f.t < 0 && f.w < 0.01 && !this.plan.limbs[i].arm); }
  protected readonly feet: Foot[]; protected now = { feed: 0, reach: 0, crouch: 0, tuck: 0, jump: 0, grip: 0, groom: 0, swim: 0, search: 0 }; private was: V3 = [0, 0, 0]; private wasAhead: V3 = [0, 0, 1]; private ready = false; private tick = 0; private going = false; /** Share of its feet that have nothing to stand on. */ protected loose = 0;
  /** The nearest place to stand on, as the level gave it for this step. */ protected ground: ((p: V3) => V3) | null = null; private sag: [number, number] = [0, 0];
  /** For a long body: how far its front and its rear, `z` from the middle, stand off what is under them, so that it can bend over a hump. */
  protected gaps(z: number, dt: number): [number, number] { const L = this.length, u = unit(this.up); if (this.ground) for (const i of [0, 1] as const) { const q = add(add([this.x, this.y, this.z], u, -this.ride * L), this.ahead, (i ? -z : z) * L), d = dot(sub(q, this.ground(q)), u) / L; this.sag[i] = damp(this.sag[i], Math.abs(d) > 0.25 ? 0 : clamp(d, -0.14, 0.14), 9, dt); } return this.sag; }
  /** Height of the middle of its body over what it stands on, in lengths. */ abstract readonly ride: number; protected abstract readonly walk: Gait;
  constructor(id: string, shape: Shape, plan: Plan) { this.id = id; this.pose = new Pose(shape); this.plan = plan; this.feet = plan.limbs.map((l) => ({ p: [0, 0, 0], from: [0, 0, 0], high: [0, 0, 0], t: -1, last: l.turn, aim: [0, 0, 0], far: false, w: l.arm ? 1 : 0, led: [0, 0, 0], home: [0, 0, 0], v: [0, 0, 0], quick: 0.16 })); }
  /** Puts it somewhere new, without stepping there. */
  place(p: V3, ahead: V3 = this.ahead, up: V3 = this.up): void { [this.x, this.y, this.z] = p; this.ahead = [...ahead]; this.up = [...up]; this.ready = false; }

  update(dt: number, foot: (p: V3, hip?: V3) => V3 = (p) => add(p, this.up, -dot(sub(p, [this.x, this.y, this.z]), this.up) - this.ride * this.length)): void {
    const L = this.length, P = this.pose, p: V3 = [this.x, this.y, this.z], n = this.now; this.clock += dt; this.tick++; P.youth = this.youth;
    const u = unit(this.up), a = unit(add(this.ahead, u, -dot(this.ahead, u))); if (Math.hypot(...sub(p, this.was)) > 2 * L) this.ready = false;
    for (const k of Object.keys(n) as (keyof typeof n)[]) n[k] = this.ready ? damp(n[k], this[k], k === 'grip' || k === 'jump' ? 22 : this[k] > n[k] ? 13 : 7, dt) : this[k];
    const turn = this.ready && dt > 0 ? Math.atan2(dot(cross(this.wasAhead, a), u), dot(this.wasAhead, a)) / dt : 0; this.turning = this.ready ? damp(this.turning, clamp(turn, -9, 9), 9, dt) : 0; this.was = p; this.wasAhead = a;
    // The body itself may sink, rear up or lean, while the feet stay.
    const c = this.carry(), side = cross(u, a), cn = Math.cos(c.rear), sn = Math.sin(c.rear), a2 = add([a[0] * cn, a[1] * cn, a[2] * cn], u, sn), u2 = add([u[0] * cn, u[1] * cn, u[2] * cn], a, -sn), cr = Math.cos(c.roll), sr = Math.sin(c.roll), u3 = add([u2[0] * cr, u2[1] * cr, u2[2] * cr], side, sr);
    const q = add(add(p, u, c.rise * L), a, c.on * L); P.root(q[0], q[1], q[2], L); P.set(0, ...frame(a2, u3)); this.ground = foot; this.trunk(dt); P.solve(0, this.plan.trunk); this.step(dt, foot, u); P.solve(this.plan.trunk + 1); this.ready = true;
  }
  /** Sinks (below 0) or rises, goes ahead, rears up and leans to the side, by lengths and radians, on top of where it was put. */
  protected carry(): { rise: number; on: number; rear: number; roll: number } { return { rise: 0, on: 0, rear: 0, roll: 0 }; }
  /** Holds every bone that is not part of a limb. */ protected abstract trunk(dt: number): void;
  /** Where something other than walking wants this foot, in the frame of the whole body, and how much. */ protected abstract lead(l: Limb, i: number): { to: P3; w: number } | null;
  /** Where a foot hangs when there is nothing to stand on. */ protected hang(l: Limb, home: P3): P3 { return [home[0] * 0.86, home[1] * 0.75, home[2] * 0.94 - 0.03 * l.row]; }
  /** How far apart it sets its feet: 1 is as usual. */ protected spread(): number { return 1; }
  /** Where a foot belongs just now, from its place on level ground. */ protected stance(_l: Limb, home: P3): P3 { return home; }
  /** Moves a foot out of the way of something between it and the body, or gives back the same place. */ comb: ((foot: V3, hip: V3) => V3) | null = null;
  /** Which way a knee points, instead of up and out. */ protected knee(_l: Limb): { way: P3; w: number } | null { return null; }

  private bent(l: Limb): Bent { const y = Math.round(clamp(this.youth) * 40) / 40, key = `${this.id} ${l.base} ${y}`; let r = reaches.get(key); if (!r) { const S = this.pose.shape, long = Array.from({ length: l.joints }, (_, j) => lerp(S.grown[l.first + j + 1][2], S.young[l.first + j + 1][2], y)); r = new Reach(long, l.share, l.most) as Bent; const most = r.solve(1e-4, 0).bend; let a = 0, x = 0, z = 0; long.forEach((q, j) => { a += most * l.share[j]; x += Math.cos(a) * q; z += Math.sin(a) * q; }); r.near = Math.hypot(x, z); reaches.set(key, r); } return r; }

  private step(dt: number, foot: (p: V3, hip?: V3) => V3, u: V3): void {
    const L = this.length, P = this.pose, G = this.walk, limbs = this.plan.limbs, D = Math.max(dt, 1e-3), fresh = !this.ready, y = clamp(this.youth), wide = this.spread(), big = G.leggy ?? 1; let sum = 0, legs = 0, off = 0;
    limbs.forEach((l, i) => { const F = this.feet[i], m = mix(l.home[0], l.home[1], y), h = P.out(l.rest, this.stance(l, [m[0] * wide, m[1], m[2]])) as V3, v = sub(h, F.home); F.v = fresh || F.w > 0.5 ? [0, 0, 0] : (F.v.map((a, c) => damp(a, clamp(v[c] / D, -14 * L, 14 * L), 16, dt)) as V3); F.home = h; if (!l.arm) { sum += Math.hypot(...F.v) / L; legs++; if (F.far) off++; } });
    const quick = sum / Math.max(1, legs), moving = quick > 0.09, stride = clamp(G.stride[0] + quick * G.grow, G.stride[0], G.stride[1]), freq = moving ? clamp(quick / stride, 0.9, 16) : 0; if (moving && !this.going) { this.gait = Math.ceil(this.gait * 2) / 2 - 0.03; limbs.forEach((l, i) => { this.feet[i].last = (((this.gait + l.turn) % 1) + 1) % 1; }); } this.going = moving; // it sets off with a step
    this.speed = quick; this.loose = off / Math.max(1, legs); this.gait += dt * freq; this.beat += dt * freq;
    const air = [0, 0], aside = unit(cross(u, this.ahead)); limbs.forEach((l, i) => { if (this.feet[i].t >= 0 && !l.arm) air[l.turn % 1 < 0.5 ? 0 : 1]++; });
    limbs.forEach((l, i) => {
      const F = this.feet[i], r = this.bent(l), hip = P.out(l.on, [P.offset(l.base, 0), P.offset(l.base, 1), P.offset(l.base, 2)]) as V3, most = (r.length + P.offset(l.first, 2)) * L;
      const phase = (((this.gait + l.turn) % 1) + 1) % 1, crossed = phase < F.last && moving; F.last = phase;
      if (!l.arm) {
        // Where it should come down: so far ahead of its place that its place passes over it halfway through its stand.
        const left = moving ? ((1 - G.swing) * 0.5 + (F.t >= 0 ? (1 - F.t) * G.swing : 0)) / freq : 0, go = Math.hypot(...F.v) * left, cap = go > 0.32 * big * L ? (0.32 * big * L) / go : 1;
        // A swinging foot aims for where its hip will be when it lands, and less far ahead if it could not stand there.
        const want = () => { const then = F.t >= 0 && moving ? add(hip, F.v, cap * (1 - F.t) * (G.swing / freq)) : hip, rest = moving && F.t >= 0 ? (cap * (1 - F.t) * G.swing) / freq : 0, lead = left * cap - rest; for (const k of [1, 0.65, 0.3, 0]) { F.aim = foot(add(F.home, F.v, rest + lead * k), then); const d = Math.hypot(...sub(F.aim, then)); F.far = d > most * 1.12; if (d < most * 0.93) return; } };
        if (fresh || F.t >= 0 || F.w > 0.01 || (this.tick + i) % 4 === 0) want();
        if (fresh) { F.p = F.aim; F.t = -1; F.w = F.far ? 1 : 0; F.led = P.out(0, this.hang(l, P.into(0, F.home))) as V3; }
        const mine = l.turn % 1 < 0.5 ? 0 : 1, wrong = Math.hypot(...sub(F.p, F.aim)) / L, soon = Math.hypot(...sub(F.p, add(hip, F.v, dt * 1.2))), d = Math.hypot(...sub(F.p, hip)), far = Math.max(d, soon), near = Math.min(d, soon);
        if (F.t < 0 && F.w < 0.3 && !F.far) {
          const strained = far > most * 0.955 || near < r.near * L * 1.12 || (moving && wrong > (1 - G.swing) * stride + 0.2 * big), idle = !moving && wrong > G.slack && !air[1 - mine], must = far > most * 0.985 || near < r.near * L * 1.03;
          const due = crossed || (moving && phase < G.swing * 0.4 && wrong > (1 - G.swing) * stride * 0.7); if (due || (strained && (moving || wrong > 0.02) && (must || air[1 - mine] < Math.max(2, legs * 0.3))) || idle) { if (strained || idle) want(); F.t = 0; F.from = F.p; F.high = sub(F.p, foot(F.p)); F.quick = strained && !due && moving ? 0.1 : 0.17; air[mine]++; }
        }
        if (F.t >= 0) {
          F.t += dt * Math.max(moving ? freq / G.swing : 0, 1 / F.quick); const t = Math.min(1, F.t), e = t * t * (3 - 2 * t);
          if (t >= 1) { F.p = F.aim; F.t = -1; } else {
            // It follows the skin of a stem round, instead of cutting through it, and lifts away from it.
            const q = foot(G.bow ? add(mix(F.from, F.aim, e), aside, l.side * Math.sin(Math.PI * t) * G.bow * L) : mix(F.from, F.aim, e)), probe = add(add(q, u, 0.12 * L), unit(sub(hip, add([this.x, this.y, this.z], u, -0.1 * L))), 0.08 * L), n = unit(sub(probe, foot(probe))); F.p = add(add(q, F.high, 1 - e), n, Math.sin(Math.PI * t) * G.lift * L * (0.6 + 0.4 * clamp(quick)));
          }
        }
      }
      // A stem that the body passes combs its legs aside, instead of cutting through them.
      if (this.comb && !l.arm && F.w < 0.3) { const q = this.comb(F.p, hip); if (q !== F.p) F.p = mix(F.p, q, 1 - Math.exp(-40 * dt)); }
      // Whatever else it is doing: feeling, grabbing, cleaning, or hanging in the air.
      const ask = this.lead(l, i), w = Math.max(ask?.w ?? 0, F.far && !l.arm ? 1 : 0, l.arm ? 1 : 0); F.w = fresh && l.arm ? 1 : damp(F.w, w, w < F.w ? 24 : 16, dt); if (F.w < 0.002) F.w = 0;
      if (F.w > 0) { const hung = this.hang(l, P.into(0, F.home)), to = P.out(0, ask ? (F.far ? mix(hung, ask.to, ask.w) : ask.to) : hung) as V3, far = Math.hypot(...sub(F.led, to)) > L * big; const k = fresh || far || F.w < 0.03 ? 1 : 1 - Math.exp(-26 * dt); F.led = mix(add(F.led, sub(q0(this), F.last0 ?? q0(this))), to, k); if (!l.arm && F.w > 0.25) { F.t = -1; F.p = mix(F.p, F.far ? F.led : F.aim, fresh ? 1 : 1 - Math.exp(-14 * dt)); } }
      F.last0 = q0(this); this.bend(l, P.into(l.on, F.w > 0 ? mix(F.p, F.led, F.w) : F.p), r);
    });
  }
  /**
   * Bends a limb so that its foot is exactly there. All its joints lie in one plane, through the hip, the foot and the way its knee points: up and out. So on
   * a thin stem the knees stay beside the body while the feet close in under it, and never fold over its back.
   */
  private bend(l: Limb, to: P3, r: Reach): void {
    const P = this.pose, H: V3 = [P.offset(l.base, 0), P.offset(l.base, 1), P.offset(l.base, 2)], hold = P.offset(l.first, 2), d = sub(to, H), dl = Math.hypot(...d) || 1, way: V3 = unit([l.side * (Math.sin(l.way) * 0.7 + 0.45) + (d[0] / dl) * 0.7, 0, Math.cos(l.way) * 0.7 + (d[2] / dl) * 0.7]), raised = smooth(-0.35, 0.3, d[1] / dl), out = l.out * (1 - raised * 0.85), under = smooth(0.5, -0.1, (l.side * d[0]) / dl) * (1 - raised); let pole = unit([way[0] * out * (1 - under) + l.side * under, (1 - 0.4 * l.out * (1 - raised)) * (1 - under * 0.7), way[2] * out * (1 - under)]); if (this.comb) { const h = Math.hypot(d[0], d[2]) || 1, o = Math.max(0, (pole[0] * d[0] + pole[2] * d[2]) / h), k = smooth(0.15, 0.4, h / dl); pole = unit([lerp(pole[0], (d[0] / h) * o, k), pole[1], lerp(pole[2], (d[2] / h) * o, k)]); } // seen from above, a leg that may meet stems is straight
    const own = this.knee(l); if (own) pole = unit(mix(pole, own.way, own.w));
    let n = cross(pole, d); n = Math.hypot(...n) > 1e-6 ? unit(n) : unit(cross(pole, way)); let b = add(way, n, -dot(way, n)); b = Math.hypot(...b) > 0.05 ? unit(b) : unit(cross(n, pole)); const up = unit(add(pole, b, -dot(pole, b))), g = sub(sub(to, H), [b[0] * hold, b[1] * hold, b[2] * hold]), s = r.solve(dot(g, b), -dot(g, up));
    P.set(l.base, ...frame(b, up)); for (let j = 0; j < l.joints; j++) P.set(l.first + j, j ? s.bend * l.share[j] : s.first, 0);
  }
}
const q0 = (c: { x: number; y: number; z: number }): V3 => [c.x, c.y, c.z];
