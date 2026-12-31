import * as THREE from 'three/webgpu';
import { closest, type Sea } from './chapter.ts';
import { Moulting, MOULTS } from './legacy.ts';
import { Life, type Saved } from './life.ts';
import { mm, REHBACHIELLA_STAGES } from './tiny.ts';
import { TinyLife } from './tiny-life.ts';
import type { Oars, Pull } from '../creature/darter.ts';
import type { Flock } from '../creature/kit.ts';
import { tinyFlock } from '../creature/orsten.ts';
import { Motes, type Patch } from '../world/motes.ts';
import type { Shallows } from '../world/orsten.ts';
import { clamp, damp, rng } from '../core/noise.ts';

const OARS: Oars = { cruise: 30, dart: 190, turn: 5.5, climb: 24, keel: 0.12, ceiling: 170, stop: 8, beat: 2.6, jerk: 0.6, cost: 0.34, rest: 5, bulk: { front: 0.5, back: 0.5, wide: 0.16, tall: 0.13 } };
/** From this stage on it has enough limbs to sieve. */
const SIEVE = 3;
/** With its first eyes it goes up to the light, and later it sieves among the threads. Both are our guess. */
const LIGHT = 2, THREADS = 4;
const NEWS = ['', ' A fourth pair of limbs has begun to grow.', ' You have five pairs of limbs, two eyes, and the first ring of a body.', ' Your new legs can sieve: hang still in the food near the bottom and let them beat.', ' Twelve pairs of limbs now. They draw in more water with every beat.', ' Thirteen rings, twelve of them with limbs: as grown as any that was ever found.'];

/** One life as Rehbachiella: from a larva of 0.16 mm that rows with three pairs of limbs to a sieving animal of 1.7 mm. */
export class RehbachiellaLife extends TinyLife {
  readonly id = 'rehbachiella'; readonly buttons = { swim: 'Rise', dig: 'Sink', action: '', dash: 'Dart' }; readonly keys = 'Shift dart, Space rise, E sink'; readonly life: Life; readonly high: Motes; readonly low: Motes; /** Rich food high up in the light. */ readonly bright: Motes; private tried = 0; private bodies = new Map<number, Flock>(); private effort = 0.5; private mouth = new THREE.Vector3(); private nibble = 0; private eating = 0;

  constructor(sea: Sea<Shallows>, saved: Partial<Saved> | null) {
    super(sea, 'rehbachiella', 17, OARS); this.life = new Life(saved, REHBACHIELLA_STAGES); this.done = this.life.adult;
    this.high = new Motes(sea.terrain, { count: 12, each: 80, wide: [7, 12], high: [18, 58], flat: 0.7, speck: 0.42, tint: [0.36, 0.55, 0.22], near: 42, far: 150 }, 1280); this.low = new Motes(sea.terrain, { count: 13, each: 90, wide: [17, 27], high: [13, 24], flat: 0.5, speck: 0.9, tint: [0.5, 0.5, 0.2], near: 75, far: 260 }, 1280);
    this.bright = new Motes(sea.terrain, { count: 6, each: 80, wide: [9, 14], high: [88, 122], flat: 0.7, speck: 0.6, tint: [0.85, 0.5, 0.1], near: 42, far: 150 }, 1280, rng(41)); this.root.add(this.high.sprite, this.low.sprite, this.bright.sprite); this.begin(true);
  }
  override forage() { const from = this.sieves ? this.low : this.high; return closest(this.player.position, from.list.filter((c) => c.left > 0).map((c) => ({ x: c.x, y: from.height(c), z: c.z }))); }
  protected override freshest() { const S = this.life.stage; return S === LIGHT ? closest(this.player.position, this.bright.list.filter((c) => c.left > 0).map((c) => ({ x: c.x, y: this.bright.height(c), z: c.z }))) : S === THREADS ? closest(this.player.position, this.low.list.slice(0, 5).filter((c) => c.left > 0 && this.moved.has(c)).map((c) => ({ x: c.x, y: this.low.height(c), z: c.z }))) : null; }
  /** Clouds that hang among threads. */ private moved = new Map<Patch, number>();
  /** Some of the food near the bottom gathers among the threads. */
  private gather(): void {
    const p = this.player.position; if (this.life.stage < THREADS) return;
    this.low.list.slice(0, 5).forEach((c) => { if (this.moved.get(c) === c.x) return; this.moved.delete(c); if (c.left <= 0) return; const t = this.sea.community.tufts.filter((t) => t.top > 45 && t.r > 11 && Math.hypot(t.x - p.x, t.z - p.z) > 45).reduce((a, b) => (Math.hypot(b.x - c.x, b.z - c.z) < Math.hypot(a.x - c.x, a.z - c.z) ? b : a)); this.low.put(c, t.x, t.z, 14, Math.min(24, t.r + 3)); this.moved.set(c, c.x); });
  }
  protected settle(x: number, z: number): void { this.bright.scatter(x, z); this.moved.clear(); this.high.scatter(x, z); this.low.scatter(x, z); this.part = 0; }
  protected override stirred(pools: { x: number; z: number }[]): void { (this.sieves ? this.low : this.high).bloom(pools, this.player.position); }
  get sieves(): boolean { return this.life.stage >= SIEVE; }

