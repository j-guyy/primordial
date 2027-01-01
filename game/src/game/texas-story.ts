import * as THREE from 'three/webgpu';
import { smooth } from '../core/noise.ts';
import { BeastHide, Beast } from '../creature/redbed-beasts.ts';
import { KnownFlesh } from '../creature/known-flesh.ts';
import { Pieces } from '../creature/pieces.ts';
import type { P3 } from '../creature/kit.ts';
import { type Pool, TEXAS_LYING, TEXAS_NOTES, TEXAS_PLACE, TEXAS_PROOF, TEXAS_REMAINS, TEXAS_TRUTH, texasDate, texasEpoch } from '../data/texas-burial.ts';
import { BEAST_COAT } from '../periods/texas-models.ts';
import type { Rock } from '../ui/fossil.ts';
import { tooth } from '../world/red-rest.ts';
import type { Story } from './ending.ts';
import type { Life } from './life.ts';

const times = (life: Life) => `You had ${life.eaten} ${life.eaten === 1 ? 'meal' : 'meals'} and died ${life.deaths} ${life.deaths === 1 ? 'time' : 'times'} on the way here`;
const own = (who: Pool, end: string): Partial<Story> => ({ epoch: texasEpoch(who), dateText: texasDate(who), notes: TEXAS_NOTES[who], place: TEXAS_PLACE[who], source: TEXAS_PROOF[who], resting: { long: 25, words: TEXAS_LYING[who] }, truth: TEXAS_TRUTH[who], told: (_, life) => `${times(life)}${life.legacy ? `, and ${end}` : ''}.` }), metres = (cm: number) => (cm >= 100 ? `${(cm / 100).toFixed(1).replace(/\.0$/, '')} m` : `${cm} cm`);
/** The words of the endings at the last pool. */
export const TEXAS_STORY: Story = {
  heading: 0, first: 'The rain has reached the hills. The river is coming back.', flow: 'Red water runs over the mud and takes your bones with it.', under: 'Mud settles on what is left of you.', storm: true, mud: [[0.16, 0.055, 0.032], [0.36, 0.145, 0.085]], remains: TEXAS_REMAINS, fine: 'Most animals left no fossil at all. This one is made from the animal you played, so its place in the rock is our invention.',
  epoch: texasEpoch('dimetrodon'), dateText: texasDate('dimetrodon'), notes: TEXAS_NOTES.dimetrodon, place: TEXAS_PLACE.dimetrodon, source: TEXAS_PROOF.dimetrodon, resting: { long: 25, words: TEXAS_LYING.dimetrodon }, truth: TEXAS_TRUTH.dimetrodon,
  measure: (cm) => `In pieces, from an animal about ${(cm / 100).toFixed(1).replace(/\.0$/, '')} m long`, told: (_, life) => `${times(life)}${life.legacy ? ', and stood in the flood that swept all others away' : ''}.`,
  each: {
    dimetrodon: {},
    diplocaulus: { ...own('diplocaulus', 'slept through a drought that killed almost everybody else'), flow: 'Red water runs over your burrow.', under: 'Mud fills your burrow.', measure: (cm) => `About ${metres(cm)} long, curled up` },
    orthacanthus: { ...own('orthacanthus', 'rode the flood past everybody who waited for you'), flow: 'Red water fills the pool and lifts you from the mud.', under: 'Mud settles on your skull and your spine.', measure: (cm) => `A spine and a skull, from a shark about ${metres(cm)} long` },
  },
};

