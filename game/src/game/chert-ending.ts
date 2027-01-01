import type * as THREE from 'three/webgpu';
import type { Quality } from '../core/view.ts';
import { clamp, smooth } from '../core/noise.ts';
import { legacyLine } from '../data/legacies.ts';
import { dateText, epoch, LIGHT, NOTES, PLACE, PLACE_SOURCE, REMAINS, REST, SHELTER, SHOWING, TARBID_FADES, TARBID_TRUTH, YEARS } from '../data/rhynie-burial.ts';
import type { Finale } from '../periods/period.ts';
import type { Remains } from '../ui/fossil.ts';
import { note } from '../ui/guide.ts';
import { $ } from '../ui/hud.ts';
import { ThinSlice } from '../ui/thin-slice.ts';
import { flipAlive, hearTruth, tellTruth } from '../ui/truth.ts';
import type { Danger } from '../world/shoal.ts';
import type { Chapter, Sea } from './chapter.ts';

export type Act = 'none' | 'shelter' | 'years' | 'reveal';
/**
 * The end of a life at Rhynie: a last shelter in a hollow stem, warm water that comes back, clear stone that fills the stem, and light through a slice of it.
 * What it needs of a life: `id`, `life.now.length`, `life.eaten`, `life.deaths`, `life.legacy`, and `lie(part)`: from 0 to 1 it folds itself up in the
 * nearest empty stem, sheds its skin, and the water rises over the stem; below 0 all of that is undone.
 * From the first `lie` until it is undone the life opens no card of its own, as it would cover the ending.
 */
export class ChertEnding implements Finale {
  act: Act = 'none'; time = 0; ready = false; private slice: ThinSlice | null = null; private album = false; private chapter: Chapter<any> | null = null; private said = ''; private last: Remains | null = null;
  /** Which animals of the database can be opened from the last screen, and how. */ knows: (id: string) => boolean = () => false; onCard: (id: string) => void = () => {}; /** A card of the database lies over the picture. */ aside = false;
  onOver: () => void = () => {}; onBack: () => void = () => {}; onFound: (r: Remains) => void = () => {};
  constructor(private sea: Sea<any>, private renderer: THREE.WebGPURenderer, private quality: Quality, private canvas: HTMLElement, private scene: THREE.Scene) {
    $('skip').onclick = () => { if (this.act === 'years' && this.ready) { this.go('reveal'); this.slice!.start(); } else if (this.act === 'reveal') { this.slice?.settle(); this.time = Math.max(this.time, LIGHT); } }; $('again2').onclick = () => { this.close(); this.onOver(); }; $('stay').onclick = () => { this.close(); this.onBack(); };
    $('real').onclick = () => this.turn(!this.slice?.real); hearTruth((id) => this.onCard(id), () => flipAlive(this.slice!));
  }
  get running(): boolean { return this.act !== 'none'; }
  /** The picture on the screen is no longer the thicket. */
  get inRock(): boolean { return this.act === 'reveal' || this.act === 'years' && this.ready; }
  get inDark(): boolean { return this.act === 'years' && !this.ready; }
  get danger(): Danger[] { return []; }
  private go(act: Act): void { this.act = act; this.time = 0; }

  begin(chapter: Chapter<any>): void {
    if (this.running) return; this.chapter = chapter; this.album = this.ready = false; this.said = ''; const { hud, controls } = this.sea; hud.clear(); hud.quiet = true; controls.paused = true; document.body.classList.add('ending'); this.go('shelter');
  }
  show(r: Remains): void { if (this.running) return; this.album = true; this.chapter = null; document.body.classList.add('ending'); this.go('years'); this.time = YEARS; this.build(r); }
  private build(r: Remains): void {
    this.ready = false; // A short wait first, so that the dark screen is drawn before the heavy work starts.
    setTimeout(() => { (async () => { this.slice ??= new ThinSlice(this.renderer, this.quality, this.canvas, () => this.act === 'reveal' && !this.aside, () => this.scene.environment); await this.slice.prepare(); if (this.album) this.slice.settle(); this.write(r); this.ready = true; })().catch((e) => { console.error(e); this.close(); this.onBack(); }); }, 120);
  }
  private write(r: Remains): void {
    this.last = r; $('real').hidden = false; $('real').textContent = 'What was real?'; const l = this.chapter?.life, n = (c: number, one: string, many: string) => `${c} ${c === 1 ? one : many}`, story = l ? `<p>You had ${n(l.eaten, 'meal', 'meals')} and died ${n(l.deaths, 'time', 'times')} on the way here.${legacyLine(r.id, l)}</p>` : '';
    $('foundtext').innerHTML = `<h2 tabindex="-1">Your fossil</h2><p class="when"><i>${REMAINS.name}</i>, ${r.length} mm long, in a stem cut across. Drag up or down to look deeper into the stone.</p>${story}<ul>${[REMAINS.note, ...NOTES].map(note).join('')}</ul><p>${PLACE} <a href="${PLACE_SOURCE[1]}" target="_blank" rel="noopener">${PLACE_SOURCE[0]}</a></p><p class="fine">The slices are cut from the game’s own model, and the stem and the lungs are drawn after descriptions. They are not photographs of a real fossil.</p>`;
    $('again2').hidden = this.album; $('stay').textContent = this.album ? 'Close' : 'Back to the hot springs';
  }
  /** Between the slice of stone and the animal as it was played. */
  private turn(real: boolean): void { this.slice!.turn(real); if (!real) this.write(this.last!); else tellTruth(TARBID_FADES, TARBID_TRUTH, (id) => !this.album && this.knows(id)); $('found').scrollTop = 0; $('foundtext').querySelector<HTMLElement>('h2')?.focus({ preventScroll: true }); }

