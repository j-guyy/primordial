import * as THREE from 'three/webgpu';
import { makeFlock } from '../creature/fauna.ts';
import type { Flock } from '../creature/kit.ts';
import { sidneyia } from '../creature/sidneyia.ts';
import { Swimmer, type Fins } from '../creature/swimmer.ts';
import { Walker } from '../creature/walker.ts';
import { clamp, damp, wrapAngle } from '../core/noise.ts';
import { BULK, type Community, type Loner, type Stem } from '../world/community.ts';
import type { Obstacle } from '../world/flora.ts';
import type { Body } from '../world/apart.ts';
import { swimmer, walker } from '../world/bodies.ts';
import { Worms, type Worm } from '../world/worms.ts';
import { closest, key, type Sea, type Spot } from './chapter.ts';
import { FreeLife, Lessons, panel } from './free.ts';

const RAKER: Fins = { cruise: 17, dash: 46, turn: 7, climb: 13, keel: 0.17, ceiling: 46, dashTime: 2.2, rest: 5, bulk: BULK.cambroraster };

/** Cambroraster, gliding flat over the mud. It lowers its rakes and combs the mud for buried worms, which leaves a cloud behind it. */
export class CambrorasterFree extends FreeLife<Community> {
  readonly id = 'cambroraster'; readonly buttons = { swim: 'Rise', dig: 'Sink', action: 'Rake', dash: 'Dash' }; readonly keys = 'F rake, Shift dash, Space rise, E sink';
  readonly player: Swimmer; readonly worms: Worms; override readonly roam = { near: 20, far: 110, edge: 400 }; private art: Flock; private rake = 0; private raked = 0; private beat = 0; private meal: Worm | null = null;
  protected readonly lessons = new Lessons([
    'Its rakes were probably for combing small animals out of the mud. Another study says they sieved the water instead, so scientists still argue about it.',
    'Look behind you while you rake. The cloud of mud is our guess at what an animal like this would leave.',
    'Your eyes look up through two notches in the shield. Whatever swims above you is easy to see.',
  ]);
  constructor(sea: Sea) {
    super(sea, 'cambroraster'); this.player = new Swimmer(RAKER, sea.terrain, sea.solids); this.player.size = this.life.length; this.player.pace = 1 / Math.sqrt(this.life.length);
    this.art = makeFlock(this.id, 1, 1.4); this.art.room = 0.1; this.worms = new Worms(sea.terrain, 44, sea.rocks); this.root.add(this.art.mesh, this.worms.group); this.begin();
  }
  get view() { const p = this.player; return { position: p.position, yaw: p.yaw, scale: 2.6, steps: 0, weight: 0, digging: this.rake * 0.7, swimming: clamp(p.speed / 40) }; }
  *outlines(): Generator<Body> { yield swimmer(this.player, { player: true }); }
  get dangers() { const p = this.player; return [this.threat(p.position, p.speed, 9 + (p.dashing ? 12 : 0))]; }
  override forage(): Spot | null { const y = this.player.position.y, room = this.life.length * 0.4; return closest(this.player.position, this.worms.list.filter((w) => w.state !== 'gone' && !this.sea.rocks.some((o) => Math.hypot(o.x - w.x, o.z - w.z) < o.wide + room)).map((w) => ({ x: w.x, y, z: w.z }))); }
  begin(): void {
    const { x, z, yaw } = this.open(this.life.length * 0.7), p = this.player; this.life.restart(); this.meal = null; this.sea.terrain.follow(x, z); p.place(x, z, yaw, 7); this.worms.offer(x, z, 5, yaw); this.sea.controls.reset(yaw); this.sea.community.gather(x, z, this.roam.near, this.roam.far, this.roam.edge); this.face(); this.closeCard();
  }
  update(dt: number): void {
    const { player: q, sea, life } = this, { controls, hud, terrain } = sea, L = life.length, p = q.position, i = controls.read(), playing = controls.enabled, wants = this.press().held && playing; this.time += dt; sea.community.onRake = () => {};
    // Raking pulls it down to the mud and slows it.
    q.update(dt, { x: i.x * (wants ? 0.42 : 1), z: i.z * (wants ? 0.42 : 1), up: wants ? -1 : (i.swim ? 1 : 0) - (i.dig ? 1 : 0), dash: controls.dash && !wants }, sea.near);
    const s = Math.sin(q.yaw), c = Math.cos(q.yaw), low = q.altitude < L * 0.3, on = wants && low; this.rake = damp(this.rake, on ? 1 : 0, 5, dt);
    const under = { x: p.x + s * L * 0.08, z: p.z + c * L * 0.08 };
    if (on && (this.raked -= dt) <= 0) {
      this.raked = 0.13; const b = (Math.random() - 0.5) * L * 0.5, at = L * (Math.random() * 0.6 - 0.45), x = p.x + s * at + c * b, z = p.z + c * at - s * b; sea.silt.puff(x, terrain.height(x, z) + 0.4, z, 2.4 + Math.random());
      for (const side of [-0.16, 0, 0.16]) terrain.dig(p.x + s * L * 0.26 + c * L * side, p.z + c * L * 0.26 - s * L * side, 1.9, 0.09, 0.35);
    }
    // The whole shield sweeps. A worm shows once it is under it for a moment, and is swept up at once.
    this.worms.update(dt, { x: under.x, z: under.z, yaw: q.yaw, length: L * 0.95, digging: on }, this.meal, this.eye);
    for (const w of this.worms.list) w.length = Math.min(w.length, 3); if (!this.meal && on) this.meal = this.worms.within(under.x, under.z, L * 0.5);
    const m = this.meal; if (m) { m.x = damp(m.x, p.x + s * L * 0.2, 5, dt); m.z = damp(m.z, p.z + c * L * 0.2, 5, dt); if ((m.left -= dt / 0.8) <= 0) { this.worms.eaten(m); this.meal = null; this.found(); if (playing && this.done === 1) hud.tip('Swept up: a worm that lay buried in the mud. Rake wherever amber specks rise.', 6); } }
    this.beat += dt * (2 + q.speed * 0.5); this.art.set(0, p, L, q.yaw, q.pitch * 0.7 - this.rake * 0.05, this.beat, q.dashing ? 1.3 : 0.6 + clamp(q.speed / 20) * 0.4, this.rake * (0.5 + 0.5 * Math.sin(this.time * 6)), clamp(q.turn * 0.12, -0.12, 0.12), -clamp(q.turn * 0.16, -0.3, 0.3));
    panel(hud, life, this.rake > 0.4 ? 'Raking the mud' : this.done ? `Worms swept up: ${this.done}` : 'Free to roam', this.rake > 0.4, q.stamina); this.compass(0, 0); if (!playing) return;
    if (!this.done) hud.tip(wants && !low ? 'Going down to the mud.' : `Glide to where amber specks rise from the mud, and hold ${key('F', 'Rake')} to comb through it.`); else { hud.tip(''); this.lessons.update(dt, hud, true); } hud.update(dt);
  }
}

