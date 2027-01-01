/** Seconds that the news stays up, unless the player manages it sooner. */
const TELL = 40;

/** Remembers whether the newest trick has worked yet. */
export class Teaching {
  private stage = -1; private left = 0; private done = true; private news: (stage: number) => string;
  constructor(news: (stage: number) => string) { this.news = news; }
  /** Call in every frame, whatever else there is to say: a new size starts a new lesson. */
  at(stage: number): void { if (stage === this.stage) return; this.stage = stage; this.left = TELL; this.done = false; }
  /** The hint to show now, if any. `quiet` while there is something more urgent to read. */
  update(dt: number, stage: number, quiet: boolean): string { this.at(stage); if (this.done || this.left <= 0 || quiet) return ''; this.left -= dt; return this.news(stage); }
  /** Whether there is something new here that has not worked yet, however long that takes. */
  get open(): boolean { return !this.done && !!this.news(this.stage); }
  /** Whether the words for it are still due. */
  get telling(): boolean { return this.open && this.left > 0; }
  /** The player has done it. */
  used(): void { this.done = true; }
}
