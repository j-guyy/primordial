import * as THREE from 'three/webgpu';
import type { Quality } from '../core/view.ts';
import { clamp, smooth } from '../core/noise.ts';
import { BURIALS, dateText, epoch, PLACE, PLACE_SOURCE, REST, TOLD, YEARS, type Buried, type Burial } from '../data/joggins-burial.ts';
import type { Finale } from '../periods/period.ts';
import { FossilScene, type Remains, type Rock } from '../ui/fossil.ts';
import { note } from '../ui/guide.ts';
import { $ } from '../ui/hud.ts';
import { StumpYears } from '../ui/stump-years.ts';
import { flipAlive, hearTruth, tellTruth } from '../ui/truth.ts';
import type { Danger } from '../world/shoal.ts';
import type { Water } from '../world/water.ts';
import type { Chapter, Sea } from './chapter.ts';
import { SANDSTONE } from './joggins-rock.ts';

/** What one place tells at the end of its lives: the words, the years in between, and its rock. */
export interface Story { burials: Record<string, Burial>; dateText(part: number, id?: string): string; epoch(id: string, part: number): string; place: string; source: [string, string]; rest: number; years: number; told: number; rock: Rock; /** What the way back into the game says. */ back: string; /** How thick the mud in the water gets at the end of the last rest, 0 to 1. */ mud?: number; /** What already hangs in the water when the last rest begins, such as ash: how thick, how dark and how warm, 0 to 1. */ air?: [number, number, number]; film(renderer: THREE.WebGPURenderer, quality: Quality, environment: THREE.Texture | null, id: string): Years;
  /** Where the find is no slab of rock: what is shown instead, what is said of that picture, and of the life before it. */ slab?(renderer: THREE.WebGPURenderer, quality: Quality, texture: number, environment: THREE.Texture | null, canvas: HTMLElement, active: () => boolean): Shown; fine?: string; lived?(life: { eaten: number; deaths: number }): string }
/** What is found, on the last screens: it opens, can be turned by hand, and shows what was real. */
export type Shown = Pick<FossilScene, 'real' | 'whole' | 'ruled' | 'settle' | 'turn' | 'render'> & { prepare(r: Remains): Promise<void> };
/** The years between a death and a find, in moving pictures: `part` runs from 0 to 1. */
export interface Years { prepare(length: number): Promise<void>; age(part: number): void; render(): void }
const JOGGINS: Story = { burials: BURIALS, dateText, epoch, place: PLACE, source: PLACE_SOURCE, rest: REST, years: YEARS, told: TOLD, rock: SANDSTONE, back: 'Back to the forest', film: (renderer, quality, environment, id) => new StumpYears(renderer, quality, environment, id as Buried) };

type Act = 'none' | 'rest' | 'years' | 'reveal';
/** The end of a life at Joggins. Hylonomus lies down in a hollow tree, floods bury the tree standing up, and a block of stone from its foot holds the loose bones. Dendrerpeton is covered by sand on the bank, and is found whole in a boulder on the beach. Arthropleura walks out of the picture, and only its trail is found. */
export class StumpEnding implements Finale {
  act: Act = 'none'; time = 0; ready = false; private strata: Years | null = null; private of = ''; private slab: Shown | null = null; private album = false; private chapter: Chapter<any> | null = null; private said = ''; private last: Remains | null = null; private left = 0; private tale: Burial;
  knows: (id: string) => boolean = () => false; onCard: (id: string) => void = () => {}; aside = false; onOver: () => void = () => {}; onBack: () => void = () => {}; onFound: (r: Remains) => void = () => {};
  constructor(private sea: Sea<any>, private water: Water, private renderer: THREE.WebGPURenderer, private quality: Quality, private texture: number, private canvas: HTMLElement, private scene: THREE.Scene, private story: Story = JOGGINS) {
    this.tale = Object.values(story.burials)[0];
    $('skip').onclick = () => { if (this.act === 'years' && this.ready) this.go('reveal'); else if (this.act === 'reveal') { this.slab?.settle(); this.time = Math.max(this.time, 20); } }; $('again2').onclick = () => { this.close(); this.onOver(); }; $('stay').onclick = () => { this.close(); this.onBack(); };
    $('real').onclick = () => this.turn(!this.slab?.real); hearTruth((id) => this.onCard(id), () => flipAlive(this.slab!));
  }
  get running(): boolean { return this.act !== 'none'; }
  get inRock(): boolean { return this.act === 'reveal' || this.act === 'years' && this.ready; }
  get inDark(): boolean { return this.act === 'years' && !this.ready; }
  get danger(): Danger[] { return []; }
  private go(act: Act): void { this.act = act; this.time = 0; }

