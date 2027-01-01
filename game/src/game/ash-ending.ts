import * as THREE from 'three/webgpu';
import type { Quality } from '../core/view.ts';
import { clamp, smooth } from '../core/noise.ts';
import { legacyLine } from '../data/legacies.ts';
import { BURIALS, dateText, epoch, FALL, GRIND, YEARS, type Burial } from '../data/herefordshire-burial.ts';
import type { Finale } from '../periods/period.ts';
import type { Remains } from '../ui/fossil.ts';
import { note } from '../ui/guide.ts';
import { $ } from '../ui/hud.ts';
import { Slices } from '../ui/slices.ts';
import { flipAlive, hearTruth, tellTruth } from '../ui/truth.ts';
import { AshFall } from '../world/ashfall.ts';
import type { ReefCompany } from '../world/herefordshire.ts';
import type { Danger } from '../world/shoal.ts';
import type { Water } from '../world/water.ts';
import type { Chapter, Sea } from './chapter.ts';

export type Act = 'none' | 'ash' | 'years' | 'reveal';
/** The end of a life in England: ash that shines as it falls, a hollow that fills with crystal, and a stone that is ground away layer by layer to find who is inside. */
export class AshEnding implements Finale {
  act: Act = 'none'; time = 0; ready = false; private slices: Slices | null = null; /** Which animal they are of. */ private of = ''; private burial: Burial = BURIALS.pauline; private album = false; private chapter: Chapter<any> | null = null; private said = ''; private last: Remains | null = null; private left = 0; private fall: AshFall;
  /** Which animals of the database can be opened from the last screen, and how. */ knows: (id: string) => boolean = () => false; onCard: (id: string) => void = () => {}; /** A card of the database lies over the picture. */ aside = false;
  onOver: () => void = () => {}; onBack: () => void = () => {}; onFound: (r: Remains) => void = () => {};
  constructor(private sea: Sea<ReefCompany>, private water: Water, private renderer: THREE.WebGPURenderer, private quality: Quality, private canvas: HTMLElement, private scene: THREE.Scene) {
    this.fall = new AshFall(quality === 'high' ? 7000 : 3200); scene.add(this.fall.mesh);
    $('skip').onclick = () => { if (this.act === 'years' && this.ready) { this.go('reveal'); this.slices!.start(); } else if (this.act === 'reveal') { this.slices?.settle(); this.time = Math.max(this.time, GRIND + 5); } }; $('again2').onclick = () => { this.close(); this.onOver(); }; $('stay').onclick = () => { this.close(); this.onBack(); };
    $('real').onclick = () => this.turn(!this.slices?.real); hearTruth((id) => this.onCard(id), () => flipAlive(this.slices!));
  }
  get running(): boolean { return this.act !== 'none'; }
  /** The picture on the screen is no longer the sea. */
  get inRock(): boolean { return this.act === 'reveal' || this.act === 'years' && this.ready; }
  get inDark(): boolean { return this.act === 'years' && !this.ready; }
  get danger(): Danger[] { return []; }
  private go(act: Act): void { this.act = act; this.time = 0; }

  begin(chapter: Chapter<any>): void {
    if (this.running) return; this.chapter = chapter; this.album = this.ready = false; this.said = ''; const { hud, controls, community } = this.sea; hud.clear(); hud.quiet = true; hud.say('The water turns grey. Ash is coming down over the reef, and every grain of it leaves a thread of light.', 6); controls.paused = true; community.hunter.rest(1e9); document.body.classList.add('ending'); this.go('ash');
  }
  show(r: Remains): void { if (this.running) return; this.album = true; this.chapter = null; document.body.classList.add('ending'); this.go('years'); this.time = YEARS; this.build(r); }
  private build(r: Remains): void {
    this.ready = false; // A short wait first, so that the dark screen is drawn before the heavy work starts.
    setTimeout(() => { (async () => { this.burial = BURIALS[r.id] ?? BURIALS.pauline; if (this.of !== this.burial.model) { this.slices?.dispose(); this.of = this.burial.model; this.slices = new Slices(this.of, this.renderer, this.quality, this.canvas, () => this.act === 'reveal' && !this.aside, () => this.scene.environment); } const slices = this.slices!; await slices.prepare(); if (this.album) slices.settle(); this.write(r); this.ready = true; })().catch((e) => { console.error(e); this.close(); this.onBack(); }); }, 120);
  }
  private write(r: Remains): void {
    this.last = r; const B = this.burial; $('real').hidden = false; $('real').textContent = 'What was real?'; const l = this.chapter?.life, n = (c: number, one: string, many: string) => `${c} ${c === 1 ? one : many}`, story = l ? `<p>You had ${n(l.eaten, 'meal', 'meals')} and died ${n(l.deaths, 'time', 'times')} on the way here.${legacyLine(r.id, l)}</p>` : '';
    $('foundtext').innerHTML = `<h2 tabindex="-1">Your fossil</h2><p class="when"><i>${B.remains.name}</i>, ${r.length} mm long. Turn it by dragging.</p>${story}<ul>${[B.remains.note, ...B.notes].map(note).join('')}</ul><p>${B.place} <a href="${B.from[1]}" target="_blank" rel="noopener">${B.from[0]}</a></p><p class="fine">The slices are cut from the game’s own model. They are not the real photographs.</p>`;
    $('again2').hidden = this.album; $('stay').textContent = this.album ? 'Close' : 'Back to the sea';
  }
  /** Between the model that was built from the slices and the animal as it was played. */
  private turn(real: boolean): void { this.slices!.turn(real); if (!real) this.write(this.last!); else tellTruth(this.burial.fades, this.burial.truth, (id) => !this.album && this.knows(id)); $('found').scrollTop = 0; $('foundtext').querySelector<HTMLElement>('h2')?.focus({ preventScroll: true }); }