const BONE = () => new THREE.MeshStandardNodeMaterial({ color: 0x9a8560, roughness: 0.8, side: THREE.DoubleSide });
/** A row of vertebrae on its side, each with one long spine. `long` is the length of the longest spine; some are broken, and one is healed after a break. */
function spines(long: number): THREE.Group {
  const g = new THREE.Group(), bone = BONE(), n = 17;
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1), x = (t - 0.5) * long * 1.0, bow = 0.16 * long * (t - 0.5) ** 2 * 4, r = long * 0.026, body = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), bone); body.scale.set(1.25, 1, 1.1); body.position.set(x, r * 0.5, bow); g.add(body);
    for (const q of [-1, 1]) { const arch = new THREE.Mesh(new THREE.SphereGeometry(r * 0.42, 8, 6), bone); arch.scale.set(1, 0.8, 2); arch.position.set(x + q * r * 0.6, r * 0.5, bow - r * 1.35); g.add(arch); }
    const full = long * (0.72 + 0.28 * Math.sin(Math.PI * (0.15 + 0.75 * t))), lean = (t - 0.5) * 0.5 + 0.03 * Math.sin(i * 5), broken = i === 4 ? 0.55 : i === 12 ? 0.7 : i === 13 ? 0.42 : 0, at: number[] = [], index: number[] = [], M = 40, K = 8;
    for (let a = 0; a <= M; a++) for (let b = 0; b < K; b++) { const u = a / M, v = (b / K) * Math.PI * 2, w = r * (0.5 - 0.34 * u) * (1 + (i === 9 ? 0.9 * Math.exp(-(((u - 0.48) / 0.035) ** 2)) : 0)), d = r * 1.2 + full * u, slip = broken && u > broken ? r * 0.9 : 0, bend = lean + 0.1 * u * Math.sin(i * 3.1); at.push(x + Math.sin(bend) * d + Math.cos(v) * w + slip, r * 0.42 + Math.sin(v) * w, bow - Math.cos(bend) * d - slip * 0.4); }
    for (let a = 0; a < M; a++) { if (broken && Math.abs(a / M - broken) < 0.014) continue; for (let b = 0; b < K; b++) { const o = a * K + b, o1 = a * K + ((b + 1) % K); index.push(o, o + K, o1, o1, o + K, o1 + K); } } const m = new THREE.BufferGeometry(); m.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); m.setIndex(index); m.computeVertexNormals(); g.add(new THREE.Mesh(m, bone));
  }
  return g;
}
/** The backbone of a small amphibian that lies curled up: short, broad vertebrae with little ribs, and what is left of its limbs. */
function backbone(size: number): THREE.Group {
  const g = new THREE.Group(), bone = BONE(), n = 46, at = (t: number): [number, number, number] => { const a = 2.55 - 4.5 * t, r = size * (0.215 - 0.035 * t); return [Math.sin(a) * r * -1.05 + 0.5, Math.cos(a) * r * 0.92 + 0.5, a]; };
  for (let i = 0; i < n; i++) { const t = i / (n - 1), [x, z, a] = at(t), r = size * 0.0125 * (1 - 0.72 * t) * smooth(-0.1, 0.1, t + 0.05), out = -a + Math.PI / 2, v = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 9), bone); v.scale.set(1.15, 0.9, 1.35); v.position.set(x, r * 0.6, z); v.rotation.y = -out; g.add(v); for (const q of [-1, 1]) { const arch = new THREE.Mesh(new THREE.SphereGeometry(r * 0.5, 8, 6), bone); arch.position.set(x + Math.cos(out) * q * r * 1.15, r * 0.6, z + Math.sin(out) * q * r * 1.15); g.add(arch); if (t > 0.5) continue; const long = size * 0.036 * Math.sin(Math.PI * (0.2 + t * 1.3)), rib = new THREE.Mesh(new THREE.CapsuleGeometry(r * 0.24, long, 3, 6), bone); rib.rotation.set(0, 0, Math.PI / 2); const hold = new THREE.Group(); hold.add(rib); rib.position.x = q * (r * 1.5 + long / 2); hold.rotation.y = -out - q * 0.35; hold.position.set(x, r * 0.4, z); g.add(hold); } }
  const limb = (x: number, z: number, yaw: number, s: number) => { const h = new THREE.Group(); const b = (px: number, pz: number, l: number, w: number, a: number) => { const m = new THREE.Mesh(new THREE.CapsuleGeometry(w, l, 4, 8), bone); m.rotation.set(Math.PI / 2, 0, a); m.position.set(px, w, pz); h.add(m); }; b(0, 0, 0.5, 0.12, 0); b(-0.1, 0.62, 0.34, 0.07, 0.15); b(0.12, 0.62, 0.34, 0.07, -0.1); for (let i = 0; i < 4; i++) { b((i - 1.5) * 0.14, 1.08 + 0.03 * i, 0.2, 0.045, (1.5 - i) * 0.22); b((i - 1.5) * 0.2, 1.38, 0.1, 0.035, (1.5 - i) * 0.25); } h.position.set(x, 0, z); h.rotation.y = yaw; h.scale.setScalar(s); g.add(h); };
  limb(-5, 1.1, -1.2, 1); limb(1.7, 3.3, 0.4, 1.05); limb(4.9, 3.2, 1, 0.95); return g;
}
/** The spine from behind the head of Orthacanthus: round, tapering to a point, with two rows of barbs along its outer half. */
function barbed(long: number): THREE.Group {
  const g = new THREE.Group(), bone = BONE(), r = long * 0.038, body = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.1, r, long, 20, 24), bone), p = body.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const t = p.getY(i) / long + 0.5, a = Math.atan2(p.getZ(i), p.getX(i)); p.setX(i, p.getX(i) * (1 + 0.07 * Math.sin(a * 9)) + 0.05 * long * (t - 0.5) ** 2); if (t < 0.06) { p.setX(i, p.getX(i) * 0.82); p.setZ(i, p.getZ(i) * 0.82); } } body.geometry.computeVertexNormals(); body.rotation.x = Math.PI / 2; body.position.y = r * 0.5; g.add(body);
  for (let i = 0; i < 19; i++) for (const q of [-1, 1]) { const t = 0.46 + 0.5 * (i / 18), w = r * (1 - 0.9 * t), b = new THREE.Mesh(new THREE.ConeGeometry(r * 0.2 * (1.25 - t * 0.6), r * 0.85 * (1.2 - t * 0.6), 7), bone); b.position.set(q * (w + r * 0.16) + 0.05 * long * (t - 0.5) ** 2, r * 0.55, (t - 0.5) * long); b.rotation.set(-Math.PI / 2, 0, 0); b.rotation.z = 0; const hold = new THREE.Group(); hold.position.copy(b.position); b.position.set(0, 0, 0); hold.rotation.y = q * 0.6; hold.add(b); g.add(hold); } return g;
}
/** The gristle skull of Orthacanthus from above, pressed flat: a short blunt snout, deep notches for the eyes, a waist behind them, and a long back part with two ridges and a groove between them. */
function gristle(long: number): THREE.Mesh {
  const N = 90, M = 56, at: number[] = [], index: number[] = [], bump = (v: number, c: number, w: number) => Math.exp(-(((v - c) / w) ** 2));
  const half = (t: number) => long * (0.285 * Math.sqrt(Math.max(0, 1 - (1 - Math.min(1, t / 0.24)) ** 2.6)) - 0.105 * bump(t, 0.3, 0.055) + 0.05 * bump(t, 0.42, 0.045) - 0.075 * smooth(0.45, 0.62, t) + 0.05 * bump(t, 0.8, 0.09)) * Math.sqrt(1 - smooth(0.9, 1.004, t) * 0.99);
  for (let i = 0; i <= N; i++) for (let j = 0; j <= M; j++) {
    const t = i / N, q = (j / M) * 2 - 1, w = half(t), x = q * w * (1 + 0.035 * Math.sin(t * 31 + q * 2) * Math.abs(q)), a = Math.abs(q), dome = (1 - a ** 5) * 0.075, ridge = 0.03 * bump(a, 0.42, 0.13) * smooth(0.4, 0.55, t), brow = 0.035 * bump(a, 0.86, 0.14) * bump(t, 0.33, 0.1), groove = -0.03 * bump(a, 0, 0.1) * smooth(0.5, 0.62, t), pit = -0.05 * bump(Math.hypot((x / long) / 0.06, (t - 0.72) / 0.045), 0, 0.7), nose = -0.04 * bump(Math.hypot((Math.abs(x) / long - 0.13) / 0.035, (t - 0.1) / 0.028), 0, 0.8), crack = -0.016 * bump(x / long - 0.07 * Math.sin(t * 9 + 1) - 0.03, 0, 0.006) - 0.014 * bump(t - 0.57 - 0.12 * q * q + 0.015 * Math.sin(q * 11), 0, 0.006), rough = 0.004 * Math.sin(x * 2.3 + 3 * Math.sin(t * 7)) * Math.sin(t * 17 + 2 * Math.sin(x * 1.9));
    at.push(x, Math.max(0, (dome * smooth(0, 0.05, t) * smooth(1.004, 0.95, t) + (ridge + brow + groove + pit + nose + crack + rough) * (1 - a ** 6)) * long), (0.5 - t) * long);
  }
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const o = i * (M + 1) + j, d = o + M + 1; index.push(o, o + 1, d, o + 1, d + 1, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setIndex(index); g.computeVertexNormals(); return new THREE.Mesh(g, BONE());
}
/** A tooth with two long points and a small one between them, on a round base. */
function forked(): THREE.Group { const g = new THREE.Group(), bone = BONE(), base = new THREE.Mesh(new THREE.SphereGeometry(0.42, 16, 10), bone); base.scale.set(1.15, 0.5, 0.75); base.position.y = 0.12; g.add(base); for (const [lean, l, w] of [[0.42, 1.15, 0.17], [-0.42, 1.15, 0.17], [0, 0.45, 0.09]]) { const t = new THREE.Mesh(new THREE.ConeGeometry(w, l, 10, 5), bone); t.rotation.set(Math.PI / 2, 0, -lean); t.position.set(Math.sin(lean) * (0.25 + l / 2), 0.14, 0.15 + Math.cos(lean) * (l / 2)); g.add(t); } return g; }
/** Presses the openings of a skull into its sides, for the rock only: for the eye, for the nose, and the one behind the eye that Dimetrodon shares with us. */
function dent(P: Pieces, at: [P3, number][], above: number): void {
  const p = P.herd.mesh.geometry.getAttribute('position') as THREE.BufferAttribute; for (let i = 0; i < p.count; i++) { const y = p.getY(i), z = p.getZ(i); if (z < above) continue; let k = 0; for (const [o, r] of at) k = Math.max(k, 1 - Math.min(1, Math.max(0, (Math.hypot(y - o[1], z - o[2]) / r - 0.75) / 0.4))); if (k) p.setX(i, p.getX(i) * (1 - 0.62 * k)); } p.needsUpdate = true;
}

/** Red mudstone of the Clear Fork rocks, in low hills with dry scrub. */
export const RED_MUDSTONE: Rock = {
  drawn: { dimetrodon: 21, diplocaulus: 17, orthacanthus: 24 }, sideways: new Set(), soft: new Set(), relief: { dimetrodon: 0.6, diplocaulus: 0.55, orthacanthus: 0.55 }, face: [[0.2, 0.066, 0.04], [0.4, 0.165, 0.1]], edge: [[0.12, 0.04, 0.026], [0.42, 0.19, 0.12]], stain: [0.42, 0.4, 0.33], film: [[0.1, 0.075, 0.055], [0.74, 0.66, 0.52]], shine: 0.02, floor: [[0.15, 0.052, 0.032], [0.4, 0.19, 0.12]], hills: true, dry: true, rise: 0.35, turns: true, halo: 0.14, span: { dimetrodon: 7.2, diplocaulus: 7.2, orthacanthus: 7.6 },
  press(scene, { id }, size) {
    if (id === 'diplocaulus') { // curled, as it lay in its burrow, with the skull turned to the side
      const h = new BeastHide('diplocaulus', 2.4), E = h.plan.eye, a = new Beast(h), hole = (p: P3) => Math.hypot(Math.abs(p[0]) - E.at[0], p[2] - E.at[2]) > E.r * 1.1 || p[1] < 0, P = new Pieces(h, BEAST_COAT.diplocaulus, [['head', 'neck', 'jaw', 'chest']], (p) => p[2] > h.plan.neck - 0.075 * smooth(0.03, 0.09, Math.abs(p[0])) - 0.004 && hole(p)); a.stance.length = size; for (let k = 0; k < 30; k++) a.update(1 / 30, { speed: 0, land: 0 }, () => -99); a.stance.place.set(0, 0, 0); a.stance.aim.identity();
      const m = P.middle(0, a.stance), yaw = 2.2, front = 0.395 * size - m.z; P.show(0, a.stance, { x: -1.55 - m.x - Math.sin(yaw) * front, y: 0.5 - m.y, z: -2.3 - m.z - Math.cos(yaw) * front, yaw }, 0); scene.add(P.herd.mesh); scene.add(backbone(size)); return;
    }
    if (id === 'orthacanthus') { // the skull seen from above, the spine, and teeth
      const skull = gristle(size * 0.235); skull.position.set(-2.5, 0, -1.7); skull.rotation.y = 2.5; scene.add(skull);
      const spine = barbed(size * 0.36); spine.position.set(1.9, 0, 1.3); spine.rotation.y = -0.62; scene.add(spine); const two = forked(); for (const [x, z, yaw_, big] of [[-5.2, 2.7, 0.4, 0.8], [-3.6, 4.6, 2, 0.62], [3.9, -4.4, 3.4, 0.74], [5.6, -1.2, 1.1, 0.58], [-1.5, 5.6, 4.4, 0.66]]) { const t = two.clone(); t.position.set(x, 0, z); t.rotation.y = yaw_; t.scale.setScalar(big); scene.add(t); } return;
    }
    const h = new BeastHide('dimetrodon', 2), E = h.plan.eye, a = new Beast(h), flat = () => 0;
    const P = new Pieces(h, BEAST_COAT.dimetrodon, [['head', 'neck'], ['jaw'], ['legR2', 'legR3'], ['armL0', 'armL1']], (p) => (Math.abs(p[0]) > 0.055 || p[2] > h.plan.neck + 0.004 && !(p[1] > 0.1))); dent(P, [[[0, E.at[1] - 0.004, E.at[2]], E.r * 1.1], [[0, 0.046, E.at[2] - 0.023], 0.0085], [h.plan.nostril, 0.0036]], h.plan.neck); a.stance.length = size; for (let k = 0; k < 30; k++) a.update(1 / 30, { speed: 0, land: 1 }, flat); a.stance.place.set(0, 0, 0); a.stance.aim.identity();
    const lay: [number, number, number, number, number][] = [[1.6, -3.5, 0.5, 1.2, Math.PI / 2], [-3.6, -3.7, 0.3, 1.5, Math.PI / 2], [3.5, 3, 0.3, 0.6, 0], [4.7, -0.1, 0.3, 2.3, 0.3]]; lay.forEach(([x, z, y, yaw, roll], i) => { const m = P.middle(i, a.stance); P.show(i, a.stance, { x: x - m.x, y: y - m.y, z: z - m.z, yaw, roll }, 0); }); scene.add(P.herd.mesh);
    const back = spines(size * 0.3); back.position.set(-1.7, 0, 4.9); back.rotation.y = 0.16; scene.add(back);
    const bone = BONE(), one = tooth(12); for (const [x, z, yaw, big] of [[3.1, 2.2, 0.4, 0.62], [2.4, 5.4, 2.1, 0.5], [-5.9, -1.3, 1.3, 0.56], [-2.6, -5.9, 2.9, 0.44], [5.9, -5.4, 4, 0.6], [3.7, -0.9, 5.2, 0.4], [-0.9, -5.2, 0.9, 0.36]]) { const m = new THREE.Mesh(one, bone); m.position.set(x, 0.12, z); m.rotation.set(0, yaw, Math.PI / 2); m.scale.setScalar(big * 1.25); scene.add(m); }
  },
  known: (id, high) => new KnownFlesh(id as Pool, high),
};
