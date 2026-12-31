import * as THREE from 'three/webgpu';
import { Diver, drift } from '../creature/diver.ts';
import type { Flock } from '../creature/kit.ts';
import { giantFlock, treptocerasFlock } from '../creature/treptoceras.ts';
import { clamp, damp } from '../core/noise.ts';
import type { Body } from '../world/apart.ts';
import { hanging } from '../world/bodies.ts';
import type { Local } from '../world/community.ts';
import type { Neighbours } from '../world/ohio.ts';
import { closest, key, type Sea, type Spot } from './chapter.ts';
import { Lessons, panel, STAGES_OF } from './free.ts';
import { Hangman } from './hangman.ts';
import { Life } from './life.ts';
import { OhioLife } from './ohio-life.ts';

/** How far its arms reach out to each side, in cm, and how long a catch takes. */
const REACH = 40, EAT = 3.6;
interface Prey { mind: Hangman; tilt: number; yaw: number; phase: number; /** How alarmed it is, 0 to 1. */ alarm: number }

/** The giant nautiloid of Ohio: two metres of shell hanging head down. It drifts up to smaller ones of its kind and folds its arms round them. */
export class EndoceridFree extends OhioLife {
  readonly id = 'endocerid'; override readonly free = true; readonly buttons = { swim: 'Rise', dig: 'Sink', action: 'Seize', dash: 'Jet' }; readonly keys = 'F seize, Shift jet, Space rise, E sink';
  readonly life = new Life(null, STAGES_OF.endocerid); readonly player = { position: new THREE.Vector3(), yaw: 0, altitude: 0 }; readonly diver: Diver; private kin: Prey[] = []; private art: Flock; private small: Flock; private time = 0; private phase = 0; private act = 0; private was = false; private reach = 0; private rest = 0; private prize: Prey | null = null; private left = 0; private bites = 0; private done = 0; private jets = 0;
  private lessons = new Lessons([
    'Like other long, straight shells it probably hung head down, and was heavy to push sideways.',
    'What it ate is not known. That it took smaller nautiloids is our guess.',
    'The longest piece of such a shell known from anywhere is 3 m long. Lengths of 9 m have often been printed, but no fossil that long exists.',
    'Your soft body and its colours are our guess. The arms follow <i>Treptoceras</i>.',
  ]);
  constructor(sea: Sea<Neighbours>) {
    super(sea); const { terrain, solids, texture } = sea, at = new THREE.Vector3(), fine = texture > 256 ? 1 : 0.6;
    this.diver = new Diver({ height: (x, z) => terrain.height(x, z), near: (x, z, r) => solids.near({ x, y: 0, z }, r), limit: (p) => { at.set(p.x, 0, p.z); sea.near(at, 0); p.x = at.x; p.z = at.z; } }); this.diver.length = this.life.length; this.diver.pace = 1.7;
    this.art = giantFlock(1, texture > 256 ? 1.6 : 1); this.small = treptocerasFlock(5, fine); this.art.room = 0.05; for (let i = 0; i < 5; i++) this.kin.push({ mind: new Hangman(), tilt: 0, yaw: i * 2, phase: i * 3, alarm: 0 }); this.root.add(this.art.mesh, this.small.mesh); this.begin();
  }
  get view() { const d = this.diver; return { position: this.player.position, yaw: d.yaw, scale: 14, steps: 0, weight: 0, digging: 0, swimming: clamp(d.jetted < 1 ? 1 - d.jetted : 0), foot: 0.05 }; }
  private get others(): Prey[] { return this.kin.filter((k) => k !== this.prize); }
  private spot(k: Prey): Spot { const m = k.mind; return { x: m.x, y: this.sea.terrain.height(m.x, m.z) + m.h + m.length * 0.5, z: m.z }; }
  override forage(): Spot | null { return closest(this.player.position, this.others.map((k) => this.spot(k))); }
  *outlines(): Generator<Body> { const d = this.diver; yield hanging(d, d.y, { player: true, touches: true }); for (const k of this.others) yield hanging(k.mind, this.spot(k).y - k.mind.length * 0.5, { touches: this.under(k.mind, d) }); }
  private join(k: Prey, way: number, far: number): void { const d = this.diver; k.alarm = 0; k.mind.begin(d.x + Math.sin(way) * far, d.z + Math.cos(way) * far, 22 + Math.random() * 24); k.mind.h = 30 + Math.random() * 60; }
  begin(): void {
    const { diver: d, sea } = this; this.life.restart(); this.prize = null; sea.community.storm.end(); let x = 0, z = 0; for (let k = 0; k < 60; k++) { const a = Math.random() * 6.283, r = Math.random() * 600; x = Math.cos(a) * r; z = Math.sin(a) * r; if (!sea.rocks.some((o) => Math.hypot(o.x - x, o.z - z) < o.wide + 30)) break; }
    const yaw = Math.random() * 6.283; sea.terrain.follow(x, z); d.place(x, z, yaw, 60); this.settle(); this.kin.forEach((k, i) => this.join(k, yaw + (i - 2) * 1.1, 130 + i * 45)); sea.controls.reset(yaw); sea.controls.pitch = 0.18; this.glance(); this.closeCard();
  }
  private settle(): void { const d = this.diver, p = this.player; p.position.set(d.x, d.y + 26, d.z); p.yaw = d.yaw; p.altitude = d.height; }
  protected weather(): void { /* the sea stays calm for the sandbox */ }

