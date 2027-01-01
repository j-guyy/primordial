/**
 * The time line of the title page: the periods since the first large animals, and how the Earth looked in each.
 *
 * Dates of the periods: International Chronostratigraphic Chart 2026/06 (stratigraphy.org).
 * Maps: Scotese and Wright 2018, one every 5 million years, made by tools/timeline.py. The paths of the lands come from the plate model made with them.
 * First land plants about 470 million years ago (spores), Pangaea from about 335 to 175: Wikipedia, "Timeline of plant evolution" and "Pangaea".
 * No map goes back further than 540 million years, so the globe stands still before that, and the words say so. The line begins at 560, as the best-known beds with large animals in Australia and Russia are about 560 to 550 million years old (the White Sea assemblage, en.wikipedia.org/wiki/Ediacaran_biota).
 * Ice of the Carboniferous and Permian about 360 to 260 million years ago, Antarctica from about 35: Earle, Physical Geology.
 *
 * Oldest wildfires: charcoal about 430 million years old, from Wales and Poland (eurekalert.org/news-releases/955967).
 * Days in a year: 400 to 420, counted in growth lines of fossils 350 to 520 million years old. The counts are rough (Williams 2000, Reviews of Geophysics 38, doi.org/10.1029/1999RG900016).
 *
 * Our guesses: the colours, where it was green, and how far the ice reached. The ice of the late Ordovician is put in for its last few million years only.
 */
import LANDS from './lands.json' with { type: 'json' };
import { PLACES, type Place } from './places.ts';

/** Where the line begins, in millions of years ago. */
export const OLDEST = 560;
export interface Age { name: string; from: number; to: number; color: string; tale: string }
export const AGES: Age[] = [
  { name: 'Ediacaran', from: 635, to: 538.8, color: '#8c7a4e', tale: 'The oldest known large animals live on the sea floor. They are soft, without shells or claws, and no hunter of big prey is known. The globe shows the very end of this time, as its maps go no further back.' },
  { name: 'Cambrian', from: 538.8, to: 486.85, color: '#5f8a5a', tale: 'Most of the big groups of animals appear, and nearly all of them live in the sea. No plants grow on land yet, at most thin crusts of tiny living things.' },
  { name: 'Ordovician', from: 486.85, to: 443.1, color: '#2f8f7f', tale: 'High, warm seas cover much of the continents and fill with shells. The first small plants reach the land. It ends in an ice age and a mass extinction.' },
  { name: 'Silurian', from: 443.1, to: 419.62, color: '#7fae9f', tale: 'Life recovers in warm seas, and fish with jaws spread. On land, small plants with veins stand up along the water. The oldest known traces of wildfire are from this time.' },
  { name: 'Devonian', from: 419.62, to: 358.86, color: '#b98a4a', tale: 'Fish of every kind fill the seas. The first forests grow, and animals with four legs appear.' },
  { name: 'Carboniferous', from: 358.86, to: 298.9, color: '#5d8f93', tale: 'Swamp forests grow that will become coal. The lands are joining into one, Pangaea, and ice spreads over the south.' },
  { name: 'Permian', from: 298.9, to: 251.902, color: '#b4573d', tale: 'Nearly all the land is one continent, Pangaea. It ends with the worst mass extinction known, which killed most kinds of animals in the sea.' },
  { name: 'Triassic', from: 251.902, to: 201.4, color: '#7d5386', tale: 'Life slowly recovers on Pangaea. The first dinosaurs and the first mammals appear.' },
  { name: 'Jurassic', from: 201.4, to: 143.1, color: '#3f86a8', tale: 'Pangaea begins to break up. Giant dinosaurs walk the land, and the first birds appear.' },
  { name: 'Cretaceous', from: 143.1, to: 66, color: '#7f9e4b', tale: 'The Atlantic Ocean opens, and flowering plants spread. It ends with a mass extinction. Of the dinosaurs, only birds live on.' },
  { name: 'Paleogene', from: 66, to: 23.04, color: '#c08552', tale: 'Mammals spread and grow large, and some go back to the sea as whales. Ice begins to build on Antarctica.' },
  { name: 'Neogene', from: 23.04, to: 2.58, color: '#c9a63f', tale: 'Grasslands spread, and the Earth cools. In Africa, our own line parts from the other apes.' },
  { name: 'Quaternary', from: 2.58, to: 0, color: '#d9cf9a', tale: 'Ice sheets grow and shrink in the north. Our own species appears about 300,000 years ago.' },
];
export const ageAt = (t: number): Age => AGES.find((a) => t > a.to) ?? AGES[AGES.length - 1];
export const spoken = (t: number): string => Math.round(t) === 0 ? 'Today' : `${Math.round(t)} million years ago`;

/** How long a year was, for the times it has been counted for. */
export const yearAt = (t: number): string => t >= 350 && t <= 520 ? 'Days were shorter: about 400 to 420 in a year' : '';

/** Places that can be visited in this period, and the one nearest in time to a moment. */
export const placesIn = (a: Age): [string, Place][] => Object.entries(PLACES).filter(([, p]) => p.million <= a.from && p.million > a.to);
export const nearest = (t: number): string => Object.entries(PLACES).reduce((best, e) => Math.abs(e[1].million - t) < Math.abs(best[1].million - t) ? e : best)[0];

/** Reads a value off a list of [time, value], straight between the entries. */
function read(list: [number, number][], t: number): number {
  const i = list.findIndex(([at]) => at >= t); if (i < 0) return list[list.length - 1][1]; if (i === 0) return list[0][1];
  const [a, x] = list[i - 1], [b, y] = list[i]; return x + (y - x) * (t - a) / (b - a);
}
const SOUTH: [number, number][] = [[0, 61], [14, 62], [32, 66], [36, 95], [258, 95], [268, 76], [285, 60], [320, 57], [340, 72], [362, 95], [439, 95], [443, 72], [446, 74], [450, 95]];
const NORTH: [number, number][] = [[0, 75], [2.6, 77], [8, 95]];
/** The latitude from which the land is under ice, in the south and in the north; 95 for none. */
export const iceAt = (t: number): [number, number] => [read(SOUTH, t), read(NORTH, t)];

export interface Land { name: string; from: number; to: number; path: number[][] }
/** The lands, each with its name. The first is North America under all its names, which the view follows. */
export const [HOME, ...NAMED] = LANDS as Land[];
/** Where a land lay, as latitude and longitude. Its path has a point every 5 million years, starting from the youngest. */
export function along(l: Land, t: number): [number, number] {
  const k = Math.max(0, Math.min(l.path.length - 1, (t - 5 * Math.floor(l.to / 5)) / 5)), i = Math.min(Math.floor(k), l.path.length - 2), f = k - i, a = l.path[i], b = l.path[i + 1];
  const turn = ((b[1] - a[1] + 540) % 360) - 180; return [a[0] + (b[0] - a[0]) * f, a[1] + turn * f];
}

/** The two maps to show at a moment and how far to go from the first to the second, out of those that have arrived. */
export function between(have: Iterable<number>, t: number): [number, number, number] | null {
  let a = -1, b = Infinity; for (const x of have) { if (x <= t && x > a) a = x; if (x >= t && x < b) b = x; }
  if (a < 0 && b === Infinity) return null; if (a < 0) return [b, b, 0]; if (b === Infinity || a === b) return [a, a, 0]; return [a, b, (t - a) / (b - a)];
}
