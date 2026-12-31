import * as THREE from 'three/webgpu';
import { closest, type Sea } from './chapter.ts';
import { DeltaLife } from './delta-life.ts';
import { dimness, HAIKOUICHTHYS_STAGES } from './delta.ts';
import { Upstream } from './legacy.ts';
import { Life, type Saved } from './life.ts';
import type { Fins, Steer } from '../creature/swimmer.ts';
import type { DeltaCompany } from '../world/chengjiang.ts';
import { Motes, type Patch } from '../world/motes.ts';
import { clamp, damp, rng } from '../core/noise.ts';

const FINS: Fins = { cruise: 17, dash: 54, turn: 5, climb: 12, keel: 0.42, ceiling: 34, dashTime: 1.6, rest: 5, bulk: { front: 1.25, back: 1.2, wide: 0.16, tall: 0.22 } };

/** The sizes from which it feeds with a shoal, and from which it takes scraps from under a hunter. */
const SHOALS = 1, SCRAPS = 2;
/** How far off scraps are still worth the way, how wide they spread, and how much thinner the clouds are far out in the dim water. */
const REACH = 90, SPREAD = 3.6, THIN = 0.72;

/** One life as Haikouichthys: a fish the length of a paper clip that feeds in the haze off the river and is safest in its shoal. */
export class HaikouichthysLife extends DeltaLife {
  readonly id = 'haikouichthys'; readonly buttons = { swim: 'Rise', dig: 'Sink', action: '', dash: 'Dart' }; readonly keys = 'Shift dart, Space rise, E sink'; readonly life: Life; readonly food: Motes; /** What sinks from a hunter's claws. */ readonly scraps: Motes; override readonly sweep = 1.22; protected override readonly wary = 1.9;
  private breathed = 1; private mouth = new THREE.Vector3(); private nibble = 0; private eating = 0; /** Seconds since its last mouthful. */ private since = 9; private tried = 0; private size = 0; /** How many of its kind swim close by. */ company = 0;
  constructor(sea: Sea<DeltaCompany>, saved: Partial<Saved> | null) {
    super(sea, 'haikouichthys', 2.5, FINS, 2.2); this.life = new Life(saved, HAIKOUICHTHYS_STAGES); this.done = this.life.adult; this.hide = 'Slip into a shoal or down among stems, and it will lose you. Or dart aside when it comes.';
    this.after_ = 'The flood is over. It has left thick clouds of food in the water near the river.';
    this.food = new Motes(sea.terrain, { count: 17, each: 80, wide: [3.6, 6.4], high: [4, 15], flat: 0.6, speck: 0.17, tint: [0.62, 0.52, 0.2], near: 22, far: 96 }, 690); this.scraps = new Motes(sea.terrain, { count: 3, each: 70, wide: [3, 4], high: [6, 10], flat: 0.7, speck: 0.2, tint: [0.75, 0.2, 0.12], near: 22, far: 96, rare: true }, 690, rng(77)); this.root.add(this.food.sprite, this.scraps.sprite); this.begin(true);
  }
  /** Others of its kind let it swim among them. */
  override get dangers() { const [me, ...rest] = super.dangers; return [{ ...me, kin: this.id }, ...rest]; }
  protected override get start(): number { return 7; }
  /** Red scraps that it can still reach before they are gone, the food that its shoal whirls up, or else the cloud that feeds it soonest: far out in the dim water they are thin. */
  override forage() {
    const p = this.player.position, at = (from: Motes, c: Patch) => ({ x: c.x, y: from.height(c), z: c.z }), red = this.life.adult ? null : closest(p, this.scraps.list.filter((c) => c.left > 0.2 && Math.hypot(c.x - p.x, c.z - p.z) < REACH).map((c) => at(this.scraps, c))); if (red) { this.goal = 'Red scraps'; return red; }
    if (this.life.stage === SHOALS && this.whirled) { this.goal = 'Shoal'; return at(this.food, this.food.list[0]); } this.goal = 'Food'; let best: Patch | null = null, least = Infinity;
    for (const c of this.food.list) { const d = Math.hypot(c.x - p.x, (this.food.height(c) - p.y) * 3, c.z - p.z) / (1 - THIN * dimness(c.x)); if (c.left > 0 && d < least) { least = d; best = c; } } return best && at(this.food, best);
  }
  private get whirled(): boolean { return !this.gone && this.food.list[0].left > 0; }
  protected override freshest() { return this.life.stage === SHOALS ? (this.whirled ? this.forage() : null) : this.scraps.list.some((c) => c.left > 0.2) ? this.forage() : null; }
  protected settle(x: number, z: number): void { this.food.scatter(x, z); this.scraps.scatter(x, z); this.part = 0; }
  /** From this size on it has the nerve to feed right under a hunter. That it did is our guess. */
  protected override leftovers(at: { x: number; y: number; z: number; yaw: number }, length: number): void {
    const p = this.player.position; if (this.life.stage < SCRAPS || this.life.adult || Math.hypot(at.x - p.x, at.z - p.z) > 110) return; const c = this.scraps.list.reduce((a, b) => (b.left < a.left ? b : a)), x = at.x + Math.sin(at.yaw) * length * 0.5, z = at.z + Math.cos(at.yaw) * length * 0.5; this.scraps.put(c, x, z, Math.max(3, at.y - this.sea.terrain.height(x, z)), SPREAD);
    if (this.life.alive && this.sea.controls.enabled && this.once('scraps')) this.sea.hud.tip('A hunter is eating close by. Red scraps sink from its claws: slip in and take some while it is busy.', 6);
  }
  /** One cloud of food goes wherever the closest shoal goes. */
  private stirred(dt: number): void {
    const p = this.player.position, c = this.food.list[0], C = this.sea.community, lead = this.life.stage < SHOALS ? null : C.small.quarry(['haikouichthys'], p, 100); if (!lead) { this.gone = true; return; }
    const mates = C.small.list.filter((t) => t.id === 'haikouichthys' && t.group === lead.group && t.gone <= 0), n = mates.length, x = mates.reduce((a, t) => a + t.x, 0) / n, z = mates.reduce((a, t) => a + t.z, 0) / n, y = mates.reduce((a, t) => a + t.y, 0) / n - this.sea.terrain.height(x, z);
    // A shoal never stops whirling up food, so whoever stays in it is never without for long.
    if (!c.young) c.left = Math.min(1, c.left + dt * 0.22); if (c.left <= 0 || this.gone || Math.hypot(c.x - x, c.z - z) > 45) { this.gone = false; this.food.put(c, x, z, y, 6); return; } c.x = damp(c.x, x, 1.6, dt); c.z = damp(c.z, z, 1.6, dt); c.high = damp(c.high, y, 1.6, dt);
  }
  private gone = true;
  protected override renewed(): void { const p = this.player.position; this.food.bloom(Array.from({ length: 9 }, (_, i) => ({ x: Math.min(p.x, -40) + Math.cos(i * 0.7) * (16 + i * 7), z: p.z + Math.sin(i * 0.7) * (16 + i * 7) })), p); }
  protected steer(): Steer { const c = this.sea.controls, i = c.read(); return { x: i.x, z: i.z, up: (i.swim ? 1 : 0) - (i.dig ? 1 : 0), dash: c.dash }; }

