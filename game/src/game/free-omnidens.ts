import * as THREE from 'three/webgpu';
import { deltaFlock } from '../creature/delta.ts';
import type { Flock } from '../creature/kit.ts';
import { Follow, swing } from '../core/motion.ts';
import { clamp, damp, wrapAngle } from '../core/noise.ts';
import type { Body } from '../world/apart.ts';
import type { DeltaCompany } from '../world/chengjiang.ts';
import type { Dweller } from '../world/dwellers.ts';
import { key, type Sea, type Spot } from './chapter.ts';
import { Ambush, MENU } from './delta.ts';
import { FreeLife, Lessons, panel } from './free.ts';

/** How wide the mouth opens before it snaps, in seconds, and how long it has to wait after that. */
const GAPE = 0.42, WAIT = 1.6, CREEP = 17, HURRY = 34;
/** How long a big Amplectobelua has to be held until it stops struggling. */
const HOLD = 4;

/** Omnidens, the giant under the mud of the Chengjiang delta. It ploughs along half buried, sinks out of sight, and snaps at what swims over it. */
export class OmnidensFree extends FreeLife<DeltaCompany> {
  readonly id = 'omnidens'; readonly buttons = { swim: '', dig: 'Bury', action: 'Snap', dash: 'Hurry' }; readonly keys = 'F snap, E bury or come up, Shift hurry';
  readonly player = { position: new THREE.Vector3(), yaw: 0, altitude: 0 }; override readonly roam = { near: 60, far: 270, edge: 1500 };
  private art: Flock; private prize: Flock; private buried = false; private dug = false; private up = 1; private speed = 0; private turn = 0; private gape = 0; private opening = false; private rest = 0; private pitch = 0; private phase = 0; private still = 0; private heave = 0; private swallow: Dweller[] = []; private gulp = 0; private snaps = 0;
  /** The one big animal that can be seized. That the two ever fought is our guess. */ private big = { id: 'amplectobelua', x: 0, y: 0, z: 0, yaw: 0, pitch: 0, length: 78, beat: 0, high: 30, away: 0, held: 0, grip: 0, timer: 0, speed: 30, turn: 0, effort: 0.7, act: 0, drag: [new Follow(), new Follow(), new Follow()] };
  protected readonly lessons = new Lessons([
    'Only the teeth and the front limbs of this animal have ever been found. The rest of the body you are using is our guess.',
    `Shoals keep clear while they can see you. Press ${key('E', 'Bury')} and lie still, and they will come closer.`,
    'If it was built like its relatives, it may have been the largest animal of this sea.',
    'What it ate is not known, so everything you catch here is our guess.',
  ]);
  constructor(sea: Sea<DeltaCompany>) { super(sea, 'omnidens'); this.art = deltaFlock('omnidens', 1, 1.8); this.prize = deltaFlock('amplectobelua', 1, 1.3); this.art.room = 0.05; this.prize.room = 0.3; this.root.add(this.art.mesh, this.prize.mesh); this.begin(); }
  get view() { const p = this.player; return { position: p.position, yaw: p.yaw, scale: 7.6, steps: 0, weight: 0, digging: clamp(this.heave * 0.8 + this.speed / 60), swimming: 0, foot: 1.5 }; }
  *outlines(): Generator<Body> {
    const L = this.life.length, p = this.player, b = this.big; if (this.up > 0.4) yield { at: p.position, x: p.position.x, y: p.position.y, z: p.position.z, yaw: p.yaw, pitch: this.pitch, front: 0.3 * L, back: 0.48 * L, wide: 0.11 * L, tall: 0.075 * L, floor: true, player: true };
    if (!b.held) yield { at: b, x: b.x, y: b.y, z: b.z, yaw: b.yaw, pitch: b.pitch, front: 39, back: 39, wide: 15, tall: 5, touches: true };
  }
  /** Nobody flees from what they cannot see. */
  get dangers() { const m = this.mouth(); return this.buried && this.up < 0.35 ? [] : [this.threat(new THREE.Vector3(m.x, m.y, m.z), 20, 34), this.threat(this.player.position, 10, 30)]; }
  private mouth(): Spot { const p = this.player, h = this.life.length * 0.43; return { x: p.position.x + Math.sin(p.yaw) * h, y: this.ground(0.42) + this.life.length * 0.075, z: p.position.z + Math.cos(p.yaw) * h }; }
  /** The height of the mud this share of its length ahead of its middle. */
  private ground(on: number): number { const p = this.player, h = this.life.length * on; return this.sea.terrain.height(p.position.x + Math.sin(p.yaw) * h, p.position.z + Math.cos(p.yaw) * h); }
  private send(far: number): void { const b = this.big, p = this.player.position, a = Math.random() * 6.283; Object.assign(b, { x: p.x + Math.cos(a) * far, z: p.z + Math.sin(a) * far, yaw: a, high: 34 + Math.random() * 14, away: 0, held: 0, grip: 0, timer: 0, speed: 30, turn: 0 }); b.yaw = Math.atan2(p.x - b.x, p.z - b.z); b.y = this.sea.terrain.height(b.x, b.z) + b.high; }
  begin(): void {
    const at = this.open(60, 330, 0, 160), p = this.player, C = this.sea.community; this.life.restart(); this.release(); p.position.set(at.x, 0, at.z); p.yaw = at.yaw; this.buried = false; this.up = 1; this.gape = 0; this.opening = false; this.speed = this.turn = 0; this.sea.terrain.follow(at.x, at.z); p.position.y = this.sea.terrain.height(at.x, at.z); this.sea.controls.reset(p.yaw); for (const o of C.lurkers.list) Object.assign(o.mind, new Ambush()); C.near = []; C.flood.end(); C.gather(at.x, at.z, this.roam.near, this.roam.far, this.roam.edge); this.send(330); this.closeCard();
  }
  private release(): void { for (const t of this.swallow) t.held = false; this.swallow = []; this.big.held = 0; }
  override leave(): void { super.leave(); this.release(); this.sea.community.near = []; }

