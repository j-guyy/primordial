import * as THREE from 'three/webgpu';
import { attribute, cameraPosition, mix, normalWorld, positionWorld, uniform, vec3, vec4 } from 'three/tsl';
import { clamp, damp, fbm, lerp, smooth, wrapAngle } from '../core/noise.ts';
import { dice } from '../creature/rhynie-walk.ts';
import { rhynie } from '../creature/rhynie.ts';
import type { Rhyniella } from '../creature/rhynie-springtail.ts';
import { LEGACIES } from '../data/legacies.ts';
import { note } from '../ui/guide.ts';
import { $ } from '../ui/hud.ts';
import type { Body } from '../world/apart.ts';
import { unit, type V3 } from '../world/footing.ts';
import type { ThicketCompany } from '../world/rhynie.ts';
import { Chapter, key, touch, type Sea, type Spot } from './chapter.ts';
import { COMPANY, DROP, FOLD, Fork, RHYNIELLA_STAGES, type Patch } from './fork.ts';
import type { Mark } from './legacy.ts';
import { Life, type Saved } from './life.ts';
import { Trace } from './ring.ts';
import { THICKET } from './thicket.ts';
import { KIN } from './thicket-others.ts';

const GUESS = '<p class="proof"><b class="guess">Our guess</b></p>', ME = '<i>Rhyniella</i>', TALE = LEGACIES.rhyniella, GOLD = 0xffd27a, RED = 0xff4a2a, BLUE = 0x8fd0ff, PALE = 0xffffff, BITS = 150, PATCHES = 8, STREAKS = 150;
/** Hides all after the first `n`. The number drawn stays the same, as the graphics card's room for them is measured out only once. */
const NONE = new THREE.Matrix4().makeScale(0, 0, 0), fillTo = (m: THREE.InstancedMesh, n: number) => { for (let i = n, all = m.instanceMatrix.count, was = m.userData.shown ?? all; i < was; i++) m.setMatrixAt(i, NONE); m.userData.shown = n; m.instanceMatrix.needsUpdate = true; };
const wet = (rough: number) => new THREE.MeshStandardNodeMaterial({ roughness: rough });

/** The wave that a drop of rain sends over the water: a low wall in a ring, with a smaller one behind it. */
class Wave {
  readonly mesh: THREE.Mesh; private at: THREE.BufferAttribute; private static readonly N = 72; private static readonly M = 15;
  private show: { value: number };
  constructor() { const { N, M } = Wave, show = uniform(0), glass = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide }), n = (normalWorld as any).normalize(), face = (cameraPosition as any).sub(positionWorld).normalize().dot(n).abs(), sky = face.oneMinus().pow(3).mul(0.8).add(0.06); glass.colorNode = vec4(mix(vec3(0.035, 0.055, 0.058), vec3(0.5, 0.54, 0.54), sky), 1) as any; glass.opacityNode = (attribute('fade', 'float') as any).mul(show).mul(sky.mul(0.5).add(0.5)); const g = new THREE.BufferGeometry(), index: number[] = []; this.at = new THREE.BufferAttribute(new Float32Array((N + 1) * M * 3), 3); g.setAttribute('position', this.at); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array((N + 1) * M * 3), 3)); for (let i = 0; i < N; i++) for (let j = 0; j + 1 < M; j++) { const a = i * M + j, b = a + M; index.push(a, a + 1, b, b, a + 1, b + 1); } g.setAttribute('fade', new THREE.BufferAttribute(Float32Array.from({ length: (N + 1) * M }, (_, i) => { const q = ((i % M) / (M - 1)) * 2 - 1; return smooth(1, 0.35, Math.abs(q)); }), 1)); g.setIndex(index); this.mesh = new THREE.Mesh(g, glass); this.show = show; this.mesh.frustumCulled = false; this.mesh.renderOrder = 2; this.mesh.visible = false; }
  hide(): void { this.mesh.visible = false; }
  lay(x: number, y: number, z: number, R: number, high: number, k: number): void {
    const { N, M } = Wave, n = this.mesh.geometry.attributes.normal as THREE.BufferAttribute, w = 4.4, f = (q: number) => high * (Math.exp(-((q / 1.9) ** 2)) - 0.35 * Math.exp(-(((q + 3) / 1.3) ** 2))) * smooth(w * 1.25, w * 0.8, Math.abs(q)); for (let i = 0; i <= N; i++) { const a = (i / N) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); for (let j = 0; j < M; j++) { const q = lerp(-w * 1.25, w * 1.25, j / (M - 1)), r = Math.max(0, R + q), d = (f(q + 0.1) - f(q - 0.1)) / 0.2, l = Math.hypot(1, d); this.at.setXYZ(i * M + j, c * r, f(q) + 0.05, s * r); n.setXYZ(i * M + j, (-d * c) / l, 1 / l, (-d * s) / l); } } this.at.needsUpdate = n.needsUpdate = true;
    this.mesh.position.set(x, y, z); this.mesh.visible = true; this.show.value = k;
  }
}

