import * as THREE from 'three/webgpu';
import { closest, key, type Sea } from './chapter.ts';
import { Life, type Saved } from './life.ts';
import { AGNOSTUS_STAGES, mm } from './tiny.ts';
import { TinyLife } from './tiny-life.ts';
import type { Oars, Pull } from '../creature/darter.ts';
import { tinyFlock } from '../creature/orsten.ts';
import { Motes } from '../world/motes.ts';
import type { Shallows } from '../world/orsten.ts';
import { clamp, damp } from '../core/noise.ts';

const OARS: Oars = { cruise: 46, dart: 95, turn: 2.2, climb: 34, keel: 0.13, ceiling: 230, stop: 5, beat: 0.9, jerk: 0.35, cost: 0.4, rest: 7, bulk: { front: 0.5, back: 0.5, wide: 0.22, tall: 0.12 } };

/** One life as Agnostus: graze through the fluff, and shut both shields when something comes. */
export class AgnostusLife extends TinyLife {
  readonly id = 'agnostus'; readonly buttons = { swim: 'Rise', dig: 'Sink', action: 'Shut', dash: 'Hurry' }; readonly keys = 'F shut, Space rise, E sink, Shift hurry'; readonly life: Life; readonly food: Motes; readonly art = tinyFlock('agnostus', 1, 1.6); private want = false; private effort = 0.5; private mouth = new THREE.Vector3(); private nibble = 0; private eating = 0; private sinking = 0;
  protected override warning = `It is getting dark. A storm surge is about to tear at the bottom. Swim up, or shut yourself with ${key('F', 'Shut')} and let it roll you along.`;

  constructor(sea: Sea<Shallows>, saved: Partial<Saved> | null) {
    super(sea, 100, OARS); this.tough = 0.72; this.life = new Life(saved, AGNOSTUS_STAGES); this.done = this.life.adult; this.food = new Motes(sea.terrain, { count: 18, each: 80, wide: [14, 26], high: [2, 5], flat: 0.32, speck: 1, tint: [0.62, 0.5, 0.18], near: 60, far: 300 }, 1280); this.root.add(this.art.mesh, this.food.sprite); this.begin(true);
  }
  protected override get start(): number { return 6 + this.life.length * 0.3; }
  override forage() { const p = this.player.position; return closest(p, this.food.list.filter((c) => c.left > 0).map((c) => ({ x: c.x, y: p.y, z: c.z }))); }
  protected settle(x: number, z: number): void { this.food.scatter(x, z); this.part = 0; this.sinking = 0; }
  protected override stirred(pools: { x: number; z: number }[]): void { this.food.bloom(pools, this.player.position); }

  protected steer(dt: number, playing: boolean): Pull {
    const c = this.sea.controls, i = c.read(); this.want = playing && c.holding('KeyF', 'moult'); this.closed = damp(this.closed, this.want ? 1 : 0, this.want ? 11 : 5, dt); if (this.closed < 0.01) this.closed = 0;
    // Shut, it falls like a stone, and goes on sinking into the fluff and the mud.
    this.sinking = this.closed > 0.5 ? this.sinking + dt : Math.max(0, this.sinking - dt * 3); const deep = clamp(this.sinking / 14) * this.life.length * 0.34; return { x: i.x, z: i.z, up: (i.swim ? 1 : 0) - (i.dig ? 1 : 0), dart: c.dash && this.closed < 0.1, held: this.closed * 0.97, sink: this.closed * (10 + this.life.length * 0.3) + (Math.hypot(i.x, i.z) < 0.05 && !i.swim ? 2 + this.life.length * 0.05 : 0), bury: Math.max(deep, i.dig ? this.life.length * 0.05 : 0) };
  }

  protected act(dt: number, playing: boolean): void {
    const { life, player, sea } = this, p = player.position, L = life.length, open = this.closed < 0.15, floor = sea.terrain.height(p.x, p.z), down = p.y - floor < 4 + L * 0.2; this.mouth.set(Math.sin(player.yaw), -0.15, Math.cos(player.yaw)).multiplyScalar(L * 0.4).add(p); this.mouth.y = Math.min(this.mouth.y, floor + 5); const slow = player.speed < OARS.cruise * Math.sqrt(player.size) * 1.45 && !player.darting, got = this.food.update(dt, this.mouth, playing && life.alive && open && down && slow ? 0.3 : 0, 5 + L * 0.3);
    if (got > 0) { this.eating = 0.5; this.part += got * 1.5; if ((this.nibble -= dt) < 0) { this.nibble = 0.45; sea.sound.step(0.7, 1.3); sea.terrain.dig(this.mouth.x, this.mouth.z, 3 + L * 0.13, 0.5 + L * 0.008); } while (this.part >= 1) { this.part -= 1; this.fed(); } } this.eating = Math.max(0, this.eating - dt); this.state = this.eating > 0 ? 'Grazing' : '';
    if (playing && this.closed > 0.6 && this.sinking > 5 && this.once('sinking')) sea.hud.tip('Shut tight, you sink. Down in the mud there is no oxygen, so do not stay shut for too long.', 5);
    // Below 0.1 mm of clearance its feelers rake the fluff, so it tips its head shield down as it feeds.
    this.effort = damp(this.effort, !open ? 0 : 0.45 + clamp(player.speed / 30) * 0.5, 6, dt); const tilt = open ? (down ? -0.16 : -0.05) : 0; this.art.set(0, p, L, player.yaw, player.pitch * (1 - this.closed) + tilt, player.phase, life.alive ? this.effort : 0.02, life.alive ? this.closed : 0.35, clamp(player.turn * 0.04, -0.12, 0.12), sea.community.storm.push * this.closed * Math.sin(performance.now() / 300) * 1.4);
  }
  protected advice(threat: number): string {
    if (threat > 0.3) return this.closed > 0.6 ? 'Nothing here can open you.' : `Shut yourself: hold ${key('F', 'Shut')}.`; const l = this.life; if (l.eaten < 2) return this.eating > 0 ? 'You rake the fluff with your feelers. Keep going slowly.' : 'Look for golden specks in the fluff on the mud. Paddle slowly through them, close to the bottom.'; return '';
  }
  protected override news(): string { return this.life.stage === 3 ? ' You are too big for almost everything here.' : ''; }
  protected adult(): void {
    this.grown(`<p>You are ${mm(this.life.now.length)} long, one of the biggest animals in sight. Beside a person you would still be the size of a fingernail.</p><p>Your kind is the commonest fossil in this rock. Its empty shields fill whole layers, and geologists use them to tell how old a layer is.</p>${this.proof({ text: 'It lived in many millions, and is the animal that names this slice of time.', evidence: 'fossil', source: ['Eriksson and Horn, 2017', 'https://doi.org/10.1016/j.earscirev.2017.08.004'] })}`, 'Keep grazing');
  }
}
