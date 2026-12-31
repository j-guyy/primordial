/**
 * The opening of the game: how the Earth and the Moon came to be, the first cells, and the long way to the Cambrian. All of it is Precambrian, before the Paleozoic.
 *
 * The impact: about 4.5 billion years ago (mpg.de/25743917/theia-and-earth-were-neighbors, on Hopp and others 2025, who place Theia's origin in the inner Solar System, and call its size open).
 *   The film follows one of the models of Kegerreis and others 2022 (arxiv.org/abs/2210.01814): 0.13 of the Earth's mass, 45 degrees, about 9 km a second, an arm of rock whose outer end becomes the Moon within hours, while the inner end falls back.
 *   Older models let the Moon gather out of a disk of debris instead.
 * The first Moon close by, a day of about 6 hours, 30 to 500 million years of molten rock: arxiv.org/abs/2511.00952.
 * Water by about 4.4 billion years ago: zircons of the Jack Hills (science.nasa.gov, "Ancient crystals suggest earlier ocean"). Critics say that water could have come from the mantle.
 * Where life began is not known. Alkaline vents at the sea floor are one idea (pubmed.ncbi.nlm.nih.gov/26841066); pools on land are the other (scientificamerican.com, "Life's origins by land or sea?").
 * Bubbles of fatty acids that are fed grow into threads, which gentle currents break into daughters, and what is inside is shared out: Zhu and Szostak 2009, PMC2669828.
 * Bubbles full of RNA swell and take fat from empty ones: Chen, Roberts and Szostak 2004, authors.library.caltech.edu/51686.
 * The last common ancestor of all life: about 4.2 billion years ago, lived without oxygen on hydrogen and carbon dioxide, among other living things, with an early defence against viruses: Moody and others 2024, PMC11383801. The paper leaves open where it lived, and the genes that let a cell remember a virus were not found in it.
 * Mats of microbes 3.48 billion years ago, oxygen in the air from about 2.4, cells with a nucleus by 1.85, ice over nearly all of the Earth twice between 720 and 635 million years ago and perhaps once long before (snowballearth.org/events.html), large soft bodies from about 580: en.wikipedia.org/wiki/Timeline_of_life.
 * Domes built by mats: Allwood and others 2006 on the Pilbara reef, 3.43 billion years old. Dickinsonia, up to 1.4 metres long, was an animal: Bobrovskiy and others 2018 (doi.org/10.1126/science.aat7228). Leaf-shaped fronds on a round foot stood beside it.
 * Green seas are a hypothesis: Matsuo and others 2025 (eurekalert.org/news-releases/1078185).
 *
 * Our guesses: every colour, the look of both worlds, the light in the vent (it was dark down there), that the three steps happened in one chimney, all speeds, the shape of the viruses, and that a cell this early could remember one.
 * The bubbles of the laboratory did not grow in sea water: such fats need water with little salt, or a mix of fats (PMC6027054). Their chains were shared out and not copied.
 */
export type Line = [at: number, when: string, text: string];

/** When the two worlds touch, when the picture goes to the new Earth, and the end of the film, in seconds. */
export const TOUCH = 15, DIVE = 58, FILM = 64;
export const FILM_WORDS: Line[] = [
  [0.8, 'About 4.5 billion years ago', 'Two young worlds circle the Sun, not far from each other.'],
  [4.6, 'About 4.5 billion years ago', 'One will become the Earth. The other we call Theia.'],
  [8.8, 'About 4.5 billion years ago', 'Theia may have been as big as Mars. Nobody knows for sure.'],
  [15.6, 'The impact', 'They meet at about 9 kilometres a second.'],
  [19.6, 'Within hours', 'Rock melts and is flung into space. Part of it falls back.'],
  [24.4, 'Within hours', 'In some computer models the Moon takes shape in hours. In others it gathers slowly, out of a ring of debris.'],
  [31.2, 'The new Moon', 'It hangs very close at first, and a day on Earth lasts only about six hours.'],
  [37.4, 'Millions of years pass', 'The Earth is a sea of molten rock under a sky of steam. Slowly, a crust forms.'],
  [44.6, 'Millions of years pass', 'Then it rains, and it does not stop for a very long time.'],
  [50, 'About 4.4 billion years ago', 'The first seas. Tiny crystals from Australia hint at water this early.'],
  [56, 'On the sea floor', 'Far below the waves, warm water seeps out of the rock.'],
];

