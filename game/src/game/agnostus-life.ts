import * as THREE from 'three/webgpu';
import { closest, key, type Sea } from './chapter.ts';
import { Rolling } from './legacy.ts';
import { Life, type Saved } from './life.ts';
import { AGNOSTUS_STAGES, mm } from './tiny.ts';
import { TinyLife } from './tiny-life.ts';
import type { Oars, Pull } from '../creature/darter.ts';
import { tinyFlock } from '../creature/orsten.ts';
import { Motes } from '../world/motes.ts';
import type { Shallows } from '../world/orsten.ts';
import type { Tiny } from '../world/tinies.ts';
import { clamp, damp, rng } from '../core/noise.ts';

const OARS: Oars = { cruise: 46, dart: 95, turn: 2.2, climb: 34, keel: 0.13, ceiling: 230, stop: 5, beat: 0.9, jerk: 0.35, cost: 0.4, rest: 7, bulk: { front: 0.5, back: 0.5, wide: 0.22, tall: 0.12 } };

/** The sizes from which it follows a bigger one, feeds in open water, and grazes in bad water. All of it is our guess. */
/** How fast it uses up its oxygen with its head down in the fluff. A guess, like the raking itself. */
const RAKES = 4;
const TRAIL = 1, OPEN = 2, DARK = 3;

/** One life as Agnostus: graze through the fluff, and shut both shields when something comes. */
export class AgnostusLife extends TinyLife {
  readonly id = 'agnostus'; readonly buttons = { swim: 'Rise', dig: 'Sink', action: 'Shut', dash: 'Hurry' }; readonly keys = 'F shut, Space rise, E sink, Shift hurry'; readonly life: Life; readonly food: Motes; /** Food in open water, and in water without oxygen. */ readonly lofty: Motes; readonly dark: Motes; private tried = 0; private size = 0; private pools: number[] = [0, 0]; private trail: Tiny | null = null; readonly art = tinyFlock('agnostus', 1, 1.6); private want = false; private effort = 0.5; private mouth = new THREE.Vector3(); private nibble = 0; private eating = 0; private sinking = 0; /** How often it has been told to breathe, and whether a hunter made it shut. */ private breaths = 0; private scared = false; private deep = true; /** Out of breath: it cannot rake until it has breathed. */ private weak = false;
  protected override warning = `It is getting dark. A storm surge is about to tear at the bottom. Swim up, or shut yourself with ${key('F', 'Shut')} and let it roll you along.`;

