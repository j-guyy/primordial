import { clamp } from '../core/noise.ts';
import { $ } from './hud.ts';

/** What to do this very moment while something hangs on the teeth, shown close to the animal, because nobody looks into a corner in the middle of a fight. */
export type Cue = 'pull' | 'ready' | 'give';
const LOOK = `#jawcue{position:absolute;left:50%;top:20%;transform:translateX(-50%);width:200px;padding:7px 14px 10px;border-radius:6px;background:rgb(4 16 16/.72);border:2px solid #a9dcb0;text-align:center;opacity:0;transition:opacity .2s}#jawcue.show{opacity:1}#jawcue p{margin:0 0 6px;font-size:20px;line-height:1.2;font-weight:600;color:#a9dcb0}#jawcue.ready{border-color:var(--amber)}#jawcue.ready p{color:var(--amber)}#jawcue.give{border-color:#ff7a4d;background:rgb(70 20 8/.82)}#jawcue.give p{color:#fff}
#jawcue div{display:flex;align-items:center;gap:8px;font-size:13px;color:#ccd8d5;text-align:left}#jawcue span{width:66px}#jawcue i{position:relative;flex:1;height:7px;border-radius:4px;background:#ffffff26;overflow:hidden}#jawcue i b{position:absolute;inset:0;background:var(--amber);transform-origin:left}#jawcue .grip b{background:#86c5b0}#jawcue .grip.low b{background:#ff7a4d}#jawcue.lock .grip{display:none}#jawcue.lock i::after{content:'';position:absolute;left:50%;top:0;bottom:0;width:2px;background:#fff}
@media (max-height:480px){#jawcue{top:10px}}`;

export class JawCue {
  private box: HTMLElement; private word: HTMLElement; private name: HTMLElement; private down: HTMLElement; private grip: HTMLElement; private row: HTMLElement; private last = '';
  constructor() {
    let box = document.getElementById('jawcue'); if (!box) { const s = document.createElement('style'); s.textContent = LOOK; document.head.append(s); box = document.createElement('div'); box.id = 'jawcue'; box.innerHTML = '<p></p><div><span></span><i><b></b></i></div><div class="grip"><span>Grip</span><i><b></b></i></div>'; $('hud').append(box); }
    this.box = box; this.word = box.querySelector('p')!; this.name = box.querySelector('span')!; [this.down, this.grip] = box.querySelectorAll('b') as unknown as HTMLElement[]; this.row = box.querySelector('.grip')!; this.hide();
  }
  hide(): void { if (this.last !== '') { this.last = ''; this.box.classList.remove('show'); } }
  /** `done` is how far the catch is down, or who is winning, 0 to 1. `grip` is left out where two giants have locked jaws. */
  show(cue: Cue, words: string, done: number, grip?: number): void {
    const now = `${cue}${words}${grip === undefined}`; if (now !== this.last) { this.last = now; this.box.className = `show ${cue}${grip === undefined ? ' lock' : ''}`; this.word.textContent = words; this.name.textContent = grip === undefined ? 'Winning' : 'Swallowed'; }
    this.down.style.transform = `scaleX(${clamp(done).toFixed(3)})`; if (grip !== undefined) { this.grip.style.transform = `scaleX(${clamp(grip).toFixed(3)})`; this.row.classList.toggle('low', grip < 0.4); }
  }
}
