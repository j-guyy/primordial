/**
 * What a player has to know to live as each animal, size by size: the goal line on the screen, the advice for someone who is stuck, and
 * the page in the pause menu. It says how the game works, not what fossils show; that is in the database and in "What was real?".
 * {go} is the way to move on, {dash}, {swim}, {dig} and {act} the keys or touch buttons of that animal.
 */
export interface Size {
  /** One short line, always on the screen while it grows. */ goal: string;
  /** What to eat, where and how. */ eat: string;
  /** The same in other words, for someone who still has not eaten. */ again: string;
  /** What is after it at this size. Empty if nothing is. */ danger: string;
}
export interface HowTo { /** How to get away or out of sight. */ hide: string; /** What the second bar means, by its name. */ bars?: Record<string, string>; /** One for each size that still grows. */ sizes: Size[]; /** Once it is full grown. */ grown: string }

const LAST = 'You do not need to grow any more. The line at the top left says what your last chapter asks of you. After it, let time pass whenever you like.';
const HUNGER = 'Your hunger. It falls all the time, moving or not, and every catch fills it. If it runs out, you starve.';
const OXYGEN = 'The oxygen in you. It falls in dark, bad water and in the mud, and fills again in clear water. It is not your food.';

export const HOWTO: Record<string, HowTo> = {
  olenoides: {
    hide: 'Creep in beside a sponge and move slowly, or stop and hold {dig} to sink into the mud. After you shed your shell you are soft: stay hidden until it hardens.', grown: LAST,
    sizes: [
      { goal: 'Walk slowly over the brown scraps', eat: 'You eat the brown specks of food that lie on the mud. Walk slowly over them. You do not need to press anything.', again: 'Follow the arrow to brown specks on the mud, and go right across them at a walk. Do not hurry.', danger: '<i>Sidneyia</i>, which walks on the sea floor.' },
      { goal: 'Dig up worms where amber specks rise', eat: 'Worms live under the mud, where amber specks rise. Stop right on the specks and hold {dig} until you have one.', again: 'Follow the arrow until you stand on the rising amber specks. Let go of everything, then hold {dig} and keep holding.', danger: '<i>Sidneyia</i>. While your new shell is soft, <i>Anomalocaris</i> as well.' },
      { goal: 'Pounce on <i>Marrella</i>, or dig up worms', eat: 'Walk up to a <i>Marrella</i> without hurrying and press {swim} to pounce. It is worth two worms. Worms still count too: hold {dig} where amber specks rise.', again: 'If the swimmers get away, go back to worms: stand still on rising amber specks and hold {dig}.', danger: '<i>Sidneyia</i>. While your new shell is soft, <i>Anomalocaris</i> as well.' },
    ],
  },
  pikaia: {
    hide: 'Swim in among the sponges, or lie still on the mud. If a hunter comes straight at you, turn aside and press {dash} at the last moment.', grown: LAST,
    sizes: [
      { goal: 'Swim slowly through the green specks', eat: 'You eat the green specks that float just above the mud. Swim through them slowly: you cannot feed while you are fast.', again: 'Follow the arrow to a patch of green specks, go down close to the mud with {dig}, and drift through them without {dash}.', danger: '<i>Waptia</i>, which darts in a straight line.' },
      { goal: 'Hold {dig} in the green specks to root', eat: 'Go down into the green specks and hold {dig} to root in the mud: you eat twice as fast. Do it in short bursts, before the mud gets too thick.', again: 'Get right down to the mud inside a patch of green specks and hold {dig} for a few seconds. Let go when the water turns muddy, then do it again.', danger: '<i>Anomalocaris</i>, which comes from above. The mud you stir up shows it where you are.' },
      { goal: 'Feed in the golden clouds high up', eat: 'Golden clouds drift high above the mud and are worth twice as much. Hold {swim} to rise into one and swim through it slowly.', again: 'Look up: hold {swim} until you are inside a golden cloud, and go slowly. The green specks near the mud still feed you too.', danger: '<i>Anomalocaris</i>. There is nowhere to hide up in the open water.' },
    ],
  },
  anomalocaris: {
    hide: 'Small, get in among the sponges, where a big one cannot reach. Turn sharply and press {dash} when it comes.', bars: { Energy: HUNGER }, grown: `You do not need to grow any more, but you still get hungry. ${LAST.replace('You do not need to grow any more. ', '')}`,
    sizes: [
      { goal: 'Dash at soft swimmers and grab them', eat: 'Hunt the soft swimmers in open water, away from the sponges. Dash with {dash}, then press {act} when one is right in front of you. Leave hard shells alone.', again: 'Pick one animal, get level with it and close behind it, then hold {dash} and press {act} as you reach it. If you miss, let it calm down first.', danger: 'A grown <i>Anomalocaris</i>.' },
      { goal: 'Grab swimmers, or pale soft trilobites', eat: 'Soft swimmers still feed you. A pale trilobite on the mud has just shed its shell and counts as two catches. Press {dash} to get close and {act} to grab.', again: 'Look along the mud for a pale trilobite, or for a group of swimmers in the open. Get close with {dash}, then {act}.', danger: 'Hunger. For a moment after each moult you are soft, and a grown <i>Anomalocaris</i> would eat you: get in among the sponges.' },
      { goal: 'Sweep up several swimmers at once', eat: 'Dash into the thick of a group with {dash} and press {act}: you can take several animals in one sweep.', again: 'One small animal hardly fills you. Aim for the middle of a group, hold {dash}, and press {act} inside it.', danger: 'A body this big gets hungry faster. Right after a moult you are soft, so get in among the sponges until you harden.' },
    ],
  },
  haikouichthys: {
    hide: 'Stay in the middle of a shoal, or slip down among stems. If a hunter comes straight at you, dart aside with {dash}.', bars: { Strength: 'How well you stand the water. Fresh river water and stale water wear it down. Follow the blue arrow, and it comes back.' }, grown: LAST,
    sizes: [
      { goal: 'Swim through clouds of golden specks', eat: 'You eat the golden specks in the haze near the river. Keep swimming through a cloud: you feed only while you move.', again: 'Follow the arrow into a golden cloud and swim to and fro inside it. Standing still does not feed you.', danger: '<i>Isoxys</i>. <i>Omnidens</i> lies hidden in the mud.' },
      { goal: 'Feed in the middle of a shoal', eat: 'Swim with a shoal: the others whirl up food, and in their midst you eat twice as fast. The golden clouds still feed you too.', again: 'Follow the arrow to food. If you see many small fish together, get in among them and go where they go.', danger: '<i>Isoxys</i>. <i>Omnidens</i> lies hidden in the mud.' },
      { goal: 'Snatch red scraps from a hunter’s meal', eat: 'When a hunter has caught something, red scraps sink from its claws. They are worth three clouds, and it leaves you alone while it eats. Golden clouds still count.', again: 'No hunter eating nearby? Then swim through golden clouds, or feed with a shoal, until you see red scraps.', danger: '<i>Isoxys</i> and a big <i>Amplectobelua</i>. <i>Omnidens</i> lies hidden in the mud.' },
    ],
  },
  fuxianhuia: {
    hide: 'Stop and hold {dig} to dig into the mud, or run aside with {dash} when it comes.', bars: { Mouth: 'How full your mouth is. It empties when you swallow, and that is when it becomes food.', Strength: 'How well you stand the water. Fresh river water and stale water wear it down. Follow the blue arrow, and it comes back.' }, grown: LAST,
    sizes: [
      { goal: 'Hold {dig} while you walk to sweep up mud', eat: 'There is food in the mud. Hold {dig} and walk over fresh mud until your mouth is full, then let go to swallow.', again: 'Walk and hold {dig} at the same time, over mud you have not touched. Then let go of {dig}: only swallowing counts as food.', danger: '<i>Isoxys</i> and a big <i>Amplectobelua</i>. A big cloud of mud shows them where you are.' },
      { goal: 'Sweep over worms with {dig}, or sweep mud', eat: 'Find a worm, <i>Cricocosmia</i>, on the mud and sweep over it with {dig}. It is worth two mouthfuls. Plain mud still feeds you.', again: 'If you see no worm, hold {dig} and walk over fresh mud, then let go to swallow.', danger: 'A big <i>Amplectobelua</i>. <i>Omnidens</i> lies hidden in the mud.' },
      { goal: 'Run through groups of <i>Kunmingella</i>', eat: 'Hold {dash} and run right through a group of small <i>Kunmingella</i> to scoop them up. Worms and mud still feed you.', again: 'Run straight at the middle of a group with {dash}. If there is none, hold {dig} and sweep fresh mud, then let go to swallow.', danger: 'A big <i>Amplectobelua</i>. <i>Omnidens</i> lies hidden in the mud.' },
    ],
  },
  amplectobelua: {
    hide: 'Dash aside with {dash} when something bigger comes. If <i>Omnidens</i> seizes you, hold {dash} to tear loose.', bars: { Energy: HUNGER }, grown: `You do not need to grow any more, but you still get hungry. ${LAST.replace('You do not need to grow any more. ', '')}`,
    sizes: [
      { goal: 'Dash at soft swimmers and pinch them', eat: 'Hunt swarms of soft swimmers. Dash with {dash}, then press {act} when one is right before your claws. Your claws slip off hard shells.', again: 'Follow the arrow to a swarm. Get close behind one animal, hold {dash}, and press {act} as you reach it.', danger: 'A bigger <i>Amplectobelua</i>. <i>Omnidens</i> lies hidden in the mud.' },
      { goal: 'Take <i>Vetulicola</i> by the tail from behind', eat: 'Come at a <i>Vetulicola</i> from behind and pinch its soft tail with {act}. It is worth two catches. Soft swimmers still count.', again: 'The front of <i>Vetulicola</i> is a stiff box. Get right behind it first, then {dash} and {act}. Or go for a swarm of soft swimmers.', danger: 'A bigger <i>Amplectobelua</i>. <i>Omnidens</i> lies hidden in the mud.' },
      { goal: 'Dash into swarms and take several at once', eat: 'Dash into the thick of a swarm with {dash} and press {act}. One small animal is only part of a meal for you now.', again: 'Follow the arrow to a swarm in the deeper water, aim for its middle, hold {dash}, and press {act} inside it.', danger: 'Only <i>Omnidens</i>, which lies in the mud. Stay high above the floor.' },
    ],
  },
  henningsmoenicaris: {
    hide: 'Lie still in the fluff on the mud, or dart sideways with {dash} at the last moment: hunters here dart straight and cannot turn.', bars: { Oxygen: OXYGEN }, grown: LAST,
    sizes: [
      { goal: 'Hold still, then grab when the ring is green', eat: 'A pale ring marks what you can eat. Swim closer, then let go of every key while your eyes measure the distance. Orange means too far: swim slowly on. Green means press {act}.', again: 'Rise a little, away from the dark mud, and hold quite still for a moment. No ring? Swim on a bit and hold still again. {act} only works when the ring is green.', danger: '<i>Cambropachycope</i>, and larger ones of your own kind.' },
      { goal: 'Hold still, then grab two in a row', eat: 'Hold still, creep closer and press {act} on green, as before. A second animal taken straight after the first counts double.', again: 'Hold still until a ring appears, swim slowly towards it, and press {act} when it turns green. Pairs only pay extra: single ones count too.', danger: '<i>Cambropachycope</i>, a larger one of your own kind, and a long shadow.' },
      { goal: 'Creep up on <i>Hesslandona</i> before it shuts', eat: 'You can crack a <i>Hesslandona</i> now, and it counts double. Creep up, hold still, then press {act} before it shuts its shells.', again: 'Any small animal with a green ring still feeds you. Hold still, creep closer, and press {act}.', danger: 'Larger ones of your own kind, and a long shadow.' },
    ],
  },
  rehbachiella: {
    hide: 'Hang still among the threads of bacteria, lie in the fluff, or dart sideways with {dash} at the last moment.', bars: { Oxygen: OXYGEN }, grown: LAST,
    sizes: [
      { goal: 'Row through the clouds of green specks', eat: 'You eat the green specks that hang in the water above the mud. Keep rowing through them: you feed only while you move.', again: 'Follow the arrow into a green cloud, then row to and fro inside it. Holding still does not feed you yet.', danger: '<i>Cambropachycope</i>.' },
      { goal: 'Row through the clouds of green specks', eat: 'Row through the clouds of green specks above the mud, and stay inside them as long as you can.', again: 'Follow the arrow. The cloud thins out as you eat, so turn back into its thickest part, or go on to the next.', danger: '<i>Cambropachycope</i>.' },
      { goal: 'Rise to the golden clouds in bright water', eat: 'Golden clouds hang high in the bright water and are worth twice as much. Hold {swim} to rise, and row through them.', again: 'Hold {swim} and go up towards the light. If a hunter is there, the green clouds lower down still feed you.', danger: '<i>Cambropachycope</i> and <i>Henningsmoenicaris</i>. High up, they see you from every side.' },
      { goal: 'Hold still in the yellowish clouds low down', eat: 'You sieve your food now. Go down to the yellowish clouds near the bottom, then hold still and let your legs do the work.', again: 'Follow the arrow down into a yellowish cloud and let go of every key. You no longer have to row to eat.', danger: '<i>Cambropachycope</i>, <i>Henningsmoenicaris</i> and a long shadow.' },
      { goal: 'Hold still among the threads of bacteria', eat: 'The clouds among the threads of bacteria are richer. Hang still in one: you eat, and no hunter can pick you out.', again: 'Follow the arrow to a cloud among the threads near the bottom, and let go of every key.', danger: '<i>Henningsmoenicaris</i> and a long shadow.' },
    ],
  },
  agnostus: {
    hide: 'Hold {act} to shut yourself: nothing here can open you. But you sink, and down in the mud there is no oxygen.', bars: { Oxygen: `${OXYGEN} With your head down in the fluff it falls as well.` }, grown: LAST,
    sizes: [
      { goal: 'Paddle slowly through golden specks in the fluff', eat: 'You eat the golden specks in the fluff on the mud. Paddle slowly through them. Hold {dig} to rake deeper and eat twice as fast, and let go to breathe.', again: 'Follow the arrow, stay close to the bottom, and move slowly through the golden specks. Hold {dig} there for a short while.', danger: '<i>Cambropachycope</i> and <i>Henningsmoenicaris</i>.' },
      { goal: 'Graze in the trail of a bigger one', eat: 'Keep close behind a bigger one of your own kind. It ploughs up more fluff than it can eat, so you graze twice as fast. Golden specks still feed you.', again: 'No big one nearby? Follow the arrow to golden specks near the mud and paddle slowly through them, holding {dig} in short bursts.', danger: '<i>Henningsmoenicaris</i> and a long shadow.' },
      { goal: 'Rise to the golden clouds up high', eat: 'Golden clouds in open water are worth twice as much. Hold {swim} to rise into them. If the long shadow comes, hold {act} and drop.', again: 'Hold {swim} and keep rising until you are in a golden cloud. The specks in the fluff on the mud still feed you.', danger: 'The long shadow in open water.' },
      { goal: 'Graze in dark patches, then rise to breathe', eat: 'The richest food grows in dark patches near the mud, but there is no oxygen in them. Go in, graze, and come up to breathe.', again: 'Go into a dark patch with a full oxygen bar, paddle slowly, and rise with {swim} before the bar is empty.', danger: 'You are too big for almost everything here. Running out of oxygen is your danger.' },
    ],
  },
  aegirocassis: {
    hide: 'Hide in the thick of a cloud of food, where nothing can see you.', bars: { 'Stored food': 'What your body lives on. It falls all the time, even while you hang still, and an open net in a cloud fills it. It is not the bar for growing.' }, grown: LAST,
    sizes: [
      { goal: 'Swim along a cloud with your net open', eat: 'You eat the drifting clouds. Swim along the middle of one with your net open. If the net clogs, press {act} to shut and shake it, then {act} again.', again: 'Follow the arrow into a cloud and look at your net: if it is shut, press {act}. Then keep swimming, because food only flows in as you move.', danger: '<i>Falciscaris</i>, which keeps near the mud.' },
      { goal: 'Circle tightly inside a thick cloud', eat: 'Swim in tight circles inside a thick cloud: the food spins into your open net more than twice as fast.', again: 'Follow the arrow into a cloud with your net open ({act}), then keep turning to one side.', danger: 'A large sea scorpion in open water. Cross between clouds with the net shut.' },
      { goal: 'Race to far-off blooms, net shut on the way', eat: 'Blooms pay double but fade within a minute. Shut your net with {act}, race along the arrow, and open it when you are there. Other clouds still feed you.', again: 'Shut the net with {act} to swim faster, follow the arrow, and open the net inside the cloud. Then circle in it.', danger: 'Nothing hunts you now. Hunger is your danger.' },
    ],
  },
  ampyx: {
    hide: 'Hunters feel your steps. Press {swim} to stop dead, and do not move until the beat fades. When a dark lane appears, leave it sideways.', bars: { Oxygen: 'The oxygen in you. It falls only in black mud, and fills again as soon as you are out. It is not your food.' }, grown: LAST,
    sizes: [
      { goal: 'Walk onto the orange specks and stay there', eat: 'You have no eyes, but you smell food: the orange arc points to it. Walk onto the orange specks and stay. They shrink because you eat them. When they are gone, go to the next.', again: 'Turn until the orange arc is straight ahead, then walk until you stand on orange specks. Do not hurry over them. Standing anywhere else does not feed you.', danger: 'A young sea scorpion, shown by a red arc.' },
      { goal: 'Eat orange specks, or bright scraps in a line', eat: 'Follow the orange arc to food, or the blue arc to a line of your own kind. In the line, the feet ahead kick up bright scraps: lean left or right to pick them up.', again: 'Walk onto orange specks and wait there. If you are in a line, lean out to the bright scraps on either side as it walks.', danger: 'A young sea scorpion, shown by a red arc, and a giant that rakes the mud along a dark lane.' },
      { goal: 'Gather a line and lead it to orange specks', eat: 'Pass close to lone ones of your kind, and they fall in behind you. Then lead them along the orange arc: with a line you eat faster.', again: 'You can also eat alone: follow the orange arc, stand on the orange specks, and stay until they are gone.', danger: 'A young sea scorpion, shown by a red arc, and a giant that rakes the mud along a dark lane.' },
    ],
  },
  carcinosoma: {
    hide: 'Hold {dig} on the mud to stir it up and hide in it, and turn aside when a hunter shoots forward. If it wants your catch, let go of it with {dash}.', bars: { Energy: HUNGER }, grown: LAST,
    sizes: [
      { goal: 'Strike from steeply above, when the ring is gold', eat: 'Hunt small animals on the mud. Hold {swim} to get steeply above one. When the ring turns gold it cannot see you: hold {act}, then let go to strike.', again: 'A red ring means it sees you. Rise with {swim} until you look almost straight down on it. Then hold {act} and let go.', danger: 'An older sea scorpion.' },
      { goal: 'Dig in with {dig} and strike what comes', eat: 'Hold {dig} on open mud until only your eyes show, then keep still. When something comes close, hold {act} and let go. A catch from ambush counts double.', again: 'If nothing comes, swim off and dig in somewhere else, or hunt from steeply above as before.', danger: 'An older sea scorpion, and <i>Falciscaris</i>, which rakes along the floor.' },
      { goal: 'Strike straight-shelled swimmers from behind', eat: 'Small swimmers with straight shells hang in open water. Come from behind until the ring turns gold, then hold {act} and let go. Each counts double.', again: 'Rise with {swim}, get behind a swimmer, and come closer slowly. On the mud, an ambush with {dig} still works.', danger: 'A large sea scorpion in open water, and <i>Falciscaris</i>, which rakes along the floor.' },
    ],
  },
  isotelus: {
    hide: 'Creep in close beside something solid, or hold {dig} to dig into the mud. When something hangs above you, hold {swim} to roll up. Dig in for storms too.', grown: LAST,
    sizes: [
      { goal: 'Hold {dig} and follow a burrow to its worm', eat: 'A raised line in the mud is a worm’s burrow. Go to the amber specks on it, hold {dig}, and follow the line to its end.', again: 'Stand on the amber specks, hold {dig} and do not let go. Steer along the raised line: at its end the worm has to come out.', danger: '<i>Megalograptus</i>, which walks up to you, and <i>Treptoceras</i>, which drops from above.' },
      { goal: 'Follow a grown one, or plough up worms', eat: 'Keep close to the furrow of a grown <i>Isotelus</i>: it turns up worms that you only have to pick up. You can still follow burrows with {dig}.', again: 'If there is no grown one near, go to amber specks on a raised line, hold {dig} and follow the line.', danger: '<i>Megalograptus</i> and <i>Treptoceras</i>. Close beside a grown one they cannot pick you out.' },
      { goal: 'Stand on amber specks and dig straight down', eat: 'Stand still right on the amber specks and hold {dig}: you cut the worm off before it can flee, and it counts double.', again: 'Let go of the movement keys first, then hold {dig} on the specks. If the worm flees, follow its line.', danger: '<i>Megalograptus</i> and <i>Treptoceras</i>.' },
      { goal: 'Run over a <i>Flexicalymene</i>, or dig for worms', eat: 'Hold {dash} and run right over a <i>Flexicalymene</i> before it rolls up. It counts double. Worms still feed you.', again: 'Once it has rolled up, leave it and look for another, or stand on amber specks and hold {dig}.', danger: '<i>Megalograptus</i> and <i>Treptoceras</i>, until you are full grown.' },
    ],
  },
  treptoceras: {
    hide: 'Press {dash} to jet away, or rise far above. From the giant overhead, hide beside a sea lily or a rock. In a storm, rise with {swim}.', grown: LAST,
    sizes: [
      { goal: 'Hang over a worm and drop when the ring is amber', eat: 'Drift over a worm on the mud. When the ring on the mud turns amber, press {act} to fall on it.', again: 'The ring shows where your arms will land. Let go of the keys above the worm, wait for amber, then press {act}.', danger: '<i>Megalograptus</i> from below, and a giant nautiloid from above.' },
      { goal: 'Drop on worms behind a ploughing <i>Isotelus</i>', eat: 'A grown <i>Isotelus</i> turns up fat worms as it ploughs, and one from its furrow counts double. Hang behind it and press {act} on amber.', again: 'Any worm will do: follow the arrow, stop right above it, and press {act} when the ring turns amber.', danger: '<i>Megalograptus</i> from below, and a giant nautiloid from above.' },
      { goal: 'Drop on a young <i>Isotelus</i> from high up', eat: 'Come over a young <i>Isotelus</i> from high up and press {act} before it looks up and rolls into a ball. It counts three times.', again: 'If it has rolled up, rise with {swim} and wait until it opens. Worms still feed you.', danger: '<i>Megalograptus</i> from below, and a giant nautiloid from above.' },
      { goal: 'Steal the catch of <i>Megalograptus</i>', eat: 'Follow a <i>Megalograptus</i> from above, out of its reach. When it has caught something, press {act} to drop on the catch, then {dash} away. It counts three times.', again: 'While it is still hunting, live on worms and young <i>Isotelus</i>: hang above, wait for amber, press {act}.', danger: '<i>Megalograptus</i> from below, and a giant nautiloid from above.' },
    ],
  },
  megalograptus: {
    hide: 'Creep in close beside something solid and move slowly, or swim off with {swim}. After you shed your skin you are soft and cannot seize: stay hidden until it hardens.', bars: { Energy: HUNGER }, grown: `You do not need to grow any more, but you still get hungry. ${LAST.replace('You do not need to grow any more. ', '')}`,
    sizes: [
      { goal: 'Seize small trilobites when the ring is amber', eat: 'Walk up to a small trilobite. When an amber ring appears round it, press {act}. Be quick, before it rolls up.', again: 'Face it squarely and get closer until you see an amber ring, then press {act}. Hungry with nothing near? Hold {dig} on a raised line in the mud to rake out a worm.', danger: 'A bigger <i>Megalograptus</i>.' },
      { goal: 'Look for pale trilobites beside empty shells', eat: 'A pale <i>Isotelus</i> beside its empty shell has just shed it. It cannot roll up, and counts as two catches. Small trilobites still feed you.', again: 'Follow the arrow, face your prey, and press {act} on the amber ring. Worms from a raised line, raked with {dig}, hold off hunger.', danger: 'A bigger <i>Megalograptus</i>.' },
      { goal: 'Seize trilobites, or smaller ones of your kind', eat: 'A smaller <i>Megalograptus</i> counts as two catches, but it runs as soon as it notices you. Get close, then press {act} on the amber ring.', again: 'Small mouthfuls only hold off hunger. Look for trilobites and pale <i>Isotelus</i>, and press {act} when the ring is amber.', danger: 'Bigger ones, but only while your new skin is soft.' },
      { goal: 'Creep up under a <i>Treptoceras</i> and seize it', eat: 'Creep up under a <i>Treptoceras</i>, rise with {swim} if it hangs high, and press {act} before it jets away. It counts as two catches.', again: 'Come closer slowly, because it jets off when it notices you. Pale <i>Isotelus</i> and smaller ones of your kind still count too.', danger: 'Bigger ones, but only while your new skin is soft.' },
    ],
  },
  iowagnathus: {
    hide: 'Sink under the shimmering haze with {dig}: nothing can see you there, but there is no oxygen either. While you are small, a gap between the rocks hides you too. Turn aside when a hunter rears up.', bars: { Breath: 'How long you can stay under the haze. It falls down there, more slowly while you hang still, and comes back well above the haze. It is not your food.' }, grown: LAST,
    sizes: [
      { goal: 'Snap up what drifts in over the edge', eat: 'Orange specks of food drift in with the tide. Swim to meet them and press {act} when one is right in front of your mouth. When the tide turns, small swimmers rest just under the haze.', again: 'Follow the arrow, let the food drift towards you, and press {act} at the last moment. No specks? Dive under the haze with {dig}, snap, and come up again.', danger: '<i>Archeognathus</i>, a bigger conodont, and the sea scorpion <i>Pentecopterus</i>.' },
      { goal: 'Follow swarms down under the haze', eat: 'Swarms dive under the haze when you come close, and huddle there. Follow them down with {dig}, get in among them, and press {act}: you can take several at once.', again: 'Get right in among a swarm under the haze before you press {act}. Go up with {swim} before your breath is gone, then dive again.', danger: '<i>Pentecopterus</i>, and staying too long under the haze.' },
      { goal: 'Strike big swimmers from below, twice', eat: 'Come up under a <i>Decoracaris</i> or <i>Winneshiekia</i> from the dark, where it cannot see you, and press {act}. It goes down in a spin: follow at once and strike again.', again: 'They watch what is beside and above them. Wait below one, rise straight up with {swim}, press {act}, then follow it down and strike once more.', danger: '<i>Pentecopterus</i>, and staying too long under the haze.' },
      { goal: 'Lure the giant under the haze', eat: 'You need no more food. Let the giant <i>Pentecopterus</i> come close, then lead it down under the haze with {dig}. There glide quietly until its breath runs out, and cut off its way up.', again: 'Follow the arrow to the giant and stay close enough that it follows you. Under the haze it only hears you, so glide without beating your tail.', danger: 'The giant <i>Pentecopterus</i>. When it rears up, turn aside.' },
    ],
  },
  pentecopterus: {
    hide: 'Press yourself against a rock and hold {dig}. If a hunter rears up, get out of its way. After you shed your skin you are soft: stay hidden until it hardens.', bars: { Breath: 'How long you can stay under the haze, where there is no oxygen. It comes back above it. It is not your food.', Threads: 'How clean your limbs are. Raking clogs them with threads. Let go for a moment, and they come clean.', Grip: 'How well you hold your catch. Push the other way when it pulls, or it slips.' }, grown: LAST,
    sizes: [
      { goal: 'Rake green tufts, then grab what comes out', eat: 'Small swimmers hide in the green threads on the rocks. Walk up to a tuft and hold {act} to rake it. When they come out, let go and press {act} to grab one.', again: 'Follow the arrow to a green tuft, face it, and keep {act} held until something swims out. Then let go, and press {act} when it is in front of you.', danger: 'Grown ones of your own kind.' },
      { goal: 'Crouch on a ledge and spring at swarms', eat: 'Climb on to a rock and hold {dig} at its edge. When a swarm comes past, press {act} to spring at it. A higher ledge gives a longer spring.', again: 'Follow the arrow, find a ledge above or beside the swarm, hold {dig}, and wait until they are close before you press {act}.', danger: 'Grown ones of your own kind.' },
      { goal: 'Spring at conodonts from below', eat: 'You can take conodonts now. Frightened ones flee down into the dark, so get below one, hold {dig}, and spring with {act}.', again: 'Look for a ledge lower down than the conodont. Hold {dig} there, wait until it is close, and press {act}.', danger: 'Staying too long under the haze, where there is no oxygen.' },
      { goal: 'Catch the lord of the dark, and hold on', eat: 'You need no more food. Lie in wait on a ledge with {dig} and spring with {act} at the largest <i>Iowagnathus</i>. Then push against the way it pulls until it tires, and carry it up to the rock.', again: 'If it gets free, it comes back up for air, more tired each time. Wait for it on a ledge, hold {dig}, and press {act} when it comes past.', danger: 'Running out of breath while it drags you down. Pull up with {swim}, or let go with {dig}.' },
    ],
  },
  entelognathus: {
    hide: 'Get in among the corals, deeper than a hunter’s snout can reach. In the open, swim aside at the last moment: it cannot turn at speed.', bars: { Strength: 'What you have left in a fight for your corals. Each hit takes some of it, and eating or winning gives it back.' }, grown: LAST,
    sizes: [
      { goal: 'Pick tiny orange animals off the corals', eat: 'Swim in between the corals and touch the tiny orange animals on them. When a coral is bare, cross the open mud to the next.', again: 'Follow the arrow in among the corals and bring your head right up to the orange animals. You eat by touching them.', danger: '<i>Guiyu</i>, which waits in the open. It cannot get in between the corals.' },
      { goal: 'Dig at breathing mounds and snap what bolts', eat: 'Find a mound in the mud that breathes out little clouds. Hold {dig} on it, then chase what bolts and touch it with your head.', again: 'Follow the arrow to a mound, get right down on it and hold {dig}. Some roll up: bite those again to crack them.', danger: '<i>Megamastax</i>. Look for tall corals with wide gaps to hide in.' },
      { goal: 'Take corals with wide gaps, and defend them', eat: 'Find tall corals with wide gaps and stay in them until they are yours. Then drive off the rivals that come: let one lunge, swim aside, and ram it while it is slow.', again: 'Follow the arrow to your corals and stay near them: the next rival comes by itself. Eat something in between to get over your bruises.', danger: 'Rivals of your own kind, and <i>Megamastax</i> in the open.' },
    ],
  },
  dunyu: {
    hide: 'Stop and hold {dig} to lie flat in the mud until the hunter gives up. Your shield takes a bite from ahead, but not two in a row.', bars: { Noise: 'How loud you are. Every beat of your tail fills it, and holding still lets it fall. Hunters feel it, so low is good.' }, grown: LAST,
    sizes: [
      { goal: 'Gather speed, then glide over the golden ribbon', eat: 'You eat the golden ribbons on the mud, but the beat of your tail blows them away. Hold {go} to gather speed, go low with {dig}, then let go of {go} and glide over the food.', again: 'Start further off. Speed up, get low, and let go of {go} before you reach the ribbon. Steer to the sides while you glide.', danger: '<i>Guiyu</i>. It feels every beat of your tail.' },
      { goal: 'Dive from high up and glide along long ribbons', eat: 'The richest ribbons lie out on the open mud. Swim up high first with {swim}: a dive with {dig} gives you the speed to glide the whole way.', again: 'Rise, line yourself up with the ribbon, dive towards its near end, and stop beating your tail before you reach it.', danger: '<i>Megamastax</i>. It feels every beat of your tail.' },
      { goal: 'Cross the channel without beating your tail', eat: 'You need no more food. Cross the channel three times to where your kind rests: build up speed, dive in, and coast up the other side.', again: 'Follow the arrow. Too slow to coast out of the channel? Wait until the hunter has turned away, then give a few quick beats.', danger: '<i>Megamastax</i>, which swims in the channel and feels every beat of a tail.' },
    ],
  },
  megamastax: {
    hide: 'Small, get deep in between the wide corals. With a catch in your mouth, swallow it first or let it go with {dig}.', bars: { Teeth: 'Your fangs. Bone, shells and corals break them, and they grow back by themselves.', Grip: 'How well you hold your catch. Pulling while it pulls costs grip, so let go of {act} then.', Energy: HUNGER, Strength: 'Who is winning the locked jaws. Push while the rival rests, and let go of {act} when it jerks.' }, grown: LAST,
    sizes: [
      { goal: 'Creep up on small fish and rush at them', eat: 'Hold {dash} to creep up on small fish, then press {act} to rush. Hold {act} to swallow, but let go of {act} the moment your catch pulls.', again: 'They flee from anything fast. Hold {dash}, come from below or behind, and press {act} only when one is close in front of you.', danger: 'A grown one of your own kind.' },
      { goal: 'Catch bigger fish, or steal from the giant', eat: 'You can hold bigger fish now. Creep with {dash}, rush with {act}, and swallow while they rest. What hangs from the biggest one’s mouth can be stolen, and counts double.', again: 'Come at fish from behind, where their armour ends. Creep with {dash} until one is close, then {act}.', danger: 'The largest of your kind, which smells every catch and comes to take it.' },
      { goal: 'Hunt <i>Guiyu</i>: small fish hardly fill you', eat: 'Your large body is always hungry. Hunt <i>Guiyu</i>, about 35 cm long: creep up with {dash} and rush with {act}. Avoid long chases.', again: 'Running low? Take whatever is close, even something small. Then follow the arrow to bigger fish.', danger: 'Nothing hunts you now. Hunger is your danger.' },
      { goal: 'Beat three rivals over the channel', eat: 'You need no more food. Rush at each rival with {act}, best from the side. With jaws locked, hold {act} to push, and let go the moment it jerks.', again: 'Follow the arrow to the channel, where rivals come. Hold {act} while the rival rests, and give way while it pulls.', danger: 'Rivals of your own kind.' },
    ],
  },
  austroptyctodus: {
    hide: 'Slip in among the stems of a thicket, or drop into the poison, where hunters will not follow. Mind your breath there.', bars: { Breath: 'The breath you hold in the poison. It runs out in there and comes back in clean water above. It is not your food.' }, grown: LAST,
    sizes: [
      { goal: 'Glide up to tiny snails on the stems', eat: 'Tiny snails sit on the stems of the thickets. Swim close, let go of {go}, and glide up to one until you touch it. If you rush, it clamps down.', again: 'Follow the arrow to a stem and slow down early. A snail that has clamped down comes out again if you wait. Golden clouds of seed shrimps feed you as well.', danger: '<i>Mcnamaraspis</i> in open water, and the violet poison. Stay among the stems.' },
      { goal: 'Swim through the golden clouds', eat: 'The golden clouds are seed shrimps. Swim through them with your mouth ahead. They bunch up tight just above the poison while it climbs.', again: 'Follow the arrow to a golden cloud, and use {swim} and {dig} to get level with it. You eat by touching them.', danger: 'The violet poison, and <i>Mcnamaraspis</i> in open water.' },
      { goal: 'Crack the shells that the poison leaves', eat: 'When the poison drains, follow its edge down. Press {act} to take a dazed shell, then {act} again to crack it. Let your jaws close between bites.', again: 'Follow the arrow to a dazed shell; one that is awake holds on too tight. Carry it into a thicket, where small fish cannot steal from you as easily, and bite slowly with {act}.', danger: '<i>Mcnamaraspis</i>, which hears shells crack, and <i>Onychodus</i> in the dark holes.' },
      { goal: 'Swim beside a male, and turn with him', eat: 'You need no food for this. Follow the arrow along the wall to a male. Stay at his side, and turn when he turns. He shivers just before he does.', again: 'Get right up to him and swim the same way as he does. If you lose him, follow the arrow and start again.', danger: 'Only the poison. Mind your breath.' },
      { goal: 'Crack thick shells: you eat for four', eat: 'Your jaws now crack even the thickest shells. When the poison drains, take a dazed shell with {act}, carry it into an open thicket, and crack it with {act}.', again: 'Follow the arrow down after the draining poison, to a dazed shell. Seed shrimps are only crumbs to you now.', danger: '<i>Kimberleyichthys</i>. You are slower with your young inside, and your breath is shorter.' },
      { goal: 'Find an open thicket, then push', eat: 'You need no more food. Follow the arrow to a thicket high on the wall, where the stems stand wide apart. Hold {act} to push while the hunter looks away.', again: 'Look for a thicket above the reach of the poison, with no other mother in it. Let go of {act} when the hunter turns its head, and when you need to catch your breath.', danger: '<i>Kimberleyichthys</i>, which circles the thicket. Keep still while it looks your way.' },
    ],
  },
  onychodus: {
    hide: 'Slip into a hole: let go of {go} right beside it. Nothing reaches you in there, except the poison.', bars: { Breath: 'Your breath. Gulping a big fish and the poison both use it up. It comes back when you let go of {act}, and in clean water.' }, grown: LAST,
    sizes: [
      { goal: 'Strike at small fish from a crack', eat: 'Sit still in a crack. Hold {act} to open your jaws when small fish come close, and let go when one is right in front of you.', again: 'Follow the arrow to a fresh crack and let go of {go} beside it. Open your jaws late: fish flee from jaws that stand open for long.', danger: '<i>Mcnamaraspis</i>, when you are out of your crack.' },
      { goal: 'Strike at fish from the dark holes', eat: 'Find an empty dark hole high on the wall and let go of {go} beside it. Hold {act} until your jaws are wide open, and let go when somebody is right in front of you.', again: 'After each strike, fish keep away from that hole for a while. Follow the arrow to a fresh one instead of waiting.', danger: '<i>Eastmanosteus</i> in open water. Grown ones of your own kind sit in some of the holes.' },
      { goal: 'Feed up, then win the best hole', eat: 'Strike from holes as before. Then drive the other <i>Onychodus</i> out of the best hole: open your jaws wide with {act} and strike while its mouth is shut. Three blows will do.', again: 'If it bites you, back off and wait until its jaws snap shut. Strike right after that.', danger: '<i>Eastmanosteus</i>, and the jaws of your rival.' },
      { goal: 'Seize armoured fish, and gulp them down', eat: 'Strike at armoured fish from your hole. Then hold {act} to gulp while the fish is limp, and let go to breathe when it kicks.', again: 'Strike when an armoured fish is right in front of you. With it in your mouth, gulp in short spells and never while it kicks.', danger: 'Choking, if you hold {act} for too long.' },
      { goal: 'Swallow a fish half as long as you', eat: 'One great fish swims along the wall. Strike at it from a hole, then gulp and breathe in turn until it is down. {dash} spits it out.', again: 'Follow the arrow to a fresh hole and wait for the great fish. Open your jaws only when it is close.', danger: 'Choking. Its struggle can be smelled as well, and brings <i>Kimberleyichthys</i>.' },
    ],
  },
  carimersa: {
    hide: 'Your own strokes make the light that gives you away. Let go of {go} and glide in the dark, or slip into a narrow gap between two corals.', bars: { Shell: 'How much of the shell you hold is still whole. Every press of {act} cracks it more, and when it is empty you eat.' }, grown: LAST,
    sizes: [
      { goal: 'Glide in the dark through golden clouds', eat: 'Take one good stroke towards a golden cloud, then let go of {go} and glide through it. Your strokes push the food away.', again: 'Start from further off: stroke once, let go of {go}, and look around to steer while you glide. Use {swim} and {dig} to get level with the cloud.', danger: '<i>Haliestes</i>, a sea spider that comes for the light of your strokes.' },
      { goal: 'Feel for seed shrimps in the dark', eat: 'Glide up to a seed shrimp without a light. Press {act} to feel ahead, and when something sparks, press {act} again at once to strike.', again: 'They go dark when they see your light. Wait until they have calmed down, stroke from further off, glide in, and press {act} twice.', danger: '<i>Haliestes</i>, a sea spider that comes for the light of your strokes.' },
      { goal: 'Catch shells and crack them in a gap', eat: 'Feel over the mud with {act} and strike at what sparks. Carry the shell into a gap between two corals, then press {act} until it opens.', again: 'Follow the arrow, glide in dark and low with {dig}, and press {act} twice. Snails take longer to crack, but feed you twice as much.', danger: 'A long, dark shell that hears you crack. It can only shoot straight ahead, so get out of its line.' },
    ],
  },
  palaeocharinus: {
    hide: 'Climb a stem: a little way up, the centipede cannot reach you. If something huge comes to the foot of your plant, hold still. When warm water rises, climb as well.', bars: { Heat: 'How long you can still bear the warm water. Get out of it, up a stem. It is not your food.' }, grown: LAST,
    sizes: [
      { goal: 'Walk up to mites and pounce on them', eat: 'Mites crowd together on the ground. Walk up to them without {dash}, and press {swim} to pounce when the ring turns gold.', again: 'Follow the arrow along the ground, go slowly, and wait for the gold ring before you press {swim}.', danger: 'The centipede, which feels your steps on the ground, and warm water that rises from the spring.' },
      { goal: 'Drop on springtails from up a stem', eat: 'Walk up against a stem to climb it. From a little way up, look down at a springtail, and press {swim} to drop on it when the ring turns gold.', again: 'On the ground they feel you and leap away. Follow the arrow to a stem above them, climb, wait for the gold ring, and press {swim}.', danger: 'The centipede, which feels your steps on the ground, and warm water that rises from the spring.' },
      { goal: 'Leap at harvestmen from the next stem', eat: 'Harvestmen hang on the stems, on long thin legs. Climb the stem beside one, up to its height, look at it, and press {swim} when the ring turns gold.', again: 'It feels you on its own stem, so take the one that the arrow shows. Climb slowly, and do not leap before the ring is gold.', danger: 'A huge hunter that listens at the foot of your plant. Hold still until it goes.' },
    ],
  },
  falcatus: {
    hide: 'Slip under drifting weed or in between the sponges, and hold still. If a hunter rushes at you, dash aside with {dash}.', bars: { Breath: 'The breath you hold in the milky water. Swim up, out of the top of it, and it comes back. It is not your food.' }, grown: LAST,
    sizes: [
      { goal: 'Snap shrimps from under drifting weed', eat: 'Shrimps cling to the underside of the drifting weed. Swim up close beneath one and press {act}. Go gently, or the weed shakes and they all let go.', again: 'Follow the arrow to a raft of weed, rise to its underside with {swim}, and press {act} when a shrimp is right before your mouth. If it shakes, wait a moment.', danger: '<i>Stethacanthus</i> in open water, and <i>Thrinacodus</i> near the bottom.' },
      { goal: 'Ram the weed and chase what falls out', eat: 'Hold {dash} and rush through a raft of weed: the shrimps come loose. Chase them and press {act}.', again: 'Follow the arrow to the weed and hit it at full speed with {dash}. Then turn round and snap at the loose shrimps with {act}.', danger: '<i>Stethacanthus</i> in open water, and <i>Thrinacodus</i> near the bottom.' },
      { goal: 'Wait in the shade for small fish', eat: 'Keep still in the shade under weed until a shoal comes to rest there. Then dash at it with {dash}, and press {act} when one is before your mouth.', again: 'In the open they see you coming. Follow the arrow to the shade, let go of {go}, and wait until fish are close.', danger: '<i>Stethacanthus</i> in open water, and <i>Thrinacodus</i> near the bottom.' },
    ],
  },
  eurypterus: {
    hide: 'Press {dig} beside a big empty skin, a crack in a mound or a big one of your kind. In the open, step aside when a hunter shoots forward.', bars: { Strength: 'It falls in the salty shallows and comes back in deep water. It is not your food.', Cover: 'How many others are between you and the open water. Push into the middle of the crowd to fill it.' }, grown: LAST,
    sizes: [
      { goal: 'Eat orange crumbs beside the big ones', eat: 'Go up to one of the big ones of your kind. They rake the mud, and orange crumbs fly up. Swim into the crumbs to eat them.', again: 'Follow the arrow to a big one, stay right beside its legs, and touch the orange crumbs before they settle.', danger: '<i>Dolichopterus</i>, which waits near the crowd.' },
      { goal: 'Swim into trembling skins and chase what bolts', eat: 'Your food hides under the empty skins that tremble. Swim into the middle of one, low on the mud. Something small bolts out: chase it with {dash} and touch it with your head.', again: 'An empty skin is not food, and one that lies still has nobody home. Look for a skin that shakes, swim right into it, and hold {dash} as soon as something runs.', danger: '<i>Dolichopterus</i>. In the night, <i>Acutiramus</i> looks under the skins.' },
      { goal: 'Grab stranded shrimps up on the white shelf', eat: 'Go up on the white shelf while your strength is good and grab the <i>Ceratiocaris</i> stuck in the hollows. Go back into deep water before your strength runs out.', again: 'Follow the arrow up the shelf to a hollow and swim onto the shrimp. If the strength bar is low, rest in the deep first: it fills again there.', danger: '<i>Acutiramus</i> in the deep, and the salt in the shallows.' },
      { goal: 'Hold out in the middle of the crowd', eat: 'You need no more food. Get into the middle of the great gathering with {dash}, and keep others between you and the open water through three charges.', again: 'Follow the arrow to the gathering and push into its middle with {dash}. The cover bar shows how deep inside you are.', danger: '<i>Acutiramus</i>, which charges the rim of the crowd.' },
    ],
  },
  acutiramus: {
    hide: 'Keep a mound between you and a bigger one, or lie flat with {dig} before it is near. When it draws back, step aside.', bars: { 'Calm crowd': 'How calm the crowd is. Rowing close to it empties the bar, and then all run. Glide in without {dash}.', Water: 'How much water is left above the shelf. Be back in the deep before it runs out.' }, grown: LAST,
    sizes: [
      { goal: 'Creep up on shrimps, then strike', eat: '<i>Ceratiocaris</i> feed at the mud. Creep closer while their heads are down, and hold still while they look up. About one body length away, press {act}.', again: 'If they flee, wait until they settle. Move only while their heads are down, without {dash}, and press {act} when you are close.', danger: 'A grown <i>Acutiramus</i>.' },
      { goal: 'Glide to a pale one and strike', eat: 'At dusk the crowd sheds its skins. Pale ones are soft. Row while you are far off, then let go and glide in. Press {act} when a pale one is right in front of you.', again: 'Hard shells make your claws slip off, so take only pale ones, right after they climb out. Near the crowd, do not use {dash}.', danger: 'Nothing hunts you now. But if you row close by, the whole crowd runs.' },
      { goal: 'Hold still, watch, then lift the right skin', eat: 'Young ones creep from skin to skin at night. Hold quite still and watch where one goes under. Swim to that skin and press {act}.', again: 'They move only while you are still. Let go of every key, remember the skin one hides under, go there and press {act}.', danger: 'Nothing hunts you now.' },
      { goal: 'Take four soft ones before the water is gone', eat: 'The crowd is far up on the shelf, soft and slow. Take four with {act}, and be back in the deep before the water has run off.', again: 'If the water is low, go back to the deep: it comes back, and you can try again. Then follow the arrow up the shelf.', danger: 'Running aground when the water runs off.' },
    ],
  },
  proscorpius: {
    hide: 'Run onto the dry mud with {dash}: nothing that lives in the water can follow you there. Then get wet again before you dry out.', bars: { Moist: 'How wet you are. It falls out of the water, faster in the sun, and fills again as soon as you are back in the water. It is not your food.' }, grown: LAST,
    sizes: [
      { goal: 'Grab seed shrimps and carry them onto dry mud', eat: 'Grab a seed shrimp in the shallow water with {act}. It shuts its valves, so carry it onto the dry mud. There it gapes, and you eat it.', again: 'You cannot open one in the water. Hold on to it, walk out onto dry mud and wait there until it opens. Then go back and get wet.', danger: 'A young sea scorpion in the water.' },
      { goal: 'Feed at the pools before they dry up', eat: 'Seed shrimps are trapped in the pools. Grab one with {act}, carry it onto dry mud until it gapes, and go on to the next pool before this one is gone.', again: 'Follow the arrow to a pool that still shines. Grab with {act}, step onto dry mud, wait until it opens, then wet yourself again.', danger: 'A young sea scorpion in the water, and the noon sun.' },
      { goal: 'Sting stranded shrimps three times', eat: '<i>Ceratiocaris</i> lie stranded in the pools. Sting with {act} while one rests, and step back when it trembles. It takes three stings.', again: 'Follow the arrow to a stranded shrimp. Wait until it lies still, go in, press {act}, and step back at once.', danger: 'The tail of a stranded <i>Ceratiocaris</i>.' },
      { goal: 'Walk to the last pool, from shade to shade', eat: 'You need no more food. Walk to the one pool that is left, far off. Rest under curled plates of mud and hold {dig} on the damp mud there to get wet.', again: 'Follow the arrow, but only from one shady plate to the next. Hold {dig} in the shade until you are moist, then run on.', danger: 'The sun. In the open you dry out within seconds.' },
    ],
  },
  pauline: {
    hide: 'Hold still: when you stir up no light, it cannot find you. Or press {act} and let it rush to the flash you leave behind. While you are small, nothing with long legs can reach you between the sponges.', bars: { Flashes: 'How many flashes you can still throw. Each one costs one, and every fourth meal gives one back. It is not your food.' }, grown: LAST,
    sizes: [
      { goal: 'Swim into the golden sparks to eat', eat: 'Scraps of food shine as golden sparks beside the sponges. Swim right into them. Your strokes make the water shine, and that is how you see.', again: 'Follow the arrow to a golden spark near the sponges and swim through it. You do not need to press anything to eat.', danger: '<i>Haliestes</i>, a sea spider with red glowing legs. It comes for the light that you stir up.' },
      { goal: 'Catch larvae: short green streaks', eat: 'Larvae show themselves only when they dart, in short green streaks. Creep up in the dark, then hurry with {dash} and touch them.', again: 'Follow the arrow slowly, so that you stay dark. When a green streak is close, hold {dash} and swim right into it.', danger: '<i>Haliestes</i>, a sea spider with red glowing legs. It comes for the light that you stir up.' },
      { goal: 'Eat dead worms out on the open mud', eat: 'Dead worms lie far out on the open mud, under tall golden sparks. Go down to one and stay over it: you eat it bite by bite.', again: 'Follow the arrow to the tall golden sparks, sink close to the mud with {dig}, and stay right over the worm without {dash}.', danger: '<i>Haliestes</i>. Every bite shines, and you are too large now to hide among the sponges.' },
    ],
  },
  cambroraster: { hide: 'Nothing hunts you.', sizes: [], grown: 'Glide to where amber specks rise from the mud, and hold {act} to rake worms out of it. You do not grow, and you cannot starve.' },
  sidneyia: { hide: 'Nothing hunts you.', sizes: [], grown: 'Run after a small trilobite, and press {act} when it is right in front of you. You do not grow, and you cannot starve.' },
  hallucigenia: { hide: 'Nothing hunts you.', sizes: [], grown: 'Walk up to a sponge and press {act} to climb it. Push towards the sponge to go up. You do not grow, and you cannot starve.' },
  omnidens: { hide: 'Nothing hunts you.', sizes: [], grown: 'Press {dig} to sink into the mud, and wait until something swims over your mouth. Then press {act}. You do not grow, and you cannot starve.' },
  endocerid: { hide: 'Nothing hunts you.', sizes: [], grown: 'Drift towards a smaller nautiloid, level with its shell. When your arms are beside it, press {act}. You do not grow, and you cannot starve.' },
  ichthyostega: {
    hide: 'Young, get into the weed and hold {dig} until it gives up. Later, get out on the mud: nothing from the river can follow you far.', grown: LAST,
    bars: { Skin: 'It dries while you are out on the mud, and water wets it again. If it stays empty for a few seconds you die, so go from pool to pool.' },
    sizes: [
      { goal: 'Creep up on small fish with {dig}', eat: 'Small fish stand in the weed. Hold {dig} to creep up on one, and press {act} once it is right at your snout.', again: 'Fast swimmers scare them off. Pick one fish, let go of {dash}, hold {dig} all the way, and press {act} only when you touch it.', danger: '<i>Holoptychius</i>, a big fish with fangs that searches the weed.' },
      { goal: 'Haul yourself to fish cut off in hollows', eat: 'Fish are trapped in the hollows of the plain. Crawl over the mud to one: press {swim} each time the two rings meet, to push with both arms. In the water, press {act} to snap.', again: 'Follow the arrow over the mud. Press {swim} on the beat and not faster, and every push carries you farther. An empty hollow is not worth waiting at: go on to the next.', danger: '<i>Eusthenodon</i> in the river, and your skin, which dries out on the mud.' },
      { goal: 'Drive lungfish into the shallows', eat: 'Lungfish graze at the edge of the river. Rush at one from the deep side with {dash}, so that it flees into water too shallow to swim in, then press {act} while it thrashes.', again: 'Get between the lungfish and the deep water first. Then rush at it with {dash} toward the mud, and snap with {act}.', danger: '<i>Eusthenodon</i>, which strikes from the deep water. Do not stay at the edge for long.' },
    ],
  },
  eusthenodon: {
    hide: 'Young, get into the weed and stop there. Later, go down to the floor and hold {dig} until it has passed.', grown: LAST,
    bars: { Strength: 'You lose it while you lie on the mud. Wriggle left and right to get back into the river before it is empty.' },
    sizes: [
      { goal: 'Strike through a shoal: hold {act}, let go', eat: 'Swim slowly up to a shoal of small fish. Hold {act} to draw yourself together, steer at the middle, and let go to dart through it.', again: 'Start close, with the shoal right in front of you. Hold {act} only until you are drawn together, then let go at once: held too long, your muscles tire.', danger: '<i>Holoptychius</i>, a bigger fish with fangs.' },
      { goal: 'Lie still on the floor and ambush fish', eat: 'Follow the arm out into the deep channel and lie down on its floor. Hold {dig} to keep still. When a fish swims into the ring and it turns gold, press {act}.', again: 'After a strike the others shun the place. Swim a few lengths on, hold {dig} again, and turn to where the fish come from before you press {act}.', danger: 'A full-grown <i>Eusthenodon</i>, which eats its own kind.' },
      { goal: 'Feel for fish in the brown flood', eat: 'You cannot see in the flood, but you can feel. Hold {dig} to hang still until pale rings show where fish move. Turn to one within two lengths and press {act}.', again: 'Your own swimming drowns everything out, so stop and hold {dig} first. Aim a little ahead of the pale ring, as the fish swims on.', danger: 'Tree trunks that come down with the flood. Their rings are red and wide.' },
    ],
  },
  acanthostega: {
    hide: 'Hold on to a stem or a root with {dig}, or get back among the others of your school.', grown: LAST,
    bars: { Air: 'The warm water holds little oxygen. Go up with {swim} and take a breath.', Grip: 'Your hands tire while you hold on. Let go when the water is calm, and they rest.' },
    sizes: [
      { goal: 'Hold on to a stem and snap at shrimps', eat: 'Swim to a dead stem in the weed and hold {dig} to grip it. Shrimps drift past: reach for one, and press {act} when the ring at your snout turns gold.', again: 'If no shrimps come past, this is the wrong stem. Let go, follow the arrow to the next one, grip it with {dig}, and wait for the gold ring.', danger: '<i>Holoptychius</i>, which hunts in the weed. It does not notice what holds still on a stem.' },
      { goal: 'Hunt with your school, and breathe with it', eat: 'Your school stirs up young fish as it goes. Stay close to it, come at a fish from behind, and press {act} to snap.', again: 'Swim back to the others first: the fish are where they are. Then chase one from behind and press {act} once it is right at your snout.', danger: '<i>Holoptychius</i>, which picks out whoever is alone. You also run out of air.' },
      { goal: 'Go upstream from root to root', eat: 'Swim for the next roots while the river is calm. When a surge comes, hold on with {dig}. Fish shelter behind the roots: press {act} to snap one.', again: 'Follow the arrow to roots farther up, as each place feeds you only once. Cross in the lull, and hold {dig} at the roots before the next surge.', danger: 'The surges, and the logs that come down with them. Keep the roots between you and a log.' },
    ],
  },
};