/** The long way from the first cells to the Cambrian. Years are in millions. */
export const YEARS = 30;
export const YEARS_WORDS: [at: number, text: string][] = [
  [0.6, 'Cells spread through the sea. By 3.5 billion years ago they build slimy mats in the shallows.'],
  [5.5, 'Some learn to live on sunlight, and give off oxygen. It rusts the iron out of a sea that may have been green.'],
  [10.9, 'One cell comes to live inside another. Every animal and plant descends from such a pair.'],
  [15.7, 'At least twice, ice covers nearly the whole Earth.'],
  [19.7, 'After the ice, soft bodies appear, some of them longer than your arm.'],
  [24.2, 'Then animals begin to dig, to hunt and to grow shells. The Cambrian has begun.'],
];
/** The parts of the years that are seen from close by and not from space: from when to when, and what. */
export const LOOKS: [from: number, to: number, what: 'mats' | 'pair' | 'garden'][] = [[1.6, 5.4, 'mats'], [11, 15.4, 'pair'], [19.8, 24.1, 'garden']];
/** Who appears with the last line: one that digs, one that hunts, one in armour. When, and which picture. */
export const FIRST: [at: number, id: string][] = [[24.6, 'ottoia'], [25.5, 'anomalocaris'], [26.4, 'olenoides']];
/** What year it is at each moment: long stretches go by quickly, and the end takes its time. */
const COUNT: [number, number][] = [[0, 4200], [5, 3400], [10.4, 2000], [15.1, 1600], [15.6, 760], [16.2, 717], [19.2, 635], [21.5, 580], [25.4, 539], [YEARS, 539]];
export const yearAt = (t: number): number => { let i = 1; while (i < COUNT.length - 1 && COUNT[i][0] < t) i++; const [a, x] = COUNT[i - 1], [b, y] = COUNT[i]; return x + (y - x) * Math.max(0, Math.min(1, (t - a) / (b - a))); };
export const said = (million: number): string => million >= 1000 ? `${(million / 1000).toFixed(1)} billion years ago` : `${Math.round(million)} million years ago`;

/** The three steps to a living cell. */
export const STEPS = [
  { name: 'A bubble of fat', when: 'Deep in a vent on the sea floor', text: 'In warm water, fatty stuff closes into bubbles by itself. You are one of them. You are not alive yet.' },
  { name: 'A bubble with a message', when: 'Many bubbles later', text: 'Some bubbles trap chains that can be copied. A bubble with more chains pulls fat out of one with fewer.' },
  { name: 'A living cell', when: 'About 4.2 billion years ago', text: 'Now you feed on hydrogen from the rock, you copy yourself, and you pass it all on. Everything alive today comes from a cell like you.' },
];

export type Sure = 'fossil' | 'inferred' | 'guess';
export const REAL: [Sure, string, string][] = [
  ['fossil', 'Measured', 'Moon rock and Earth rock are nearly the same, and crystals 4.4 billion years old hint at early water.'],
  ['fossil', 'Seen in the laboratory', 'In some kinds of water, bubbles of fat grow into threads when fed, and a gentle current breaks them in two. Full ones take fat from empty ones. None has copied its own message yet, as far as we know.'],
  ['inferred', 'Worked out', 'The impact, from computer models. The ancestor of all life, from the genes of living things: it lived without oxygen, probably used hydrogen, and seems to have had a defence against viruses.'],
  ['guess', 'Not known', 'Where life began. A vent on the sea floor is one idea, and warm pools on land are another.'],
  ['guess', 'Our guess', 'That so early a cell could remember a virus. All colours and speeds too, and the light: it was dark down there.'],
];