  constructor(sea: Sea<Shallows>, saved: Partial<Saved> | null) {
    super(sea, 'agnostus', 100, OARS); this.tough = 0.72; this.life = new Life(saved, AGNOSTUS_STAGES); this.done = this.life.adult; this.food = new Motes(sea.terrain, { count: 18, each: 130, wide: [14, 26], high: [5, 8], flat: 0.32, speck: 1.15, tint: [0.62, 0.45, 0.1], core: [0.98, 0.76, 0.24], near: 60, far: 300 }, 1280); this.lofty = new Motes(sea.terrain, { count: 7, each: 80, wide: [17, 26], high: [60, 95], flat: 0.6, speck: 1.2, tint: [0.8, 0.38, 0.03], core: [1, 0.66, 0.12], near: 60, far: 300 }, 1280, rng(43)); this.dark = new Motes(sea.terrain, { count: 2, each: 150, wide: [34, 40], high: [3, 6], flat: 0.3, speck: 1.7, tint: [0.75, 0.3, 0.45], near: 60, far: 300, rare: true }, 1280, rng(44)); this.root.add(this.art.mesh, this.food.sprite, this.lofty.sprite, this.dark.sprite); this.begin(true);
  }
  protected override get start(): number { return 6 + this.life.length * 0.3; }
  /** The nearest, but the richest that this size can reach comes first: open water, or bad water for as long as there is oxygen left for it. */
  override forage() { const S = this.life.stage, p = this.player.position, near = (m: Motes) => closest(p, m.list.filter((c) => c.left > 0).map((c) => ({ x: c.x, y: m.height(c), z: c.z }))); this.deep = this.air.level > (this.deep ? 0.35 : 0.8); return (S === OPEN ? near(this.lofty) : S === DARK && this.deep ? near(this.dark) : null) ?? closest(p, this.food.list.filter((c) => c.left > 0).map((c) => ({ x: c.x, y: this.sea.terrain.height(c.x, c.z) + this.life.length * 0.3, z: c.z }))); /* it reaches down to the mud, so nobody has to rise for it */ }
  protected override freshest() {
    const S = this.life.stage, p = this.player.position; if (S === TRAIL) return this.trail; return closest(p, (S === OPEN ? this.lofty : this.dark).list.filter((c) => c.left > 0.1).map((c) => ({ x: c.x, y: (S === OPEN ? this.lofty : this.dark).height(c), z: c.z })));
  }
  /** Food stirred up behind a bigger one. */
  private follow(): void {
    const S = this.life.stage, p = this.player.position, c = this.food.list[0]; this.trail = null; if (S < TRAIL || S >= DARK) return; let d = 190; for (const t of this.sea.community.small.list) { if (t.id !== 'agnostus' || t.gone > 0 || t.held || t.y < -900 || t.length < this.life.length * 1.3) continue; const l = Math.hypot(t.x - p.x, t.z - p.z); if (l < d) { d = l; this.trail = t; } } const t = this.trail as Tiny | null; if (!t) return;
    const x = t.x - Math.sin(t.yaw) * t.length * 0.75, z = t.z - Math.cos(t.yaw) * t.length * 0.75; if (c.left <= 0) { if (c.wait > 2.5) c.wait = 2.5; return; } if (Math.hypot(c.x - x, c.z - z) > 40) this.food.put(c, x, z, 6, 17); else { c.x += (x - c.x) * 0.03; c.z += (z - c.z) * 0.03; }
  }
  /** Water without oxygen seeps out of the mud, and what grows in it is food. */
  private seep(): void {
    const { sea, life } = this, C = sea.community, p = this.player.position; if (life.stage !== DARK) { for (const c of this.dark.list) c.left = 0; return; }
    this.dark.list.forEach((c, i) => {
      const o = C.stale.pools[i]; if (o.left <= 0 && C.storm.phase === 'calm') { const a = Math.random() * 6.283, r = 150 + Math.random() * 90; let x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r; if (Math.hypot(x, z) > 1200) { x = p.x * 0.8; z = p.z * 0.8; } Object.assign(o, { x, z, r: 78, top: 46, left: 1 }); }
      if (o.left > 0 && this.pools[i] !== o.x) { this.pools[i] = o.x; this.dark.put(c, o.x, o.z, 4, 34); } if (o.left < 0.2) c.left = 0;
    });
  }
  protected override alarm(who: string): string { return `${who} Hold ${key('F', 'Shut')} to shut yourself, right now!`; }
  protected settle(x: number, z: number): void { this.lofty.scatter(x, z); this.dark.scatter(x, z); this.pools = [0, 0]; this.food.scatter(x, z); this.part = 0; this.sinking = 0; }
  protected override stirred(pools: { x: number; z: number }[]): void { this.food.bloom(pools, this.player.position); }

  protected override me() { return { ...super.me(), shut: this.closed }; }
  private get storm(): Rolling | null { const g = this.lastly; return g instanceof Rolling ? g : null; }
  protected steer(dt: number, playing: boolean): Pull {
    const c = this.sea.controls, i = c.read(); this.want = playing && c.holding('KeyF', 'moult'); this.closed = damp(this.closed, this.want ? 1 : 0, this.want ? 11 : 5, dt); if (this.closed < 0.01) this.closed = 0;
    // Shut, it falls like a stone, and goes on sinking into the fluff and the mud.
    this.sinking = this.closed > 0.5 && !this.storm ? this.sinking + dt : Math.max(0, this.sinking - dt * 3); const deep = clamp(this.sinking / 14) * this.life.length * 0.34; return { x: i.x, z: i.z, up: (i.swim ? 1 : 0) - (i.dig ? 1 : 0), dart: c.dash && this.closed < 0.1, held: Math.max(this.closed * 0.97, (1 - (this.storm?.drag ?? 1)) * 0.95), sink: this.closed * (10 + this.life.length * 0.3) + (Math.hypot(i.x, i.z) < 0.05 && !i.swim ? 2 + this.life.length * 0.05 : 0), bury: Math.max(deep, i.dig ? this.life.length * 0.05 : 0) };
  }

