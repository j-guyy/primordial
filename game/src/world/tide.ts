import { uniform } from 'three/tsl';
/** How high the water stands in a level on land, shared by its light, its ground and its surface. Far below everything where there is none. */
export const TIDE = { level: uniform(-1e6) };
