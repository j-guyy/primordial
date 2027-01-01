import * as THREE from 'three/webgpu';
import type { Quality } from '../core/view.ts';
import { clamp, lerp, smooth } from '../core/noise.ts';
import { BURIALS, dateText, epoch, PLACE, PLACE_SOURCE, SINK, TOLD, YEARS, type Burial } from '../data/bear-gulch-burial.ts';
import type { Finale } from '../periods/period.ts';
import { FossilScene, type Remains } from '../ui/fossil.ts';
import { note } from '../ui/guide.ts';
import { $ } from '../ui/hud.ts';
import { Strata } from '../ui/strata.ts';
import { flipAlive, hearTruth, tellTruth } from '../ui/truth.ts';
import type { GulchCompany } from '../world/bear-gulch.ts';
import type { Danger } from '../world/shoal.ts';
import type { Water } from '../world/water.ts';
import { LITHOGRAPHIC } from './bear-gulch-story.ts';
import type { Chapter, Sea } from './chapter.ts';
import { CLEAR, LOW, THICK } from './rafts.ts';

type Act = 'none' | 'sink' | 'years' | 'reveal';
/** The end of a life at Bear Gulch: milky water without oxygen closes over it, limy mud covers it, and a slab of limestone opens between two sheets with the animal in it. */
export class MilkEnding implements Finale {
  act: Act = 'none'; time = 0; ready = false; private strata: Strata | null = null; private slab: FossilScene | null = null; private album = false; private chapter: Chapter<any> | null = null; private said = ''; private last: Remains | null = null; private left = 0; private tale: Burial = BURIALS.falcatus; private from = 0;
  knows: (id: string) => boolean = () => false; onCard: (id: string) => void = () => {}; aside = false; onOver: () => void = () => {}; onBack: () => void = () => {}; onFound: (r: Remains) => void = () => {};
  constructor(private sea: Sea<GulchCompany>, private water: Water, private renderer: THREE.WebGPURenderer, private quality: Quality, private texture: number, private canvas: HTMLElement, private scene: THREE.Scene) {
    $('skip').onclick = () => { if (this.act === 'years' && this.ready) this.go('reveal'); else if (this.act === 'reveal') { this.slab?.settle(); this.time = Math.max(this.time, 20); } }; $('again2').onclick = () => { this.close(); this.onOver(); }; $('stay').onclick = () => { this.close(); this.onBack(); };
    $('real').onclick = () => this.turn(!this.slab?.real); hearTruth((id) => this.onCard(id), () => flipAlive(this.slab!));
  }
  get running(): boolean { return this.act !== 'none'; }
  get inRock(): boolean { return this.act === 'reveal' || this.act === 'years' && this.ready; }
  get inDark(): boolean { return this.act === 'years' && !this.ready; }
  get danger(): Danger[] { return []; }
  private go(act: Act): void { this.act = act; this.time = 0; }

  begin(chapter: Chapter<any>): void { if (this.running) return; this.chapter = chapter; this.tale = BURIALS[chapter.id]; this.from = this.sea.community.milk.phase === 'settle' ? this.sea.community.milk.top : LOW; this.album = this.ready = false; this.said = ''; const { hud, controls, community: C } = this.sea; hud.clear(); hud.quiet = true; hud.say(this.tale.first, 5.5); controls.paused = true; C.quarry = null; C.running = false; C.dismiss(); document.body.classList.add('ending'); this.go('sink'); }
  show(r: Remains): void { if (this.running) return; this.tale = BURIALS[r.id]; this.album = true; this.chapter = null; document.body.classList.add('ending'); this.go('years'); this.time = YEARS; this.build(r); }
  private build(r: Remains): void {
    this.ready = false; // A short wait first, so that the dark screen is drawn before the heavy work starts.
    setTimeout(() => { (async () => { this.slab ??= new FossilScene(this.renderer, this.quality, this.texture, this.scene.environment, this.canvas, () => this.act === 'reveal' && !this.aside, LITHOGRAPHIC); await this.slab.prepare(r); if (this.album) this.slab.settle(); else { this.strata ??= new Strata(this.renderer, this.quality, this.scene.environment); await this.strata.prepare(r.id); } this.write(r); this.ready = true; })().catch((e) => { console.error(e); this.close(); this.onBack(); }); }, 120);
  }
  private write(r: Remains): void {
    this.last = r; const T = this.tale; $('real').hidden = false; $('real').textContent = 'What was real?'; const l = this.chapter?.life, n = (c: number, one: string, many: string) => `${c} ${c === 1 ? one : many}`, story = l ? `<p>You had ${n(l.eaten, 'meal', 'meals')}, died ${n(l.deaths, 'time', 'times')} on the way here, ${T.done}.</p>` : '';
    $('foundtext').innerHTML = `<h2 tabindex="-1">${T.title}</h2><p class="when"><i>${T.remains.name}</i>, ${r.length} cm long. ${this.slab!.ruled}.</p>${story}<ul>${[T.remains.note, ...T.notes].map(note).join('')}</ul><p>${PLACE} <a href="${PLACE_SOURCE[1]}" target="_blank" rel="noopener">${PLACE_SOURCE[0]}</a></p><p class="fine">Most animals left no fossil at all. This slab is made from the game’s own models, after the description of the real one. It is not a picture of it.</p>`;
    $('again2').hidden = this.album; $('stay').textContent = this.album ? 'Close' : 'Back to the sea';
  }
  private turn(real: boolean): void { this.slab!.turn(real); if (!real) this.write(this.last!); else tellTruth(this.tale.fades, this.tale.truth, (id) => !this.album && this.knows(id)); $('found').scrollTop = 0; $('foundtext').querySelector<HTMLElement>('h2')?.focus({ preventScroll: true }); }

