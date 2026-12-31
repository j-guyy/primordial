import { clamp, damp, lerp } from '../core/noise.ts';
import { both, type P3 } from './kit.ts';
import { BoneKit, Bones, Shape, Troupe, type Build } from './rig.ts';
import { limbJoint, mix3, scorpion, ScorpionBody, taper, type Ground, type Places, type Plan } from './scorpions.ts';

const scaled = (a: number[], total: number) => { const s = a.reduce((x, y) => x + y); return a.map((x) => (x / s) * total); };
/**
 * Pentecopterus decorahensis, the oldest member of its family. From over 150 pieces of shed skin (doi.org/10.1186/s12862-015-0443-9): a long shield that narrows to the front, a slender body
 * without corners on its rings, a last ring half as long again as the one before, a flat tail spike under three times as long as wide and no blades beside it, two pairs of grasping
 * limbs held forwards, shorter legs behind them and a broad paddle. Grown ones were mostly 75 to 100 cm, the largest perhaps 1.7 m, the young 10 to 15 cm. The top of its shield
 * has not been found, so its eyes follow its relatives; the proportions of the young body and all colours are ours.
 */
export const pentecopterus = (y: number): Plan => {
  const head = lerp(0.172, 0.21, y), broad = lerp(0.372, 0.36, y), tail = lerp(0.156, 0.15, y), rear = 1 - head - broad - tail, long = [...scaled([0.5, 0.82, 0.95, 1.05, 1.1, 1.14, 1.14], broad), ...scaled([1.12, 1.08, 1, 0.98, 1.48], rear)], wide = [0.079, 0.0835, 0.086, 0.086, 0.084, 0.08, 0.073, 0.0635, 0.056, 0.05, 0.045, 0.04];
  return {
    head: { long: head, front: lerp(0.053, 0.06, y), mid: lerp(0.0775, 0.083, y), back: 0.081, tall: 0.034, square: lerp(3.4, 2.6, y) }, eye: { x: lerp(0.059, 0.066, y), z: lerp(0.62, 0.56, y), r: lerp(0.0125, 0.0185, y), long: 1.6 },
    rings: long.map((l, i) => ({ long: l, wide: wide[i], point: 0 })), broad: 7, tall: 0.036, tail: { long: tail, wide: lerp(0.029, 0.027, y), kind: 'lance' },
    legs: [{ hip: [0.036, 0.42], foot: [0.158, 1.02], long: lerp(0.112, 0.125, y), thick: lerp(0.0135, 0.0105, y), spines: lerp(0.85, 1.1, y) }, { hip: [0.04, 0.27], foot: [0.18, 0.02], long: lerp(0.122, 0.135, y), thick: lerp(0.0098, 0.0102, y), spines: lerp(0.14, 1.05, y) }],
    oar: { hip: [0.043, 0.13], arm: [0.08, 0.064], blade: lerp(0.142, 0.165, y), wide: lerp(0.037, 0.027, y), tip: 0.62 },
    skin: { top: [0.15, 0.1, 0.105], side: [0.36, 0.17, 0.115], belly: [0.66, 0.44, 0.31], dark: [0.055, 0.035, 0.045], limb: [0.45, 0.17, 0.1], horn: [0.1, 0.045, 0.045] }, scales: 1, knobs: 0,
  };
};

/** One of the grasping limbs: the length, thickness and spines of each joint beyond the one hidden under the shield, grown up and young. */
interface Arm { hip: [number, number]; hidden: [number, number]; long: number[]; thick: number[]; /** The fixed spines on both sides, and the small hinged ones below. */ side: number[]; below: number[]; /** The joint whose spines are saw-edged and reach almost to the end of the limb, straight down. */ rake: number; small: { long: number; thick: number } }
const ARMS: Arm[] = [
  { hip: [0.019, 0.7], hidden: [0.064, 0.068], long: [0.022, 0.029, 0.031, 0.029, 0.042], thick: [0.0125, 0.0115, 0.0082, 0.0068, 0.0052], side: [0.012, 0.088, 0.034, 0.036, 0], below: [0.013, 0.015, 0.014, 0.012, 0], rake: 1, small: { long: 0.021, thick: 0.0085 } },
  { hip: [0.034, 0.55], hidden: [0.088, 0.094], long: [0.027, 0.024, 0.031, 0.031, 0.03, 0.028], thick: [0.0152, 0.0138, 0.0112, 0.0098, 0.0064, 0.0045], side: [0.02, 0.046, 0.066, 0.086, 0, 0], below: [0.005, 0.005, 0.005, 0.004, 0, 0], rake: -1, small: { long: 0.023, thick: 0.009 } },
];
export interface Grasp { side: 1 | -1; pair: number; first: number; joints: number }