  begin(chapter: Chapter<any>): void { if (this.running) return; this.chapter = chapter; this.tale = this.story.burials[chapter.id]; this.album = this.ready = false; this.said = ''; const { hud, controls } = this.sea; hud.clear(); hud.quiet = true; hud.say(this.tale.first, 5.5); controls.paused = true; document.body.classList.add('ending'); this.go('rest'); }
  show(r: Remains): void { if (this.running) return; this.tale = this.story.burials[r.id]; this.album = true; this.chapter = null; document.body.classList.add('ending'); this.go('years'); this.time = this.story.years; this.build(r); }
  private build(r: Remains): void {
    this.ready = false; // A short wait first, so that the dark screen is drawn before the heavy work starts.
    setTimeout(() => { (async () => { this.slab ??= this.story.slab?.(this.renderer, this.quality, this.texture, this.scene.environment, this.canvas, () => this.act === 'reveal' && !this.aside) ?? new FossilScene(this.renderer, this.quality, this.texture, this.scene.environment, this.canvas, () => this.act === 'reveal' && !this.aside, this.story.rock); await this.slab.prepare(r); if (this.album) this.slab.settle(); else { if (this.of !== r.id) { this.of = r.id; this.strata = this.story.film(this.renderer, this.quality, this.scene.environment, r.id); } const strata = this.strata!; await strata.prepare(r.length); } this.write(r); this.ready = true; })().catch((e) => { console.error(e); this.close(); this.onBack(); }); }, 120);
  }
  private write(r: Remains): void {
    this.last = r; const T = this.tale; $('real').hidden = false; $('real').textContent = 'What was real?'; const l = this.chapter?.life, n = (c: number, one: string, many: string) => `${c} ${c === 1 ? one : many}`, story = l ? this.story.lived ? `<p>${this.story.lived(l)}</p>` : `<p>You had ${n(l.eaten, 'meal', 'meals')}, ${l.deaths ? `died ${n(l.deaths, 'time', 'times')} on the way here` : 'never died on the way here'}, ${T.done}.</p>` : '';
    $('foundtext').innerHTML = `<h2 tabindex="-1">${T.title}</h2><p class="when"><i>${T.remains.name}</i>, ${T.remains.size ?? `${r.length} cm long`}. ${this.slab!.ruled}.</p>${story}<ul>${[T.remains.note, ...T.notes].map(note).join('')}</ul><p>${this.story.place} <a href="${this.story.source[1]}" target="_blank" rel="noopener">${this.story.source[0]}</a></p><p class="fine">${this.story.fine ?? 'Most animals left no fossil at all. This block is made from the game’s own models, after the description of the real one. It is not a picture of it.'}</p>`;
    $('again2').hidden = this.album; $('stay').textContent = this.album ? 'Close' : this.story.back;
  }
  private turn(real: boolean): void { this.slab!.turn(real); if (!real) this.write(this.last!); else tellTruth(this.tale.fades, this.tale.truth, (id) => !this.album && this.knows(id)); $('found').scrollTop = 0; $('foundtext').querySelector<HTMLElement>('h2')?.focus({ preventScroll: true }); }

  update(dt: number, camera: THREE.PerspectiveCamera): void {
    if (!this.running) return; this.time += dt; const { rest: REST, years: YEARS, told: TOLD, dateText, epoch } = this.story, body = document.body.classList, c = this.chapter, { hud, sound } = this.sea, t = this.time;
    if (this.act === 'rest' && t > REST) { const r: Remains = { id: c!.id, length: c!.life.now.length, scar: 0 }; this.go('years'); this.onFound(r); this.build(r); } else if (this.act === 'years' && t > YEARS && this.ready) { this.go('reveal'); sound.rumble(0); sound.wind(1); }
    const showing = this.act === 'reveal', told = showing && (this.album || t > TOLD); body.toggle('buried', this.act === 'years' || (this.act === 'rest' && t > REST - 1)); body.toggle('years', this.act === 'years' && !this.album); body.toggle('ashen', this.act !== 'rest'); body.toggle('found', showing); body.toggle('scoped', showing && !!this.story.slab && !this.slab?.real); body.toggle('resting', showing && !told); if (told && !body.contains('told')) setTimeout(() => $('foundtext').querySelector<HTMLElement>('h2')?.focus({ preventScroll: true }), 50); body.toggle('told', told);
    $('veil').style.opacity = String(this.act === 'rest' ? smooth(REST - 2, REST - 0.3, t) : this.act === 'years' ? (this.ready && !this.album ? Math.max(clamp(1 - (t - this.left) / 1.4), smooth(YEARS - 0.9, YEARS, t)) : 1) : clamp(1 - t / 1.2)); if (!this.ready) { this.left = t; if (this.act === 'years' && !this.album) this.time = Math.min(this.time, 0.5); }
    if (this.act === 'years') { if (this.album) return; const part = clamp(t / YEARS), text = epoch(this.last?.id ?? this.chapter!.id, part); if (text !== this.said) { this.said = text; $('epoch').textContent = text; } $('ago').textContent = dateText(part, this.last?.id ?? this.chapter!.id); this.strata?.age(part); return; }
    if (showing) { const text = told ? '' : this.tale.splitting.filter(([at]) => at <= t).pop()![1]; if (text !== this.said) { this.said = text; $('piece').innerHTML = text; } $('piece').classList.toggle('show', !!text); if (!this.album) { for (const h of [0.5, 1.1]) if (t > h && t - dt <= h) sound.cue('crack'); if (t > 1.7 && t - dt <= 1.7) sound.cue('split'); } return; }
    if (!c) return; const part = t / REST; c.lie(part); (c as Chapter<any> & { frame(camera: THREE.PerspectiveCamera, part: number): void }).frame(camera, part); const [thick, dim, warm] = this.story.air ?? [0, 0, 0]; this.water.cloud(Math.max(thick, (this.story.mud ?? 0) * smooth(0.3, 0.72, part)), dim + 0.25 * smooth(0.4, 1, part), warm); if (part > 0.42 && part - dt / REST <= 0.42) hud.say(this.tale.then, 5.5);
  }
  render(dt: number): void { if (this.act === 'years' && !this.album) this.strata?.render(); else this.slab?.render(dt); }
  close(): void { this.slab?.turn(false); this.go('none'); this.chapter?.lie(-1); $('piece').classList.remove('show'); this.water.cloud(0, 0); this.sea.sound.rumble(0); this.sea.sound.wind(0); this.sea.controls.paused = false; document.body.classList.remove('ending', 'buried', 'years', 'ashen', 'found', 'told', 'resting', 'scoped'); $('veil').style.opacity = '0'; this.sea.hud.quiet = false; this.sea.hud.clear(); }
}