  /** Its last moults, while they last. */ private get moulting(): Moulting | null { const g = this.epilogue?.game; return g instanceof Moulting && !this.life.legacy ? g : null; }
  protected steer(): Pull { const c = this.sea.controls, i = c.read(); if (this.moulting?.phase === 'shed') return { x: 0, z: 0, up: clamp((20 - this.player.altitude) / 8), dart: false }; return { x: i.x, z: i.z, up: (i.swim ? 1 : 0) - (i.dig ? 1 : 0), dart: c.dash, held: Math.max(this.inFluff ? 0.35 : 0, 1 - (this.moulting?.drag ?? 1)), sink: Math.hypot(i.x, i.z) < 0.05 && !this.sieves ? 0.8 : 0, bury: i.dig ? this.life.length * 0.12 : 0 }; }

  protected act(dt: number, playing: boolean): void {
    const { life, player, sea } = this, p = player.position, L = life.length, able = playing && life.alive; this.mouth.set(Math.sin(player.yaw), 0, Math.cos(player.yaw)).multiplyScalar(L * 0.25).add(p); const slow = player.speed < OARS.cruise * Math.sqrt(player.size) * 0.4, rowing = player.speed > OARS.cruise * Math.sqrt(player.size) * 0.35 && !player.darting;
    // The young one has to swim to meet its food. The older one stays put, and its limbs bring the food in.
    const a = this.high.update(dt, this.mouth, able && !this.sieves && rowing ? 0.42 : able && this.sieves && slow ? 0.12 : 0, this.sieves ? L * 1.2 : 3 + L), b = this.low.update(dt, this.mouth, able && this.sieves && slow ? 0.2 : able && !this.sieves && rowing ? 0.07 : 0, 9 + L * 1.3), up = this.bright.update(dt, this.mouth, able && life.stage === LIGHT && rowing ? 0.42 : 0, 3 + L) * 2, among = this.sieves && !!this.low.inside(this.mouth) && this.moved.has(this.low.inside(this.mouth)!), got = a + b * (among ? 1.6 : 1) + up; this.bright.sprite.visible = life.stage === LIGHT; this.gather();
    if (up > 0 || (among && got > 0)) { if ((this.tried += dt) > 1.5) { this.lesson.used(); this.tried = 0; } }
    if (got > 0) { this.eating = 0.4; this.part += got * (this.sieves ? 1.35 : 1.5); if ((this.nibble -= dt) < 0) { this.nibble = 0.4; sea.sound.step(0.4, 2.2); } while (this.part >= 1) { this.part -= 1; this.fed(); } } this.eating = Math.max(0, this.eating - dt); this.state = this.eating > 0 ? (this.sieves ? 'Sieving' : 'Feeding') : '';
    let art = this.bodies.get(life.stage); if (!art) { art = tinyFlock(`rehbachiella${life.stage}`, 1, 1.5); this.bodies.set(life.stage, art); this.root.add(art.mesh); } for (const [k, f] of this.bodies) f.mesh.visible = k === life.stage;
    this.effort = damp(this.effort, player.darting ? 1.4 : this.eating > 0 && this.sieves ? 1 : 0.45 + clamp(player.speed / 14) * 0.5, 7, dt); art.set(0, p, L * (1 + 0.07 * (life.legacy ? MOULTS : this.moulting?.moults ?? 0)), player.yaw, player.pitch, player.phase + (this.sieves ? performance.now() / 160 : 0), life.alive ? (this.moulting?.phase === 'shed' ? 0.2 : this.effort) : 0.03, 0, clamp(player.turn * 0.05, -0.2, 0.2));
  }
  protected advice(threat: number): string {
    if (threat > 0.3) return ''; const l = this.life; if (l.stage === 0 && l.eaten < 2) return this.eating > 0 ? 'Keep rowing. You gather food only while you move through it.' : 'Row through the clouds of green specks. They hang in the water above the mud.';
    if (l.stage === SIEVE && l.food < 1) return this.eating > 0 ? 'That is it. Hold still and let your legs bring the food to you.' : 'You no longer need to chase food. Go down to the yellowish clouds near the bottom, then hold still and let your legs sieve.'; return '';
  }
  protected override news(): string { return NEWS[this.life.stage]; }
  protected adult(): void {
    this.grown(`<p>You are ${mm(this.life.now.length)} long. You began at 0.16 mm, with three pairs of limbs and no body to speak of.</p><p>You are as old as any <i>Rehbachiella</i> ever found, and yet your last limbs are only stumps. So you may still be young. The grown animal is not known.</p>${this.proof({ text: 'About thirty stages of growth are known, from the first larva on. Few living crustaceans have been followed so closely.', evidence: 'fossil', source: ['Walossek, 1993', 'https://foreninger.uio.no/ngf/FOS/pdfs/F&S_32.pdf'] })}`, 'Keep sieving');
  }
}
