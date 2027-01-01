import type { Lens, Thicket } from '../../src/game/thicket.ts';

/** A lens behind the body, as in the game (LENS=1), for lives that no browser plays: it proves that nobody waits for ever for a spot out of its sight. */
export const follow = (T: Thicket): (() => Lens) => { let yaw = 0; return () => { const p = T.body.p, L = T.life.length, a = T.yaw; yaw += Math.atan2(Math.sin(a - yaw), Math.cos(a - yaw)) * 0.06; const s = Math.sin(yaw), c = Math.cos(yaw); return { x: p[0] - s * L * 2.4, y: p[1] + L, z: p[2] - c * L * 2.4, way: [s * 0.94, -0.34, c * 0.94], wide: 0.5774, tall: 0.3249 }; }; };
