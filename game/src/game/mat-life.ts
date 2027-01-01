import { LEGACIES } from '../data/legacies.ts';
import { $ } from '../ui/hud.ts';
import { note } from '../ui/guide.ts';
import type { Body } from '../world/apart.ts';
import type { MatCompany } from '../world/nilpena.ts';
import { Chapter } from './chapter.ts';

export const GUESS = '<p class="proof"><b class="guess">Our guess</b></p>';
/** What the three lives at Nilpena have in common: nobody hunts them, and each runs its own last chapter. */
export abstract class MatLife extends Chapter<MatCompany> {
  /** While the picture is dark, nobody moves. */ protected dim = false; protected shade = Object.assign(document.createElement('div'), { className: 'parched' }); protected offer = 5;
  get dangers() { return []; } *outlines(): Generator<Body> { /* the rules keep everybody apart */ }
  override leave(): void { super.leave(); this.dim = false; this.shade.classList.remove('show'); this.shade.remove(); this.sea.controls.led = this.sea.controls.bushy = false; this.sea.community.soil = null; }
  protected arrive(): void { if (!document.body.contains(this.shade)) document.body.append(this.shade); }
  /** The picture goes dark for a moment while something is set up. */
  protected dark(act: () => void, wait = 0.6): void { this.shade.classList.add('show'); this.dim = true; this.after(() => { act(); this.after(() => { this.shade.classList.remove('show'); this.dim = false; }, 0.5); }, wait); }
  /** For pictures and tests: the last chapter, from one of its marks. */ abstract launchNow(mark?: number): void;
  protected launch(): void { this.dark(() => { this.launchNow(); this.sea.hud.toast(`<b>Your last chapter</b> ${LEGACIES[this.id].title}`, 5); }, 1.1); }
  protected fallen(title: string, html: string): void { this.onSave(); this.after(() => { if (!this.life.alive) this.card(title, html + GUESS, this.life.stage ? 'Start again from this size' : 'Start again'); }, 1.6); }
  /** The card at the end of the last chapter. `stay` puts it back into its sea. */
  protected ended(stay: () => void): void { const T = LEGACIES[this.id]; this.life.legacy = 1; this.sea.sound.cue('find'); this.onSave(); this.after(() => { if (!this.life.alive) return; this.card(T.title, `${T.done}<ul>${T.proof.map(note).join('')}</ul><p>When you are ready, let time pass and see what becomes of you.</p>`, 'Let time pass'); $('stayon').textContent = 'Keep exploring'; $('stayon').hidden = false; $('stayon').onclick = () => { this.closeCard(); this.dark(stay); }; $('again').onclick = () => { this.closeCard(); this.dark(() => { stay(); this.after(() => this.onEnd(), 0.4); }); }; }, 2.4); }
  /** Fully grown: the last chapter is offered, and the player may stay a while. */
  protected full(html: string, guess: string): void { const { life, sea } = this; if (!life.alive || life.legacy || this.concluding || !sea.controls.enabled) return; const T = LEGACIES[this.id]; this.offer = 90; this.card('Fully grown', `${html}${GUESS.replace('Our guess', `Our guess: ${guess}`)}<p>${T.about}</p>`, T.button); $('again').onclick = () => { this.closeCard(); this.launch(); }; $('stayon').textContent = 'Stay on the mat'; $('stayon').hidden = false; $('stayon').onclick = () => this.closeCard(); }
}