  update(dt: number): void {
    if (!this.running) return; this.time += dt; const body = document.body.classList, c = this.chapter, { hud, sound, community: C } = this.sea, t = this.time;
    if (this.act === 'ash' && t > FALL) { this.fall.update(0, 0, 0); const l = c!.life, r = { id: c!.id, length: l.now.length, scar: 0 }; this.go('years'); this.onFound(r); this.build(r); }
    else if (this.act === 'years' && t > YEARS && this.ready) { this.go('reveal'); this.slices!.start(); sound.rumble(0); if (!this.album) sound.cue('split'); }
    const showing = this.act === 'reveal', told = showing && (this.album || t > GRIND + 5); if (showing) this.slices?.update(dt);
    body.toggle('buried', this.act === 'years' || this.act === 'ash' && t > FALL - 1); body.toggle('years', this.act === 'years' && !this.album); body.toggle('ashen', this.act !== 'ash'); body.toggle('found', showing); body.toggle('resting', showing && !told); if (told && !body.contains('told')) setTimeout(() => $('foundtext').querySelector<HTMLElement>('h2')?.focus({ preventScroll: true }), 50); body.toggle('told', told);
    // Dark once the ash has covered everything, and for a moment between one picture and the next.
    $('veil').style.opacity = String(this.act === 'ash' ? smooth(FALL - 2.6, FALL - 0.4, t) : this.act === 'years' ? (this.ready ? Math.max(clamp(1 - (t - this.left) / 1.2), smooth(YEARS - 0.7, YEARS, t)) : 1) : clamp(1 - t / 1.1)); if (!this.ready) this.left = t;
    if (this.act === 'years') { const part = clamp(t / YEARS), text = epoch(part); if (this.album) return; if (text !== this.said) { this.said = text; $('epoch').textContent = text; } $('ago').textContent = dateText(part); if (this.slices) this.slices.age(part); return; }
    if (showing) { const text = told ? '' : this.burial.grinding.filter(([at]) => at <= t).pop()![1]; if (text !== this.said) { this.said = text; $('piece').innerHTML = text; } $('piece').classList.toggle('show', !!text); if (!this.album && t > GRIND + 1.4 && t - dt <= GRIND + 1.4) sound.cue('find'); return; }
    if (!c) return;
    // In the sea: every grain is a spark, first a few and then the whole water, until it all goes out.
    const part = t / FALL, p = c.view.position, way = this.sea.controls.yaw + Math.PI, k = smooth(0, 0.6, part) * smooth(0.93, 0.78, part); c.lie(part); this.water.cloud(0.75 * smooth(0.15, 0.95, part), 0.6 * smooth(0.75, 1, part)); sound.rumble(0.35 * smooth(0, 0.5, part) * smooth(1, 0.8, part)); if (part > 0.5 && part - dt / FALL <= 0.5) hud.say('There is no way out of it. In moments you are covered.', 5);
    this.fall.update(dt, smooth(-0.06, 0.6, part) ** 1.4, smooth(0.96, 0.76, part));
    for (let i = 0; i < 5; i++) if (k > 0.1) C.stir.add(p.x + Math.sin(way + (i - 2) * 0.7) * (30 + i * 13), p.y + 16, p.z + Math.cos(way + (i - 2) * 0.7) * (30 + i * 13), 1.3 * k, 46, GRAINS[i]);
  }
  render(): void { this.slices?.render(); }
  close(): void { this.slices?.turn(false); this.fall.update(0, 0, 0); this.go('none'); this.chapter?.lie(-1); this.sea.community.hunter.rest(6); $('piece').classList.remove('show'); this.water.cloud(0, 0); this.sea.sound.rumble(0); this.sea.controls.paused = false; document.body.classList.remove('ending', 'buried', 'years', 'ashen', 'found', 'told', 'resting'); $('veil').style.opacity = '0'; this.sea.hud.quiet = false; this.sea.hud.clear(); }
}
/** Owners for the light of the falling ash. */ const GRAINS = [{}, {}, {}, {}, {}];
