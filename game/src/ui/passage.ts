import type * as THREE from 'three/webgpu';
import type { Sound } from '../core/audio.ts';
import type { Quality } from '../core/view.ts';
import { smooth } from '../core/noise.ts';
import { longOf, type Part, type Passage as Story, type Sight } from '../data/passages.ts';
import { $ } from './hud.ts';
import type { Shallows } from './shallows.ts';
import type { Teller } from './teller.ts';
import type { Timeline } from './timeline.ts';

const pause = (ms = 0) => new Promise((r) => setTimeout(r, ms));
/** Seconds that the picture takes to come out of the dark, and to go back into it. */
const FADE = 0.9;

/** The film between two periods: the Earth going through time, looks at the sea floor, and at the end a few words on what changed. */
export class Passage {
  running = false; private looks: Shallows | null = null; private part: Part | null = null; private time = 0; private rolling = false; private done: (whole: boolean) => void = () => {};
  constructor(private renderer: THREE.WebGPURenderer, private quality: Quality, private title: Timeline, private teller: Teller, private sound: Sound) {}

  /** Plays it all and resolves when the player goes on. Skipping leads to the last words, not past them. */
  async play(film: Story): Promise<void> {
    const body = document.body.classList; this.running = true; this.part = null; this.dark(1); $('passname').textContent = film.name; $('passcard').hidden = true; body.add('passage'); $('passname').classList.add('on'); await pause(60);
    const since = performance.now(), sights = film.parts.flatMap((p): Sight[] => ('sight' in p ? [p.sight] : []));
    try { const { Shallows } = await import('./shallows.ts'); this.looks = await Shallows.make(this.renderer, this.quality, sights); } catch (e) { console.warn('The looks at the sea floor could not be made.', e); }
    await pause(Math.max(0, 2600 - (performance.now() - since))); $('passname').classList.remove('on'); await pause(700);
    for (const p of film.parts) { if ('sight' in p && !this.looks) continue; if (!await this.show(p)) break; }
    this.dark(1); this.part = null; this.sound.wind(0); this.sound.rumble(0); this.looks?.dispose(); this.looks = null;
    await this.close(film); body.remove('passage'); this.running = false;
  }
  private async show(p: Part): Promise<boolean> {
    this.time = 0; this.rolling = false; this.part = p; let whole: boolean;
    if ('earth' in p) whole = await this.title.tour(p.earth, this.teller, () => { this.rolling = true; }); else { whole = await new Promise<boolean>((r) => { this.done = r; this.teller.begin(() => r(false)); this.rolling = true; }); this.teller.end(); }
    this.dark(1); return whole;
  }
  private close(film: Story): Promise<void> {
    $('passhead').textContent = `The ${film.opens} begins`; $('passfacts').innerHTML = film.facts.map(([a, b]) => `<li><b>${a}</b>${b}</li>`).join(''); $('passon').textContent = `On to the ${film.opens}`; $('passcard').hidden = false; $('passon').focus({ preventScroll: true });
    return new Promise((r) => { $('passon').onclick = () => { $('passcard').hidden = true; r(); }; });
  }
  private dark(k: number): void { $('passveil').style.opacity = k.toFixed(3); }

  update(dt: number): void {
    const p = this.part; if (!p) return; if (this.rolling) this.time += dt; const t = this.time, long = longOf(p); if ('earth' in p) this.title.update(dt);
    if (this.part !== p) return; this.dark(this.rolling ? Math.max(smooth(FADE, 0, t), smooth(long - FADE, long - 0.08, t)) : 1); if ('earth' in p) { this.sound.wind(0.02); this.sound.rumble(0); return; }
    if (t >= long) { this.part = null; this.done(true); return; } this.teller.tell(p.age[0] + (p.age[1] - p.age[0]) * t / long, p.words, t); this.looks!.set(p.sight, t, long, dt);
    this.sound.rumble(p.sight === 'smother' || p.sight === 'armour' ? 0.5 * smooth(5, 15, t) * smooth(long, long - 2, t) : 0); this.sound.wind(p.sight === 'ebb' ? 0.35 * smooth(7, 13, t) : 0);
  }
  render(): void { const p = this.part; if (!p || !this.rolling) return; if ('earth' in p) this.title.render(); else this.looks?.render(); }
}
