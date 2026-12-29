import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { fbm, lerp, smooth } from '../core/noise.ts';

/**
 * Ottoia prolifica, a burrowing priapulid worm: a ringed trunk, a toothed snout that turns inside out,
 * and a ring of hooks near the tail. One unit long, lying along z with the snout forwards.
 * The curve is applied in the shader, so one shape serves every worm.
 */
const RADIUS = 0.062;

function radius(t: number): number { // t runs from tail (0) to the front of the snout (1)
  const trunk = RADIUS * (0.72 + 0.28 * smooth(0, 0.25, t)) * Math.sqrt(smooth(-0.004, 0.03, t));
  const neck = lerp(1, 0.6, smooth(0.8, 0.84, t)) * lerp(1, 1.35, smooth(0.86, 0.92, t)) * lerp(1, 0.42, smooth(0.93, 0.995, t));
  return trunk * neck * (t < 0.81 ? 1 + 0.035 * Math.cos(t * Math.PI * 2 * 46) : 1);
}

export function buildOttoia(): THREE.BufferGeometry {
  const rings = 260, sides = 20, pos: number[] = [], col: number[] = [], uv: number[] = [], idx: number[] = [];
  const skin = new THREE.Color(0xa8705a), pale = new THREE.Color(0xd9a98c), dark = new THREE.Color(0x4a2620), c = new THREE.Color();
  for (let i = 0; i <= rings; i++) for (let k = 0; k <= sides; k++) {
    const t = i / rings, q = (k / sides) * Math.PI * 2, r = i === rings ? 0.004 : radius(t);
    pos.push(Math.cos(q) * r, Math.sin(q) * r, t - 0.5); uv.push(k / sides, t * 6);
    // The dark thread down the middle is the mud-filled gut, which often shows in the fossils.
    c.copy(skin).lerp(pale, smooth(0.35, 0.7, fbm(Math.cos(q) + 9, t * 14 + Math.sin(q), 3, 6))).lerp(dark, 0.3 * (0.5 - 0.5 * Math.cos(t * Math.PI * 2 * 46)) * (t < 0.81 ? 1 : 0) + 0.3 * smooth(0.85, 1, t));
    col.push(c.r, c.g, c.b);
  }
  for (let i = 0; i < rings; i++) for (let k = 0; k < sides; k++) { const a = i * (sides + 1) + k, b = a + 1, d = a + sides + 1, e = d + 1; idx.push(a, b, d, b, e, d); }
  const body = new THREE.BufferGeometry(); body.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); body.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); body.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  body.setIndex(idx); body.computeVertexNormals();
  const parts = [body.toNonIndexed()];
  const hook = (t: number, q: number, length: number, thick: number, back: number) => {
    const g = new THREE.ConeGeometry(thick, length, 4).translate(0, length / 2, 0).rotateX(back), r = radius(t) * 0.94, n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) a.set([dark.r, dark.g, dark.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    parts.push(g.translate(0, r, t - 0.5).rotateZ(q).toNonIndexed());
  };
  for (let row = 0; row < 7; row++) for (let k = 0; k < 14; k++) hook(0.86 + row * 0.018, ((k + (row % 2) / 2) / 14) * Math.PI * 2, 0.017 - row * 0.0012, 0.0034, -0.9); // 28 rows of hooks around the snout
  for (let k = 0; k < 8; k++) hook(0.05, ((k + 0.5) / 8) * Math.PI * 2, 0.026, 0.005, 0.7);
  return mergeGeometries(parts);
}
