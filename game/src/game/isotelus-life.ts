import { isotelus, ISOTELUS_LENGTH } from '../creature/isotelus.ts';
import { Walker } from '../creature/walker.ts';
import type { Quiet } from '../world/ohio.ts';
import { Chapter, key, type Sea } from './chapter.ts';
import { Life, type Saved, type Stage } from './life.ts';

export const ISOTELUS_STAGES: Stage[] = [{ name: 'Adult', length: 37, food: 0 }];

/** Isotelus on the sea floor of Ohio. For now only the place and the walking: no hunger, no moult and nothing that hunts it. */
export class IsotelusLife extends Chapter<Quiet> {
  readonly id = 'isotelus'; readonly buttons = { swim: '', dig: 'Plough', action: '', dash: 'Hurry' }; readonly keys = 'Shift hurry, E plough';
  readonly player: Walker; readonly life: Life; private ploughed = 0; private time = 0;

  constructor(sea: Sea<Quiet>, saved: Partial<Saved> | null) {
    super(sea); this.life = new Life(saved, ISOTELUS_STAGES);
    this.player = new Walker(isotelus, sea.terrain, sea.silt.puff, sea.texture); this.root.add(this.player.group); this.begin();
  }
  get view() { const p = this.player; return { position: p.position, yaw: p.yaw, scale: Math.pow(p.size, 0.8), steps: p.steps, weight: 1.5, digging: p.digging, swimming: 0 }; }

  begin(): void { const { player, life, sea } = this; life.restart(); player.size = life.length / ISOTELUS_LENGTH; sea.terrain.follow(0, 0); player.place(0, 0, 0.5); sea.clear(player); sea.controls.reset(player.yaw); }

  update(dt: number): void {
    const { player, sea } = this, { controls, hud, journal } = sea, want = controls.read(); want.swim = false; want.run ||= controls.dash; this.time += dt;
    const x = player.position.x, z = player.position.z; player.update(dt, want, sea.near, true, { sponges: sea.solids, others: [] });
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
