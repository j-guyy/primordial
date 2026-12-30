/** Where each level takes place, on the Earth of its time. */
export interface Place {
  /** File name of the map in public/earth. */
  map: string; age: string; name: string; today: string;
  /** Where the spot lay then, in degrees, from the same plate model as the map. */
  lat: number; lon: number;
  /** Which side the camera swings in from, in radians: 0 is from the south, positive from the east. */
  side: number;
  /** Lands to name while the whole Earth is in view. */
  lands: { name: string; lat: number; lon: number }[];
  /** What is said on the way down: when, in seconds, and the words. */
  words: [number, string][];
}
export const PLACES: Record<string, Place> = {
  burgess: { map: 'cambrian.png', age: 'About 505 million years ago', name: 'The Burgess Shale', today: 'Today: the mountains of British Columbia, Canada', lat: 5, lon: -60, side: -0.7, lands: [], words: [[0.6, 'a']] },
  ohio: { map: 'ordovician.png', age: 'About 446 million years ago', name: 'Caesar Creek', today: 'Today: farmland in southwest Ohio, USA', lat: -20, lon: -60, side: 0.6, lands: [], words: [[0.6, 'a']] },
};
