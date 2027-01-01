import * as THREE from 'three/webgpu';
import { cameraPosition, float, frontFacing, positionWorld, screenCoordinate, smoothstep, uniform } from 'three/tsl';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type N = any;

/** What stands between the lens and the animal: `part` is how far it has been thinned out, 0 to 1. */
export const veil = { part: uniform(0), at: uniform(new THREE.Vector3()), wide: uniform(1) };

/** `through` is for a hollow thing, such as a log: its far wall goes too, or else one would look into a dark hole. Thins out something that may stand in front of the animal, in a round window about it, so that the player never loses sight of it, and right before the lens. Shadows stay whole. */
export function parts(m: THREE.NodeMaterial, through = false): void {
  const line = (veil.at as N).sub(cameraPosition) as N, far = line.length() as N, way = line.div(far) as N, off = (positionWorld as N).sub(cameraPosition) as N, deep = off.dot(way) as N, aside = off.sub(way.mul(deep)).length().mul(far).div(deep.max(1e-3)) as N;
  const k = smoothstep(veil.wide.mul(1.7) as N, veil.wide.mul(1.2) as N, aside).mul((through ? (frontFacing as N).select(smoothstep(far.sub(veil.wide.mul(0.05)), far.sub(veil.wide.mul(0.45)), deep), float(1)) : smoothstep(far.sub(veil.wide.mul(0.05)), far.sub(veil.wide.mul(0.45)), deep))).max(smoothstep(veil.wide.mul(0.6) as N, veil.wide.mul(0.4) as N, off.length())).mul(veil.part).mul(1.02) as N;
  const s = screenCoordinate as N, grain = s.x.floor().mul(0.06711056).add(s.y.floor().mul(0.00583715)).fract().mul(52.9829189).fract() as N;
  (m as N).maskNode = k.lessThanEqual(grain.max(0.002)); (m as N).maskShadowNode = (float(1) as N).greaterThan(0);
}