function whole(): { build: Build; places: Places; arms: Grasp[] } {
  const body = scorpion(pentecopterus), arms: Grasp[] = [];
  const build: Build = (k: BoneKit, b: Bones, y: number): void => {
    body.build(k, b, y); const p = pentecopterus(y), S = p.skin, head = body.places.head, h = p.head; arms.length = 0;
    both((s) => ARMS.forEach((A, pair) => {
      const long = A.long.map((l) => lerp(l, A.small.long, y)), thick = A.thick.map((r, i) => lerp(r, A.small.thick * (1 - 0.11 * i), y)), hidden = lerp(A.hidden[0], A.hidden[1], y), first = (k.bone = b.add(head, [s * A.hip[0], -h.tall * 0.4, A.hip[1] * h.long])); let on = first, was = hidden; limbJoint(k, S, hidden, thick[0], thick[0] * 1.05, 0.8, 0);
      long.forEach((L, j) => {
        const r = thick[j], next = thick[j + 1] ?? r * 0.5, last = j === long.length - 1; on = k.bone = b.add(on, [0, 0, was]); was = L; if (!last) limbJoint(k, S, L, r, next * 1.08, 0.9, 0.08 * j);
        // The end is one curved claw.
        else k.tube([[0, 0, -r * 0.4], [0, r * 0.15, L * 0.4], [0, -r * 0.7, L * 0.8], [0, -r * 2.2, L * 1.04]], taper(r, 0.08), { color: (t) => mix3(S.limb, S.horn, 0.3 + 0.7 * t) }, 9, 8);
        if (A.side[j]) both((q) => {
          const own = lerp(A.side[j], A.small.long * 1.05, y), down = lerp(j === A.rake ? 0.93 : 0.5, 0.45, y), out = lerp(j === A.rake ? 0.2 : 0.34, 0.42, y), on = Math.sqrt(Math.max(0, 1 - down * down - out * out)), root: P3 = [q * r * 0.62, -r * 0.4, L * 0.84], at = (t: number, lift = 0): P3 => [root[0] + q * own * out * t, root[1] - own * (down * t - 0.1 * Math.sin(t * Math.PI)), root[2] + own * (on * t + lift)], w = Math.min(0.0046, 0.0022 + own * 0.032);
          k.tube([0, 0.33, 0.67, 1].map((t) => at(t)), taper(w, 0.1), { color: (t) => mix3(S.limb, S.horn, clamp(t * 1.8)) }, 10, 7);
          if (j === A.rake) for (let i = 0; i < 7; i++) { const t = 0.22 + i * 0.1, g = at(t); k.tube([g, [g[0] - q * 0.001, g[1] - own * 0.03, g[2] - w * 2.1 * (1 - 0.5 * t)]], taper(w * 0.42, 0.1), { color: S.horn }, 3, 4); }
        });
        if (A.below[j]) both((q) => { const own = lerp(A.below[j], r * 1.7, y); k.tube([[q * r * 0.34, -r * 0.6, L * 0.7], [q * r * 0.5, -r * 0.7 - own * 0.6, L * 0.74 + own * 0.12], [q * r * 0.5, -r * 0.7 - own, L * 0.74 + own * 0.34]], taper(Math.min(r * 0.32, own * 0.3), 0.1), { color: (t) => mix3(S.limb, S.horn, t) }, 5, 5); });
      });
      arms.push({ side: s, pair, first, joints: long.length });
    }));
  };
  build(new BoneKit(0.05), new Bones(), 0); return { build, places: body.places, arms };
}

