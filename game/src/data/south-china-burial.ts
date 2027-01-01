import { clamp, smooth } from '../core/noise.ts';
import type { Burial } from './joggins-burial.ts';

/** What becomes of an animal at the edge of the South China reef, how it would be found, and what was real of its life. No graphics here. */
type Source = [string, string];
const TEETH: Source = ['Shark References', 'https://shark-references.com/species/view/13170'], BODY: Source = ['Wikipedia, Edestus', 'https://en.wikipedia.org/wiki/Edestus'], BITE: Source = ['Ramsay and others, 2015', 'https://doi.org/10.1002/jmor.20319'], JAW: Source = ['Tapanila and others, 2018', 'https://doi.org/10.1002/ar.24046'];
const CLOCK: Source = ['Burgess and others, 2014', 'https://doi.org/10.1073/pnas.1317692111'], ASH: Source = ['Zhang and others, 2021', 'https://doi.org/10.1126/sciadv.abh1390'], FISH: Source = ['Benton and others, 2013', 'https://doi.org/10.1016/j.earscirev.2013.05.014'], REEF: Source = ['Chen and others, 2024', 'https://doi.org/10.3389/fmars.2024.1470867'], SHELLS: Source = ['Miao and others, 2021', 'https://doi.org/10.1002/spp2.1275'], CLAM: Source = ['Wikipedia, Claraia', 'https://en.wikipedia.org/wiki/Claraia'], MOST: Source = ['Stanley, 2016', 'https://doi.org/10.1073/pnas.1613094113'];
/** Seconds: the last glide, the years, and when the words come up beside the open slab. */
export const REST = 14, YEARS = 28, TOLD = 6.8, /** Millions of years ago: the day of the ash in the game, which is the age of an ash bed (bed 22) at Meishan, and the end of the Permian as it was measured at Meishan. */ DAY = 252.1, END = 251.9;
/** When each part of the years begins. The pictures in `clock-years.ts` follow the same marks. */
export const MARKS = { dying: 0.19, clam: 0.37, crystal: 0.47, quarry: 0.76 };
export const dateText = (part: number): string => part >= MARKS.quarry ? 'Today' : part < 0.1 ? 'The first weeks' : part < MARKS.dying ? 'The first years' : part < MARKS.clam - 0.03 ? 'About 160,000 years later' : part < MARKS.crystal ? `${END} million years ago` : `${Math.max(1, Math.round(END * (1 - smooth(MARKS.crystal + 0.05, MARKS.quarry - 0.01, clamp(part)))))} million years ago`;
export const PLACE = 'The rock is modeled on the quarries of Meishan in Changxing, China, where the end of the Permian is measured. Your kind was named after teeth from Changxing.', PLACE_SOURCE: Source = TEETH;
export const BURIALS: Record<'sinohelicoprion', Burial> = {
  sinohelicoprion: {
    title: 'A row of teeth, and a clock beside it', done: 'and fed on the day the sky fell', first: 'You have never stopped swimming, not once. Now your tail beats slower, and slower still.', then: 'You glide down the slope and come to rest. The ash goes on falling.',
    epochs: [
      [0, 'Ash and lime mud cover you. There is no bone in your body: your skeleton is gristle, and gristle rots like flesh.'], [0.11, 'Only your teeth are as hard as stone.'],
      [MARKS.dying, 'Above you the sea goes on living. Then it grows hot, and runs out of oxygen. Far to the north, in Siberia, lava is flooding the land.'], [0.3, 'Most kinds of animals in the sea die out. It is the worst dying there has ever been.'],
      [MARKS.clam, 'A flat little clam spreads over the empty bottom. Its name is Claraia, and hardly anything else is left here.'],
      [MARKS.crystal, 'Lime mud turns to limestone, and each fall of ash to a thin band of clay. Look closely at the clay.'], [0.57, 'It is full of crystals, most of them too small to see. Each one is a clock.'], [0.645, 'Uranium locked inside turns into lead, always at the same pace. Since the ash fell, about 4 atoms in every 100 have changed.'],
      [MARKS.quarry, 'In rocks like these at Meishan, far to the east of your reef, there are such bands. With their crystals, geologists found out when the Permian ended: 251.9 million years ago.'], [0.9, 'And a hand’s breadth from one of the bands, something has broken out of the rock.'],
    ],
    splitting: [[0, '<b>A slab of dark limestone</b> It lay between two bands of ash.'], [2.4, '<b>One row of teeth, and shells</b> Nothing else of you is left. Nobody has ever found more of your kind than teeth.'], [TOLD, '']],
    remains: { name: 'Sinohelicoprion', size: 'a row of teeth about 11 cm long, from an animal that we made 150 cm long', note: { text: 'Only teeth of your kind are known. Most come from South China. A row from Wyoming, USA, has been placed in the same genus.', evidence: 'fossil', source: JAW } },
    notes: [
      { text: 'Crystals of zircon from five ash beds at Meishan date the dying: it took about 60,000 years, give or take 48,000. That is a blink for the Earth.', evidence: 'inferred', source: CLOCK },
      { text: 'How many kinds of animals in the sea died out is still worked on. Older books say up to 96 in 100. A newer study says about 81.', evidence: 'inferred', source: MOST },
      { text: 'The ash came from volcanoes near South China, and not from the lava floods in Siberia. Some scientists think that these eruptions helped to bring the disaster on.', evidence: 'inferred', source: ASH },
      { text: 'Your reef was in Hubei, and nobody has found your kind there. We moved your burial to rocks like those of Meishan, because that is where the ash was dated.', evidence: 'guess' },
    ],
    fades: 'Only the row of teeth stays. All the rest of you is borrowed from relatives whose bodies were found, or made up.',
    truth: [
      { text: 'Your teeth: a row of flat triangles with fine saw edges, in the middle of your mouth.', evidence: 'fossil', source: JAW, about: 'sinohelicoprion' },
      { text: 'Your shape: a body streamlined like a tuna, a tail like a new moon, and probably no fins on the belly. Fossils of your relatives <i>Fadenia</i> and <i>Caseodus</i> show that.', evidence: 'inferred', source: BODY },
      { text: 'That the row stood in your lower jaw. In your relative <i>Helicoprion</i> it did. For your kind it is not certain.', evidence: 'inferred', source: JAW },
      { text: 'Cutting ammonoids out of their shells from the open side. A study of how <i>Helicoprion</i> bit found that its teeth slipped off hard shells, and could pull a soft body out.', evidence: 'inferred', source: BITE, about: 'pseudotirolites' },
      { text: 'The reef, built by sponges, with lampshells, sea lilies and algae.', evidence: 'fossil', source: REEF },
      { text: '<i>Pseudotirolites</i>, one of the last ammonoids of the Permian, in the seas of South China.', evidence: 'fossil', source: SHELLS, about: 'pseudotirolites' },
      { text: '<i>Changxingia</i> and <i>Sinoplatysomus</i>, both found at Changxing. That they lived on this reef too is a guess.', evidence: 'fossil', source: FISH, about: 'changxingia' },
      { text: 'A thin flat clam, <i>Claraia</i>. Its shells are common in rocks from after the dying. It had lived before it, too.', evidence: 'fossil', source: CLAM },
      { text: 'Volcanic ash that fell on this sea again and again. Many bands of it lie in the rocks.', evidence: 'fossil', source: ASH },
      { text: 'Shells that sank by the hundred under falling ash, and what you did among them.', evidence: 'guess' },
      { text: 'Your length, your colors, and that you never stopped swimming.', evidence: 'guess' },
      { text: 'Pups that followed ribbons of conodonts, coelacanths that lay in wait for them, and a shark with fin spines as large as that.', evidence: 'guess', about: 'ctenacanth' },
      { text: 'How you died.', evidence: 'guess' },
    ],
  },
};
export const epoch = (id: string, part: number): string => BURIALS[id as 'sinohelicoprion'].epochs.filter(([at]) => at <= part).pop()![1];
