import * as THREE from 'three/webgpu';
import { closest, type Sea } from './chapter.ts';
import { DeltaLife } from './delta-life.ts';
import { dimness, HAIKOUICHTHYS_STAGES } from './delta.ts';
import { Life, type Saved } from './life.ts';
import type { Fins, Steer } from '../creature/swimmer.ts';
import type { DeltaCompany } from '../world/chengjiang.ts';
import { Motes } from '../world/motes.ts';
import { clamp } from '../core/noise.ts';

const FINS: Fins = { cruise: 17, dash: 54, turn: 5, climb: 12, keel: 0.42, ceiling: 34, dashTime: 1.6, rest: 5, bulk: { front: 1.25, back: 1.2, wide: 0.16, tall: 0.22 } };

/** One life as Haikouichthys: a fish the length of a paper clip that feeds in the haze off the river and is safest in its shoal. */
export class HaikouichthysLife extends DeltaLife {
  readonly id = 'haikouichthys'; readonly buttons = { swim: 'Rise', dig: 'Sink', action: '', dash: 'Dart' }; readonly keys = 'Shift dart, Space rise, E sink'; readonly life: Life; readonly food: Motes; override readonly sweep = 1.22; protected override readonly wary = 1.9;
  private mouth = new THREE.Vector3(); private nibble = 0; private eating = 0; /** How many of its kind swim close by. */ company = 0;
  constructor(sea: Sea<DeltaCompany>, saved: Partial<Saved> | null) {
    super(sea, 'haikouichthys', 2.5, FINS, 2.2); this.life = new Life(saved, HAIKOUICHTHYS_STAGES); this.done = this.life.adult; this.hide = 'Slip into a shoal or down among stems, and it will lose you. Or dart aside when it comes.';
    this.after_ = 'The flood is over. It has left thick clouds of food in the water near the river.';
    this.food = new Motes(sea.terrain, { count: 17, each: 80, wide: [3.6, 6.4], high: [4, 15], flat: 0.6, speck: 0.17, tint: [0.62, 0.52, 0.2], near: 22, far: 96 }, 690); this.root.add(this.food.sprite); this.begin(true);
  }
  protected override get start(): number { return 7; }
  override forage() { const p = this.player.position; return closest(p, this.food.list.filter((c) => c.left > 0).map((c) => ({ x: c.x, y: p.y, z: c.z }))); }
  protected settle(x: number, z: number): void { this.food.scatter(x, z); this.part = 0; }
  protected override renewed(): void { const p = this.player.position; this.food.bloom(Array.from({ length: 9 }, (_, i) => ({ x: Math.min(p.x, -40) + Math.cos(i * 0.7) * (16 + i * 7), z: p.z + Math.sin(i * 0.7) * (16 + i * 7) })), p); }
  protected steer(): Steer { const c = this.sea.controls, i = c.read(); return { x: i.x, z: i.z, up: (i.swim ? 1 : 0) - (i.dig ? 1 : 0), dash: c.dash }; }

  protected live(dt: number, playing: boolean): void {
    const { life, player, sea } = this, p = player.position, C = sea.community, able = playing && life.alive; this.mouth.set(Math.sin(player.yaw), 0, Math.cos(player.yaw)).multiplyScalar(life.length * 0.45).add(p);
    // Out in the clear, dim half the clouds are thin.
    const moving = player.speed > FINS.cruise * Math.sqrt(player.size) * 0.3 && !player.dashing, got = this.food.update(dt, this.mouth, able && moving ? 0.36 * (1 - 0.72 * dimness(p.x)) : 0, 1.1 + life.length * 0.5);
    if (got > 0) { this.eating = 0.4; this.part += got * 1.1; if ((this.nibble -= dt) < 0) { this.nibble = 0.35; sea.sound.step(0.35, 2.2); } while (this.part >= 1) { this.part -= 1; this.fed(); } if (life.grow()) this.bigger('You have grown', ''); } this.eating = Math.max(0, this.eating - dt);
    this.company = C.small.around('haikouichthys', p, 7.5); const shoal = this.company >= 4 && !player.dashing, stems = !shoal && player.speed < 6 && C.covered(p, sea.terrain.height(p.x, p.z)); this.hidden = life.alive && (shoal || stems); this.state = shoal ? 'Safe in the shoal' : stems ? 'Hidden among stems' : this.eating > 0 ? 'Feeding' : '';
    if (playing && shoal && this.once('shoal')) sea.hud.tip('You are one of many now. A hunter cannot pick you out while you stay with the shoal.', 5);
  }
  protected override present(id: string): boolean { return id === 'isoxys' ? this.life.length <= 2.8 : this.life.length > 1.4; }
  protected advice(threat: number): string {
    const l = this.life; if (threat > 0.05 && threat < 0.32 && this.once('early')) return 'The arc shows a hunter that has not seen you yet. Your second pair of eyes picks up shadows early.'; if (threat > 0.3) return '';
    if (l.stage === 0 && l.eaten < 2) return this.eating > 0 ? 'Keep swimming. Water runs through your gills only while you move.' : 'Swim through the clouds of golden specks. They are thickest in the haze near the river.'; if (l.stage === 1 && l.food < 1 && !this.hidden) return 'Join the other small fish. Together you are safer.'; return '';
  }
  protected adult(): void {
    this.grown(`<p>You are ${this.life.now.length} cm long, and that is all. You have no jaws, no bones and no scales, and hunters many times your size.</p><p>But you have a head with a brain and eyes in it, and muscles along your back. Every animal with a backbone, from sharks to people, is a distant relative of yours.</p>${this.proof({ text: 'More than 500 fossils of this fish were known by 2003.', evidence: 'fossil', source: ['Wikipedia', 'https://en.wikipedia.org/wiki/Haikouichthys'] })}`, 'Keep swimming');
  }
  protected override effort(): number { return 0.55 + clamp(this.player.speed / 20) * 0.8; }
}
