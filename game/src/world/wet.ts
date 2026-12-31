import { float, mix, normalWorldGeometry, positionWorld, smoothstep, texture, vec3 } from 'three/tsl';
import { maskTexture } from './textures.ts';

/**
 * How much a surface bends light compared with the water around it. In air, shell and skin have about 1.5 and shine. Water has 1.33 itself, so
 * under water the same surfaces reflect only a few parts in a thousand and look matt, with colour instead of gloss. We keep a little more than that.
 */
export const HIDE = 1.24;
/** Eyes, which still have to catch the light. */
export const EYE = 1.62;
/** Smooth, wet and living skin. */
export const SOFT = 1.3;

/** How much light reaches into the hollows of a painted surface: the blue of its texture, as a factor around 1. */
export const hollow = (blue: any, strength = 1): any => blue.sub(0.5).mul(1.7 * strength).add(1).clamp(0.25, 1.5);

/**
 * Mud that has settled on whatever stands or lies on the sea floor: most on what faces up, in patches, and all round where it leaves the mud.
 * `foot` is 1 at the ground and 0 where it stands clear of it. `span` is the size of the patches.
 */
export function settled(colour: any, mud: [number, number, number], much: number, span: number, foot: any = float(0)): any {
  const p = positionWorld as any, patch = texture(maskTexture(256), p.xz.add(p.y.mul(0.6)).div(span) as any) as any, up = smoothstep(0.35, 0.95, (normalWorldGeometry as any).y.abs()), lie = up.mul(smoothstep(0.2, 0.75, patch.g.add(patch.a.sub(0.5).mul(0.5)))).mul(much).max(foot.mul(patch.a.mul(0.6).add(0.5))).clamp(0, 0.92);
  return mix(colour, vec3(...mud).mul(patch.a.mul(0.5).add(0.75)), lie);
}