/** Sidneyia, the walking hunter. It runs down small trilobites, or digs for worms, and cracks shells between the bases of its legs. */
export class SidneyiaFree extends FreeLife<Community> {
  readonly id = 'sidneyia'; readonly buttons = { swim: 'Swim', dig: 'Dig', action: 'Bite', dash: '' }; readonly keys = 'F bite, Shift run, E dig, Space swim';
  readonly player: Walker; readonly worms: Worms; override readonly roam = { near: 14, far: 84, edge: 385 }; private prey: Loner | null = null; private worm: Worm | null = null; private left = 0; private cracks = 0; private lunge = 0; private rest = 0; private crushed = 0;
  protected readonly lessons = new Lessons([
    'Pieces of small trilobites like that one are still inside fossils of this animal, collected in a pocket near the end of the gut.',
    'You crush shells between the spiny bases of your legs. A computer model shows them working much like those of a horseshoe crab, which cracks clams today.',
    'How fast it ran is not known. We chose the speed for the game.',
    `Its gut also held some shellfish, and probably worms. Hold ${key('E', 'Dig')} where amber specks rise.`,
  ]);
  constructor(sea: Sea) { super(sea, 'sidneyia'); this.player = new Walker(sidneyia, sea.terrain, sea.silt.puff, sea.texture); this.worms = new Worms(sea.terrain, 44, sea.rocks); this.root.add(this.player.group, this.worms.group); this.begin(); }
  get view() { const p = this.player; return { position: p.position, yaw: p.yaw, scale: 1.55, steps: p.steps, weight: 1.3, digging: p.digging, swimming: p.swimming }; }
  *outlines(): Generator<Body> { yield walker(this.player, { player: true, touches: this.lunge > 0 ? this.sea.community.loners.filter((l) => l.id === 'elrathina') : [] }); }
  override get clasped() { return [this.prey]; }
  get dangers() { const p = this.player; return [this.threat(p.position, Math.hypot(p.velocity.x, p.velocity.z), 9)]; }
  private get targets(): Loner[] { return this.sea.community.loners.filter((l) => l.id === 'elrathina' && l.gone <= 0 && !l.held); }
  override forage(): Spot | null { return closest(this.player.position, this.targets); }
  private drop(): void { if (this.prey) this.prey.held = false; this.prey = this.worm = null; }
  begin(): void {
    const { x, z, yaw } = this.open(10), p = this.player; this.life.restart(); this.drop(); this.sea.terrain.follow(x, z); p.size = 1; p.place(x, z, yaw); this.sea.clear(p); this.worms.offer(x, z, 3, yaw); this.sea.controls.reset(yaw); this.sea.community.gather(x, z, this.roam.near, this.roam.far, this.roam.edge); this.face(); this.closeCard();
  }
  override leave(): void { super.leave(); this.drop(); }
  update(dt: number): void {
    const { player: w, sea, life } = this, { controls, hud, community, sound } = sea, p = w.position, i = controls.read(), playing = controls.enabled, f = this.press(); this.time += dt; this.rest -= dt; community.onRake = () => {};
    const s = Math.sin(w.yaw), c = Math.cos(w.yaw), busy = !!this.prey || !!this.worm; if (busy) { i.x *= 0.12; i.z *= 0.12; i.dig = false; i.run = false; }
    if (playing && f.now && !busy && this.rest <= 0 && w.altitude < 0.5) { this.lunge = 0.34; this.rest = 0.9; sound.step(1.6, 0.7); }
    if (this.lunge > 0) { this.lunge -= dt; w.velocity.x = damp(w.velocity.x, s * 40, 18, dt); w.velocity.z = damp(w.velocity.z, c * 40, 18, dt); i.x = s; i.z = c; i.run = true; }
    w.nimble = i.run ? 1.15 : 1; w.update(dt, i, sea.near, true, { sponges: sea.solids, others: community.bulky() });
    const reach = sidneyia.half * 0.8, jaws = { x: p.x + s * reach, y: p.y, z: p.z + c * reach };
    if (this.lunge > 0 && !this.prey) for (const l of this.targets) if (Math.hypot(l.x - jaws.x, l.z - jaws.z) < 2.4 + l.length * 0.4) { this.prey = l; l.held = true; this.left = 2.6; this.cracks = 0; this.lunge = 0; sound.cue('crack'); break; }
    const t = this.prey; if (t) {
      this.left -= dt; const k = clamp(this.left / 2.6, 0.05, 1); if ((1 - k) * 4 > this.cracks + 1) { this.cracks++; sound.step(2.6, 0.9); for (let n = 0; n < 2; n++) sea.silt.puff(jaws.x, p.y - 0.5, jaws.z, 0.5); }
      community.hold({ id: t.id, x: t.x, y: t.y, z: t.z, length: t.length, loner: t }, { x: p.x + s * reach * 0.86, y: sea.terrain.height(p.x, p.z) + 0.75, z: p.z + c * reach * 0.86 }, k, w.yaw + 1.5, this.time * 9);
      if (this.left <= 0) { community.take({ id: t.id, x: t.x, y: t.y, z: t.z, length: t.length, loner: t }); this.prey = null; this.crushed++; this.found(); if (playing && this.crushed === 1) hud.tip('Shell and all. Small trilobites like <i>Elrathina</i> were its most common food.', 6); }
    }
    const v = Math.hypot(w.velocity.x, w.velocity.z), dug = this.worms.update(dt, { x: p.x, z: p.z, yaw: w.yaw, length: life.length, digging: playing && w.digging > 0.5, speed: v, hasty: w.altitude > 0.3 || v > sidneyia.walk * 1.3 }, this.worm, this.eye); if (!busy && w.altitude < 0.4) { this.worm = dug ?? this.worms.within(jaws.x, jaws.z, 2.4); this.left = 1.6; }
    const m = this.worm; if (m) { m.x = damp(m.x, p.x + s * reach * 0.86, 4, dt); m.z = damp(m.z, p.z + c * reach * 0.86, 4, dt); m.left -= dt / 1.6; if (m.left <= 0) { this.worms.eaten(m); this.worm = null; this.found(); } }
    w.feeding = damp(w.feeding, busy || this.lunge > 0 ? 1 : 0, 8, dt);
    panel(hud, life, t ? 'Crushing a shell' : m ? 'Eating a worm' : this.crushed ? `Trilobites crushed: ${this.crushed}` : 'Free to roam', busy, w.stamina); this.compass(0, 0); if (!playing) return;
    if (!this.crushed && !busy) hud.tip(`Run after a small trilobite, and press ${key('F', 'Bite')} when it is right in front of you.`); else { hud.tip(''); this.lessons.update(dt, hud, !busy); } hud.update(dt);
  }
}

