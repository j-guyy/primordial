/**
 * What the Earth shows between two levels: the way from the Cambrian to the Ordovician, and what came after the last storm in Ohio.
 *
 * Seas: late Ordovician sea level fell by 50 to 100 m or more as the ice grew (Bartlett and others, 2018, PMC6003337, who also list older estimates of 70 to 150 m).
 * Losses: roughly three quarters or more of the species in the sea (doi.org/10.1093/nsr/nwad319; Bartlett and others give about 85%), in two blows about a million years apart.
 * Rise of life: the number of families of sea animals about tripled (Wikipedia, "Great Ordovician Biodiversification Event"). Its causes are disputed; cooling is one (doi.org/10.1038/s41467-025-66316-4).
 * Asteroid and ring: Tomkins and others, 2024 (research.monash.edu, "Evidence suggesting that Earth had a ring in the Ordovician"), from 21 craters close to the equator of the time. Doubts: eos.org, "A close asteroid encounter may have once given Earth a ring".
 *   Over 130 fossil meteorites from Kinnekulle in Sweden: Schmitz, 2019 (communities.springernature.com). How wide the ring was, how thick and how it looked is our guess.
 * Shells: remains of shells and skeletons are under 5% of the rock in the later Cambrian and about 15% in the Ordovician after its first age, in North America (Pruss and others, 2010, doi.org/10.2110/palo.2009.p09-101r).
 *   Shell beds also grow thicker, wider and more common (Li and Droser 1999, Paleontological Society Special Publications 9). The groups with hard parts were nearly all there by the end of the Cambrian.
 * Soft animals: fossils from Fezouata in Morocco show that kinds known from the Cambrian lived on wherever the mud could keep them (Van Roy and others, 2010, doi.org/10.1038/nature09038).
 * Missing rock: about 12 million years in Ohio (Caesar Creek guide, core.ac.uk/download/159564173.pdf).
 * Causes of the extinction: cooling and falling seas, and water short of oxygen in both blows (Liu and others, 2026, doi.org/10.1093/nsr/nwag616; phosphorus: doi.org/10.1038/s41467-026-70701-y).
 * Our guesses: how far the ice reached, which coasts fell dry, and the colours. The map of the shallows is too coarse for 100 m to show, so the picture lowers the sea by 160 m.
 */
/** One stretch of the way. Each pair goes from the first value to the second. */
export interface Leg {
  long: number; age: [number, number]; /** The point to look at: a latitude and longitude, or over North America. */ over: 'home' | [number, number];
  /** Latitude in the south from which land is under ice, instead of what the time line says. */ ice?: [number, number]; /** How far the sea has fallen, in metres. */ fall?: [number, number]; /** Seconds into this stretch at which the ring of rubble begins to spread. */ ring?: number;
  words: [number, string][];
}
/** When the asteroid is about to break up, in millions of years ago. */
export const RING = 467;
/** From the time of an older place to the last calm before life multiplies. */
export const rising = (from: number): Leg[] => [{ long: 13, age: [from, RING], over: 'home', words: [[0.6, 'The sea floor you knew is mud now, on its way to becoming rock. Millions of years go by.'], [6.4, 'Laurentia, the heart of today’s North America, lies across the equator. Warm, shallow seas creep over it.']] },
  { long: 19, age: [RING, 464], over: [24, -75], ring: 6, words: [[0.6, 'About 466 million years ago an asteroid breaks up. Pieces of it rain down on the Earth.'], [5.4, 'An idea from 2024: one big piece came too close, was torn apart, and spread into a ring like Saturn’s.'], [11.6, 'Other scientists are not convinced. But the meteorites are real: over 130 were found in a quarry in Sweden.']] },
];
/** What is said while the sea floor fills. */
export const BLOOM = { long: 26, age: [464, 446] as [number, number], words: [[0.6, 'Life multiplies. Moss animals, horn corals, sea lilies and shells of every kind spread over the sea floor.'], [5.6, 'Within tens of millions of years, the number of animal families in the sea about triples.'], [10.2, 'Trilobites already had hard shells in the Cambrian. But now shells pile up: they make up about three times as much of the rock.'], [16.4, 'Soft animals live on too. Most rot away, so they seldom leave a fossil.'], [21, 'Why life grew so rich is still argued about. Slow cooling of the sea may have helped.']] as [number, string][] };
export const AFTER: Leg[] = [
  { long: 7, age: [446, 445.2], over: 'home', words: [[0.6, 'This is the Earth of your last storm. The sea still covers most of what will be North America.']] },
  { long: 11, age: [445.2, 444], over: [-72, -100], ice: [88, 60], words: [[0.6, 'But the Earth is cooling. Around the South Pole, ice grows over the great land of Gondwana.'], [6, 'How far it reached is our guess. Its marks are found today in the Sahara.']] },
  { long: 11, age: [444, 443.4], over: 'home', ice: [60, 60], fall: [0, 160], words: [[0.6, 'So much water is locked up in ice that the sea falls by 50 to 100 metres, perhaps more.'], [6, 'The shallow sea over Ohio drains away. Which coasts fell dry is our guess.']] },
  { long: 16, age: [443.4, 443], over: 'home', ice: [60, 64], fall: [160, 160], words: [[0.6, 'In two blows, about a million years apart, roughly three quarters or more of the species in the sea die out.'], [5.8, 'Cold and falling seas were long blamed for it. Newer studies find that the water also ran short of oxygen.'], [11.6, 'Trilobites live on, but far fewer kinds of them.']] },
  { long: 10, age: [443, 431], over: 'home', ice: [64, 95], fall: [160, 0], words: [[0.6, 'The ice melts and the sea comes back. In Ohio, about 12 million years are missing from the rock.'], [5.6, 'The next chapter is the Silurian. Life starts again from those that were left.']] },
];
/** Which leg a moment falls in, and how far along it is, 0 to 1. Null once the way is over. */
export function legAt(legs: { long: number }[], time: number): [number, number] | null { for (let i = 0; i < legs.length; i++) { if (time < legs[i].long) return [i, time / legs[i].long]; time -= legs[i].long; } return null; }
