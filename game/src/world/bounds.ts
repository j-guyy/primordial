/**
 * How far the Cambrian sea goes, as distances from the middle in cm. No graphics here, so that hunts can be simulated in tests.
 * A small animal needs about a minute and a half at a walk to get from the middle to the edge, and most never see it.
 */
export const SMALL = 400, BIG = 800;
/** Everything but the player keeps this far inside the edge. */
export const HOME = SMALL - 15;

/**
 * There is no wall at the edge, but a current that grows stronger towards it and carries the animal back.
 * Returns the new distance from the middle. `reach` is how wide the band of current is, `strength` its speed at the edge in cm/s.
 */
export function drifted(d: number, edge: number, reach: number, strength: number, dt: number): number {
  const into = d - (edge - reach); return into <= 0 ? d : Math.min(edge, d - (into / reach) ** 2 * strength * dt);
}
