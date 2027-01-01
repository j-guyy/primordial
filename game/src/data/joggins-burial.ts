import { clamp, smooth } from '../core/noise.ts';
import type { Burial as Common } from './bear-gulch-burial.ts';
import type { Note } from './creatures.ts';

/** What becomes of an animal at Joggins, how it is found, and what was real of its life. No graphics here. */
type Source = [string, string]; export type Burial = Omit<Common, 'mist'>;
const BEACH: Source = ['Wikipedia', 'https://en.wikipedia.org/wiki/Dendrepeton'], FINDERS: Source = ['Nova Scotia Museum', 'https://museum.novascotia.ca/node/248'], BIG: Source = ['Zoological Journal of the Linnean Society, 2025', 'https://par.nsf.gov/biblio/10579943'], FISH: Source = ['Carpenter and others, 2015', 'https://palass.org/publications/palaeontology-journal/archive/58/4/article_pp661-690'];
const PLATES: Source = ['Wikipedia', 'https://en.wikipedia.org/wiki/Arthropleura'], TRAIL: Source = ['Wikipedia', 'https://en.wikipedia.org/wiki/Diplichnites'], HEAD: Source = ['Lhéritier and others, 2024', 'https://doi.org/10.1126/sciadv.adp6362'], LARGEST: Source = ['Davies and others, 2022', 'https://doi.org/10.1144/jgs2021-115'], DRY: Source = ['Briggs, Plint and Pickerill, 1984', 'https://palass.org/publications/palaeontology-journal/archive/27/4/article_pp843-855'], MUSEUM: Source = ['Natural History Museum, 2024', 'https://nhm.ac.uk/discover/news/2024/october/largest-ever-millipede-head-revealed.html'];
const TREES: Source = ['Calder and others, 2026', 'https://doi.org/10.1016/j.pgeola.2026.101177'], KIN: Source = ['Peer Community Journal, 2025', 'https://doi.org/10.24072/pcjournal.620'], WIKI: Source = ['Wikipedia', 'https://en.wikipedia.org/wiki/Hylonomus'], CLIFFS: Source = ['The Canadian Encyclopedia', 'https://www.thecanadianencyclopedia.ca/en/article/joggins-fossil-cliffs'], FIRE: Source = ['Scott and Glasspool, 2006', 'https://doi.org/10.1073/pnas.0604090103'], BEDS: Source = ['Wikipedia', 'https://en.wikipedia.org/wiki/Joggins_Formation'];
/** Seconds: the last rest, the years, and when the words come up beside the open block. */
export const REST = 12, YEARS = 25, TOLD = 6.8, JOGGINS_AGE = 318;
/** When each part of the years begins. The pictures in `stump-years.ts` follow the same marks. */
export const MARKS = { bones: 0.15, flood: 0.3, press: 0.5, cliff: 0.69, found: 0.87 };
export const dateText = (part: number): string => (part >= MARKS.found ? 'Today' : part < MARKS.flood ? 'The first years' : part < MARKS.press ? 'Some decades later' : `${Math.max(1, Math.round(JOGGINS_AGE * (1 - smooth(0.62, MARKS.found + 0.01, clamp(part)))))} million years ago`);
export const PLACE = 'The rock is part of the sea cliffs at Joggins in Nova Scotia, a World Heritage site since 2008. The tide goes on uncovering new trunks there.', PLACE_SOURCE: Source = CLIFFS;
const unsure: Note = { text: 'How they came to lie in the trees is still argued over. For a long time it was said that they fell in from above and could not get out. The newest study prefers dens with a door that fire had burnt, and says that this is not proven.', evidence: 'inferred', source: TREES };
export type Buried = 'hylonomus' | 'dendrerpeton' | 'arthropleura';
export const BURIALS: Record<Buried, Burial> = {
  hylonomus: {
    title: 'Your bones, in a tree of stone', done: 'and came through the fire', first: 'It is quiet again. You lie down on the cool floor, deep inside the trunk.', then: 'You will not wake up from this sleep. Why your kind died in these trees, nobody knows.',
    epochs: [
      [0, 'Nobody finds you here. You lie on bits of charcoal, on the floor of the hollow.'], [MARKS.bones, 'Skin and flesh go. Your bones fall apart, and lie loose among the charcoal.'], [MARKS.flood, 'Floods come, season after season. Sand pours into the hollow and covers you. Within some decades, mud has buried the whole trunk.'],
      [MARKS.press, 'New forests grow on top, one after another. Bark and peat turn to coal, and the sand that fills your tree turns to stone.'], [MARKS.cliff, 'The land is lifted and tilted. Then the sea comes, with tides 12 metres high, and cuts a cliff.'], [MARKS.found, 'Joggins, Nova Scotia. In 1859, William Dawson reported the first bones of your kind, from a tree of stone like this one.'],
    ],
    splitting: [[0, '<b>A block from the foot of the trunk</b> It is the sand that once poured in.'], [2.4, '<b>Not a skeleton, but bones</b> They lie as they fell apart, with charcoal between them.'], [TOLD, '']],
    remains: { name: 'Hylonomus lyelli', note: { text: 'In these trees your kind is always found as loose bones, and almost always with charcoal. Nobody has found a skeleton there that still hung together.', evidence: 'fossil', source: TREES } },
    notes: [
      { text: 'One trunk held 13 animals, and another perhaps about 30. William Dawson alone collected about 140 to 150 from such trees. At least 11 kinds are known.', evidence: 'fossil', source: TREES }, unsure,
      { text: 'The trunks were buried standing up, over several decades of seasonal floods. Sand often filled the hollow much faster.', evidence: 'inferred', source: TREES },
      { text: 'John William Dawson described your kind in 1860, and named it after the geologist Charles Lyell.', evidence: 'fossil', source: WIKI },
    ],
    fades: 'Your bones are known, from many animals put together. Your colours go: nobody has seen them.',
    truth: [
      { text: 'Your shape and your size, 20 to 25 cm with the tail, and your many small, sharp teeth.', evidence: 'fossil', source: WIKI, about: 'hylonomus' },
      { text: 'Your place in the tree of life. You were long called the oldest reptile. A study of 2025 puts you just outside the group of all reptiles, birds and mammals, and others still count you in.', evidence: 'inferred', source: KIN },
      { text: 'The hollow trees, and bones of your kind and of <i>Dendrerpeton</i> in the same ones.', evidence: 'fossil', source: TREES, about: 'dendrerpeton' },
      { text: 'That a fire opened the door, and that you lived in there. The newest study prefers this to a fall into a trap, and calls it unproven.', evidence: 'inferred', source: TREES },
      { text: 'The fires. Charcoal is common in rocks of this time.', evidence: 'fossil', source: FIRE },
      { text: 'Your run from wet patch to wet patch, lying flat under the heat, and the one trunk that did not burn.', evidence: 'guess' },
      { text: 'The scale trees, the millipedes, the land snails and the winged insects. All are known from Joggins.', evidence: 'fossil', source: BEDS, about: 'joggins-millipede' },
      { text: 'What you ate at each size, that a millipede sprayed you, and that you slept to grow. No meal was ever found inside one of you.', evidence: 'guess' },
      { text: 'Who hunted you. Droppings were found in the trees together with bones of your kind, but nobody knows whose they are.', evidence: 'guess' },
      { text: 'That dry scrub began right beside the wet forest. In the cliff they lie above one another, from different times.', evidence: 'guess' },
      { text: 'How you died, and when. That you never woke up is made up.', evidence: 'guess' },
    ],
  },
  dendrerpeton: {
    title: 'Whole, in a stone on the beach', done: 'and were answered in the dark', first: 'You lie on the sandy bank. Upstream it has been raining for days.', then: 'In the morning the river comes over its bank, thick with sand. You are too tired to climb.',
    epochs: [
      [0, 'You die on the bank, beside the river.'], [0.05, 'Before anyone can find you, the flood lays its sand over you.'], [MARKS.bones, 'Under the sand nothing can pull you apart. Your flesh goes, and every bone stays beside the next.'],
      [MARKS.flood, 'Flood after flood. Sand and mud pile up, metre by metre.'], [MARKS.press, 'Forests grow on top, one after another. Their peat turns to coal, and your sand turns to stone.'], [MARKS.cliff, 'The land is lifted and tilted. Then the sea comes, with tides 12 metres high, and cuts a cliff.'], [MARKS.found - 0.02, 'Joggins, Nova Scotia. A block breaks out of the cliff and lies on the beach, until two scientists walk past.'],
    ],
    splitting: [[0, '<b>A boulder from the beach</b> Most of your kind were found in trees of stone. This one was not.'], [2.4, '<b>A whole skeleton</b> Every bone is still in its place. Only the tip of the tail is missing.'], [TOLD, '']],
    remains: { name: 'Dendrerpeton acadianum', note: { text: 'The first nearly whole skeleton of your kind lay in a boulder on this beach. It had not been disturbed, and nothing ties it to a hollow tree. Until then your kind was known from loose bones.', evidence: 'fossil', source: BEACH } },
    notes: [
      { text: 'Lin Kebang and Wu Xiao-chun found it, on a visit with the Redpath Museum of Montreal. It was described in 1998.', evidence: 'fossil', source: FINDERS },
      { text: 'Your kind is the commonest animal in the hollow trees: about half of all that were found there.', evidence: 'fossil', source: TREES }, unsure,
      { text: 'That it was a flood that covered this one on a river bank. The bones were still joined, so it was buried fast, but how is not known.', evidence: 'guess' },
    ],
    fades: 'Your bones are known, nearly all of them from one animal. Your colours go: nobody has seen them.',
    truth: [
      { text: 'Your shape, with the broad, flat skull, four fingers and short ribs. The best skeleton is about 35 cm long without the tip of its tail.', evidence: 'fossil', source: BEACH, about: 'dendrerpeton' },
      { text: 'That you heard sounds in the air. Behind your skull is a notch, and a small ear bone points to it, as in a frog. Not everyone agrees that an eardrum was there.', evidence: 'inferred', source: BEACH },
      { text: 'That you called at night, and that others answered. Frogs do, but no fossil can show a voice.', evidence: 'guess' },
      { text: 'Your first weeks in the water with feathery gills. Young of related animals had them. No larva of yours was ever found.', evidence: 'guess' },
      { text: 'Your way of hunting: lying still, listening, and one short lunge. Your teeth say that you ate other animals, but not how you caught them.', evidence: 'guess' },
      { text: '<i>Calligenethlon</i>, the largest four-legged animal from the trees. Its length here is ours, and nobody knows if it ate you.', evidence: 'fossil', source: BIG, about: 'calligenethlon' },
      { text: 'The sharks in the channel. Three groups of sharks are known from Joggins, in waters from fresh to salty. Yours is a xenacanth, and it is known here from teeth.', evidence: 'fossil', source: FISH, about: 'channel-shark' },
      { text: '<i>Hylonomus</i> in the same trees as your kind.', evidence: 'fossil', source: TREES, about: 'hylonomus' },
      { text: 'How you died, and when. The flood is made up.', evidence: 'guess' },
    ],
  },
  arthropleura: {
    title: 'Your steps, and nothing else', done: 'and broke a way out of the flood', first: 'The water has gone down, and taken the stems with it. You walk along the river, over wet sand.', then: 'You walk on, out of this story. But your steps are still here.',
    epochs: [
      [0, 'The sand dries in the sun, and your prints become firm.'], [0.08, 'Where you went, nobody knows. Your body was never found here.'], [0.17, 'With the next flood, fine sand settles into every print.'],
      [MARKS.flood, 'Flood after flood. Sand and mud pile up, metre by metre.'], [MARKS.press, 'Forests grow on top, one after another. Their peat turns to coal, and your trail turns to stone.'], [MARKS.cliff, 'The land is lifted and tilted. Then the sea comes, with tides 12 metres high, and cuts a cliff.'], [MARKS.found - 0.02, 'Joggins, Nova Scotia. A slab slides out of the cliff, with two rows of prints on it.'],
    ],
    splitting: [[0, '<b>A slab from the beach</b> There is no animal in it.'], [2.4, '<b>A trail</b> Two rows of prints, one for the legs of each side. You walked here one morning.'], [TOLD, '']],
    remains: { name: 'Diplichnites', size: 'a trail of an animal about 105 cm long', note: { text: 'Trails have names of their own, as nobody saw who made them. Two rows of close prints like these are called <i>Diplichnites</i>, and large ones are thought to be from your kind.', evidence: 'inferred', source: TRAIL } },
    notes: [
      { text: 'William Dawson named such trails from Nova Scotia in 1873. He thought at first of a crustacean, a worm or a relative of millipedes, and later of a fish that walked in shallow water. His first thought is the one that lasted.', evidence: 'fossil', source: TRAIL },
      { text: 'Trails at Joggins were measured at 20 to 26 cm wide, which gives an animal of about a metre. Others write of trails there up to 50 cm wide.', evidence: 'inferred', source: ['Schneider and others, 2010', 'https://web.natur.cuni.cz/IGP/main/main/staff/martinek/SedEx/Schneider%20et%20al%20Arthropleura%202010%20small.pdf'] },
      { text: 'A trail in New Brunswick, next door, runs between standing stems on ground that was drier than usual. It bends as the trail of a millipede does.', evidence: 'fossil', source: DRY },
      { text: 'Most of the plates and legs found elsewhere are shed skins, not dead animals.', evidence: 'inferred', source: PLATES },
    ],
    fades: 'Your plates and legs are known from Europe, and your head from young ones in France. Your colours go: nobody has seen them.',
    truth: [
      { text: 'Your trail. It is the best that this place has kept of your kind.', evidence: 'fossil', source: TRAIL, about: 'arthropleura' },
      { text: 'Your plates, 28 to 32 when grown and fewer when young, with two pairs of legs under each.', evidence: 'fossil', source: PLATES },
      { text: 'Your head, with eyes on stalks and feelers of seven parts. It was first seen whole in 2024, in two young ones from France only 2 to 4 cm long. That grown ones looked the same is likely, but not shown.', evidence: 'inferred', source: HEAD },
      { text: 'Your food. No meal was ever found for certain. Your kind had no fangs and no legs for catching, so most think it ate dead plants.', evidence: 'inferred', source: MUSEUM },
      { text: 'That you were the largest arthropod in this forest, and yet not the largest of your kind. One from England was about 2.6 m long, and lived some 8 million years before.', evidence: 'inferred', source: LARGEST },
      { text: 'That you shed your skin inside a hollow trunk. It was once suggested, as the air in there stays damp. Others think of burrows, or of water.', evidence: 'inferred', source: PLATES },
      { text: 'That you clamped down and turned your plates to whoever bit you. Some armoured millipedes of today press themselves to the ground, but for your kind it is made up.', evidence: 'guess' },
      { text: 'That <i>Dendrerpeton</i> or <i>Calligenethlon</i> tried to eat you. Both lived here, but no bite mark is known.', evidence: 'guess', about: 'calligenethlon' },
      { text: 'That you broke open fallen trunks and jams of driftwood by running into them.', evidence: 'guess' },
      { text: 'The floods. They buried the forests here again and again. How this one came, and that others followed you through the gaps, is made up.', evidence: 'inferred', source: TREES },
      { text: 'Where you went, and how you died.', evidence: 'guess' },
    ],
  },
};
export const epoch = (id: string, part: number): string => BURIALS[id as Buried].epochs.filter(([at]) => at <= part).pop()![1];
