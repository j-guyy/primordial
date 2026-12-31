import * as THREE from 'three/webgpu';
import { attribute, cameraPosition, cameraViewMatrix, float, mix, normalWorldGeometry, positionWorld, sin, smoothstep, texture, vec2, vec3, vec4 } from 'three/tsl';
import { clamp, fbm, noise2, smooth } from '../core/noise.ts';
import { hashTexture, maskTexture, mudTexture } from './textures.ts';
import { hollow } from './wet.ts';
import type { Floor } from './terrain.ts';

/** A level sea floor that storms have worked over: long low swells, with small lumps on top. */
function height(x: number, z: number): number {
  const X = x + 9000, Z = z + 9000;
  const swell = (fbm(X / 420, Z / 420, 2, 2) - 0.5) * 46, hummock = (fbm(X / 74, Z / 74, 2, 12) - 0.5) * 8.5, lumps = (fbm(X / 13, Z / 13, 2, 22) - 0.5) * 1.5;
  return swell + hummock + lumps + shellCover(x, z) * 0.9;
}

/** Where shells pave the floor, 0 to 1. They lie in patches and streaks, as storms leave them. */
export function shellCover(x: number, z: number): number {
  const X = x + 9000, Z = z + 9000, bend = (noise2(X / 210, Z / 210, 63) - 0.5) * 90;
  return clamp(smooth(0.43, 0.6, fbm((X + bend) / 165, (Z - bend) / 105, 3, 71)) + 0.24 * smooth(0.45, 0.7, noise2(X / 38, Z / 38, 77)));
}

/**
 * Pale lime mud, with broken shells wherever `cover` says so. A fresh furrow shows the blue-grey mud below. Every few metres the ground changes:
 * storms left sheets of pale silt in ripples, and between them lies firm, dark mud under a green film. Where each lies is our guess.
 */
function marl(size: number): THREE.MeshStandardNodeMaterial {
  const m = new THREE.MeshStandardNodeMaterial(), mud = mudTexture(size), mask = maskTexture(size), hash = hashTexture(size), p = positionWorld.xz;
  const a = texture(mud, p.div(27)), b = texture(mud, p.yx.div(7.7).add(0.37)), c = texture(mud, p.div(113).add(0.2)), big = texture(mask, p.div(310)), mid = texture(mask, p.yx.div(97).add(0.31));
  const place = texture(mask, p.div(2300).add(0.13)), torn = mid.a.sub(0.5).mul(0.22).add(big.a.sub(0.5).mul(0.12)), far = positionWorld.sub(cameraPosition).length();
  const sand = smoothstep(0.55, 0.66, place.g.add(torn)), firm = smoothstep(0.45, 0.33, place.g.add(torn));
  // Ripples bend, fork and fade out in patches; far off they would only flicker.
  const phase = p.x.mul(0.36).add(p.y.mul(0.2)).add(c.a.mul(5.5)).add(big.g.mul(9)), waves = sand.mul(smoothstep(0.15, 0.45, mid.g)).mul(smoothstep(420, 130, far)), crest = sin(phase);
  const dug = smoothstep(0.25, 1.8, attribute('dug', 'float')), cover = attribute('cover', 'float');
  const one = texture(hash, p.div(38)), two = texture(hash, p.yx.div(23).add(0.43)), pile = one.a.max(two.a.mul(0.9)), top = smoothstep(0, 0.06, one.a.sub(two.a.mul(0.9)));
  // Where there are only a few shells, the highest ones stick out of the mud first.
  const shell = smoothstep(float(0.98), float(1.04), pile.mul(0.75).add(cover.mul(0.95)).add(a.a.sub(0.5).mul(0.22)).sub(sand.mul(0.2))).mul(smoothstep(0.1, 0.2, pile)).mul(float(1).sub(dug));
  const tone = a.a.mul(0.45).add(b.a.mul(0.3)).add(big.g.mul(0.4)), soft = mix(vec3(0.15, 0.135, 0.1), vec3(0.34, 0.31, 0.235), smoothstep(0.3, 0.9, tone)).mul(mid.a.mul(0.3).add(0.85)), blue = mix(vec3(0.075, 0.085, 0.085), vec3(0.15, 0.16, 0.15), a.a);
  const film = smoothstep(0.45, 0.75, mid.r.add(a.a.sub(0.5).mul(0.5))).mul(0.4), silt = mix(soft, vec3(0.44, 0.375, 0.26).mul(tone.mul(0.5).add(0.68)), sand.mul(0.8)).mul(crest.mul(waves).mul(0.26).add(1)), clay = mix(silt, soft.mul(vec3(0.5, 0.55, 0.43)), firm.mul(0.85));
  const ground = mix(mix(clay, clay.mul(vec3(0.62, 0.8, 0.42)), film.add(firm.mul(film).mul(0.9))), blue, dug);
  const kind = texture(mask, p.div(51)).r, bone = mix(mix(vec3(0.4, 0.35, 0.26), vec3(0.19, 0.175, 0.15), smoothstep(0.35, 0.6, kind)), vec3(0.27, 0.19, 0.125), smoothstep(0.62, 0.8, kind)).mul(mix(float(0.45), float(1.25), smoothstep(0.2, 0.85, pile)));
  m.colorNode = vec4(mix(ground.mul(hollow(a.b)).mul(hollow(b.b, 0.7)), bone.mul(hollow(mix(two.b, one.b, top), 0.8)), shell), 1); m.roughnessNode = mix(float(0.95), float(0.62), shell); m.metalness = 0;
  const relief = mix(two.xy, one.xy, top).sub(0.5).mul(1.9), rough = a.xy.sub(0.5).mul(0.9).add(b.xy.sub(0.5).yx.mul(0.8)).add(c.xy.sub(0.5).mul(0.7)).mul(dug.mul(0.7).add(0.8)).add(vec2(0.87, 0.49).mul(sin(phase.add(1.57)).mul(waves).mul(dug.oneMinus()).mul(-0.75))), bump = mix(rough, relief, shell);
  m.normalNode = cameraViewMatrix.mul(vec4(normalWorldGeometry.add(vec3(bump.x, 0, bump.y)).normalize(), 0)).xyz.normalize(); return m;
}

export const OHIO_FLOOR: Floor = { size: 640, cells: 560, deep: 3.4, heap: 2, height, material: marl, cover: shellCover, span: 4400, coarse: 16 };