  update(dt: number): void {
    const { player: q, sea, life } = this, { controls, hud, terrain, community: C, sound } = sea, p = q.position, L = life.length, i = controls.read(), playing = controls.enabled, f = this.press(), amount = Math.min(1, Math.hypot(i.x, i.z)); this.time += dt; this.rest -= dt; C.flood.end();
    if (playing && i.dig && !this.dug) { this.buried = !this.buried; sound.step(2, 0.4); } this.dug = i.dig; const busy = this.big.held > 0; if (amount > 0.3 && this.still > 0.6 && this.buried) this.buried = false;
    // It ploughs on through the mud, and lies still when it is buried.
    const go = busy ? 0 : amount * (controls.dash ? HURRY : CREEP) * (this.buried ? 0 : 1) * (this.opening ? 0.4 : 1), want = amount > 0.05 && !this.buried && !busy ? clamp(wrapAngle(Math.atan2(i.x, i.z) - q.yaw) * 2, -0.75, 0.75) : 0; this.turn = damp(this.turn, want, 3, dt); q.yaw += this.turn * dt; this.speed = damp(this.speed, go, 1.8, dt); if (this.buried && amount < 0.1) this.still += dt; else if (!this.buried) this.still = 0;
    p.x += Math.sin(q.yaw) * this.speed * dt; p.z += Math.cos(q.yaw) * this.speed * dt; sea.far(p, 0); const was = this.up, burst = this.gape > 0.2 || busy; this.up = damp(this.up, burst ? 1.15 : this.buried ? 0 : 1, burst ? 9 : 2.2, dt); this.heave = damp(this.heave, Math.abs(this.up - was) / Math.max(dt, 1e-3), 6, dt);
    const s = Math.sin(q.yaw), c = Math.cos(q.yaw), m = this.mouth();
    // The snap: the ring of teeth opens, and shuts on whatever is there.
    if (playing && f.now && !this.opening && this.rest <= 0 && !busy) { this.opening = true; sound.step(2.4, 0.35); }
    if (this.opening) { this.gape = Math.min(1, this.gape + dt / GAPE); if (this.gape >= 1) { this.opening = false; this.rest = WAIT; this.shut(m, playing); } } else this.gape = damp(this.gape, busy ? 0.35 : 0, 12, dt);
    if (this.swallow.length) { this.gulp -= dt; const k = clamp(this.gulp / 0.9, 0.05, 1); this.swallow.forEach((t, n) => C.small.hold(t, { x: m.x + c * Math.sin(n * 2.4) * L * 0.03 - s * L * 0.03 * (1 - k), y: m.y + Math.cos(n * 2.4) * L * 0.03, z: m.z - s * Math.sin(n * 2.4) * L * 0.03 - c * L * 0.03 * (1 - k) }, k, q.yaw + n)); if (this.gulp <= 0) { for (const t of this.swallow) C.small.take(t); this.swallow = []; } }
    if (this.still > 1.5) C.small.lure(m, 260, dt); this.other(dt, m, f.held && playing, playing);
    // Mud rolls off its back while it moves.
    const stir = (this.heave * 40 + this.speed * 0.55 + (busy ? 10 : 0)) * dt; for (let k = 0; k < Math.floor(stir + Math.random()); k++) { const a = 0.46 - Math.random() ** 1.5 * 0.8, b = (Math.random() - 0.5) * 0.24, x = p.x + (s * a + c * b) * L, z = p.z + (c * a - s * b) * L; sea.silt.puff(x, terrain.height(x, z) + L * 0.015, z, L * (0.05 + 0.05 * Math.random())); }
    if (this.speed > 3) terrain.dig(p.x + s * L * 0.3, p.z + c * L * 0.3, L * 0.075, dt * 0.9, 0.9); if (this.buried && this.up < 0.1 && Math.random() < dt * 0.5) sea.silt.puff(m.x, m.y - L * 0.06, m.z, 3);
    const front = this.ground(0.4), back = this.ground(-0.4), slope = Math.atan2(front - back, L * 0.8), e = clamp(this.up, 0, 1.15); this.pitch = damp(this.pitch, slope + 0.08 * e + 0.42 * clamp(1 - e) + (burst ? 0.1 : 0), 5, dt); p.y = (front + back) / 2 + L * 0.02; this.phase += dt * (1.2 + this.speed * 0.09 + (busy ? 6 : 0));
    const mid = (front + back) / 2 - L * (0.25 - 0.2 * e), jolt = busy ? 0.06 : this.heave * 0.02; this.art.set(0, { x: p.x, y: mid, z: p.z }, L, q.yaw + Math.sin(this.time * 9) * jolt, this.pitch + Math.sin(this.time * 12) * jolt * 0.4, this.phase, 0.2 + clamp(this.speed / HURRY) * 0.7 + (busy ? 0.6 : 0), this.gape, clamp(this.turn * 0.25, -0.2, 0.2) + 0.03 * Math.sin(this.time * 1.7), Math.sin(this.time * 7) * jolt);
    const hidden = this.buried && this.up < 0.35; panel(hud, life, busy ? 'Holding on' : this.opening ? 'Mouth open' : hidden ? 'Buried and waiting' : this.done ? `Caught: ${this.done}` : 'Free to roam', busy || hidden, busy ? 1 - this.big.grip / HOLD : 1); this.compass(0, 0); if (!playing) return;
    if (busy) hud.tip(`An <i>Amplectobelua</i>. Hold ${key('F', 'Snap')} and do not let go.`); else if (!this.done) hud.tip(hidden ? `Wait until something swims over your mouth. Then press ${key('F', 'Snap')}.` : `Press ${key('E', 'Bury')} to sink into the mud. Nothing here comes close while it can see you.`); else { hud.tip(''); this.lessons.update(dt, hud, true); } hud.update(dt);
  }
  private shut(m: Spot, playing: boolean): void {
    const { sea } = this, L = this.life.length, C = sea.community, b = this.big; this.snaps++; sea.sound.cue('crack'); for (let k = 0; k < 5; k++) sea.silt.puff(m.x + (Math.random() - 0.5) * 9, m.y - 4, m.z + (Math.random() - 0.5) * 9, L * 0.09);
    if (Math.hypot(b.x - m.x, b.z - m.z) < L * 0.27 && b.y - m.y < L * 0.38 && b.away <= 0) { b.held = 0.01; b.grip = 0; sea.journal.learn('amplectobelua', 1); return; }
    const list = C.small.list.filter((t) => MENU.amplectobelua.includes(t.id) && t.gone <= 0 && !t.held && Math.hypot(t.x - m.x, (t.y - m.y) * 0.7, t.z - m.z) < L * 0.15).slice(0, 7);
    if (list.length) { this.swallow = list; for (const t of list) t.held = true; this.gulp = 0.9; const first = !this.done; for (const _ of list) this.done++; this.life.eat(); sea.sound.cue('eat'); if (playing) say(sea, list.length > 1 ? `You caught ${list.length} at one snap.${first ? ' Bury yourself again, and the others will soon forget.' : ''}` : 'Caught one.'); } else if (playing && this.snaps < 4) say(sea, 'Nothing there. Wait until something is right over your mouth, just in front of you.'); C.small.scare(m, 60);
  }
  /** The big Amplectobelua: it comes over to look at a quiet patch of mud, and keeps away from what it can see. */
  private other(dt: number, m: Spot, holding: boolean, playing: boolean): void {
    const b = this.big, { sea } = this, p = this.player.position, L = this.life.length, d = Math.hypot(b.x - p.x, b.z - p.z), ground = (x: number, z: number) => sea.terrain.height(x, z);
    if (b.held > 0) {
      b.held += dt; b.beat += dt * 11; if (holding) b.grip += dt; const w = b.beat, [X, Y, Z] = b.drag; if (b.speed > 0) { X.speed = Math.sin(b.yaw) * b.speed; Y.speed = 0; Z.speed = Math.cos(b.yaw) * b.speed; b.speed = 0; } X.at = b.x; Y.at = b.y; Z.at = b.z; b.x = X.to(m.x + Math.sin(w * 0.5) * 5, 7, dt); b.y = Y.to(m.y + L * 0.05 + Math.sin(w * 0.65) * 4, 7, dt); b.z = Z.to(m.z + Math.cos(w * 0.4) * 5, 7, dt); b.turn = damp(b.turn, Math.sin(w * 0.45) * 1.1, 5, dt); b.yaw += b.turn * dt; b.pitch = damp(b.pitch, 0.25 + Math.sin(w * 0.6) * 0.25, 5, dt); if (Math.random() < dt * 8) sea.sound.step(1.8, 0.6);
      if (b.grip >= HOLD) { this.found(); sea.sound.cue('find'); if (playing) say(sea, 'It has stopped struggling. Two giants of the same sea: whether they ever fought is not known.'); this.send(420); } else if (b.held > 1 && b.held - b.grip > 1.1) { b.held = 0; b.away = 9; if (playing) say(sea, 'It tore itself loose.'); }
    } else {
      b.timer -= dt; b.away -= dt; const flee = b.away > 0 || (d < 130 && !this.opening && !(this.buried && this.up < 0.35)), quiet = this.still > 5; if (flee && b.away <= 0) b.away = 2.5; const to = flee ? Math.atan2(b.x - p.x, b.z - p.z) : quiet || d > 300 ? Math.atan2(m.x - b.x, m.z - b.z) : b.yaw + Math.sin(this.time * 0.3) * 0.5; const near = !flee && d < 150 ? 1 : 0.7; b.turn = swing(b.turn, wrapAngle(to - b.yaw), flee ? 2 : near, flee ? 7 : 1.6, dt); b.yaw += b.turn * dt; b.speed = damp(b.speed, flee ? 88 : 30, flee ? 3.2 : 1, dt); b.x += Math.sin(b.yaw) * b.speed * dt; b.z += Math.cos(b.yaw) * b.speed * dt;
      const high = flee ? 60 : quiet && d < 130 ? 17 : b.high, y = ground(b.x, b.z) + high; b.pitch = damp(b.pitch, clamp((y - b.y) * 0.03, -0.4, 0.4), 3, dt); b.y = Math.max(ground(b.x, b.z) + 8, damp(b.y, y, 0.9, dt)); b.beat += dt * (1.5 + b.speed * 0.05); if (d > 560) this.send(400);
    }
    b.effort = damp(b.effort, b.held ? 1.5 : 0.45 + b.speed / 100, 5, dt); b.act = damp(b.act, b.held ? 1 : 0, 6, dt); this.prize.set(0, b, b.length, b.yaw, b.pitch, b.beat, b.effort, b.act, b.held ? Math.sin(b.beat * 0.55) * 0.22 : clamp(b.turn * 0.25, -0.28, 0.28), b.held ? Math.sin(b.beat * 0.4) * 0.4 : clamp(-b.turn * 0.35, -0.45, 0.45)); sea.community.near = [b];
  }
}
const say = (sea: Sea<DeltaCompany>, text: string) => sea.hud.tip(text, 5);
