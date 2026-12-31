import * as THREE from 'three/webgpu';
import { Radiodont } from '../creature/anomalocaris.ts';
import { deltaFlock } from '../creature/delta.ts';
import { SeaScorpion } from '../creature/megalograptus.ts';
import { olenoides } from '../creature/olenoides.ts';
import { tinyFlock } from '../creature/orsten.ts';
import { Pikaias } from '../creature/pikaia.ts';
import { sidneyia } from '../creature/sidneyia.ts';
import { ARMS, treptocerasFlock } from '../creature/treptoceras.ts';
import { Walker } from '../creature/walker.ts';
import { Follow } from '../core/motion.ts';
import { clamp, damp } from '../core/noise.ts';
import { LEGACIES, type Tale } from '../data/legacies.ts';
import { ANOMALOCARIS } from '../data/swimmers.ts';
import type { Body } from '../world/apart.ts';
import { hanging, walker } from '../world/bodies.ts';
import { Motes } from '../world/motes.ts';
import type { Obstacle } from '../world/flora.ts';
import type { Bulk } from '../world/solid.ts';
import type { Sea as Place } from './chapter.ts';
import { Dancing, Duel, gaze, glide, Herding, Moulting, Rolling, Upstream, CROWD, RESTS, Nesting, NESTS, Schooling, SHOAL, Tracking, type Kin, type Legacy, type Me, type Sea } from './legacy.ts';
import { Ring } from './ring.ts';

type Any = Place<any>;
/** The bodies of the others in this chapter: moves them to where they want to go, and draws them. */
interface Cast { root: THREE.Object3D; step(dt: number, list: Kin[], water: Sea): void; bodies(): Iterable<Body> }
type Drawn = { mesh: THREE.Object3D; set(i: number, p: { x: number; y: number; z: number }, length: number, yaw: number, pitch: number, phase: number, effort: number, act?: number): void };

