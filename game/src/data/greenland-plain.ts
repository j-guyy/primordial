import type { Creature, Note } from './creatures.ts';
import { GREENLAND } from './greenland.ts';

/** The database of East Greenland's river plain, for as long as it is only a first piece. None of it shows in the Fossil Record yet. */
const g = (text: string): Note => ({ text, evidence: 'guess' }), LOOK = 'Watch one close by for a while.', GROW = 'Watch it as another animal.';
const TELL: Record<string, { intro: string; lived: Note[]; observe?: string; understand?: string }> = {
  ichthyostega: { intro: 'One of the first animals with legs. It was at home in the water, and could drag itself over land with its arms.', lived: [g('It hauls itself to hollows that the river has left, and eats the fish in them. What it really ate is not known.'), g('Its skin dries out on land. How well its skin kept water in is not known.'), g('It baits a big fish until it is stranded. That is made up for the game.')], observe: 'Catch your first fish.', understand: 'Strand the hunter.' },
  acanthostega: { intro: 'An animal with fingers, eight on each hand, that hardly ever used them on land.', lived: [g('Here the young stay together in the weed and come up for air at the same time. That they lived in schools is argued from a bed where many died together. That they breathed together is made up.')], observe: 'Watch them for a while.' },
  brittagnathus: { intro: 'The smallest limbed animal of these rivers, known from one jaw.', lived: [g('It hunts small fish and shrimps in the weed. Its sharp teeth fit that, but no meal of it has been found.')] },
  eusthenodon: { intro: 'The largest hunter of these rivers that we know well enough to draw.', lived: [g('It strikes at whatever moves near the edge of the water, and throws itself onto the bank as some killer whales do today. No fossil shows it.')], observe: 'Get away from one, or see it strike.' },
  holoptychius: { intro: 'A deep-bodied fish with round scales as large as a hand.', lived: [g('Two of them go up and down the deep channel. A smaller one hunts in the weedy side arm, and goes after small limbed animals too, which no fossil shows.')] },
  oervigia: { intro: 'A lungfish. Its living relatives breathe air when their pools run low.', lived: [g('Young ones are cut off in hollows, and larger ones graze along the edge of the river.')], observe: 'Catch one, or watch one for a while.' },
  remigolepis: { intro: 'A fish in armour, with two bony arms like oars.', lived: [g('Young ones are left behind in the hollows when the water sinks. Hundreds of a close relative were found crowded together in what may have been such a pool.')], observe: 'Catch one, or watch one for a while.' },
};
export const PLAIN_ANIMALS: Creature[] = Object.entries(TELL).map(([id, t]) => {
  const k = GREENLAND[id], cm = k.lengthCm; return { id, name: k.name, full: k.name, kind: k.kind, size: cm >= 100 ? `About ${(cm / 100).toFixed(1).replace(/\.0$/, '')} m long` : `About ${cm} cm long`, lengthCm: cm, ready: true, intro: t.intro, toObserve: t.observe ?? LOOK, toUnderstand: t.understand ?? GROW,
    lived: t.lived, known: [...k.known.map((n, i) => (i ? n : { ...n, source: k.source })), ...(k.found ? [{ text: `Known from: ${k.found.toLowerCase()}.`, evidence: 'fossil', source: k.source } as Note] : []), g(`What we made up in the model: ${k.made.charAt(0).toLowerCase()}${k.made.slice(1)}`)] };
});
