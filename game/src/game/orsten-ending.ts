import { legacyLine } from '../data/legacies.ts';
import * as THREE from 'three/webgpu';
import type { Chapter, Sea } from './chapter.ts';
import type { Shallows } from '../world/orsten.ts';
import type { Water } from '../world/water.ts';
import type { Finale } from '../periods/period.ts';
import type { Danger } from '../world/shoal.ts';
import { Microscope, type Remains } from '../ui/microscope.ts';
import { MEANWHILE, ORSTEN_NOTES, ORSTEN_REMAINS } from '../data/orsten.ts';
import { dateText, epoch, SINK, YEARS } from './orsten-years.ts';
import { REHBACHIELLA_STAGES, mm } from './tiny.ts';
import { note } from '../ui/guide.ts';
import { TRUTHS } from '../data/truths.ts';
import { flipAlive, hearTruth, tellTruth } from '../ui/truth.ts';
import { $ } from '../ui/hud.ts';
import { clamp, smooth } from '../core/noise.ts';

export type Act = 'none' | 'sink' | 'years' | 'reveal';
/** The end of a life in Sweden: down through the fluff into black mud, the years in the dark, and what the acid leaves. */
export class OrstenEnding implements Finale {
  act: Act = 'none'; time = 0; private scope: Microscope | null = null; private ready = false; private album = false; private chapter: Chapter<any> | null = null; private said = ''; private shown = 0;
  /** Which animals of the database can be opened from the last screen, and how. */ knows: (id: string) => boolean = () => false; onCard: (id: string) => void = () => {}; /** A card of the database lies over the picture. */ aside = false; private last: Remains | null = null;
  onOver: () => void = () => {}; onBack: () => void = () => {}; onFound: (r: Remains) => void = () => {};
  constructor(private sea: Sea<Shallows>, private water: Water, private renderer: THREE.WebGPURenderer, private canvas: HTMLElement) {
    $('skip').onclick = () => { if (this.ready && this.act === 'years') this.go('reveal'); }; $('again2').onclick = () => { this.close(); this.onOver(); }; $('stay').onclick = () => { this.close(); this.onBack(); };
    $('real').onclick = () => this.turn(!this.scope?.real); hearTruth((id) => this.onCard(id), () => flipAlive(this.scope!));
  }
  /** Between the fossil under the microscope and the animal that turns in the light. */
  private turn(real: boolean): void { this.scope!.turn(real); document.body.classList.toggle('scoped', !real); if (!real) this.write(this.last!); else { const T = TRUTHS[this.last!.id]; tellTruth(T.fades, T.lines, (id) => !this.album && this.knows(id)); } $('foundtext').scrollTop = 0; $('foundtext').querySelector<HTMLElement>('h2')?.focus({ preventScroll: true }); }
  get running(): boolean { return this.act !== 'none'; }
  get inRock(): boolean { return this.act === 'reveal'; }
  get inDark(): boolean { return this.act === 'years'; }
  get danger(): Danger[] { return []; }
  private go(act: Act): void { this.act = act; this.time = 0; }