/** Small swimmers, all drawn at once. `pulse` is how fast their limbs or tails beat. */
class Swarm implements Cast {
  readonly root: THREE.Object3D; private list: Kin[] = []; private flock: Drawn; private bulk: Bulk; private pulse: number; /** How hard each one swims and how far its claws are, eased so that no part of it jumps. */ private eased = new WeakMap<Kin, { effort: number; act: number }>();
  constructor(flock: Drawn, bulk: Bulk, pulse = 1) { this.flock = flock; this.bulk = bulk; this.pulse = pulse; this.root = flock.mesh; }
  step(dt: number, list: Kin[], water: Sea): void { this.list = list; list.forEach((k, i) => { if (!k.gone) glide(k, dt, water); let e = this.eased.get(k); if (!e) this.eased.set(k, e = { effort: 0.6, act: k.act }); e.effort = damp(e.effort, k.act > 0.9 ? 1.4 : 0.6 + k.beat * 0.4, 8, dt); e.act = damp(e.act, k.act, 12, dt); this.flock.set(i, k, k.gone ? 0 : k.length, k.yaw, k.pitch, k.phase * this.pulse, e.effort, e.act); }); }
  *bodies(): Generator<Body> { const b = this.bulk; for (const k of this.list) if (!k.gone) yield { at: k, x: k.x, y: k.y, z: k.z, yaw: k.yaw, pitch: k.pitch, front: b.front * k.length, back: b.back * k.length, wide: b.wide * k.length, tall: b.tall * k.length, touches: k.act > 0.4 ? true : [] }; }
}
/** An empty skin, clear and still, that sinks to the mud. */
class Husk implements Cast {
  private flock: ReturnType<typeof tinyFlock>; constructor(id: string) { this.flock = tinyFlock(id, 1, 1, { clear: true }); } get root() { return this.flock.mesh; }
  step(_dt: number, list: Kin[]): void { list.forEach((k, i) => this.flock.set(i, k, k.gone ? 0 : k.length, k.yaw, k.pitch, 0, 0)); }
  *bodies(): Generator<Body> { /* nothing that could push anybody */ }
}
/** The low ridge that a worm pushes up as it digs along just under the mud. */
class Ridge {
  readonly root: THREE.InstancedMesh; private m = new THREE.Matrix4(); private q = new THREE.Quaternion(); private up = new THREE.Vector3(0, 1, 0); private at = new THREE.Vector3(); private size = new THREE.Vector3();
  constructor() { this.root = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 7), new THREE.MeshStandardNodeMaterial({ color: 0x5f5644, roughness: 1 }), 72); this.root.frustumCulled = false; this.root.receiveShadow = this.root.castShadow = true; }
  step(G: Tracking, L: number, height: (x: number, z: number) => number, puff: (x: number, y: number, z: number, s: number) => void, dt: number): void {
    const show = !G.done && (G.phase === 'seek' || G.phase === 'plough'), T = G.trail; let n = 0; this.root.visible = show; if (!show) return;
    for (let i = Math.max(1, G.fresh); i < T.length; i++) { const a = T[i - 1], b = T[i], w = L * (0.055 + 0.012 * Math.sin(i * 2.3)); this.q.setFromAxisAngle(this.up, Math.atan2(b.x - a.x, b.z - a.z)); this.at.set(b.x, height(b.x, b.z), b.z); this.root.setMatrixAt(n++, this.m.compose(this.at, this.q, this.size.set(w, w * 0.75, L * 0.085))); } this.root.count = n; this.root.instanceMatrix.needsUpdate = true;
    if (Math.random() < dt * 9) puff(G.worm.x, height(G.worm.x, G.worm.z) + L * 0.02, G.worm.z, 0.7);
  }
}
/** What shows a current: threads of mud that drift with it past the player, and clumps of sponges that stand in its way. */
class Stream {
  readonly root = new THREE.Group(); private streaks: THREE.InstancedMesh; private full: number; private seeds = new Float32Array(150 * 4).map(() => Math.random()); private glow = new THREE.MeshBasicMaterial({ color: 0xd8c08a, transparent: true, opacity: 0.2, depthWrite: false }); private m = new THREE.Matrix4(); private q = new THREE.Quaternion(); private up = new THREE.Vector3(0, 1, 0); private at = new THREE.Vector3(); private size = new THREE.Vector3();
  constructor(G: Upstream | Tracking, L: number, height: (x: number, z: number) => number, full = L * 18) {
    this.full = full;
    this.streaks = new THREE.InstancedMesh(new THREE.SphereGeometry(0.5, 5, 4), this.glow, 150); this.streaks.frustumCulled = false; this.root.add(this.streaks); if (!(G instanceof Upstream)) return; const sponges = deltaFlock('leptomitus', RESTS * 6, 0.7); this.root.add(sponges.mesh); sponges.room = 0.2;
    G.rests.forEach((r, i) => { for (let k = 0; k < 6; k++) { const a = k * 2.4 + i, d = k ? L * (0.35 + (k % 3) * 0.22) : 0, x = r.x + Math.sin(a) * d, z = r.z + Math.cos(a) * d, h = L * (2.6 + ((k * 7 + i * 3) % 5) * 0.45); sponges.set(i * 6 + k, { x, y: height(x, z) - h * 0.03, z }, h, a, Math.sin(a * 3) * 0.08, 0, 0); } });
  }
  step(G: Upstream | Tracking, me: Me, height: (x: number, z: number) => number): void {
    const L = me.length, W = L * 26, s = this.seeds, fast = G.flow / this.full; this.streaks.visible = fast > 0.03; this.q.setFromAxisAngle(this.up, G.way); this.glow.opacity = 0.1 + clamp(fast) * 0.22; const wrap = (v: number, c: number) => ((((v - c) % W) + W * 1.5) % W) - W / 2 + c;
    for (let i = 0; i < 150; i++) { const x = wrap(s[i * 4] * W + G.run.x * (0.8 + s[i * 4 + 3] * 0.4), me.x), z = wrap(s[i * 4 + 1] * W + G.run.z * (0.8 + s[i * 4 + 3] * 0.4), me.z), fade = clamp(3 - (Math.hypot(x - me.x, z - me.z) / W) * 6), w = L * (0.02 + s[i * 4 + 3] * 0.035) * fade; this.at.set(x, height(x, z) + L * (0.2 + s[i * 4 + 2] ** 1.5 * 9), z); this.streaks.setMatrixAt(i, this.m.compose(this.at, this.q, this.size.set(w, w, w + L * clamp(fast, 0.02, 1.4) * 1.5 * fade))); } this.streaks.instanceMatrix.needsUpdate = true;
  }
  fade(): void { this.streaks.visible = false; }
}
/** Others that roll along in the storm. The chapter itself moves them. */
class Balls implements Cast {
  private flock: ReturnType<typeof tinyFlock>; private list: Kin[] = []; constructor(count: number) { this.flock = tinyFlock('agnostus', count, 1); } get root() { return this.flock.mesh; }
  step(_dt: number, list: Kin[]): void { this.list = list; list.forEach((k, i) => this.flock.set(i, k, k.length, k.yaw, k.pitch, k.phase, 0.6 * (1 - k.act), k.act)); }
  *bodies(): Generator<Body> { for (const k of this.list) yield { at: k, x: k.x, y: k.y, z: k.z, yaw: k.yaw, pitch: 0, front: k.length * 0.4, back: k.length * 0.4, wide: k.length * 0.2, tall: k.length * 0.12, touches: true }; }
}
/** Straight shells that hang head down. */
class Hangers implements Cast {
  private flock: ReturnType<typeof treptocerasFlock>; private list: Kin[] = []; private tilt = 0; constructor(fine: number) { this.flock = treptocerasFlock(1, fine); this.flock.room = 0.3; } get root() { return this.flock.mesh; }
  step(dt: number, list: Kin[], water: Sea): void { this.list = list; list.forEach((k, i) => { if (!k.gone) glide(k, dt, water); this.tilt = damp(this.tilt, clamp(k.speed / (k.length * 2.2), 0, 0.3), 2, dt); const arm = k.length * (0.5 + ARMS), s = Math.sin(this.tilt) * arm; this.flock.set(i, { x: k.x - Math.sin(k.yaw) * s, y: k.y + arm * Math.cos(this.tilt), z: k.z - Math.cos(k.yaw) * s }, k.gone ? 0 : k.length, k.yaw, -Math.PI / 2 + this.tilt, k.phase * 0.4, 1, 0.06, 0, Math.PI); }); }
  *bodies(): Generator<Body> { for (const k of this.list) if (!k.gone) yield hanging(k, k.y); }
}
/** One that walks on legs of its own, with everything solid in its way. */
class Afoot implements Cast {
  readonly root = new THREE.Group(); private body: Walker; private place: Any; private one: Kin | null = null; private stuck = 0; private aside = 0; private way = 1; /** Whether it is on its way, and how fast it means to walk. */ private going = false; private stride = 0;
  constructor(place: Any, make: () => Walker) { this.place = place; this.body = make(); this.body.alone = true; this.root.add(this.body.group); }
  step(dt: number, [k]: Kin[], water: Sea): void {
    const b = this.body, A = b.anatomy; this.one = k; b.group.visible = !k.gone; if (k.gone) return; b.size = k.length / (A.half * 2); /* a big one swings round more slowly */ b.nimble = clamp(1.75 - k.length / 65, 1, 1.6);
    if (Math.hypot(b.position.x - k.x, b.position.z - k.z) > k.length * 1.2 + 3) { b.place(k.x, k.z, k.yaw); this.place.clear(b); this.stuck = this.aside = 0; this.stride = k.pace; k.turn = 0; }
    const x = k.gx - b.position.x, z = k.gz - b.position.z, d = Math.hypot(x, z), go = (this.going = k.pace > 0 && d > k.length * (this.going ? 0.25 : 0.5)) ? clamp(d / (k.length * 0.6), 0.3, 1) : 0, from = { x: b.position.x, z: b.position.z };
    // Held up by something solid, it tries to go round, first on one side and then on the other.
    this.aside -= dt; const a = Math.atan2(x, z) + (this.aside > 0 ? 1.3 * this.way : 0); this.stride = damp(this.stride, k.pace, 6, dt); b.pace = Math.max(0.05, this.stride / (A.walk * Math.pow(b.size, 0.35))); if (gaze(k, dt)) b.yaw = k.yaw; else k.turn = 0;
    b.update(dt, { x: Math.sin(a) * go, z: Math.cos(a) * go, run: false, swim: false, dig: k.act > 0.9 && k.pace <= 0 }, this.place.near, true, { sponges: this.place.solids, others: [] });
    const went = Math.hypot(b.position.x - from.x, b.position.z - from.z) / dt; this.stuck = go > 0 && went < k.pace * go * 0.3 ? this.stuck + dt : Math.max(0, this.stuck - dt); if (this.stuck > 0.9) { this.stuck = 0; this.aside = 1.4; this.way = -this.way; }
    k.speed = went; k.x = b.position.x; k.y = b.position.y; k.z = b.position.z; k.yaw = b.yaw; if (b instanceof SeaScorpion) { b.reach = damp(b.reach, k.act, 6, dt); b.hold = 0; b.pose2(dt); } void water;
  }
  *bodies(): Generator<Body> { if (this.one && !this.one.gone) { const k = this.one, at = this.body.position; k.x = at.x; k.z = at.z; yield walker(this.body, { touches: k.act > 0.4 ? true : [] }); } }
}
/** Another Anomalocaris. */
class Giant implements Cast {
  private art: Radiodont; private one: Kin | null = null; private effort = 0.45; private at = new THREE.Vector3(); /** Where it was left, and how far behind a shove it is drawn. */ private left = { x: 0, y: 0, z: 0 }; private slip = [new Follow(), new Follow(), new Follow()]; constructor(texture: number) { this.art = new Radiodont(texture); } get root() { return this.art.group; }
  step(dt: number, [k]: Kin[], water: Sea): void {
    this.one = k; this.art.group.visible = !k.gone; if (k.gone) return; const L = this.left, moved = [k.x - L.x, k.y - L.y, k.z - L.z], placed = Math.hypot(...moved) > k.length * 0.6; /* somebody that it touched has shoved it: it gives way softly */ this.slip.forEach((s, i) => { if (placed) s.set(0); else { s.at -= moved[i]; s.to(0, 6, dt); } }); glide(k, dt, water); L.x = k.x; L.y = k.y; L.z = k.z; this.effort = damp(this.effort, k.act > 0.9 ? 1 : 0.3 + 0.2 * k.beat, 4, dt); const a = this.art; a.reach = damp(a.reach, k.act, 6, dt); a.grab = damp(a.grab, k.act > 0.9 ? 0.6 : 0, 8, dt);
    a.pose(dt, { position: this.at.set(k.x + this.slip[0].at, k.y + this.slip[1].at, k.z + this.slip[2].at), yaw: k.yaw, pitch: k.pitch, turn: clamp(k.turn, -2, 2), size: k.length / ANOMALOCARIS.length.value, phase: k.phase, effort: this.effort });
  }
  *bodies(): Generator<Body> { const k = this.one; if (k && !k.gone) yield { at: k, x: k.x, y: k.y, z: k.z, yaw: k.yaw, pitch: k.pitch, front: k.length * 0.5, back: k.length * 0.5, wide: k.length * 0.18, tall: k.length * 0.07, touches: k.act > 0.4 ? true : [] }; }
}

