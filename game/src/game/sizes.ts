import { key } from './chapter.ts';

/** What is new at each size, told when the player gets there. What an animal of each size could really do is our guess. The first size is taught by the opening hints, and the last one by its own chapter. */
const NEWS: Record<string, (() => string)[]> = {
  olenoides: [
    () => '',
    () => `Your legs are strong enough to dig up worms now. Stop where amber specks rise and hold ${key('E', 'Dig')} until you have one. If a worm is looking out of its burrow, walk up without hurrying and just take it.`,
    () => `You can catch small swimmers now. Walk up to a <i>Marrella</i> without hurrying, then press ${key('Space', 'Swim')} to pounce. It is worth two worms.`,
  ],
  pikaia: [
    () => '',
    () => `Hold ${key('E', 'Dive')} in the green specks to root in the mud and eat twice as fast. Do it in short bursts, before the mud gets too thick. The mud you stir up also shows where you are, and you are big enough for <i>Anomalocaris</i> now.`,
    () => 'You can feed in open water now. Rich golden clouds drift high above the mud and are worth twice as much, but there is nowhere to hide up there.',
  ],
  anomalocaris: [
    () => '',
    () => 'With a hard skin you are too big to be hunted, and strong enough for a freshly moulted trilobite. Look for pale ones on the mud. One counts as two catches.',
    () => 'Your limbs can sweep up several animals at once now. Dash into the thick of a group and grab. But a body this big gets hungry faster.',
  ],
  haikouichthys: [
    () => '',
    () => 'You can keep up with a shoal now. The others whirl up food wherever they go: swim in their midst and you eat twice as fast, and safely.',
    () => 'You are bold enough for scraps now. When a hunter has caught something, red crumbs sink from its claws. They are worth three clouds, and it leaves you alone while it eats. The arrow shows you when there are some.',
  ],
  fuxianhuia: [
    () => '',
    () => `You can dig out worms now. Find a <i>Cricocosmia</i> on the mud and sweep over it with ${key('E', 'Sweep')}. It is worth two mouthfuls of mud.`,
    () => `You are quick enough for small animals now. Hold ${key('Shift', 'Run')} and run right through a group of <i>Kunmingella</i> to scoop them up.`,
  ],
  amplectobelua: [
    () => '',
    () => 'Your claws are strong enough for <i>Vetulicola</i> now, but only by its soft tail. Come at it from behind. It is worth two catches.',
    () => 'You are too big for the shallows, and nothing hunts you out here. Dash into the thick of a swarm and take several at once. But keep high above the mud: <i>Omnidens</i> lies in it.',
  ],
  henningsmoenicaris: [
    () => '',
    () => 'Your eyes stay fixed for a moment after a catch now. Look for two animals close together: a second one taken straight away counts double.',
    () => 'You can crack a <i>Hesslandona</i> now, if you grab it before it shuts its shells. Creep up, hold still, then dart. It counts double.',
  ],
  rehbachiella: [
    () => '',
    () => '',
    () => 'Your new eyes can find light. Rich golden clouds hang high in the bright water and are worth twice as much, but a hunter sees you from every side up there.',
    () => '',
    () => 'You can sieve among the threads of bacteria now. The clouds there are richer, and as long as you hang still no hunter can pick you out.',
  ],
  isotelus: [
    () => '',
    () => 'You can keep up with a grown <i>Isotelus</i> now. Follow its furrow: it turns up worms that you only have to pick up. Close beside it no hunter can pick you out.',
    () => `You are heavy enough to dig straight down now. Stand still right on the amber specks and hold ${key('E', 'Plough')}: you cut the worm off before it can flee. It counts double.`,
    () => `You are fast enough for a <i>Flexicalymene</i> now. Hold ${key('Shift', 'Hurry')} and run right over it before it rolls up. It counts double.`,
  ],
  treptoceras: [
    () => '',
    () => 'You can keep up with a grown <i>Isotelus</i> now. It turns up fat worms as it ploughs, and one from its furrow counts double. Hang behind it and drop.',
    () => `Your arms can hold a young <i>Isotelus</i> now. Come over it from high up and press ${key('F', 'Drop')} before it looks up and rolls into a ball. It counts three times.`,
    () => 'Let <i>Megalograptus</i> do the hunting now. Follow it from above, out of its reach. When it has caught something, drop on its catch. That counts three times, but it wants it back.',
  ],
  megalograptus: [
    () => '',
    () => 'You can tear up a freshly moulted <i>Isotelus</i> now. Look for a pale one beside its empty shell. It cannot roll up, and counts as two catches.',
    () => 'You are big enough to eat your own kind now. A smaller <i>Megalograptus</i> counts as two catches, but it runs as soon as it notices you.',
    () => `You can catch a <i>Treptoceras</i> now. Creep up under it, hold ${key('Space', 'Swim')} to rise if it hangs high, and seize it before it jets away. It counts as two catches.`,
  ],
  aegirocassis: [
    () => '',
    () => 'You are strong enough to whirl up food now. Swim in tight circles inside a thick cloud, and it spins into your net more than twice as fast.',
    () => `You can taste far-off blooms now. They pay double, but fade within a minute. Shut your net with ${key('F', 'Net')}, race along the arrow, and open it when you are there.`,
  ],
  carcinosoma: [
    () => '',
    () => `You can lie in ambush now. Hold ${key('E', 'Dive')} on open mud until only your eyes show. The food in the fresh mud draws others in. A catch from ambush counts double.`,
    () => 'You are fast enough for the open water now. Small swimmers with straight shells hang up there. Come from behind, where they do not look: each one counts double.',
  ],
  agnostus: [
    () => '',
    () => 'Keep close behind a bigger one of your own kind. It ploughs up more fluff than it can eat, so you graze twice as fast in its trail.',
    () => `You are strong enough for open water now. Rise to the golden clouds, worth twice as much. If the long shadow comes, hold ${key('F', 'Shut')} and drop like a stone.`,
    () => 'Look for pink specks in dark water near the mud. They are the richest food of all, but that water has no oxygen in it: go in, graze, and come up to breathe.',
  ],
  eurypterus: [
    () => '',
    () => `Your food hides under the skins that tremble. Swim into one, then chase what bolts out with ${key('Shift', 'Row')}.`,
    () => 'Go up on the white shelf while your strength is good, grab what is stuck in the hollows, and get back into deep water to recover.',
    () => '',
  ],
  proscorpius: [
    () => '',
    () => 'The noon sun dries you fast, but it also makes the seed shrimps gape sooner. Leave a pool before it is gone.',
    () => 'You can sting now. Sting while a stranded shrimp rests, and step back when it trembles. It takes three stings.',
    () => '',
  ],
  acutiramus: [
    () => '',
    () => 'Soft ones are pale. They harden within seconds, so pick one that has only just climbed out of its skin.',
    () => 'Your eyes find what moves. Hold still, and the young ones creep from skin to skin. Then lift the skin they went under.',
    () => '',
  ],
  entelognathus: [
    () => '',
    () => `You are too wide now for the gaps you were born in, but strong enough to dig. Find a mound in the mud, hold ${key('E', 'Sink')} on it, and snap up what bolts.`,
    () => '',
  ],
  dunyu: [
    () => '',
    () => 'The richest ribbons lie out on the open mud now, long and winding. Swim up high first: a dive gives you the speed to glide the whole way.',
    () => '',
  ],
  megamastax: [
    () => '',
    () => 'You can hold bigger fish now. But the largest of your kind smells every catch, and comes to take it. Watch it too: what hangs from its mouth can be stolen, and counts double.',
    () => 'Your body is so large now that it is always hungry. Small fish hardly fill you. Look for <i>Guiyu</i>, about 35 cm long, and do not waste your strength on long chases.',
    () => '',
  ],
  iowagnathus: [
    () => '',
    () => 'You can take on whole swarms now. They dive under the haze when you come close. Follow them down: there they huddle, and you can snap up several at once. Watch your breath.',
    () => 'You are strong enough for <i>Decoracaris</i> and <i>Winneshiekia</i>. Come from below, out of the dark: there they do not see you, and you see them against the light. Your breath lasts longer while you hang still.',
    () => '',
  ],
  pentecopterus: [
    () => '',
    () => `Your front limbs can grasp now. Climb on to a rock, hold ${key('E', 'Crouch')} at its edge, and spring with ${key('F', 'Grab')} when a swarm comes past. A higher ledge gives a longer spring.`,
    () => 'You are strong enough for conodonts. When they are frightened they flee down into the dark. Get below one before you spring, and it does not know where to go.',
    () => '',
  ],
};
/** Seconds that the news stays up, unless the player tries it sooner. */
const TELL = 40;

/** Remembers whether the newest trick has been tried yet. */
export class Lesson {
  private stage = -1; private left = 0; private id: string;
  constructor(id: string) { this.id = id; }
  /** The hint to show now, if any. `quiet` while there is something more urgent to read. */
  update(dt: number, stage: number, quiet: boolean): string { if (stage !== this.stage) { this.stage = stage; this.left = TELL; } if (this.left <= 0 || quiet) return ''; this.left -= dt; return NEWS[this.id]?.[stage]?.() ?? ''; }
  /** Whether there is something here that the player has not tried yet. */
  get open(): boolean { return this.left > 0 && !!NEWS[this.id]?.[this.stage]?.(); }
  /** The player has done it. */
  used(): void { this.left = 0; }
}