/** Films of living slime that lie over the ground like wet cloth, thin out at their rims, and shrink as they are eaten. */
class Slime {
  readonly mesh: THREE.Mesh; private at: THREE.BufferAttribute; private tint: THREE.BufferAttribute; private was = ''; private static readonly N = 44; private static readonly M = 12;
  constructor() { const { N, M } = Slime, g = new THREE.BufferGeometry(), index: number[] = [], all = (N + 1) * M; this.at = new THREE.BufferAttribute(new Float32Array(all * PATCHES * 3), 3); this.tint = new THREE.BufferAttribute(new Float32Array(all * PATCHES * 4), 4); g.setAttribute('position', this.at); g.setAttribute('color', this.tint); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(all * PATCHES * 3), 3)); for (let p = 0; p < PATCHES; p++) for (let i = 0; i < N; i++) for (let j = 0; j + 1 < M; j++) { const a = p * all + i * M + j, b = a + M; index.push(a, b, a + 1, b, b + 1, a + 1); } g.setIndex(index); this.mesh = new THREE.Mesh(g, new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.13, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); this.mesh.frustumCulled = false; this.mesh.receiveShadow = true; }
  show(list: { p: Patch; k: number }[], T: { height(x: number, z: number): number }, wide: number, rot: boolean): void {
    const name = rot + list.map(({ p, k }) => `${p.seed},${Math.ceil(k * 12)}`).join(); if (name === this.was) return; this.was = name; const { N, M } = Slime, all = (N + 1) * M; this.mesh.geometry.setDrawRange(0, list.length * N * (M - 1) * 6); this.mesh.visible = list.length > 0; if (!list.length) return;
    list.forEach(({ p, k }, n) => { const S = p.seed * 7; for (let i = 0; i <= N; i++) { const a = (i / N) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), rim = p.r * wide * (0.3 + 0.7 * k) * (0.72 + 0.62 * fbm(c * 1.6 + S + 9, s * 1.6 + 9, 3, 5)); for (let j = 0; j < M; j++) { const t = j / (M - 1), x = p.x + c * rim * t, z = p.z + s * rim * t, f = fbm(x * 1.7 + 900, z * 1.7 + 900, 3, 8), g = fbm(x * 5 + 900, z * 5 + 900, 2, 9), at = n * all + i * M + j; this.at.setXYZ(at, x, T.height(x, z) + 0.012 + (0.05 * f + 0.045 * g) * smooth(1, 0.7, t), z); const l = 0.35 + 0.9 * g; this.tint.setXYZW(at, rot ? 0.055 * l : 0.05 * l + 0.03 * f, rot ? 0.027 * l : 0.13 * l, rot ? 0.011 * l : 0.022 * l, smooth(1, 0.72, t + 0.25 * (g - 0.5)) * 0.95); } } });
    this.at.needsUpdate = this.tint.needsUpdate = true; this.mesh.geometry.computeVertexNormals();
  }
}

/**
 * One life as Rhyniella, the springtail, whose one answer to everything is a leap. The smallest grazes on slime while relatives of spiders drop from the stems, the half grown one climbs for spores
 * that have stuck to stems where one of them sits, the nearly grown one eats rot in the open and leaps when the centipede rears up, and the grown one crosses a pool in the rain.
 */