  update(dt: number): void {
    const { diver: d, sea, life } = this, { controls, hud, community: C, sound, terrain } = sea, i = controls.read(), playing = controls.enabled, L = life.length, held = controls.holding('KeyF', 'moult'), now = held && !this.was && playing; this.was = held; this.time += dt; this.rest -= dt; this.listen(); C.storm.end();
    const breath = d.breath; d.update(dt, { x: i.x, z: i.z, up: (i.swim ? 1 : 0) - (i.dig ? 1 : 0), jet: controls.dash, drop: false }); if (d.breath < breath - 0.2) { this.jets = 1.2; sound.step(2.4, 0.22); if (d.height < 60) for (let k = 0; k < 6; k++) sea.silt.puff(d.x + (Math.random() - 0.5) * 40, d.floor + 0.5, d.z + (Math.random() - 0.5) * 40, 5); } this.jets -= dt; this.settle();
    if (now && !this.prize && this.rest <= 0) { this.reach = 0.75; this.rest = 1.1; sound.step(1.4, 0.35); } const reaching = this.reach > 0; this.reach -= dt;
    if (reaching && !this.prize) for (const k of this.kin) { const m = k.mind, y = this.spot(k).y - d.y; if (Math.hypot(m.x - d.x, m.z - d.z) < REACH && y > -55 && y < 60) { this.prize = k; this.left = EAT; this.bites = 0; sound.cue('crack'); break; } }
    if (reaching && this.reach <= 0 && !this.prize && playing) hud.tip('Out of reach. Come closer first, level with its shell.', 3);
    this.act = damp(this.act, reaching ? 1 : this.prize ? -0.35 : d.jetted < 0.6 ? -0.5 : 0.08, reaching ? 11 : 5, dt); this.phase += dt * (this.prize ? 3 : 1.1);
    this.upright(this.art, 0, d.x, d.y, d.z, L, d.yaw, d.tilt * 0.8 + 0.02 * Math.sin(this.time * 0.5), this.phase, this.prize ? 1.3 : 0.8, this.act);
    // The small ones hang about and drop on their own prey. They notice a giant that comes in fast, and jet away.
    const near: Local[] = []; this.kin.forEach((k, n) => {
      const m = k.mind, x = m.x - d.x, z = m.z - d.z, far = Math.hypot(x, z) || 1;
      if (k === this.prize) { this.left -= dt; const s = clamp(this.left / 1.8, 0.05, 1); m.x = damp(m.x, d.x, 5, dt); m.z = damp(m.z, d.z, 5, dt); if ((1 - this.left / EAT) * 4 > this.bites + 1) { this.bites++; sound.cue('eat'); } this.upright(this.small, n, m.x, Math.max(terrain.height(m.x, m.z), d.y - m.length * 0.35 * s), m.z, m.length * s, k.yaw, 0.5, (k.phase += dt * 6), 1.5, 0.6); if (this.left <= 0) { this.prize = null; this.done++; life.eat(); this.join(k, d.yaw + (Math.random() - 0.5) * 2.4, 330); if (playing && this.done === 1) hud.tip('Your arms close, and it is gone. Drift in slowly and the others will not notice you either.', 6); } return; }
      if (far > 520) this.join(k, d.yaw + (Math.random() - 0.5) * 2.6, 340);
      const rush = clamp(d.speed / (drift(L) * 1.7) - 0.75) * 2.4 + (this.jets > 0 ? 3 : 0); k.alarm = clamp(k.alarm + dt * (far < 120 ? 0.09 + rush * 0.5 : -0.3)); if (k.alarm >= 1 && far < 150 && m.mood !== 'rise') { k.alarm = 0; m.leave(); m.vx = (x / far) * 80; m.vz = (z / far) * 80; m.vh = m.length * 2.6; sound.step(1, 0.6); if (playing && this.once('fled')) hud.tip('It noticed you and jetted away. Let go of the keys now and then, and drift in slowly.', 5); }
      this.angle(dt, m, { x: d.x, z: d.z, length: L, walk: 7, hidden: true, rolled: false, wanted: false }, (a, b) => this.above(a, b, m.length)); if (m.mood === 'drift' && m.h < 26) m.vh += 14 * dt; k.phase += dt * 1.6; k.tilt = damp(k.tilt, clamp(Math.hypot(m.vx, m.vz) / (m.length * 2.2), 0, 0.4), 2, dt); const way = Math.atan2(m.vx, m.vz); k.yaw += clamp(Math.atan2(Math.sin(way - k.yaw), Math.cos(way - k.yaw)), -0.5, 0.5) * dt;
      const mid = this.upright(this.small, n, m.x, terrain.height(m.x, m.z) + m.h, m.z, m.length, k.yaw, k.tilt, k.phase, 1, m.mood === 'drop' ? 0.9 : 0); near.push({ id: 'treptoceras', x: m.x, y: mid - m.length * 0.4, z: m.z, length: m.length * 0.6 });
    });
    C.near = near; const small = C.small; small.puff = sea.silt.puff; small.update(dt, { x: d.x, z: d.z, yaw: d.yaw, length: 46, speed: 0, digging: false, above: d.height, body: d.radius * 1.4 }, [], true, () => false);
    panel(hud, life, this.prize ? 'Feeding' : reaching ? 'Arms spread' : this.done ? `Seized: ${this.done}` : 'Free to roam', !!this.prize, d.breath); this.compass(0, 0); if (!playing) return;
    if (!this.done && !this.prize) hud.tip(`Drift towards a smaller nautiloid, level with its shell. When your arms are beside it, press ${key('F', 'Seize')}.`); else { hud.tip(''); this.lessons.update(dt, hud, !this.prize); } hud.update(dt);
  }
}

