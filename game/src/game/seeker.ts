import type { Hunt } from '../data/greenland-bones.ts';
import type { Hud } from '../ui/hud.ts';
import type { Sound } from '../core/audio.ts';
import { BoneFinds, WHOLE } from '../world/bone-finds.ts';
import { BoneHunt } from './bones.ts';
import type { Mark } from './legacy.ts';

/** What the page lends to the search: what has been found before, and the way on to the animal that it opens. */
export interface Hunts { /** What this animal can look for now, if anything. */ after(id: string): Hunt | null; begin(h: Hunt): BoneHunt; note(h: BoneHunt): void; /** Plays as the animal that was put together. */ live(id: string): void }
interface Around { hud: Hud; sound: Sound; height(x: number, z: number): number; /** How high the water stands. */ water: number; puff(x: number, y: number, z: number, r: number): void; card(title: string, html: string, go: string, stay: string, act: () => void): void; /** "F" on a keyboard, or the name of the button. */ key: string; eye: { x: number; y: number; z: number } }
/** A grown animal that looks for the bones of the next one, while the life around it goes on. */
export class Seeker {
  readonly game: BoneHunt; readonly view: BoneFinds; private hunts: Hunts; private held = false; private left = -1;
  constructor(hunts: Hunts, hunt: Hunt, low: boolean) { this.hunts = hunts; this.game = hunts.begin(hunt); this.view = new BoneFinds(this.game, low); }
  get hunt(): Hunt { return this.game.hunt; } get have(): number { return this.game.found.size; } get all(): number { return this.hunt.bones.length; }
  /** For the line under the bars. */ get line(): string { return this.game.done ? `${this.hunt.name} is complete` : `Bones found: ${this.have} of ${this.all}`; }
  /** For the page in the pause menu. */ get task(): string | undefined { return this.game.done ? undefined : `Find the bones of <i>${this.hunt.name}</i>: ${this.have} of ${this.all} so far. The arrow leads to the nearest one. Press {act} a few times to pull it out of the mud.`; }
  mark(me: { x: number; z: number }, height: (x: number, z: number) => number): Mark | null { const b = this.game.next(me); return b && { x: b.x, y: height(b.x, b.z) + 3, z: b.z, label: 'Bones' }; }
  brief(hud: Hud, key: string): void { const f = this.have; hud.tip(f ? `You are still looking for the bones of <i>${this.hunt.name}</i>. The arrow leads to the nearest one. Pull it out with ${key}.` : `${this.hunt.start} Follow the arrow, and pull each one out with ${key}.`, f ? 6 : 10); }
  advice(key: string): string { const g = this.game; return g.near ? `${(g.loose.get(g.near.id) ?? 0) > 0 ? 'It is coming loose. Again,' : 'Pull it out of the mud with'} ${key}${(g.loose.get(g.near.id) ?? 0) > 0 ? '!' : '.'}` : ''; }
  update(dt: number, me: { x: number; y: number; z: number; yaw: number; L: number }, pulling: boolean, able: boolean, w: Around): void {
    const g = this.game, pull = pulling && !this.held; this.held = pulling; if (able) g.update(dt, me, pull);
    for (const { what, bone: b } of g.news.splice(0)) {
      const y = w.height(b.x, b.z); if (what === 'near' && b.near) w.hud.tip(b.near, 5.5); if (what === 'pull') { this.view.kick(b); w.sound.step(1.5, 0.8 + Math.random() * 0.2); w.puff(b.x, y + 2, b.z, 14); }
      if (what === 'free') { this.hunts.note(g); w.hud.hush(); this.view.free(b, w.eye as never, y, w.water, w.eye.y < w.water, g.done); w.sound.cue('find'); w.sound.thud(0.3, 0, 90); w.puff(b.x, y + 3, b.z, 26); w.hud.toast(`<b>${b.name}. ${this.have} of ${this.all}</b> ${b.text}`, 6.5); } if (what === 'whole') this.left = WHOLE;
    }
    this.view.update(dt, g, me, w.height, w.water, able && !g.done);
    if (this.left > 0 && (this.left -= dt) <= 0) { const H = this.hunt, from = [...new Map(H.bones.map((b) => [b.source[1], b.source])).values()]; w.card(`${H.name}, put together`, `<p>${H.whole}</p><p>${H.guess}</p><p class="proof"><b class="guess">Our guess</b>${from.map((s) => `<a href="${s[1]}" target="_blank" rel="noopener">${s[0]}</a>`).join(' ')}</p><p>You can now live as <i>${H.name}</i>.</p>`, `Live as ${H.name}`, 'Stay here', () => this.hunts.live(H.of)); }
  }
  dispose(): void { this.view.dispose(); }
}
