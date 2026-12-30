/**
 * Where each level takes place, on the Earth of its time. The maps and the positions come from tools/earth.py.
 *
 * Heights: Scotese and Wright 2018, PALEOMAP (doi.org/10.5281/zenodo.5460860, CC BY 4.0), the maps for 505 and 445 million years ago.
 * Positions and today's coastline: the plate model made with them (doi.org/10.5281/zenodo.10596610). Other models differ, by several
 * hundred kilometres or more this far back, so the latitudes are a reconstruction and not a measurement.
 *
 * Today's coastline is moved back in one piece, as a guide for the eye: its western parts really joined later, and
 * the rocks of the Burgess Shale were pushed inland when the Rockies rose, so the spot lies further out than the outline suggests.
 *
 * Our guesses: the colours of the land, the clouds, the fine shape of every coast, and the time of day.
 */
import type { PeriodId } from '../periods/period.ts';

export interface Place {
  /** File name of the map in public/earth. */
  map: string; age: string; name: string; today: string;
  /** The level it belongs to, when it was, in millions of years ago, and what the title says about it. */
  level: PeriodId; million: number; scene: string;
  /** Where the spot lay then, in degrees. */
  lat: number; lon: number;
  /** Depth in metres that the water near the spot is coloured by, where the level knows better than the coarse map; 0 to follow the map. */
  depth: number;
  /** Which side the camera swings in from, in radians: 0 is from the south, positive from the east. */
  side: number;
  /** Colours just under the surface, above and below, for the moment of going in. */
  water: [string, string];
  /** Lands to name while the whole Earth is in view. */
  lands: { name: string; lat: number; lon: number }[];
  /** What is said on the way down: when, in seconds, and the words. */
  words: [number, string][];
}
export const PLACES: Record<string, Place> = {
  burgess: {
    map: 'cambrian.png', age: 'About 505 million years ago', name: 'The Burgess Shale', today: 'Today: mountains in British Columbia, Canada', level: 'cambrian', million: 505, scene: 'Dim, calm water over soft mud at the edge of the deep, in what is now Canada.', lat: 1.31, lon: -79.51, depth: 0, side: 1.15, water: ['#1d5a63', '#071d22'],
    lands: [{ name: 'Laurentia', lat: -17, lon: -72 }, { name: 'Siberia', lat: -9, lon: 2 }, { name: 'Baltica', lat: -50, lon: -10 }, { name: 'Gondwana', lat: -66, lon: -110 }],
    words: [
      [0.5, 'This is the Earth of the Cambrian. The lands are bare rock and sand, and nearly all animals live in the sea.'],
      [4.2, 'The glowing line is the coast of today’s North America. It lay on its side, mostly south of the equator, with much of it under shallow sea.'],
      [9.2, 'We are going to its far edge, where the shallow sea drops away into the deep ocean.'],
      [12.8, 'The mud down there will one day be the Burgess Shale, high in the Rocky Mountains.'],
    ],
  },
  ohio: {
    map: 'ordovician.png', age: 'About 446 million years ago', name: 'Caesar Creek', today: 'Today: southwest Ohio, USA', level: 'ordovician', million: 446, scene: 'A bright, shallow sea full of shells, over what is now Ohio.', lat: -24.53, lon: -56.37, depth: 23, side: 1.35, water: ['#6fc4b4', '#17544f'],
    lands: [{ name: 'Laurentia', lat: -8, lon: -42 }, { name: 'Siberia', lat: 21, lon: 8 }, { name: 'Baltica', lat: -26, lon: 11 }, { name: 'Gondwana', lat: -62, lon: -105 }],
    words: [
      [0.5, 'This is the Earth of the late Ordovician. The first small plants may have reached the land, but the sea is still where most life is.'],
      [4.2, 'The glowing line is the coast of today’s North America. The sea stands so high that most of it is under water.'],
      [9.2, 'We are going to a warm, shallow sea south of the equator, over what is now Ohio.'],
      [12.8, 'The water here is only about 20 to 25 metres deep, and storms can stir it to the bottom.'],
    ],
  },
};