  begin(chapter: Chapter<any>): void { if (this.running) return; this.chapter = chapter; this.album = false; this.ready = false; this.said = ''; this.sea.hud.clear(); this.sea.hud.quiet = true; this.sea.hud.say('Your last beat is over. You sink through the fluff.', 6); this.sea.controls.paused = true; document.body.classList.add('ending'); this.go('sink'); }
  show(r: Remains): void { if (this.running) return; this.album = true; this.chapter = null; document.body.classList.add('ending'); this.go('years'); this.time = YEARS; this.build(r); }
  private build(r: Remains): void {
    this.ready = false; const stage = Math.max(0, REHBACHIELLA_STAGES.findIndex((s) => s.length === r.length));
    // A short wait first, so that the dark screen is drawn before the heavy work starts.
    setTimeout(() => { (async () => { this.scope ??= new Microscope(this.renderer, this.canvas, () => this.inRock && !this.aside); await this.scope.prepare(r, r.id === 'rehbachiella' ? stage : 0); if (this.album) this.scope.settle(); this.write(r); this.ready = true; })().catch((e) => { console.error(e); this.close(); this.onBack(); }); }, 120);
  }
  private write(r: Remains): void {
    this.last = r; $('real').hidden = !TRUTHS[r.id]; $('real').textContent = 'What was real?';
    const it = ORSTEN_REMAINS[r.id], l = this.chapter?.life, n = (c: number, one: string, many: string) => `${c} ${c === 1 ? one : many}`, story = l ? `<p>You ${r.id === 'henningsmoenicaris' ? `made ${n(l.eaten, 'catch', 'catches')}` : `took ${n(l.eaten, 'mouthful', 'mouthfuls')} of food`} and died ${n(l.deaths, 'time', 'times')} on the way here.${legacyLine(r.id, l)}</p>` : '';
    $('foundtext').innerHTML = `<h2 tabindex="-1">Your fossil</h2><p class="when"><i>${it.name}</i>, ${mm(r.length)} long. Turn it by dragging.</p><p>${it.about}</p>${story}<ul>${[it.note, ...ORSTEN_NOTES].map(note).join('')}</ul><p>${MEANWHILE}</p><p class="fine">The picture is made from the game’s own model, in the grey style of an electron microscope. It is not a photograph of a real fossil.</p>`;
    $('again2').hidden = this.album; $('stay').textContent = this.album ? 'Close' : 'Back to the sea';
  }

  update(dt: number, camera: THREE.PerspectiveCamera): void {
    if (!this.running) return; this.time += dt; const body = document.body.classList, c = this.chapter;
    if (this.act === 'sink' && this.time > SINK) { const l = c!.life, r = { id: c!.id, length: l.now.length, scar: 0 }; this.go('years'); this.onFound(r); this.build(r); }
    else if (this.act === 'years' && this.time > YEARS && this.ready) { this.go('reveal'); this.shown = 0; this.sea.sound.cue('find'); setTimeout(() => $('foundtext').querySelector<HTMLElement>('h2')?.focus({ preventScroll: true }), 50); }
    const dark = this.act === 'sink' ? smooth(SINK * 0.45, SINK * 0.95, this.time) : 1; if (this.act === 'reveal') this.shown += dt;
    body.toggle('buried', this.act === 'years' || (this.act === 'sink' && this.time > SINK - 0.6)); body.toggle('years', this.act === 'years' && !this.album); body.toggle('found', this.act === 'reveal'); body.toggle('scoped', this.act === 'reveal' && !this.scope?.real); body.toggle('told', this.act === 'reveal' && this.shown > (this.album ? 0 : 3.5)); $('veil').style.opacity = String(this.act === 'reveal' ? 1 - clamp(this.time / 1.4) : dark);
    if (this.act === 'years' && !this.album) { const part = clamp(this.time / YEARS), text = epoch(part); if (text !== this.said) { this.said = text; $('epoch').textContent = text; } $('ago').textContent = dateText(part); }
    if (this.act !== 'sink' || !c) return;
    this.water.cloud(0.25 * dark, dark * 0.8); c.swept(dt, 0, 0, 0, this.time * 0.25); c.life.grace = Math.max(c.life.grace, 5); camera.position.y -= smooth(1, SINK, this.time) * c.view.scale * 1.4;
  }
  render(dt: number): void { this.scope?.render(dt); }
  close(): void { this.scope?.turn(false); this.go('none'); this.water.cloud(0, 0); this.sea.controls.paused = false; document.body.classList.remove('ending', 'buried', 'years', 'found', 'told', 'scoped'); $('veil').style.opacity = '0'; this.sea.hud.quiet = false; this.sea.hud.clear(); }
}