const slim: Bulk = { front: 0.5, back: 0.5, wide: 0.08, tall: 0.12 }, broad: Bulk = { front: 0.5, back: 0.5, wide: 0.2, tall: 0.12 }, fine = (s: Any) => (s.texture > 256 ? 1 : 0.6);
const foot = (s: Any, a: typeof olenoides) => new Afoot(s, () => new Walker(a, s.terrain, s.silt.puff, s.texture)), claws = (s: Any) => new Afoot(s, () => new SeaScorpion(s.terrain, s.silt.puff, s.texture)), COUNT = 24;
/** Which of the three each animal gets, how fast it goes at a cruise in cm/s, how long the troublemaker is, and who plays the parts. */
interface Plan { pace: number; make(water: Sea, pace: number, me: Me): Legacy; kin?(s: Any): Cast; raider(s: Any): Cast; feed?: [number, number, number] }
const nests = (robber: number) => (w: Sea, pace: number, me: Me) => new Nesting(w, pace, me, robber), school = (hunter: number, size: [number, number], high: number) => (w: Sea, pace: number, me: Me) => new Schooling(w, pace, me, hunter, size, high), duel = (w: Sea, pace: number, me: Me) => new Duel(w, pace, me), moults = (hunter: number) => (w: Sea, pace: number, me: Me) => new Moulting(w, pace, me, hunter);
/** For a chapter in which nobody makes trouble. */ const nobody = (): Cast => ({ root: new THREE.Group(), step() { /* nobody */ }, *bodies() { /* nobody */ } });
const PLANS: Record<string, Plan> = {
  olenoides: { pace: 4.2, make: nests(12), kin: (s) => foot(s, olenoides), raider: (s) => foot(s, sidneyia) },
  isotelus: { pace: 10, make: (w, pace, me) => new Tracking(w, pace, me), raider: nobody },
  treptoceras: { pace: 7.6, make: nests(28), kin: (s) => new Hangers(fine(s)), raider: claws },
  megalograptus: { pace: 10, make: duel, raider: claws, feed: [0.6, 0.5, 0.2] },
  pikaia: { pace: 4.4, make: school(12, [0.6, 0.95], 2.4), kin: () => new Swarm(new Pikaias(COUNT), slim, 1.5), raider: (s) => new Giant(s.texture), feed: [0.36, 0.55, 0.22] },
  anomalocaris: { pace: 24, make: duel, raider: (s) => new Giant(s.texture), feed: [0.36, 0.55, 0.3] },
  haikouichthys: { pace: 17, make: (w, pace, me) => new Upstream(w, pace, me, -Math.PI / 2), kin: () => new Swarm(deltaFlock('haikouichthys', CROWD, 1), slim, 1.6), raider: () => new Swarm(deltaFlock('isoxys', 1, 0.5), slim, 1.5) },
  amplectobelua: { pace: 44, make: (w, pace, me) => new Herding(w, pace, me, 5.5), kin: () => new Swarm(deltaFlock('isoxys', SHOAL, 0.8), slim, 1.5), raider: nobody },
  agnostus: { pace: 42, make: (w, pace, me) => new Rolling(w, pace, me, [0.3, 0.85]), kin: () => new Balls(10), raider: () => new Husk('agnostus') },
  rehbachiella: { pace: 28, make: moults(15), kin: () => new Husk('rehbachiella5'), raider: () => new Swarm(tinyFlock('cambropachycope', 1, 1.2), broad, 1.6), feed: [0.5, 0.5, 0.2] },
  henningsmoenicaris: { pace: 32, make: (w, pace, me) => new Dancing(w, pace, me, 16), kin: () => new Swarm(tinyFlock('henningsmoenicaris', 17, 1), broad, 1.5), raider: nobody },
};
export const hasLast = (id: string): boolean => id in PLANS;