  update(dt: number): void {
    if (!this.running) return; if (!this.inDark || this.album) this.time += dt; // the years wait until their pictures are drawn
    const body = document.body.classList, c = this.chapter, { hud, sound } = this.sea, t = this.time;
    if (this.act === 'shelter' && t > SHELTER) { const l = c!.life, r = { id: c!.id, length: l.now.length, scar: 0 }; this.go('years'); this.onFound(r); this.build(r); }
    else if (this.act === 'years' && t > YEARS && this.ready) { this.go('reveal'); this.slice!.start(); }
    const showing = this.act === 'reveal', told = showing && (this.album || t > LIGHT); if (showing || this.act === 'years' && this.ready) this.slice?.update(dt);
    body.toggle('buried', this.act === 'years' || this.act === 'shelter' && t > SHELTER - 1); body.toggle('years', this.act === 'years' && !this.album); body.toggle('ashen', this.act !== 'shelter'); body.toggle('found', showing); body.toggle('resting', showing && !told); if (told && !body.contains('told')) setTimeout(() => $('foundtext').querySelector<HTMLElement>('h2')?.focus({ preventScroll: true }), 50); body.toggle('told', told);
    // Dark for a moment between one picture and the next, and before the field wall comes into the light.
    const part = clamp(t / YEARS), wall = smooth(0.02, 0, Math.abs(part - 0.84)); $('veil').style.opacity = String(this.act === 'shelter' ? smooth(SHELTER - 1.9, SHELTER - 0.2, t) : this.act === 'years' ? (this.ready ? Math.max(clamp(1 - t / 1.4), wall, smooth(YEARS - 0.7, YEARS, t)) : 1) : clamp(1 - t / 0.9));
    if (this.act === 'years') { const p = this.ready ? part : 0, text = epoch(p); if (this.album) return; if (text !== this.said) { this.said = text; $('epoch').textContent = text; } $('ago').textContent = dateText(p); this.slice?.age(p); return; }
    if (showing) {
      const text = told ? '' : SHOWING.filter(([at]) => at <= t).pop()![1]; if (text !== this.said) { this.said = text; $('piece').innerHTML = text; } $('piece').classList.toggle('show', !!text); if (this.album) return;
      sound.rumble(0.3 * smooth(0.5, 1.2, t) * smooth(4.1, 3.7, t)); for (const [at, cue] of [[4.05, 'split'], [9.4, 'find'], [LIGHT + 0.6, 'find']] as const) if (t > at && t - dt <= at) sound.cue(cue); return;
    }
    if (!c) return;
    // In the thicket: into the stem, out of the old skin, and then the water.
    const text = REST.filter(([at]) => at <= t).pop()![1]; if (text !== this.said) { this.said = text; hud.say(text, 4.6); } c.lie(clamp(t / SHELTER)); sound.rumble(0.16 * smooth(4, 6.5, t) * smooth(SHELTER, SHELTER - 1.2, t));
  }
  render(): void { this.slice?.render(); }
  close(): void { this.slice?.turn(false); this.go('none'); this.chapter?.lie(-1); $('piece').classList.remove('show'); this.sea.sound.rumble(0); this.sea.controls.paused = false; document.body.classList.remove('ending', 'buried', 'years', 'ashen', 'found', 'told', 'resting'); $('veil').style.opacity = '0'; this.sea.hud.quiet = false; this.sea.hud.clear(); }
}
