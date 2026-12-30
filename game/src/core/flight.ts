import { clamp, lerp, smooth } from './noise.ts';

/** The flight from space down to one spot on the sea, free of graphics so that it can be tested. Lengths are in km, angles in radians. */
export const EARTH = 6371;
/** Seconds spent looking at the whole Earth, falling towards the spot, and in all. */
export const LOOK = 6, FALL = 11, FLIGHT = LOOK + FALL;
/** Where the clouds hang, and how low the camera gets before it goes under. */
export const CLOUDS = 6, SURFACE = 0.012;

export type Vec = [number, number, number];
/** A direction on the globe, with the North Pole along +y and longitude 0 along +z. */
export const onGlobe = (lat: number, lon: number): Vec => { const a = lat * Math.PI / 180, o = lon * Math.PI / 180; return [Math.cos(a) * Math.sin(o), Math.sin(a), Math.cos(a) * Math.cos(o)]; };
/** East, up and south at a spot: the frame the flight is worked out in, with the spot itself at the origin. */
export function frame(lat: number, lon: number): { east: Vec; up: Vec; south: Vec } {
  const a = lat * Math.PI / 180, o = lon * Math.PI / 180;
  return { east: [Math.cos(o), 0, -Math.sin(o)], up: onGlobe(lat, lon), south: [Math.sin(a) * Math.sin(o), -Math.cos(a), Math.sin(a) * Math.cos(o)] };
}

/** Where the globe stands in the picture while it is far off, in half-screens to the right and up, to leave room for the words. */
export const ASIDE = (aspect: number): [number, number] => aspect > 1.2 ? [0.34, 0.06] : aspect < 1 ? [0, 0.42] : [0, 0];

/** How far out the whole Earth fits in a picture with these half-angles of view. */
export const outside = (half: number): number => EARTH / Math.sin(half * 0.8) - EARTH;

/** Camera height at a time, starting from `far`. Each second of the fall divides it by about the same number, so that it never seems to stop. */
export function height(time: number, far: number): number {
  const drift = 1 - 0.07 * smooth(0, LOOK * 1.6, time), u = clamp((time - LOOK) / FALL);
  // Eases in, then keeps its pace to the end: a dive, not a landing.
  const fall = u < 0.3 ? u * u / 0.6 : u - 0.15; return far * drift * Math.exp(Math.log(SURFACE / (far * 0.93)) * fall / 0.85);
}

/** The camera at a time, in the frame of the spot: where it is, its true height, and how far round the globe it stands from the spot. */
export function camera(time: number, far: number, side: number): { at: Vec; height: number; away: number } {
  const h = height(time, far), turn = 1 - smooth(-3, LOOK + FALL * 0.42, time);
  // From far off it swings round the globe; lower down it hangs back a little, so that the horizon comes into view.
  const lean = lerp(0.35, 1.15, smooth(3000, 60, h)), away = 0.5 * turn + (lean * h) / (1 + h / 1600) / EARTH;
  const way = lerp(0, side, turn), x = Math.sin(way), z = Math.cos(way), r = EARTH + h;
  // 1 - cos written with a sine, so that nothing is lost when the camera is metres from the water.
  return { at: [r * Math.sin(away) * x, h - r * 2 * Math.sin(away / 2) ** 2, r * Math.sin(away) * z], height: h, away };
}
