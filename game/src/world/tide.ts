import { uniform } from 'three/tsl';
/** How high the water stands in a level on land, shared by its light, its ground and its surface. Far below everything where there is none. */
export const TIDE = { level: uniform(-1e6), /** How muddy the water is: 1 as the level has it, 3 for a flood in which one sees three times less far. */ murk: uniform(1), /** 1 for water brown with mud, 0 for its usual colour. */ brown: uniform(0), /** 1 for a flood so full of silt that the water itself is brown, in a lake that is green or blue otherwise. */ silty: uniform(0) };