  protected live(dt: number, playing: boolean): void {
    // It gets its breath back only in calm water, and only once it stops straining.
    const G = this.life.legacy ? null : this.epilogue?.game; if (G instanceof Upstream) { if (!G.lee || this.sea.controls.dash) this.player.stamina = Math.min(this.player.stamina, this.breathed); else this.player.stamina = Math.min(1, this.player.stamina + dt * 0.25); } this.breathed = this.player.stamina;
    const { life, player, sea } = this, p = player.position, C = sea.community, able = playing && life.alive; this.mouth.set(Math.sin(player.yaw), 0, Math.cos(player.yaw)).multiplyScalar(life.length * 0.45).add(p);
    // Out in the clear, dim half the clouds are thin.
    const moving = player.speed > FINS.cruise * Math.sqrt(player.size) * 0.3 && !player.dashing, got = this.food.update(dt, this.mouth, able && moving ? 0.36 * (1 - THIN * dimness(p.x)) * (life.stage >= SHOALS && this.company >= 3 ? 2 : 1) : 0, 1.1 + life.length * 0.5), red = this.scraps.update(dt, this.mouth, able && moving ? 0.4 : 0, 1.3 + life.length * 0.5) * 3; this.stirred(dt); for (const c of this.scraps.list) if (c.left > 0) { c.high = Math.max(1.5, c.high - dt * 0.55); if (!c.young && c.high < 1.6) c.left = Math.max(0, c.left - dt * 0.05); }
    if (red > 0 || (got > 0 && life.stage === SHOALS && this.company >= 3)) { if ((this.tried += dt) > 2) this.lesson.used(); } if (life.stage !== this.size) { this.size = life.stage; this.tried = 0; }
    if (got + red > 0) { this.eating = 0.4; this.part += (got + red) * 1.1; if ((this.nibble -= dt) < 0) { this.nibble = 0.35; sea.sound.step(0.35, 2.2); } while (this.part >= 1) { this.part -= 1; this.fed(); } if (life.grow()) this.bigger('You have grown', ''); } this.eating = Math.max(0, this.eating - dt); this.since = this.eating > 0 ? 0 : this.since + dt;
    this.company = C.small.around('haikouichthys', p, 7.5); const shoal = this.company >= 4 && !player.dashing, stems = !shoal && player.speed < 6 && C.covered(p, sea.terrain.height(p.x, p.z)); this.hidden = life.alive && (shoal || stems); this.state = shoal ? 'Safe in the shoal' : stems ? 'Hidden among stems' : this.eating > 0 ? (red > 0 ? 'Eating scraps' : dimness(p.x) > 0.6 ? 'Thin food out here' : 'Feeding') : '';
    if (playing && shoal && this.once('shoal')) sea.hud.tip('You are one of many now. A hunter cannot pick you out while you stay with the shoal.', 5);
  }
  protected override present(id: string): boolean { return id === 'isoxys' ? this.life.length <= 2.8 : this.life.length > 1.4; }
  protected advice(threat: number): string {
    const l = this.life; if (threat > 0.05 && threat < 0.32 && this.once('early')) return 'The arc shows a hunter that has not seen you yet. Your second pair of eyes picks up shadows early.'; if (threat > 0.3) return '';
    if (l.stage === 0 && l.eaten < 2) return this.since < 3 ? 'Keep swimming. Water runs through your gills only while you move.' : 'Swim through the clouds of golden specks. They are thickest in the haze near the river.'; return '';
  }
  protected adult(): void {
    this.grown(`<p>You are ${this.life.now.length} cm long, and that is all. You have no jaws, no bones and no scales, and hunters many times your size.</p><p>But you have a head with a brain and eyes in it, and muscles along your back. Every animal with a backbone, from sharks to people, is a distant relative of yours.</p>${this.proof({ text: 'More than 500 fossils of this fish were known by 2003.', evidence: 'fossil', source: ['Wikipedia', 'https://en.wikipedia.org/wiki/Haikouichthys'] })}`, 'Keep swimming');
  }
  protected override effort(): number { return 0.55 + clamp(this.player.speed / 20) * 0.8; }
}