  update(dt: number): void {
    if (!this.running) return; this.time += dt; const body = document.body.classList, c = this.chapter, { hud, sound, community: C } = this.sea, t = this.time;
    if (this.act === 'sink' && t > SINK) { const r: Remains = { id: c!.id, length: c!.life.now.length, scar: 0 }; this.go('years'); this.onFound(r); this.build(r); } else if (this.act === 'years' && t > YEARS && this.ready) { this.go('reveal'); sound.rumble(0); sound.wind(1); }
    const showing = this.act === 'reveal', told = showing && (this.album || t > TOLD); body.toggle('buried', this.act === 'years' || (this.act === 'sink' && t > SINK - 1)); body.toggle('years', this.act === 'years' && !this.album); body.toggle('ashen', this.act !== 'sink'); body.toggle('found', showing); body.toggle('resting', showing && !told); if (told && !body.contains('told')) setTimeout(() => $('foundtext').querySelector<HTMLElement>('h2')?.focus({ preventScroll: true }), 50); body.toggle('told', told);
    $('veil').style.opacity = String(this.act === 'sink' ? smooth(SINK - 2, SINK - 0.3, t) : this.act === 'years' ? (this.ready && !this.album ? Math.max(clamp(1 - (t - this.left) / 1.4), smooth(YEARS - 0.9, YEARS, t)) : 1) : clamp(1 - t / 1.2)); if (!this.ready) { this.left = t; if (this.act === 'years' && !this.album) this.time = Math.min(this.time, 0.5); }
    if (this.act === 'years') { if (this.album) return; const part = clamp(t / YEARS), text = epoch(this.last?.id ?? this.chapter!.id, part); if (text !== this.said) { this.said = text; $('epoch').textContent = text; } $('ago').textContent = dateText(part); this.strata?.age(part); return; }
    if (showing) { const text = told ? '' : this.tale.splitting.filter(([at]) => at <= t).pop()![1]; if (text !== this.said) { this.said = text; $('piece').innerHTML = text; } $('piece').classList.toggle('show', !!text); if (!this.album) { for (const h of [0.5, 1.1]) if (t > h && t - dt <= h) sound.cue('crack'); if (t > 1.7 && t - dt <= 1.7) sound.cue('split'); } return; }
    if (!c) return; const part = t / SINK, M = C.milk; c.lie(part); const up = this.tale.mist === 'rises'; M.phase = up ? 'settle' : 'sink'; M.left = 99; M.low = up ? LOW - 14 : lerp(CLEAR, LOW - 14, smooth(0.04, 0.66, part)); M.thick = up ? lerp(this.from, Math.max(this.from, LOW + 70), smooth(0.1, 0.8, part)) - M.low : THICK * 1.4; M.rain = up ? 0 : 0.9 * smooth(0, 0.15, part) * smooth(1, 0.7, part); sound.rumble(0.4 * smooth(0, 0.3, part) * smooth(1, 0.8, part)); this.water.cloud(0, 0.35 * smooth(0.5, 1, part)); if (part > 0.34 && part - dt / SINK <= 0.34) hud.say(this.tale.then, 5);
  }
  render(dt: number): void { if (this.act === 'years' && !this.album) this.strata?.render(); else this.slab?.render(dt); }
  close(): void { const C = this.sea.community; this.slab?.turn(false); this.go('none'); C.running = true; C.milk.rain = 0; C.milk.begin('clear', 60); this.chapter?.lie(-1); $('piece').classList.remove('show'); this.water.cloud(0, 0); this.sea.sound.rumble(0); this.sea.sound.wind(0); this.sea.controls.paused = false; document.body.classList.remove('ending', 'buried', 'years', 'ashen', 'found', 'told', 'resting'); $('veil').style.opacity = '0'; this.sea.hud.quiet = false; this.sea.hud.clear(); }
}
