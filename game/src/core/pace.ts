/**
 * How many dots the picture gets for each dot of the page, so that it stays smooth on this machine. It goes down as soon as pictures come too slowly, and
 * back up, a little at a time, when they have come on time for a while. If a step up was too much it steps back and waits twice as long before it
 * tries again, so it never swings to and fro. One late picture, or a page that was hidden, counts for nothing. No graphics here.
 */
const SLOW = 22, FINE = 18.5, LATE = 250, WINDOW = 45, REST = 15, CALM = 8, LONGEST = 240;

export class Pace {
  ratio: number; private most: number; private least: number;
  private times: number[] = []; private skip = REST; private calm = 0; private wait = CALM; private was = 0; private vain = 0; /** Where a row of steps down that did not help began. */ private from = 0; private pause = 60; /** Set just after a step up, to see whether it was one too many. */ private trying = 0; private idle = 0;
  constructor(most: number, least = 0.8) { this.most = this.ratio = most; this.least = Math.min(least, most); }
  /** Something else was on the screen: start watching afresh. */
  rest(): void { this.times.length = 0; this.skip = REST; this.calm = 0; }
  private to(ratio: number): boolean { const next = Math.min(this.most, Math.max(this.least, ratio)); this.rest(); if (Math.abs(next - this.ratio) < 1e-3) return false; this.ratio = next; return true; }

  /** Takes the time since the last picture, in milliseconds. Returns true if `ratio` has changed. */
  feel(ms: number): boolean {
    if (!(ms > 0) || ms > LATE) { this.rest(); return false; } if (this.skip > 0) { this.skip--; return false; }
    this.times.push(ms); if (this.times.length < WINDOW) return false;
    const all = this.times.sort((a, b) => a - b), usual = all[WINDOW >> 1], nearly = all[Math.floor(WINDOW * 0.9)]; let spent = 0; for (const t of all) spent += t; spent /= 1000; this.times = [];
    if (this.idle > 0) { this.idle -= spent; return false; }
    if (usual > SLOW) {
      this.calm = 0;
      if (this.trying) { const back = this.trying; this.trying = 0; this.was = 0; this.wait = Math.min(LONGEST, this.wait * 2); return this.to(back); }
      // Far fewer dots have not helped at all: something else holds the pictures up, such as a phone that saves its battery. Then a coarse picture is no use.
      if (this.was && usual > this.was * 0.93) { if (++this.vain > 3 || this.ratio <= this.least) { this.vain = this.was = 0; this.idle = this.pause; this.pause *= 4; return this.to(this.from); } } else { this.vain = 0; this.from = this.ratio; }
      this.was = usual; return this.to(this.ratio * (usual > SLOW * 1.8 ? 0.72 : 0.85));
    }
    this.was = this.vain = 0; this.calm = usual < FINE && nearly < usual * 1.6 ? this.calm + spent : 0;
    if (this.trying && this.calm > CALM / 2) this.trying = 0;
    if (this.calm < this.wait || this.ratio >= this.most) return false;
    this.trying = this.ratio; return this.to(this.ratio * 1.12);
  }
}