/** Rocks and sponges by where they stand, so that a whole school can look out for them. */
const grids = new WeakMap<object, Map<string, Obstacle[]>>(), CELL = 60;
function near(rocks: Obstacle[], x: number, z: number, r: number): boolean {
  let g = grids.get(rocks); if (!g) { g = new Map(); for (const o of rocks) { const k = `${Math.floor(o.x / CELL)} ${Math.floor(o.z / CELL)}`, l = g.get(k); if (l) l.push(o); else g.set(k, [o]); } grids.set(rocks, g); }
  const R = r + 20; for (let i = Math.floor((x - R) / CELL); i <= Math.floor((x + R) / CELL); i++) for (let j = Math.floor((z - R) / CELL); j <= Math.floor((z + R) / CELL); j++) for (const o of g.get(`${i} ${j}`) ?? []) if (Math.hypot(o.x - x, o.z - z) < o.r + r) return true; return false;
}

/** The last chapter of one animal in its sea: the rules, the animals that play in it, the nests and the feeding ground. */
export class Last {
  readonly root = new THREE.Group(); readonly tale: Tale; readonly game: Legacy; private water: Sea; private kin: Cast | null; private raider: Cast; private rings: Ring[] = []; private eggs: THREE.InstancedMesh | null = null; private food: Motes | null = null; private fed: { x: number; z: number } | null = null; private shove = { x: 0, z: 0, left: 0 }; private was = { x: 0, z: 0 }; private place: Any; private stream: Stream | null = null; private ridge: Ridge | null = null;

