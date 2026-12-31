import type { Note } from './creatures.ts';

const GUIDE: [string, string] = ['Caesar Creek guide, Ohio', 'https://core.ac.uk/download/159564173.pdf'], EURYPTERIDS: [string, string] = ['Ohio Geological Survey, GeoFacts 34', 'https://dam.assets.ohio.gov/image/upload/ohiodnr.gov/documents/geology/GF34_Peter_2021.pdf'];

/** What the open rock teaches in Ohio: the same for every animal, then what is special about each. */
export const OHIO_NOTES: Note[] = [
  { text: 'This sea floor was ruled by storms. Whole trilobites in one Ohio bed show that mud stirred up by storms must have covered them within hours to weeks, close to where they lived. How fast it came, and how it looked, is our guess.', evidence: 'inferred', source: ['Hunda and others, 2006', 'https://trilobyte.ucr.edu/sites/g/files/rcwecm4886/files/2020-07/hundaetal2006.pdf'] },
  { text: 'Here shells survive and soft parts almost never do. The Burgess Shale is the other way round: it is famous for legs, gills and guts.', evidence: 'fossil', source: GUIDE },
  { text: 'The rock is a stack of thin beds, limestone full of shells between layers of shale. The cliff at Caesar Creek was cut to let flood water past a dam.', evidence: 'fossil', source: GUIDE },
  { text: 'A few million years after you, ice spread over the lands around the South Pole and the sea fell by at least about 50 metres. About 85 in every 100 species in the sea died out.', evidence: 'fossil', source: ['Bartlett and others, 2018', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC6003337'] },
  { text: 'The top of Mount Everest was once the floor of an Ordovician sea too. The rock up there is about 470 million years old and holds bits of trilobites and sea lilies.', evidence: 'fossil', source: ['Montana State University', 'https://www.montana.edu/everest/facts/summit-limestone.html'] },
];
export const OHIO_REMAINS: Record<string, { name: string; note: Note }> = {
  isotelus: { name: 'Isotelus maximus', note: { text: 'A whole Isotelus is rare. Most fossils are pieces, often of shells that were shed in a moult. Your legs and feelers are gone, because only the shell was hard.', evidence: 'fossil', source: ['Ohio Geological Survey, GeoFacts 6', 'https://dam.assets.ohio.gov/image/upload/ohiodnr.gov/documents/geology/GF6_Shrake_2023.pdf'] } },
  treptoceras: { name: 'Treptoceras duseri', note: { text: 'What is left of shells like yours is mostly a cast of the inside, turned to the mineral calcite. The animal itself has never been found. That is why nobody knows how many arms you had.', evidence: 'fossil', source: ['US Geological Survey, Paper 1066-P', 'https://pubs.usgs.gov/pp/1066p/report.pdf'] } },
  megalograptus: { name: 'Megalograptus williamsae', note: { text: 'Your skin had no minerals in it, so it rarely lasted. What is left is thin and dark, pressed flat. Only pieces of your species are known. A whole one like this would be a first.', evidence: 'fossil', source: EURYPTERIDS } },
};
export const OHIO_PLACE = 'Around you lie shells of <i>Rafinesquina</i>, twigs of moss animals and rings from the stems of sea lilies. Caesar Creek is a state park in southwest Ohio. You can look for fossils there yourself, by hand and under the park’s rules.';
export const OHIO_SOURCE: [string, string] = ['Caesar Creek State Park', 'https://en.wikipedia.org/wiki/Caesar_Creek_State_Park'];
