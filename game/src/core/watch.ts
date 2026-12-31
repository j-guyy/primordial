/** Tells a test tool how every animal is held each time it is drawn (tools/motion.cjs). In the game nobody listens, and it costs nothing. */
export interface Held { x: number; y: number; z: number; length: number; yaw: number; pitch: number; /** How far along its limbs or tail are in their beat, in radians; NaN if it keeps that to itself. */ phase: number; effort: number; act: number; bend: number; roll: number }
export const watch: { see: ((by: object, i: number, h: Held) => void) | null } = { see: null };
