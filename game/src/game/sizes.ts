import { key } from './chapter.ts';

/** What is new at each size in the Burgess Shale, told when the player gets there. What an animal of each size could really do is our guess. The first size is taught by the opening hints, and the last one by its own chapter. */
const NEWS: Record<string, (() => string)[]> = {
  olenoides: [
    () => '',
    () => `Your legs are strong enough to dig up worms now. Stop where amber specks rise and hold ${key('E', 'Dig')} until you have one. If a worm is looking out of its burrow, walk up without hurrying and just take it.`,
    () => `You can catch small swimmers now. Walk up to a <i>Marrella</i> without hurrying, then press ${key('Space', 'Swim')} to pounce. It is worth two worms.`,
  ],
  pikaia: [
    () => '',
    () => `Hold ${key('E', 'Dive')} in the green specks to root in the mud and eat twice as fast. But the mud you stir up shows where you are, and you are big enough for <i>Anomalocaris</i> now.`,
    () => 'You can feed in open water now. Rich golden clouds drift high above the mud and are worth twice as much, but there is nowhere to hide up there.',
  ],
  anomalocaris: [
    () => '',
    () => 'You are too big to be hunted now, and strong enough for a freshly moulted trilobite. Look for pale ones on the mud. One counts as two catches.',
    () => 'Your limbs can sweep up several animals at once now. Dash into the thick of a group and grab. But a body this big gets hungry faster.',
  ],
};
/** Seconds that the news stays up, unless the player tries it sooner. */
const TELL = 40;

/** Remembers whether the newest trick has been tried yet. */
export class Lesson {
  private stage = -1; private left = 0; private id: string;
  constructor(id: string) { this.id = id; }
  /** The hint to show now, if any. `quiet` while there is something more urgent to read. */
  update(dt: number, stage: number, quiet: boolean): string { if (stage !== this.stage) { this.stage = stage; this.left = TELL; } if (this.left <= 0 || quiet) return ''; this.left -= dt; return NEWS[this.id][stage]?.() ?? ''; }
  /** The player has done it. */
  used(): void { this.left = 0; }
}