/** How the grasping limbs are held, front pair and second pair: the turn out to the side and the nod of each joint, from the root on. */
type Hold = { out: number; nods: number[] }[];
const READY: Hold = [{ out: 0.24, nods: [-0.02, -0.4, 0, 0.26, 0.3, 0.3] }, { out: 0.42, nods: [-0.04, -0.44, 0, 0.2, 0.28, 0.3, 0.25] }], STRIKE: Hold = [{ out: 0.1, nods: [0, -0.16, 0, 0.05, 0.08, 0.1] }, { out: 0.17, nods: [-0.02, -0.2, 0, 0.03, 0.06, 0.08, 0.1] }], SHUT: Hold = [{ out: 0.12, nods: [0, -0.1, 0.5, 0.62, 0.6, 0.5] }, { out: 0.18, nods: [-0.02, -0.25, 0.42, 0.55, 0.62, 0.6, 0.5] }], SWIM: Hold = [{ out: 0.14, nods: [0.04, 0, 0.1, 0.24, 0.28, 0.3] }, { out: 0.24, nods: [0.02, -0.06, 0.08, 0.2, 0.28, 0.3, 0.26] }], LIMP: Hold = [{ out: 0.36, nods: [0.1, 0.05, 0.12, 0.06, 0.12, 0.12] }, { out: 0.62, nods: [0.08, 0.04, 0.06, 0.1, 0.08, 0.12, 0.12] }];

/** One living Pentecopterus. `reach` throws the grasping limbs forwards, `grip` shuts them round what they caught, `feed` passes food back to the mouth. */
export class PentecopterusBody extends ScorpionBody {
  readonly arms: Grasp[]; private out = 0; private shut = 0; private eat = 0; private up = 0; private time = Math.random() * 20;
  constructor(shape: Shape, places: Places, arms: Grasp[]) { super(pentecopterus, shape, places); this.arms = arms; this.grip = 0; }
  /** It stands taller than the lagoon's sea scorpions, to keep its long spines off the mud. */ override get ride(): number { return 0.076; }
  override get limbs(): number[] { return [...super.limbs, ...this.arms.map((a) => a.first + a.joints)]; }
  override update(dt: number, ground?: Ground): void {
    this.time += dt; this.out = damp(this.out, this.reach, this.reach > this.out ? 18 : 5, dt); this.shut = damp(this.shut, this.grip, this.grip > this.shut ? 16 : 5, dt); this.eat = damp(this.eat, this.feed, 6, dt); this.up = damp(this.up, this.swim, 4, dt);
    for (const { side, pair, first, joints } of this.arms) for (let j = 0; j <= joints; j++) {
      if (this.dead) { this.pose.set(first + j, LIMP[pair].nods[j], j ? side * 0.08 : side * LIMP[pair].out); continue; }
      const pick = (f: (h: { out: number; nods: number[] }) => number) => lerp(lerp(lerp(f(READY[pair]), f(SWIM[pair]), this.up), f(STRIKE[pair]), this.out), f(SHUT[pair]), clamp(this.shut));
      // At rest they stir a little, never both together; on a walk they feel ahead by turns; with food they rake back to the mouth by turns.
      const beat = this.time * 1.1 + pair * 1.3 + (side > 0 ? 0 : 2.2), calm = (1 - this.out) * (1 - this.shut), feel = Math.sin(this.time * 4.2 + pair * 1.6 + (side > 0 ? 0 : Math.PI)) * clamp(this.speed * 0.9) * (1 - this.up), rake = 0.5 + 0.5 * Math.sin(this.time * 6 + pair * 1.5 + (side > 0 ? 0 : Math.PI));
      let nod = pick((h) => h.nods[j]) + calm * (0.035 * Math.sin(beat - j * 0.5) + (j ? 0.045 * feel : 0)); nod = lerp(nod, lerp(READY[pair].nods[j] + (j ? 0.12 : 0), SHUT[pair].nods[j] * 1.12, rake), this.eat * calm);
      this.pose.set(first + j, nod, side * (j ? (this.shut * 0.05 - 0.02) * -1 : pick((h) => h.out) + calm * (0.05 * Math.sin(beat * 0.8) + 0.06 * feel)));
    }
    super.update(dt, ground);
  }
}

const shapes = new Map<number, ReturnType<typeof whole> & { shape: Shape }>();
function shapeOf(detail: number) { let s = shapes.get(detail); if (!s) { const w = whole(); s = { ...w, shape: new Shape(w.build, detail) }; shapes.set(detail, s); } return s; }
/** One animal to steer or measure, without drawing it. */
export function pentecopterusAnimal(detail = 1): PentecopterusBody { const { shape, places, arms } = shapeOf(detail); return new PentecopterusBody(shape, places, arms); }
/** Any number of them. `husk` draws them as empty skins. */
export function pentecopterusTroupe(count: number, detail = 1, husk = false): { troupe: Troupe; animal(): PentecopterusBody } { return { troupe: new Troupe(shapeOf(detail).shape, count, { husk, grain: 0.45, roughness: 0.4 }), animal: () => pentecopterusAnimal(detail) }; }
