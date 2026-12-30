import { $ } from './hud.ts';

/** The words over a journey through time: the date, a line of text, and a button to skip it. */
export class Teller {
  private said = ''; private dated = ''; private done: (() => void) | null = null;
  constructor() { $('tourskip').onclick = () => this.skip(); addEventListener('keydown', (e) => { if (e.code === 'Escape') this.skip(); }); }
  get skipped(): boolean { return !this.done; }
  private skip(): void { this.done?.(); this.done = null; }
  /** Starts a journey. `onSkip` is called at most once. */
  begin(onSkip: () => void): void { this.done = onSkip; this.said = this.dated = ''; $('tourwords').textContent = $('tourwhen').textContent = ''; document.body.classList.add('touring'); $('tourskip').focus({ preventScroll: true }); }
  end(): void { this.done = null; document.body.classList.remove('touring'); }
  /** `time` counts from the start of these words. */
  tell(age: number, words: [number, string][], time: number): void {
    const date = `${Math.round(age)} million years ago`; if (date !== this.dated) $('tourwhen').textContent = this.dated = date;
    const text = words.filter(([at]) => at <= time).pop()?.[1] ?? ''; if (text === this.said) return; this.said = text; const el = $('tourwords'); el.classList.remove('on'); void el.offsetWidth; el.textContent = text; el.classList.add('on');
  }
}
