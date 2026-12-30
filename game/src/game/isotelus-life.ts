import { isotelus, ISOTELUS_LENGTH } from '../creature/isotelus.ts';
import { Walker } from '../creature/walker.ts';
import type { Quiet } from '../world/ohio.ts';
import { Chapter, key, type Sea } from './chapter.ts';
import { Life, type Saved, type Stage } from './life.ts';

export const ISOTELUS_STAGES: Stage[] = [{ name: 'Adult', length: 37, food: 0 }];

/** Isotelus on the sea floor of Ohio. For now only the place and the walking: no hunger, no moult and nothing that hunts it. */
export class IsotelusLife extends Chapter<Quiet> {
  readonly id = 'isotelus'; readonly buttons = { swim: '', dig: 'Plough', action: '', dash: 'Hurry' }; readonly keys = 'Shift hurry, E plough';
  readonly player: Walker; readonly life: Life; private ploughed = 0; private time = 0; private veer = 0; private side = 0; private stuck = 0;

  constructor(sea: Sea<Quiet>, saved: Partial<Saved> | null) {
    super(sea); this.life = new Life(saved, ISOTELUS_STAGES);
    this.player = new Walker(isotelus, sea.terrain, sea.silt.puff, sea.texture); this.root.add(this.player.group); this.begin();
  }
  get view() { const p = this.player; return { position: p.position, yaw: p.yaw, scale: Math.pow(p.size, 0.8), steps: p.steps, weight: 1.5, digging: p.digging, swimming: 0 }; }

  begin(): void { const { player, life, sea } = this; life.restart(); player.size = life.length / ISOTELUS_LENGTH; sea.terrain.follow(0, 0); player.place(0, 0, 0.5); sea.clear(player); sea.controls.reset(player.yaw); }

  /** A wide animal that meets something head on feels its way round it, by the side with more room, instead of leaning on it. */
  private feel(dt: number, push: number, speed: number): void {
    const { player } = this, held = push > 0.3 && speed < (player.digging > 0.5 ? 2.5 : 5); this.stuck = held ? this.stuck + dt : Math.max(0, this.stuck - dt * 2);
    if (push < 0.05) { this.veer = this.side = 0; return; }
    if (this.stuck > 0.3 && !this.side) {
      const p = player.position, s = Math.sin(player.yaw), c = Math.cos(player.yaw); let lean = 0;
      for (const lumps of this.sea.solids.near(p, 24)) for (let i = 0; i < lumps.length; i += 4) { const dx = lumps[i] - p.x, dz = lumps[i + 2] - p.z; if (dx * s + dz * c > 0) lean += (dx * c - dz * s) / (30 + dx * dx + dz * dz); }
      this.side = lean > 0 ? -1 : 1;
    }
    // A side that leads nowhere is given up for the other one.
    if (this.stuck > 2.4) { this.side = -this.side; this.stuck = 0.3; }
    if (this.stuck > 0.15 && this.side) this.veer += this.side * 1.9 * dt; else this.veer -= Math.sign(this.veer) * Math.min(Math.abs(this.veer), 0.55 * dt);
    this.veer = Math.max(-1.7, Math.min(1.7, this.veer)); if (this.veer === 0 && this.stuck === 0) this.side = 0;
  }

  update(dt: number): void {
    const { player, sea } = this, { controls, hud, journal } = sea, want = controls.read(); want.swim = false; want.run ||= controls.dash; this.time += dt;
    const x = player.position.x, z = player.position.z, push = Math.hypot(want.x, want.z);
    if (this.veer !== 0) { const s = Math.sin(this.veer), c = Math.cos(this.veer); [want.x, want.z] = [want.x * c + want.z * s, want.z * c - want.x * s]; }
    player.update(dt, want, sea.near, true, { sponges: sea.solids, others: [] });
    this.feel(dt, push, Math.hypot(player.position.x - x, player.position.z - z) / Math.max(dt, 1e-4));
    if (!controls.enabled) return;
    if (player.digging > 0.5) this.ploughed += Math.hypot(player.position.x - x, player.position.z - z);
    if (this.ploughed > 100) journal.learn(this.id, 2);
    const shell = sea.community.shells.find((s) => Math.hypot(s.x - player.position.x, s.z - player.position.z) < 45);
    if (shell && this.once('shell')) hud.tip('The empty shell of a nautiloid, a relative of squid and octopus. <i>Isotelus</i> may have crept into shells like this one to moult.', 8);
    if (shell) journal.learn(this.id, 3);
    hud.text('stage', `${this.life.now.name}, ${this.life.length} cm`); hud.bar('growth', 1); hud.text('state', player.digging > 0.5 ? 'Ploughing' : ''); this.compass(0, 0);
    if (this.ploughed < 100) hud.tip(`Hold ${key('E', 'Plough')} while you walk to plough through the mud.`); else if (this.time > 40 && !journal.of(this.id)) hud.tip(''); else hud.tip(journal.of(this.id) < 3 ? 'Look for the long, straight shell of a dead nautiloid.' : '');
    hud.update(dt);
  }
}