  constructor(place: Any, id: string, me: Me, edge: number, west = -Infinity) {
    const P = PLANS[id], T = place.terrain; this.place = place; this.tale = LEGACIES[id]; this.was = { x: me.x, z: me.z };
    this.water = { height: (x, z) => T.height(x, z), free: (x, z, r) => x > west && Math.hypot(x, z) < edge && !near(place.rocks, x, z, r), edge, west, calm: place.calm, rand: Math.random, shelter: (x, z, far) => (place.community.tufts as { x: number; z: number; r: number; top: number }[] | undefined)?.filter((t) => t.r > 11 && t.top > 40 && Math.hypot(t.x, t.z) < edge * 0.85 && Math.hypot(t.x - x, t.z - z) > far * 0.5).reduce<{ x: number; z: number } | null>((a, b) => (!a || Math.abs(Math.hypot(b.x - x, b.z - z) - far) < Math.abs(Math.hypot(a.x - x, a.z - z) - far) ? b : a), null) ?? null };
    this.game = P.make(this.water, P.pace, me); this.kin = P.kin?.(place) ?? null; this.raider = P.raider(place); if (this.kin) this.root.add(this.kin.root); this.root.add(this.raider.root);
    for (let i = 0; i < 2; i++) { const r = new Ring(); r.hide(); this.rings.push(r); this.root.add(r.mesh); }
    if (this.game instanceof Upstream) { this.stream = new Stream(this.game, me.length, (x, z) => T.height(x, z)); this.root.add(this.stream.root); }
    if (this.game instanceof Tracking) { this.stream = new Stream(this.game, me.length * 0.35, (x, z) => T.height(x, z), P.pace * 3); this.ridge = new Ridge(); this.root.add(this.stream.root, this.ridge.root); }
    if (this.game instanceof Nesting) { this.eggs = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 9), new THREE.MeshPhysicalNodeMaterial({ color: 0xf0dcae, roughness: 0.25, clearcoat: 0.8, emissive: 0x3a2c12 }), NESTS * 26); this.eggs.frustumCulled = false; this.eggs.castShadow = true; this.eggs.count = 0; this.root.add(this.eggs); }
    if (P.feed) { const L = me.length; this.food = new Motes(T, { count: 6, each: 110, wide: [L * 0.7, L * 1.2], high: this.game instanceof Moulting ? [L, L * 1.6] : [L * 0.25, L * 0.8], flat: 0.45, speck: L * 0.03, tint: P.feed, near: 0, far: 1e6, core: this.game instanceof Moulting ? [0.85, 0.72, 0.24] : undefined }, 1e7); this.food.sprite.visible = false; this.root.add(this.food.sprite); }
  }
  /** `move` pushes the player, after a blow. */
  update(dt: number, me: Me, busy: boolean, move: { x: number; z: number }): void {
    const G = this.game, W = this.water as { calm: boolean; stormy: boolean }; W.calm = this.place.calm; W.stormy = !!this.place.community.storm && this.place.community.storm.phase !== 'calm'; if (!me.length || dt <= 0) return;
    // Woken up somewhere else, after a death or an ending.
    if (Math.hypot(me.x - this.was.x, me.z - this.was.z) > me.length * 4 + 20 && !G.done) G.restart(me); G.update(dt, me, busy);
    if (G.carry) { move.x += G.carry.x * dt; move.z += G.carry.z * dt; } if (G.shove) this.shove = { ...G.shove, left: 0.5 }; if (this.shove.left > 0) { this.shove.left -= dt; const k = clamp(this.shove.left * 2.5); move.x += this.shove.x * k * dt; move.z += this.shove.z * k * dt; } this.was = { x: move.x, z: move.z };
    this.kin?.step(dt, G.kin, this.water); this.raider.step(dt, [G.raider!], this.water);
    this.rings.forEach((r, i) => { const at = G.rings[i]; if (at) r.lay(at.y === undefined ? this.place.terrain : { height: () => at.y! }, at.x, at.z, at.r, 0.1 + me.length * 0.012, at.full > 0 ? 0xffb347 : 0x9fe8d0, 0.3 + at.full * 0.6, 0.965); else r.hide(); });
    if (G instanceof Upstream) { if (G.done) this.stream!.fade(); else this.stream!.step(G, me, this.water.height); }
    if (G instanceof Tracking) { this.ridge!.step(G, me.length, this.water.height, this.place.silt.puff, dt); if (G.done) this.stream!.fade(); else this.stream!.step(G, { ...me, length: me.length * 0.35 }, this.water.height); if (G.phase === 'surge' && !G.done) for (let i = 0; i < 2; i++) if (Math.random() < dt * 14) { const a = Math.random() * 6.28, r = me.length * Math.random() * 0.7; this.place.silt.puff(me.x + Math.sin(a) * r, me.y + me.length * 0.1, me.z + Math.cos(a) * r, 1.4); } }
    if (G instanceof Nesting) this.clutch(G, me.length);
    if (this.food) { const R = G.rings[0], at = G.feast === undefined ? R : G.feast && { ...G.feast, r: R.r }; if (G.feast !== undefined) this.food.sprite.visible = !!at; if (at && (!this.fed || G.feast || Math.hypot(this.fed.x - at.x, this.fed.z - at.z) > 1)) { this.fed = { x: at.x, z: at.z }; this.food.sprite.visible = true; this.food.list.forEach((c, i) => { const a = i * 1.05, r = i ? at.r * 0.7 : 0; c.x = at.x + Math.cos(a) * r; c.z = at.z + Math.sin(a) * r; if (G.feast) c.left = G.feast.left; }); } if (this.fed) this.food.update(dt, G.feast ? this.mouth.set(me.x, me.y, me.z) : this.mouth.set(this.fed.x, -1e4, this.fed.z), G.feast ? 1e-6 : 0, me.length * 1.5); }
  }
  private mouth = new THREE.Vector3(); private m = new THREE.Matrix4();
  /** Eggs lie in a small heap, half in the mud, and grow fewer as they are eaten. */
  private clutch(G: Nesting, L: number): void {
    const T = this.place.terrain, r = L * 0.02 + 0.03; let n = 0; const heap = (x: number, z: number, share: number) => { for (let i = 0; i < Math.round(26 * share); i++) { const a = i * 2.4, d = Math.sqrt(i) * r * 1.5, X = x + Math.cos(a) * d, Z = z + Math.sin(a) * d; this.m.makeScale(r, r, r).setPosition(X, T.height(X, Z) + r * (0.1 + Math.max(0, 1 - i / 9)), Z); this.eggs!.setMatrixAt(n++, this.m); } };
    for (const q of G.nests) heap(q.x, q.z, 1 - q.eaten); const site = G.rings[0]; if (site && n < NESTS * 26) heap(site.x, site.z, Math.min(1, site.full) * 0.999); this.eggs!.count = n; this.eggs!.instanceMatrix.needsUpdate = true;
  }
  *bodies(): Generator<Body> { if (this.kin) yield* this.kin.bodies(); yield* this.raider.bodies(); }
}
