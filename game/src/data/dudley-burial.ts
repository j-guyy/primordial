import { clamp, smooth } from '../core/noise.ts';
import type { Burial } from './joggins-burial.ts';

/** What becomes of an animal at Dudley, how it is found, and what was real of its life. No graphics here. */
type Source = [string, string];
const THESIS: Source = ['Herringshaw, doctoral thesis', 'https://core.ac.uk/download/77852.pdf'], BLOG: Source = ['Echinoblog, on Forbes and Herringshaw', 'http://echinoblog.blogspot.com/2010/04/the-worlds-oldest-multi-armed-starfish.html'], COUNCIL: Source = ['Dudley Council, Wren’s Nest', 'https://dudley.gov.uk/things-to-do/nature-reserves/wrens-nest-national-nature-reserve/geology-of-wrens-nest-national-nature-reserve'];
const HILL: Source = ['Geoscientist, 2017', 'https://geolsoc.org.uk/Geoscientist/Archive/August-2017/Wrens-Nest-at-60'], ROCK: Source = ['Geoguide, Wren’s Nest', 'https://geoguide.scottishgeologytrust.org/page/1716.pdf'], SUN: Source = ['Animal Diversity Web', 'https://animaldiversity.org/accounts/Pycnopodia_helianthoides/'], LILIES: Source = ['Watkins and Hurst, 1977', 'https://cambridge.org/core/journals/paleobiology/article/community-relations-of-silurian-crinoids-at-dudley-england/5CF3B1D63CCEFF32E5F5D40448574D91'];
/** Seconds: the last rest, the years, and when the words come up beside the open slab. */
export const REST = 12, YEARS = 26, TOLD = 6.8, DUDLEY_AGE = 428, FOLDED = 300;
/** When each part of the years begins. The pictures in `hill-years.ts` follow the same marks. */
export const MARKS = { layers: 0.15, fold: 0.34, mine: 0.56, shop: 0.79 };
export const dateText = (part: number): string => (part >= MARKS.shop ? 'About 1850' : part >= MARKS.mine + 0.07 ? 'The years around 1800' : part < MARKS.layers ? 'The first hours' : `${Math.max(1, Math.round(part < MARKS.fold ? DUDLEY_AGE - (DUDLEY_AGE - FOLDED) * smooth(MARKS.layers + 0.04, MARKS.fold + 0.02, part) : FOLDED * (1 - smooth(MARKS.fold + 0.12, MARKS.mine + 0.07, clamp(part)))))} million years ago`);
export const PLACE = 'The rock is limestone from Dudley in England. The first <i>Lepidaster</i> came from Castle Hill, and the quarries of Wren’s Nest lie close by.', PLACE_SOURCE: Source = THESIS;
export const BURIALS: Record<'lepidaster', Burial> = {
  lepidaster: {
    title: 'Upside down in the limestone', done: 'and gave your eggs to the swell', first: 'Days later the swell grows once more, and this time it does not stop. You lie flat at the foot of the reef.', then: 'A cloud of mud comes down the slope. It lifts you, and turns you over.',
    epochs: [
      [0, 'The mud settles on you at once. A starfish left lying in the open soon falls apart into hundreds of small plates. You do not.'], [MARKS.layers, 'More mud, more reefs. Layer upon layer turns to limestone, and much later a swamp of giant plants grows far above you.'],
      [MARKS.fold, 'Two continents have met. The whole sea floor is bent upwards like a carpet that is pushed together, and you are tipped with it.'],
      [MARKS.mine, 'Rain wears the land down to a hill. Ironworks want its limestone, and men follow the slanting beds into the dark, and leave pillars to hold up the roof.'], [0.71, 'A light comes near.'],
      [MARKS.shop, 'Dudley, England. Quarrymen earn a little more by selling fossils, and the town has three shops for them.'], [0.92, 'One place in the window is still empty. It is yours.'],
    ],
    splitting: [[0, '<b>A slab of limestone</b> It splits where a layer of mud once ended.'], [2.4, '<b>You lie on your back</b> In the middle is your mouth. A groove runs from it along each arm, where your feet stood.'], [TOLD, '']],
    remains: { name: 'Lepidaster grayi', size: '10.8 cm from tip to tip', note: { text: 'Most fossils of your kind show only their underside. Your skin rots fast, so a whole starfish means that mud buried it alive, or very soon after it died.', evidence: 'fossil', source: THESIS } },
    notes: [
      { text: 'Edward Forbes named your kind in 1850, after John Gray. He was not even sure that it was a starfish.', evidence: 'fossil', source: BLOG },
      { text: 'Starfish from this limestone are rare: a thesis of 2004 counts eight of yours. One seems to lie upside down, and may have been turned over on its way.', evidence: 'inferred', source: THESIS },
      { text: 'Storms struck this sea again and again. One cliff at Wren’s Nest shows 25 beds of ripples, each from its own storm.', evidence: 'fossil', source: COUNCIL },
      { text: 'The beds lean at about 24 degrees on one side of the hill and 80 on the other. They were folded late in the Carboniferous.', evidence: 'fossil', source: HILL },
      { text: 'That a quarryman found you by candlelight, and that you lay in a shop window, is our picture. In 1850 there really were three fossil shops in the town.', evidence: 'guess' },
    ],
    fades: 'Your plates are known, above and below. Your colours go, and with them your soft skin and feet: nobody has seen them.',
    truth: [
      { text: 'Your thirteen arms, your wide disc, and the rows of plates on them. Every complete fossil has thirteen.', evidence: 'fossil', source: THESIS, about: 'lepidaster' },
      { text: 'You are the earliest starfish known with so many arms. An older one may still be found.', evidence: 'fossil', source: BLOG },
      { text: 'Your size. The largest fossil measured has arms of 54 mm from the middle to the tip.', evidence: 'fossil', source: THESIS },
      { text: 'Fewer arms when you were small. The smallest one may have had eight to ten, worked out from a part of it.', evidence: 'inferred', source: THESIS },
      { text: 'Hunting. Some say that early starfish sifted mud or ate dead things, others that yours could hunt as sun stars do today. No meal was ever found in one of you.', evidence: 'inferred', source: THESIS },
      { text: 'The reefs, built by corals and layered sponges, with lamp shells and snails between them.', evidence: 'fossil', source: ROCK, about: 'favosites' },
      { text: 'Meadows of sea lilies from 10 cm to a metre tall, about forty to the square metre.', evidence: 'inferred', source: LILIES, about: 'gissocrinus' },
      { text: 'Dawsonoceras in the same rock. That it hunted starfish is made up.', evidence: 'fossil', source: ROCK, about: 'dawsonoceras' },
      { text: 'Rising onto the tips of your arms to spawn. Living sunflower stars do it.', evidence: 'inferred', source: SUN },
      { text: 'Feet that sucked, prying shells open, arms that you let go, and climbing from crown to crown. Living relatives do some of this. No fossil shows that you did.', evidence: 'guess' },
      { text: 'A swell that pushed everybody to and fro to one beat, and your last climb to the top of the reef.', evidence: 'guess' },
      { text: 'How you died, and when.', evidence: 'guess' },
    ],
  },
};
export const epoch = (id: string, part: number): string => BURIALS[id as 'lepidaster'].epochs.filter(([at]) => at <= part).pop()![1];