  protected act(dt: number, playing: boolean): void {
    const { life, player, sea } = this, p = player.position, L = life.length, open = this.closed < 0.15, floor = sea.terrain.height(p.x, p.z), down = p.y - floor < 4 + L * 0.2; this.mouth.set(Math.sin(player.yaw), -0.15, Math.cos(player.yaw)).multiplyScalar(L * 0.4).add(p); if (down) this.mouth.y = Math.min(this.mouth.y, floor + 5); this.weak = !sea.calm && this.air.level < (this.weak ? 0.6 : 0.3); const rakes = this.sea.controls.read().dig && down && this.closed < 0.15, slow = player.speed < OARS.cruise * Math.sqrt(player.size) * 1.45 && !player.darting, low = this.food.update(dt, this.mouth, playing && life.alive && open && down && slow ? (rakes ? (this.weak ? 0 : 0.5) : 0.25) * (this.trail && this.food.inside(this.mouth) === this.food.list[0] ? 2 : 1) : 0, 5 + L * 0.3), able = playing && life.alive && open && slow, S = life.stage;
    const high = this.lofty.update(dt, this.mouth, able && S === OPEN && !down ? 0.3 : 0, 6 + L * 0.3) * 2, bad = this.dark.update(dt, this.mouth, able && S === DARK ? 0.2 : 0, 6 + L * 0.3) * 3; this.lofty.sprite.visible = S === OPEN; this.dark.sprite.visible = S === DARK; this.gasps = S === DARK ? 2.4 : 1; this.tough = this.storm ? 0.93 : 0.72; this.follow(); this.seep(); const got = low + high + bad; this.digs = damp(this.digs, rakes && low > 0 ? RAKES : 0, 6, dt); if (this.digs > RAKES * 0.7 && this.air.level < 0.55 && this.breaths < 2 && playing && !sea.calm && this.once('rakes')) { this.breaths++; sea.hud.tip(`With your head down in the fluff you run out of oxygen. Let go of ${key('E', 'Sink')} and rise for a moment to breathe.`, 5); } if (this.air.level > 0.95) this.told.delete('rakes');
    // By then it knows about breathing, and only hears of it again when it cuts it fine.
    if (this.breaths) { if (this.air.level > 0.3) this.told.add('air'); else if (this.once('gasp')) this.told.delete('air'); if (this.air.level > 0.95) this.told.delete('gasp'); }
    this.goal = S === TRAIL && this.lesson.open && this.trail ? 'Bigger one' : S === DARK && this.lesson.open ? 'Rich food' : 'Food';
    if (S !== this.size) { this.size = S; this.tried = 0; } if (high + bad > 0 || (S === TRAIL && low > 0 && this.trail && this.food.inside(this.mouth) === this.food.list[0])) { if ((this.tried += dt) > 1.5) this.lesson.used(); }
    if (got > 0) { this.eating = 0.5; this.part += got * 1.5; if ((this.nibble -= dt) < 0) { this.nibble = 0.45; sea.sound.step(0.7, 1.3); if (down) sea.terrain.dig(this.mouth.x, this.mouth.z, 3 + L * 0.13, 0.5 + L * 0.008); } while (this.part >= 1) { this.part -= 1; this.fed(); } } this.eating = Math.max(0, this.eating - dt); this.state = this.eating > 0 ? (high > 0 ? 'Feeding in open water' : this.digs > 1 ? 'Raking deep: no oxygen' : 'Grazing') : rakes && this.weak ? 'Out of breath: rise' : '';
    if (playing && this.closed > 0.6 && this.sinking > 5 && this.once('sinking')) sea.hud.tip('Shut tight, you sink. Down in the mud there is no oxygen, so do not stay shut for too long.', 5);
    // Below 0.1 mm of clearance its feelers rake the fluff, so it tips its head shield down as it feeds.
    this.effort = damp(this.effort, !open ? 0 : 0.45 + clamp(player.speed / 30) * 0.5, 6, dt); const tilt = open ? (down ? -0.16 : -0.05) : 0; this.art.set(0, p, L, player.yaw, player.pitch * (1 - this.closed) + tilt + (this.storm?.spin ?? 0), player.phase, life.alive ? this.effort : 0.02, life.alive ? this.closed : 0.35, clamp(player.turn * 0.04, -0.12, 0.12), (this.storm ? 0 : sea.community.storm.push) * this.closed * Math.sin(performance.now() / 300) * 1.4);
  }
  protected advice(threat: number): string {
    const calm = this.sea.community.storm.phase === 'calm'; if (threat > 0.3) this.scared = true; else if (this.closed < 0.1) this.scared = false;
    if (threat > 0.3) return this.closed > 0.6 ? 'Nothing here can open you.' : `Shut yourself: hold ${key('F', 'Shut')}.`; if (this.scared && this.closed > 0.6 && calm) return `It has given up on you. Let go of ${key('F', 'Shut')} and graze on.`; const l = this.life; if (l.eaten < 2) return this.eating > 0 ? `Keep going slowly. Hold ${key('E', 'Sink')} to rake deeper and eat twice as fast, but rise to breathe when your oxygen runs low.` : 'Look for golden specks in the fluff on the mud. Paddle slowly through them, close to the bottom.'; return '';
  }
  protected override news(): string { return this.life.stage === 3 ? ' Only the long shadow is still big enough to take you.' : ''; }
  protected adult(): void {
    this.grown(`<p>You are ${mm(this.life.now.length)} long, one of the biggest animals in sight. Beside a person you would still be the size of a fingernail.</p><p>Your kind is the commonest fossil in this rock. Its empty shields fill whole layers, and geologists use them to tell how old a layer is.</p>${this.proof({ text: 'It lived in many millions, and is the animal that names this slice of time.', evidence: 'fossil', source: ['Eriksson and Horn, 2017', 'https://doi.org/10.1016/j.earscirev.2017.08.004'] })}`, 'Keep grazing');
  }
}