/** What Hallucigenia holds on to: which sponge, from which side, and how high. */
interface Hold { o: Obstacle; a: number; y: number; at: THREE.Vector3; lean: number }
const WALK = 3.4, HURRY = 6.4, CLIMB = 2.1, STAND = 0.215;

/** Hallucigenia, three centimetres long on fourteen thin legs. It is slow, but it can climb any sponge it can get a hold on. */
export class HallucigeniaFree extends FreeLife<Community> {
  readonly id = 'hallucigenia'; readonly buttons = { swim: '', dig: '', action: 'Climb', dash: 'Hurry' }; readonly keys = 'F climb or let go, Shift hurry';
  readonly player = { position: new THREE.Vector3(), yaw: 0, altitude: 0 }; override readonly roam = { near: 8, far: 62, edge: 385 }; override readonly goal = 'Sponge';
  private art: Flock; private stem: Stem; private hold: Hold | null = null; private pitch = 1e-3; private speed = 0; private phase = 0; private fall = 0; private rest = 0; private top = 0; private last = 0; private tops = 0; /** Which way round leads on up when the sponge ends above it, 0 if none does, and until when that holds. */ private aside = 0; private look = 0;
  protected readonly lessons = new Lessons([
    'Fossils of this animal are sometimes found together with a sponge, so it may have climbed on them. Nobody has shown that it ate them.',
    'In 1977 it was drawn upside down, walking on its spines. It took until 1991 to turn it over.',
    'Even then nobody knew which end was the head. In 2015 a pair of simple eyes and a ring of teeth settled it.',
    'The stiff spines on your back were probably there to put hunters off.',
  ]);
  constructor(sea: Sea) { super(sea, 'hallucigenia'); this.stem = sea.community.stem; this.art = makeFlock(this.id, 1, 1.8); this.art.room = 0.1; this.root.add(this.art.mesh); this.begin(); }
  get view() { const p = this.player; return { position: p.position, yaw: p.yaw, scale: 0.46, steps: 0, weight: 0, digging: 0, swimming: 0, foot: 0.1 }; }
  *outlines(): Generator<Body> { const L = this.life.length, b = BULK.hallucigenia, p = this.player.position; yield { at: p, x: p.x, y: p.y, z: p.z, yaw: this.player.yaw, pitch: this.pitch, front: b.front * L, back: b.back * L, wide: b.wide * L, tall: b.tall * L, player: true, floor: !this.hold }; }
  get dangers() { return [this.threat(this.player.position, this.speed, 1.6)]; }
  /** The nearest sponge, until it has been on top of one. */
  override forage(): Spot | null { if (this.tops || this.hold) return null; const p = this.player.position; return closest(p, this.sea.rocks.filter((o) => Math.abs(o.x - p.x) < 60 && Math.abs(o.z - p.z) < 60 && o.h > 5).map((o) => ({ x: o.x, y: p.y, z: o.z }))); }
  begin(): void {
    const p = this.player, near = this.open(3, 0, 0, 180); this.life.restart(); this.hold = null; this.fall = 0; this.sea.terrain.follow(near.x, near.z); p.position.set(near.x, this.sea.terrain.height(near.x, near.z) + STAND * this.life.length, near.z); p.yaw = near.yaw; this.sea.controls.reset(p.yaw); this.sea.community.gather(near.x, near.z, this.roam.near, this.roam.far, this.roam.edge); this.face(); this.closeCard();
  }
  /** The surface of a sponge at one height from one side, and how it leans there. */
  private surface(o: Obstacle, a: number, y: number): Hold | null {
    const at = this.stem(o, a, y), up = at && this.stem(o, a, y + 0.5); if (!at) return null; const out = (q: THREE.Vector3) => (q.x - o.x) * Math.sin(a) + (q.z - o.z) * Math.cos(a); return { o, a, y, at, lean: up ? clamp(Math.atan2(out(at) - out(up), 0.5), -0.6, 0.6) : 0 };
  }
  /** Takes hold of a sponge right beside it, if there is one. */
  private grab(): boolean {
    const p = this.player.position, L = this.life.length; let best: Hold | null = null, near = L * 1.5;
    for (const o of this.sea.rocks) { if (Math.abs(o.x - p.x) > o.wide + 8 || Math.abs(o.z - p.z) > o.wide + 8) continue; const a = Math.atan2(p.x - o.x, p.z - o.z); for (const up of [0.7, 1.3, 2.2]) { const h = this.surface(o, a, p.y + up), d = h ? Math.hypot(h.at.x - p.x, h.at.z - p.z) : 1e9; if (h && d < near) { near = d; best = h; } } } this.hold = best; return !!best;
  }
  /** The shorter way round to a side of the sponge that goes on up: 1, -1, or 0 if it ends here all the way round. */
  private detour(h: Hold, dt: number): number {
    if ((this.look -= dt) > 0) return this.aside; this.look = 0.5; const free = (a: number) => !!this.stem(h.o, a, h.y + this.life.length * 0.45), was = this.aside || 1;
    for (let by = 0.15; by < 3.2; by += 0.25) for (const to of [was, -was]) if (free(h.a + to * by) && this.stem(h.o, h.a + to * 0.15, h.y)) return (this.aside = to); return (this.aside = 0);
  }
  update(dt: number): void {
    const { player: q, sea, life } = this, { controls, hud, terrain, sound } = sea, p = q.position, L = life.length, i = controls.read(), playing = controls.enabled, f = this.press(), amount = Math.min(1, Math.hypot(i.x, i.z)), pace = controls.dash ? 1.8 : 1; this.time += dt; this.rest -= dt; sea.community.onRake = () => {};
    let state = this.tops ? `Sponges climbed: ${this.tops}` : 'Free to roam';
    if (playing && f.now && this.rest <= 0) {
      this.rest = 0.4; if (this.hold) { this.hold = null; this.fall = 0.01; this.top = 0; sound.step(0.5, 2); } else if (this.grab()) sound.step(0.5, 2.4); else hud.tip('Nothing to climb here. Walk right up to a sponge first.', 3);
    }
    const h = this.hold; if (h) {
      // Pushing towards the sponge goes up, away from it goes down, and sideways goes round it.
      const s = Math.sin(h.a), c = Math.cos(h.a), up = clamp(-(i.x * s + i.z * c) * 1.3, -1, 1), blocked = up > 0.4 && !this.stem(h.o, h.a, h.y + L * 0.3), round = i.x * c - i.z * s || (blocked ? this.detour(h, dt) * 0.8 : 0), go = CLIMB * pace, R = Math.max(0.6, Math.hypot(h.at.x - h.o.x, h.at.z - h.o.z)), floor = terrain.height(h.at.x, h.at.z);
      const to = h.y + (blocked ? 0 : up) * go * dt, next = this.surface(h.o, h.a + (round * go * dt) / R, to), moved = next && (up <= 0 || blocked || this.stem(h.o, h.a, to + L * 0.25)) && Math.hypot(next.at.x - h.at.x, next.at.z - h.at.z) < 2.2; // it reaches across from one lobe to the next
      if (moved) this.hold = next; this.speed = damp(this.speed, moved && amount > 0.05 ? go * amount : 0, 8, dt); if (amount > 0.05 && up > 0.4 && (!moved || (blocked && !this.aside) || h.y > h.o.top - L * 0.4)) this.top += dt; else if (up < -0.2) this.top = 0;
      const H = this.hold!, S = Math.sin(H.a), C = Math.cos(H.a), out = STAND * L, k = 1 - Math.exp(-9 * dt); p.x += (H.at.x + S * out - p.x) * k; p.y += (H.y - p.y) * k; p.z += (H.at.z + C * out - p.z) * k; q.yaw += wrapAngle(H.a + Math.PI - q.yaw) * k; this.pitch = damp(this.pitch, Math.PI / 2 - H.lean, 7, dt);
      state = this.top > 0.4 ? 'As high as it goes' : 'Climbing'; if (up < -0.3 && H.y < floor + L * 0.42) { this.hold = null; p.x += S * L * 0.4; p.z += C * L * 0.4; }
      const high = H.y - floor > (this.aside ? (h.o.top - floor) * 0.62 : L * 1.2); if (this.top > 0.4 && !high) state = this.aside ? 'Looking for a way up' : 'No way up here. Try another sponge'; if (this.top > 0.4 && high && this.last !== h.o.x) { this.last = h.o.x; this.tops++; life.eat(); sound.cue('find'); if (playing) hud.tip(`You are ${Math.round(H.y - terrain.height(h.o.x, h.o.z))} cm above the mud. Look round, then press ${key('F', 'Climb')} to let go and float down.`, 7); }
    } else {
      const floor = terrain.height(p.x, p.z) + STAND * L, air = p.y > floor + 0.15;
      if (amount > 0.05) q.yaw += clamp(wrapAngle(Math.atan2(i.x, i.z) - q.yaw) * 4, -2.6, 2.6) * dt; this.speed = damp(this.speed, amount * (air ? WALK * 1.6 : controls.dash ? HURRY : WALK), air ? 1.5 : 7, dt);
      p.x += Math.sin(q.yaw) * this.speed * dt; p.z += Math.cos(q.yaw) * this.speed * dt; sea.near(p, 0); sea.solids.push(p, q.yaw, this.pitch, L, BULK.hallucigenia);
      const ground = terrain.height(p.x, p.z) + STAND * L, half = L * 0.4, slope = Math.atan2(terrain.height(p.x + Math.sin(q.yaw) * half, p.z + Math.cos(q.yaw) * half) - terrain.height(p.x - Math.sin(q.yaw) * half, p.z - Math.cos(q.yaw) * half), 2 * half);
      // So small an animal sinks slowly.
      if (air) { this.fall = damp(this.fall, 4.2, 2, dt); p.y = Math.max(ground, p.y - this.fall * dt); state = 'Floating down'; if (p.y <= ground) sea.silt.puff(p.x, ground, p.z, 0.3); } else { this.fall = 0; p.y = damp(p.y, ground, 14, dt); }
      this.pitch = damp(this.pitch, air ? 0.15 * Math.sin(this.time * 2) : slope, air ? 1.6 : 8, dt);
    }
    q.altitude = p.y - terrain.height(p.x, p.z) - STAND * L; this.phase += dt * (this.speed * 5.2 + (this.fall > 0 ? 3 : 0.2)); this.art.set(0, p, L, q.yaw, this.pitch, this.phase, 0.25 + Math.min(1, this.speed * 0.5));
    panel(hud, life, state, !!this.hold, 1); this.compass(0, 0); if (!playing) return;
    if (!this.tops) hud.tip(this.hold ? 'Push towards the sponge to climb, and sideways to go round it.' : `Walk up to a sponge and press ${key('F', 'Climb')}. The arrow points to one.`); else { hud.tip(''); this.lessons.update(dt, hud, true); } hud.update(dt);
  }
}