export class RhyniellaLife extends Chapter<ThicketCompany> {
  readonly id = 'rhyniella'; readonly buttons = { swim: 'Leap', dig: 'Huddle', action: '', dash: 'Run' }; readonly keys = 'Space leap, Shift run, E huddle';
  readonly life: Life; readonly player = { position: new THREE.Vector3(), yaw: 0, altitude: 0 }; override readonly roam = { near: 10, far: 90, edge: THICKET }; readonly rules: Fork;
  private kind; private art: Rhyniella; private rings = Array.from({ length: 6 }, () => new Trace()); private waves = Array.from({ length: 5 }, () => new Wave()); private focus = new THREE.Vector3(); private leapt = false; private steps = 0; private stride = 0; private still = 0; /** Meals at this size, for the hints. */ private meals = 0; /** Seconds until the last chapter begins. */ private pause = 4; private hum = 0;
  private food = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), wet(0.5), BITS * PATCHES); private beads = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 20, 14), new THREE.MeshStandardNodeMaterial({ color: 0xb8ccc8, roughness: 0.05, transparent: true, opacity: 0.55 }), 48); private streaks = new THREE.InstancedMesh(new THREE.BoxGeometry(0.16, 1, 0.16), new THREE.MeshBasicNodeMaterial({ color: 0xb4c2c0, transparent: true, opacity: 0.28, depthWrite: false }), STREAKS); private splash: { x: number; z: number; t: number }[] = [];
  private slime = new Slime();
  /** Lying in the slime at the end, and what was before. */ private laid: { part: number; p: V3; up: V3; ahead: V3; level: number; from: V3; to: V3; way: V3; slime: Patch } | null = null;
  constructor(sea: Sea<ThicketCompany>, saved: Partial<Saved> | null) {
    super(sea); this.life = new Life(saved, RHYNIELLA_STAGES); const C = sea.community, all = C.footing.stems.list; this.rules = new Fork(C.footing, this.life, (s) => C.hollow(all.indexOf(s as typeof all[number]))); this.kind = rhynie('rhyniella', 1, sea.texture <= 512 ? 0.8 : 1.5); this.kind.troupe.room = 0.1; this.art = this.kind.animal() as Rhyniella; this.rules.lens = () => this.lens;
    const c = new THREE.Color(); for (const m of [this.food, this.beads, this.streaks]) { m.frustumCulled = false; fillTo(m, 0); } this.food.receiveShadow = true; this.food.setColorAt(0, c); this.root.add(this.kind.troupe.mesh, this.slime.mesh, this.food, this.beads, this.streaks, ...this.waves.map((w) => w.mesh), ...this.rings.map((r) => r.mesh)); this.begin(true);
  }
  override leave(): void { super.leave(); const c = this.sea.controls; c.over = c.solid = null; c.leash = Infinity; c.back = 1; }
  get view() { const b = this.rules.body, yaw = b.stem === null ? b.yaw : this.sea.controls.yaw + Math.PI; return { position: this.focus, yaw, scale: this.life.length / 4.6, steps: this.steps, weight: 0.05, digging: 0, swimming: 0, foot: 0.02 }; }
  get dangers() { return []; } *outlines(): Generator<Body> { /* the rules keep everybody apart */ }

  begin(first = false): void {
    const { rules: R, sea, player: p, life } = this; life.restart(); R.calm = sea.calm; R.begin(first ? 0 : p.position.x, first ? 0 : p.position.z, 2.6); sea.community.rules = R; sea.controls.solid = R.solid; sea.controls.over = (x, z) => R.footing.ground.height(x, z); sea.controls.leash = 1.5; { const h = R.hunter, near = h.mood === 'strike' || h.mood === 'after', d = Math.hypot(h.x - R.body.p[0], h.z - R.body.p[2]); sea.controls.back = near && d < 70 && R.life.alive ? 2.6 : 1; } sea.community.gather(); const q = R.body.p; p.position.set(...q); this.focus.set(...q); sea.terrain.follow(q[0], q[2]); const a = this.art; a.length = life.length; a.place([...q], [...R.body.ahead], [...R.body.up]); a.tuck = a.crouch = a.feed = a.jump = a.tumble = 0; sea.controls.reset(R.body.yaw); sea.controls.pitch = life.stage ? 0.3 : 0.42; this.closeCard(); this.meals = 0; this.pause = 4; this.laid = null; this.splash.length = 0; const to = R.pool && R.pool.part !== 'done' ? R.pool.goal : R.nearest(); if (to) { this.face(to); sea.controls.pitch = 0.3; } this.after(() => this.brief(), 0.8);
  }
  private brief(): void { const { life, rules: R, sea: { hud } } = this; if (!life.alive || this.laid) return; if (R.pool && R.pool.part !== 'done') { hud.tip('Back on the water. Wait for a wave from behind, and leap as it lifts you.', 5); return; }
    if (life.stage === 0) hud.tip('You are 0.6 mm long. The slime on wet ground is your food, and nearly everybody else here eats you.', 7); if (life.stage === 1) hud.tip('You can climb now. Spores have stuck to the stems. So have small cousins of spiders, and they feel you walk.', 8); if (life.stage === 2) hud.tip('Rotting plants feed you now, out in the open, where the centipede runs. Nothing outruns it. But it cannot leap.', 8); }
  override forage(): Spot | null { const R = this.rules, l = this.life; if (l.adult || l.ready || R.meal || R.body.loose || R.threat > 0.5) return null; const q = R.nearest(); if (!q) return null; this.goal = ['Slime', 'Spores', 'Rot'][l.stage]; return { x: q.x, y: q.y, z: q.z }; }
  /** The arrow stays on until the food of a new size has been eaten twice. */ override newFood(): Spot | null { return this.meals < 2 ? this.forage() : null; }
  override get errand(): Mark | null { const R = this.rules, l = this.life, P = R.pool; if (!l.alive || this.laid) return null; if (l.ready) return R.meeting && !R.hidden ? { x: R.meeting.x, y: R.floor(R.meeting.x, R.meeting.z), z: R.meeting.z, label: 'Your own kind' } : null; if (!P || P.part === 'done' || l.legacy) return null; const q = P.part === 'go' ? P.start : P.goal; return { x: q.x, y: R.floor(q.x, q.z), z: q.z, label: P.part === 'go' ? 'The pool' : 'The far shore' }; }

  update(dt: number): void {
    if (this.laid) { this.lull(dt); return; }
    const { rules: R, sea, player: p, life } = this, { controls } = sea, playing = controls.enabled && !document.body.classList.contains('card'), i = controls.read(), b = R.body; R.calm = sea.calm; sea.community.rules = R; sea.controls.solid = R.solid; sea.controls.over = (x, z) => R.footing.ground.height(x, z); sea.controls.leash = 1.5; { const h = R.hunter, near = h.mood === 'strike' || h.mood === 'after', d = Math.hypot(h.x - R.body.p[0], h.z - R.body.p[2]); sea.controls.back = near && d < 70 && R.life.alive ? 2.6 : 1; } const press = controls.holding('Space', 'swim'), leap = press && !this.leapt; this.leapt = press;
    const s = Math.sin(controls.yaw), c = Math.cos(controls.yaw), facing = b.up[0] * s + b.up[2] * c >= -0.15 ? 1 : -1, up = -(i.x * s + i.z * c), side = i.x * c - i.z * s, moves = Math.hypot(i.x, i.z) > 0.1; let round = side * facing; this.still = moves || press ? 0 : this.still + dt;
    // Left to itself on a stem it creeps round to where one sees it. Not where somebody would feel that.
    if (b.stem !== null && this.still > 0.5 && !R.meal && R.lurker.alarm < 0.1 && R.lurker.gap > 90) { const off = wrapAngle(Math.atan2(b.up[0], b.up[2]) - controls.yaw - Math.PI); round = clamp(wrapAngle((off < 0 ? -1 : 1) * 1.25 - off) * 2.2, -0.8, 0.8); if (Math.abs(round) < 0.1) round = 0; }
    if (!R.hidden) R.facing = controls.yaw + Math.PI;
    R.play(dt, playing ? { x: i.x, z: i.z, up, round, run: controls.dash, leap, huddle: i.dig } : { x: 0, z: 0, up: 0, round: 0, run: false, leap: false, huddle: false }, [-s, 0, -c], playing);
    p.position.set(...b.p); p.yaw = b.yaw; p.altitude = R.high; const L = life.length, k = b.stem !== null ? 1 : 0, out = Math.hypot(b.up[0], b.up[2]) || 1, e = 1 - Math.exp(-(k ? 15 : b.loose ? 40 : 16) * dt); for (const [q, to] of [['x', b.p[0] + (b.up[0] / out) * L * 0.6 * k], ['y', b.p[1] + L * 0.12 * k], ['z', b.p[2] + (b.up[2] / out) * L * 0.6 * k]] as const) this.focus[q] += (to - this.focus[q]) * e;
    for (const n of R.news.splice(0)) this.tell(n); this.stride += b.pace * dt; if (this.stride > L * 0.6 && !b.loose) { this.stride = 0; this.steps += 0.5; sea.sound.step(R.loud === 2 ? 0.1 : 0.04, 3.4); }
    const k2 = R.lurker, over = R.pool?.over(b.p[0], b.p[2]), foe = over ?? (life.stage === 1 && k2.mood !== 'wait' ? k2 : R.kin.mark ?? R.foe), danger = over ? 0.9 : R.threat; this.compass(Math.atan2(foe.x - b.p[0], foe.z - b.p[2]), playing && life.alive ? danger : 0);
    this.haven = life.alive && playing && !b.loose && danger > 0.5 ? (b.stem !== null ? { way: Math.atan2(b.up[0], b.up[2]), label: `${this.where(k2, life.stage === 1 && k2.along > b.along)}. Leap off!`, plain: true } : { way: Math.atan2(b.p[0] - foe.x, b.p[2] - foe.z), label: `${over ? 'Raindrop above you' : this.where(foe, !!R.kin.mark)}. ${over || R.fold > 0 ? 'Get away!' : 'Leap!'}`, plain: true }) : null;
    if (k2.alarm > 0.25 && k2.mood === 'wait' && life.stage === 1 && b.stem !== null && (this.hum -= dt) < 0) { this.hum = 0.45 - 0.3 * k2.alarm; sea.community.hum(k2.stem, k2.along, true); }
    this.last(dt, playing); this.draw(dt); this.show(dt, playing);
  }
  /** The last chapter begins by itself, once the player has seen how large it is now. */
  private last(dt: number, playing: boolean): void {
    const { life, sea, rules: R } = this, P = R.pool, reading = document.body.classList.contains('card'); if (!life.adult || life.legacy) { if (!life.adult || !P) { life.goal = 1; life.task = 'Fully grown'; } return; } life.goal = P?.progress ?? 0; life.task = P?.task ?? 'Fully grown'; if (P || !playing || !life.alive || reading || R.body.loose || (this.pause -= dt) > 0) return;
    if (this.once('grown')) { this.pause = 1.5; this.card('Fully grown', `<p>You are 1.5 mm long. That is as large as your kind is known to get, give or take half a millimetre.</p><p>${TALE.about}</p>${GUESS}`, TALE.button); return; } R.rain(); sea.sound.cue('find'); sea.hud.toast(`<b>Your last chapter</b> ${TALE.title}`, 5);
  }
  private saved(): void { this.grown(`<p><b>${TALE.title}</b></p>${TALE.done}<ul>${TALE.proof.map(note).join('')}</ul>`, 'Stay a while'); }

  /** The end: it walks into the slime at a pool's edge, sheds its skin there, and the water comes up over it. Below 0 all of that is undone. */
  override lie(part: number): void {
    const { rules: R, life } = this, b = R.body, L = life.length, ride = R.ride; if (part < 0) { const o = this.laid; this.laid = null; if (!o) return; b.p = [...o.p]; b.up = [...o.up]; b.ahead = [...o.ahead]; R.level = o.level; life.soft = 0; life.grace = 8; this.art.tuck = this.art.crouch = 0; this.art.place([...b.p], [...b.ahead], [...b.up]); this.sea.controls.reset(b.yaw); return; }
    if (!this.laid) {
      const q = this.edge(), way: V3 = [Math.sin(q.yaw), 0, Math.cos(q.yaw)], from: V3 = [q.x - way[0] * L * 3.4, 0, q.z - way[2] * L * 3.4]; from[1] = R.floor(from[0], from[2]) + ride; const y = R.floor(q.x, q.z), up: V3 = [0, 1, 0]; this.laid = { part: 0, p: [...b.p], up: [...b.up], ahead: [...b.ahead], level: R.level, from, to: [q.x, y, q.z], way, slime: { x: q.x, y, z: q.z, up, r: 2.6, left: 2, seed: 17, stem: null, along: 0 } };
      b.place(from[0], from[2], q.yaw, ride); this.player.position.set(...from); this.focus.set(...from); this.sea.terrain.follow(from[0], from[2]); this.art.length = L; this.art.place([...from], [...way], [0, 1, 0]); this.sea.controls.reset(q.yaw + 1.0); this.sea.controls.pitch = 0.32; for (const r of this.rings) r.hide(); for (const w of this.waves) w.hide(); fillTo(this.beads, 0); fillTo(this.streaks, 0);
    } this.laid.part = part;
  }
  /** Bare, even ground just above the water. */
  private edge(): { x: number; z: number; yaw: number } {
    const R = this.rules, p = R.body.p, H = (x: number, z: number) => R.footing.ground.height(x, z); let best = { x: p[0], z: p[2], yaw: R.body.yaw }, score = 1e9; for (let d = 0; d < 420; d += 7) for (let k = 0, n = Math.max(1, Math.round(d / 5)); k < n; k++) {
      const a = (k / n) * 6.283, x = p[0] + Math.cos(a) * d, z = p[2] + Math.sin(a) * d; if (Math.hypot(x, z) > THICKET - 30) continue; const high = H(x, z) - R.lowest; if (high < 0.3 || high > 2.2 || !R.room(x, z, 4)) continue; const dx = H(x + 2, z) - H(x - 2, z), dz = H(x, z + 2) - H(x, z - 2), v = d * 0.15 + high * 4 + Math.hypot(dx, dz) * 6; if (v < score) { score = v; best = { x, z, yaw: Math.atan2(-dx, -dz) }; } } return best;
  }
  private lull(dt: number): void {
    const o = this.laid!, { rules: R, art: a, life } = this, b = R.body, k = smooth(0.02, 0.26, o.part), L = life.length, down = smooth(0.24, 0.36, o.part), x = lerp(o.from[0], o.to[0], k), z = lerp(o.from[2], o.to[2], k); b.stem = null; b.p = [x, R.floor(x, z) + R.ride - L * 0.03 * down, z]; b.up = [0, 1, 0]; b.ahead = o.way;
    this.player.position.set(...b.p); for (const [i, q] of (['x', 'y', 'z'] as const).entries()) this.focus[q] = damp(this.focus[q], b.p[i], 6, dt); life.soft = smooth(0.34, 0.52, o.part); R.level = lerp(o.level, Math.max(o.level, o.to[1] + L * 1.6), smooth(0.55, 0.96, o.part)); a.length = L; a.youth = 0; [a.x, a.y, a.z] = b.p; a.ahead = b.ahead; a.up = b.up; a.jump = a.tumble = 0; a.feed = k > 0.98 && down < 0.5 ? 1 : 0; a.search = 0.6 * (1 - down); a.crouch = down; a.tuck = 0.7 * smooth(0.5, 0.7, o.part); a.update(dt, (p) => [p[0], R.floor(p[0], p[2]), p[2]]); this.kind.troupe.show(0, a.pose, life.soft); this.feed([o.slime]); this.sea.hud.flag('energy', 'show', false);
  }

  private tell(n: string): void {
    const { life, sea, rules: R } = this, { hud, sound, journal, community: C } = sea, p = R.body.p, size = life.stage, say = (id: string, text: string, t = 5) => { if (this.once(id)) hud.tip(text, t); }, leap = `${touch ? 'Tap' : 'Press'} ${key('Space', this.buttons.swim)}`;
    if (n === 'leap' || n === 'flung') { sound.step(n === 'flung' ? 0.8 : 0.5, 2.6); C.ring([p[0], p[1] - R.ride + 0.05, p[2]], n === 'flung' ? 7 : 2.4, 0.4); if (n === 'flung') { sound.cue('find'); say('flung', 'The wave threw you! Wait for the next one that comes from behind.', 5); } }
    if (n === 'landed') sound.step(0.25, 2.2); if (n === 'floats') { sound.step(0.3, 1.9); C.ring([p[0], R.level + 0.1, p[2]], 4, 0.7); if (!R.pool) say('floats', 'You float. You are too light to break through the skin of the water.', 5); } if (n === 'folding') say('folding', 'You cannot leap yet: the fork under your tail is folding up again. Wait until the bar for your leap is full.', 4);
    if (n === 'climbs') { sound.step(0.12, 3); say('climbs', `${touch ? 'Push the stick up and down' : '<b>W</b> up, <b>S</b> down'}. Go slowly: others on this plant feel you.`, 6); } if (n === 'clings') { sound.step(0.3, 2.8); say('clings', 'The wet tube under your belly stuck to the stem. Springtails today hold on that way too.', 6); }
    if (n === 'eaten') { sound.cue('eat'); this.meals++; journal.learn(this.id, this.meals > 3 || size ? 2 : 1); this.onSave(); if (life.eaten === 1) hud.tip('You scrape food up with jaws that lie inside your head. What your kind ate is our guess.', 6); }
    if (n === 'ready') { sound.cue('find'); hud.tip(`Your skin is too tight. Go to others of your kind, and hold ${key('E', this.buttons.dig)} among them to shed it.`, 9); } if (n === 'huddled') { sound.step(0.2, 2); say('huddled', 'Packed together you are safe. Many springtails today crowd together like this.', 5); } if (n === 'alone') hud.tip('Alone you are not safe. Get in among the others.', 3);
    if (n === 'grown') { sound.cue('split'); hud.toast(`<b>${life.now.name}</b> You are ${life.now.length} mm long.`, 5); this.meals = 0; this.pause = 9; if (life.adult) journal.learn(this.id, 3); this.onSave(); this.after(() => this.brief(), 3); }
    if (n === 'watched') { journal.learn('palaeocharinus', 1); sound.cue('danger'); say('watched', `A small cousin of spiders is about to drop on you. <b>Leap out of the red ring!</b> ${leap}.`, 4); } if (n === 'pounced' && R.life.wound <= 0) journal.learn('palaeocharinus', 2);
    if (n === 'comes') { journal.learn('palaeocharinus', 1); sound.cue('danger'); say('comes' + Math.min(2, life.deaths), 'It has felt you, and is coming down the stem. <b>Leap off!</b>', 4); } if (n === 'rearsup') sound.cue('danger'); if (n === 'shaken') { journal.learn('palaeocharinus', 2); say('shaken', 'It lost you. It climbs back up, and after a while you can too.', 5); }
    if (n === 'hunted') { journal.learn('crussolum', 1); sound.cue('danger'); say('hunted', 'The centipede has felt you. Do not run from it: save your leap until it rears up.', 5); } if (n === 'rears') { sound.cue('danger'); hud.tip(`It rears up. <b>Leap now!</b>`, 1.6); } if (n === 'air') { sound.step(0.8, 1); hud.tip('It bit into air, and is coming again.', 3); } if (n === 'outleapt') { journal.learn('crussolum', 3); hud.tip('It has lost you. Centipedes find their prey by touch, and you are not where you were.', 5); }
    if (n === 'hurtkin' || n === 'hurt') { this.hit(); sound.cue('crack'); hud.tip(n === 'hurt' ? 'It got hold of you, but you slipped out. Leap when it rears up, not before.' : 'It had you, but you got away. Another bite before you have rested would be the end.', 5); }
    if (n === 'deadkin') this.end('Caught by a cousin of spiders', `<p>${size === 1 ? 'It felt your steps through the stem, and you were still there when it arrived.' : 'It dropped on you from a stem.'}</p><p>Nobody has found a last meal in <i>Palaeocharinus</i>. Springtails were among the few animals here of the right size.</p>`);
    if (n === 'dead') this.end('Caught by the centipede', `<p>It was on you before you leapt.</p><p>No fossil shows what ${'<i>Crussolum</i>'} ate. Living house centipedes eat small insects and springtails.</p>`);
    this.rained(n, say);
  }
  private rained(n: string, say: (id: string, text: string, t?: number) => void): void {
    const { life, sea, rules: R } = this, { hud, sound } = sea;
    if (n === 'rains') { sound.cue('danger'); hud.tip(TALE.news.rains, 7); } if (n === 'drop') { const d = R.pool?.drops.reduce((a, b) => (Math.abs(a.t) < Math.abs(b.t) ? a : b)); if (d) { this.splash.push({ x: d.x, z: d.z, t: 0 }); sound.thud(0.22, 0, 190); } }
    if (n === 'ducked') { this.hit(); sound.cue('crack'); hud.tip(TALE.news.ducked, 5); } if (n === 'drowned') this.end('Struck by the rain', `<p>A drop of rain is heavier than you many times over. Two in a row were too much.</p><p>Living springtails shed water so well that most come up again. Whether ${ME} did is not known.</p>`);
    if (n === 'across') { sound.cue('eat'); life.legacy = 1; this.onSave(); say('across', TALE.news.across, 4); this.after(() => { if (life.alive && !this.laid) this.saved(); }, 3.2); }
  }
  private end(title: string, html: string): void { this.hit(); this.sea.sound.cue('crack'); this.onSave(); this.after(() => { if (!this.life.alive) this.card(title, html + GUESS, 'Start again from this size'); }, 1.8); }

  private draw(dt: number): void {
    const { rules: R, life, sea, art: a } = this, b = R.body, L = life.length, P = R.pool, T = { height: (x: number, z: number) => Math.max(R.floor(x, z), R.level + (P?.swell(x, z) ?? 0)) }; a.length = L; a.youth = clamp((1.5 - L) / 0.9); [a.x, a.y, a.z] = b.p; a.ahead = b.ahead; a.up = b.up; const lift = !b.loose && R.afloat ? P?.lift(b.p[0], b.p[2]) : null;
    // It tips with the wave that runs under it.
    if (lift) { const t = 0.28 * lift.k; a.up = unit([-lift.x * t, 1, -lift.z * t]); } const fly = b.loose && life.alive; a.jump = fly && R.flight < 0.36 ? 1 : 0; a.tumble = fly ? smooth(0, R.flung ? 0.6 : 0.48, R.flight) * Math.PI * 2 * (R.flung ? 2 : 1) : 0; a.feed = R.meal && R.bite > 0 ? 1 : 0; a.search = !R.meal && b.pace < 1 && life.alive ? 0.7 : 0.1; a.crouch = R.hidden || R.threat > 0.6 ? 1 : 0; a.tuck = damp(a.tuck, !life.alive ? 1 : R.hidden ? 0.35 : 0, 6, dt);
    const on = b.stem, skin = (p: V3): V3 => [p[0], T.height(p[0], p[2]), p[2]]; a.update(dt, b.loose ? undefined : on === null ? skin : (p) => R.steps.foot(p, L * 0.5, on)); this.kind.troupe.show(0, a.pose, life.soft); this.feed(R.patches); this.weather(dt);
    const [spot, food, mark, herd, d1, d2] = this.rings; Trace.body.middle.set(...b.p); Trace.body.eye.copy(this.eye); Trace.body.r = L * 0.7; const pulse = Math.sin(R.clock * 4), able = life.alive && sea.controls.enabled; for (const r of this.rings) r.hide(); if (!able) return; const K = R.kin.mark;
    if (K) mark.lay(T, K.x, K.z, KIN.hit + K.left * 2.2, 0.12, RED, 0.55 + 0.4 * (1 - K.left), 0.82); else if (life.stage === 2 && R.threat > 0.5) { const h = R.hunter, rears = h.mood === 'strike'; mark.lay(T, b.p[0], b.p[2], L * (rears ? 2.6 : 1.9), 0.1, RED, rears ? 1 : 0.35, rears ? 0.7 : 0.88); }
    /* While something strikes, its ring is the only one. */ const strikes = !!K || life.stage === 2 && R.threat > 0.5 || R.threat >= 1, q = life.ready || life.adult || strikes ? null : R.nearest(); if (q && !R.meal && q.stem === null) food.lay(T, q.x, q.z, q.r + 0.2 * pulse, 0.1, GOLD, 0.6, 0.93); else if (q && !R.meal) { const y = q.y; food.lay({ height: () => y }, q.x - q.up[0] * 1, q.z - q.up[2] * 1, 2.6 + 0.2 * pulse, 0, GOLD, 0.75, 0.92); } if (R.meeting && !R.hidden && !strikes) herd.lay(T, R.meeting.x, R.meeting.z, 6.5 + 0.3 * pulse, 0.12, GOLD, 0.7, 0.94);
    if (R.spot && !R.hidden) { const gold = !!lift && lift.k > 0.5; spot.lay(T, gold ? b.p[0] : R.spot.x, gold ? b.p[2] : R.spot.z, gold ? L * 2 : L * 0.8 + 0.3, 0.1, gold ? GOLD : PALE, gold ? 1 : R.fold > 0 ? 0.07 : 0.32, gold ? 0.88 : 0.86); }
    const near = (P?.drops ?? []).filter((d) => d.t < 0).sort((x, y) => Math.hypot(x.x - b.p[0], x.z - b.p[2]) - Math.hypot(y.x - b.p[0], y.z - b.p[2])); [d1, d2].forEach((r, i) => { const d = near[i]; if (d) { const own = Math.hypot(d.x - b.p[0], d.z - b.p[2]) < DROP.wide + 1.5; r.lay(T, d.x, d.z, DROP.wide - d.t * 4, 0.12, own ? RED : BLUE, own ? 0.95 : 0.5, 0.84); } });
  }
  /** Slime on the ground, spores on a stem, or rot: it gets less as it is eaten. */
  private feed(list: readonly Patch[]): void {
    const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), C = new THREE.Color(), R = this.rules, size = this.laid ? 0 : this.life.stage, me = R.body.p; let n = 0; const films = size === 1 ? [] : list; this.slime.show(films.slice(0, PATCHES).map((p) => ({ p, k: this.laid ? 1 : clamp((p.left - (p === R.meal ? R.bite : 0)) / 2) })), R.steps.ground, this.laid ? 2 : 1, size === 2);
    for (const p of size === 0 ? [] : list.slice(0, PATCHES)) { if (Math.hypot(p.x - me[0], p.z - me[2]) > 90) continue; const share = clamp((p.left - (p === R.meal ? R.bite : 0)) / 2), most = Math.ceil(BITS * (0.12 + 0.88 * share));
      for (let i = 0; i < most; i++) { const u = (s: number) => dice(p.seed * 31 + i * s), a = u(7) * 6.283; let x: number, y: number, z: number, w: number, h: number, d: number;
        if (p.stem !== null) { const m = Math.floor(i / 8), v = (s: number) => dice(p.seed * 17 + m * s), S = R.footing.stems.hold(p.stem, p.along + (v(11) - 0.5) * 3 + (u(11) - 0.5) * 0.42), t = Math.atan2(p.up[0], p.up[2]) + (v(13) - 0.5) * 5.4 + ((u(13) - 0.5) * 0.42) / S.r; w = h = d = 0.045 + 0.014 * u(17); /* as large as the spores in the rock, 0.04 to 0.1 mm across */ x = S.middle[0] + Math.sin(t) * (S.r * 1.05 + 0.1 * u(31) + 0.03); y = S.middle[1]; z = S.middle[2] + Math.cos(t) * (S.r * 1.05 + 0.1 * u(31) + 0.03); C.setHSL(0.075 + 0.03 * u(19), 0.62, 0.17 + 0.13 * u(23)); e.set(a, a, 0); }
        else { const r = p.r * Math.sqrt(u(11)) * 0.95; x = p.x + Math.cos(a) * r; z = p.z + Math.sin(a) * r; w = 0.18 + 0.5 * u(13) ** 2; h = 0.01 + 0.012 * u(17); d = 0.012 + 0.03 * u(29); C.setHSL(0.06 + 0.03 * u(19), 0.5, 0.03 + 0.11 * u(23) ** 2); e.set((u(31) - 0.5) * 0.8, a * 3, (u(37) - 0.5) * 0.3); y = R.steps.ground.height(x, z) + h * 0.35; }
        this.food.setMatrixAt(n, M.compose(new THREE.Vector3(x, y, z), q.setFromEuler(e), new THREE.Vector3(w, h, d))); this.food.setColorAt(n++, C); } }
    fillTo(this.food, n); if (this.food.instanceColor) this.food.instanceColor.needsUpdate = true;
  }
  /** Rain on the pool: streaks in the air, great drops, what they throw up, and the waves that they send out. */
  private weather(dt: number): void {
    const R = this.rules, P = R.pool, b = R.body.p, M = new THREE.Matrix4(), q = new THREE.Quaternion(), V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), flat = R.level; let n = 0; const rain = !!P?.rain, struck = (P?.drops ?? []).filter((d) => d.t > 0).slice(-5);
    this.waves.forEach((w, i) => { const d = struck[i]; if (!d) { w.hide(); return; } const r = d.t * DROP.speed, k = smooth(DROP.far, DROP.far * 0.6, r) * smooth(0, 3, r); w.lay(d.x, flat, d.z, r, 1.5 * k, k); });
    if (rain) for (const d of P!.drops) if (d.t < 0) this.beads.setMatrixAt(n++, M.compose(V(d.x, flat + 2 - d.t * 95, d.z), q.identity(), V(1.9 * d.big, 1.75 * d.big, 1.9 * d.big)));
    for (const s of this.splash) { s.t += dt; for (let i = 0; i < 9 && n < 48; i++) { const a = i * 0.7 + s.x, v = 7 + 6 * dice(i + s.x), y = (16 + 12 * dice(i * 3 + s.z)) * s.t - 47 * s.t * s.t; if (y > 0) this.beads.setMatrixAt(n++, M.compose(V(s.x + Math.cos(a) * v * s.t, flat + y, s.z + Math.sin(a) * v * s.t), q.identity(), V(0.32, 0.32, 0.32).multiplyScalar(0.7 + dice(i * 5)))); } } this.splash = this.splash.filter((s) => s.t < 0.6); fillTo(this.beads, n);
    fillTo(this.streaks, rain ? STREAKS : 0); if (rain) { const w = P!.way, lean = q.setFromUnitVectors(V(0, 1, 0), V(w.x * 0.16, 1, w.z * 0.16).normalize()); for (let i = 0; i < STREAKS; i++) { const fall = ((R.clock * 1.4 + dice(i * 7)) % 1), turn = Math.floor(R.clock * 1.4 + dice(i * 7)), a = dice(i * 11 + turn) * 6.283, r = 9 + 62 * Math.sqrt(dice(i * 13 + turn)); this.streaks.setMatrixAt(i, M.compose(V(b[0] + Math.cos(a) * r, flat + 70 * (1 - fall), b[2] + Math.sin(a) * r), lean, V(0.55, 7, 0.55))); } this.streaks.instanceMatrix.needsUpdate = true; }
  }

  private advice(): string {
    const { life: l, rules: R, sea } = this; if (!l.alive || sea.hud.danger > 0.8) return ''; const leap = `${touch ? 'Tap' : 'Press'} ${key('Space', this.buttons.swim)}`, P = R.pool; if (R.hidden && l.ready) return 'Stay among them. Your old skin is splitting.'; if (R.stem !== null && (l.ready || l.adult || l.stage !== 1)) return `${leap} to leap off the stem.`; if (l.ready) return R.company >= COMPANY ? `Hold ${key('E', this.buttons.dig)} to huddle with them.` : 'Go to the gold ring. Others of your kind are coming there.';
    if (P && !l.legacy) { if (P.part === 'go') return 'Follow the arrow to the pool. Leaping is faster than walking.'; if (P.part !== 'cross') return ''; const w = R.afloat ? P.lift(R.body.p[0], R.body.p[2]) : null; return w && w.k > 0.5 && R.fold <= 0 ? `Now! ${leap}!` : (this.told.has('flung') && P.best > 90) ? '' : 'Let a wave from behind lift you, and leap when your ring turns gold. Keep out of red rings.'; }
    if (l.adult || this.meals >= 3) return ''; if (R.meal) return R.bite > 0 ? 'Eating. Stay where you are.' : 'Stand still to eat.'; if (l.stage === 1) { if (R.stem === null) return 'Follow the arrow to a stem with spores, and walk up against it.'; if (R.lurker.alarm > 0.45 && R.lurker.gap < 90) return '<b>Hold still!</b> It feels you walk.'; return R.nearest()?.stem === R.stem ? 'Climb slowly to the gold ring. Rest when the rings on the stem turn red.' : 'No spores here. Leap to another stem.'; } return l.stage === 0 ? 'Follow the arrow to green slime, and stand still on it.' : 'Follow the arrow to dark, rotting plants, and stand still on them.';
  }
  private show(dt: number, playing: boolean): void {
    const { life, rules: R, sea: { hud } } = this, full = clamp(1 - R.fold / FOLD[life.stage]); hud.text('stage', `${life.now.name}, ${life.length.toFixed(1)} mm`); hud.bar('growth', life.adult ? life.goal : clamp(life.food / life.now.food)); hud.flag('growbar', 'ready', life.ready); const label = $('energy').firstChild!; if (label.nodeValue !== 'Leap') label.nodeValue = 'Leap'; hud.flag('energy', 'show', playing); hud.bar('fuel', full); hud.flag('energy', 'low', false); hud.flag('moult', 'show', false); hud.flag('effort', 'show', false); const felt = life.stage === 1 && R.lurker.alarm > 0.45 && R.lurker.gap < 90; hud.flag('state', 'bad', life.wound > 0 || felt); hud.flag('state', 'good', R.hidden || !!R.meal);
    hud.text('state', life.wound > 0 ? `Wounded: ${Math.ceil(life.wound * life.woundTime)} s` : life.moulting > 0 ? 'Shedding your skin' : R.hidden ? 'Safe among your own' : felt ? 'It feels you: hold still' : R.meal && R.bite > 0 ? 'Eating' : life.adult ? life.task : `${['Slime', 'Spores', 'Rot'][life.stage]}: ${Math.floor(life.food)} of ${life.now.food}`); if (!playing) return; hud.tip(this.advice()); hud.update(dt);
  }
}
