import * as THREE from 'three/webgpu';
import { float, Fn, interleavedGradientNoise, ivec2, mix, normalWorld, positionWorld, screenCoordinate, shadow, smoothstep, texture, textureLoad, uniform, vec3, vogelDiskSample } from 'three/tsl';

/** Half the width of the ground on which shadows fall, for an animal of scale 1, in cm: close by, and over the wider sea floor. */
const NEAR = 20, FAR = 105, SINGLE = 26;
/** How far away the sun stands from the middle of a map, and how deep the map reaches, for an animal of scale 1. */
const STAND = 56, DEEP = 112;

interface Map { light: any; shadow: any; half: number; /** Half the width now, in cm. */ size: number; /** Tangent of half the angle under which the light comes, in units of the map. */ spread: any; /** Rise allowed for sloping ground, in the same units. */ slope: any; node: any; middle: THREE.Vector3 }

/**
 * Shadows as light makes them that has come through water: sharp where something touches the floor, softer the higher it hangs above it. Each
 * point first looks how far above it the thing in the way is, and then blurs that much.
 */
const soft = (m: Pick<Map, 'spread' | 'slope'>, texels: number, seek: number, taps: number, widest: number) => (Fn as any)(({ depthTexture, shadowCoord }: any) => {
  const at = shadowCoord.xy, z = shadowCoord.z, turn = (interleavedGradientNoise as any)(screenCoordinate.xy).mul(6.28318530718).toVar(), sum = float(0).toVar(), hits = float(0).toVar(), step = 1 / texels;
  for (let i = 0; i < seek; i++) {
    const way = (vogelDiskSample as any)(i, seek, turn), off = way.mul(widest), d = (textureLoad as any)(depthTexture, ivec2(at.add(off).clamp(0, 1).mul(texels - 1))).r, hit = z.sub((m.slope as any).mul(widest * Math.sqrt((i + 0.5) / seek))).greaterThan(d).select(float(1), float(0));
    sum.addAssign(z.sub(d).mul(hit)); hits.addAssign(hit);
  }
  const wide = sum.div(hits.max(1)).mul(m.spread).clamp(step * 1.4, widest).toVar(), light = float(0).toVar();
  for (let i = 0; i < taps; i++) light.addAssign((texture as any)(depthTexture, at.add((vogelDiskSample as any)(i, taps, turn).mul(wide))).compare(z.sub((m.slope as any).mul(wide.sub(step * 1.4)).mul(Math.sqrt((i + 0.5) / taps)))));
  return light.div(taps);
});
/** The same width everywhere, for browsers that cannot read the map in both ways, but still with enough samples to hide its grain. */
const even = (texels: number, taps: number) => (Fn as any)(({ depthTexture, shadowCoord }: any) => {
  const turn = (interleavedGradientNoise as any)(screenCoordinate.xy).mul(6.28318530718).toVar(), light = float(0).toVar();
  for (let i = 0; i < taps; i++) light.addAssign((texture as any)(depthTexture, shadowCoord.xy.add((vogelDiskSample as any)(i, taps, turn).mul(3 / texels))).compare(shadowCoord.z));
  return light.div(taps);
});

/**
 * The shadows of the sun. On the high setting there are two maps: a fine one around the player, and a wide one for everything out to where the water
 * swallows it, so that nothing far away seems to float and no shadow ends in a line. On the light setting there is one, which fades out at its edge.
 * The maps move in whole steps of their own grid, so that edges stand still while the player moves.
 */
export class Shade {
  /** 1 in the light, 0 in the shade. */
  readonly node: any;
  private maps: Map[]; private along = new THREE.Vector3(); private right = new THREE.Vector3(); private up = new THREE.Vector3(); private ticks = 0;
  private mids = [uniform(new THREE.Vector3()), uniform(new THREE.Vector3())]; private halves = [uniform(1), uniform(1)];

  /** `softness` is how fast an edge blurs with height: about 0.1 in clear shallows, more in deep or cloudy water. */
  constructor(sun: THREE.DirectionalLight, way: THREE.Vector3, private texels: number, high: boolean, webgpu: boolean, softness: number) {
    this.along.copy(way).normalize(); this.right.set(0, 1, 0).cross(this.along).normalize(); this.up.crossVectors(this.along, this.right);
    this.maps = (high ? [NEAR, FAR] : [SINGLE]).map((half, i) => {
      const light: any = i === 0 ? sun : Object.assign(new THREE.Object3D(), { target: new THREE.Object3D(), castShadow: true }), s: any = i === 0 ? sun.shadow : sun.shadow.clone(); if (i) light.shadow = s;
      s.mapSize.setScalar(texels); s.radius = high ? 3 : 4; if (i) s.autoUpdate = false; const m = { light, shadow: s, half, size: 0, spread: uniform(1), slope: uniform(0), node: null as any, middle: new THREE.Vector3() };
      if (high) s.filterNode = webgpu ? (i === 0 ? soft(m, texels, 8, 16, 0.045) : soft(m, texels, 5, 9, 0.02)) : even(texels, i === 0 ? 12 : 6);
      (m as any).softness = softness; m.node = (shadow as any)(light, s); return m;
    });
    const X = vec3(...this.right.toArray()), Y = vec3(...this.up.toArray()), edge = (i: number) => { const p = (positionWorld as any).sub(this.mids[i]); return p.dot(X).abs().max(p.dot(Y).abs()).div(this.halves[i]); };
    const last = this.maps.length - 1, faded = mix(this.maps[last].node, float(1), smoothstep(0.75, 0.97, edge(last)));
    this.node = (last ? mix(this.maps[0].node, faded, smoothstep(0.8, 0.95, edge(0))) : faded).toVar() as any;
    sun.shadow.shadowNode = this.node;
  }

  /**
   * How much of another light, which throws no shadow of its own, is left at a point: `least` where the sun is blocked. Sides that are turned away
   * from the sun are spared, since the map says nothing sure about them.
   */
  dim(least: number): any { return mix(float(1), mix(float(least), float(1), this.node), smoothstep(0.05, 0.4, (normalWorld as any).dot(vec3(...this.along.toArray())))); }

  update(focus: THREE.Vector3, scale: number): void {
    const tick = this.ticks++;
    this.maps.forEach((m, i) => {
      // Far away nobody sees that shadows are a few hundredths of a second old.
      if (i && tick % 3) return; const want = m.half * Math.max(scale, i ? 0.45 : 0.3);
      // An animal grows a little all the time; the map follows in steps.
      if (Math.abs(want / (m.size || 1) - 1) > 0.06 || !m.size) {
        m.size = want; const big = want / m.half, stand = Math.max(STAND * Math.max(1, big), want * 1.2), c = m.shadow.camera, texel = 2 * want / this.texels; c.left = c.bottom = -want; c.right = c.top = want; c.near = 1; c.far = Math.max(DEEP * Math.max(1, big), want * 2.6); c.updateProjectionMatrix(); (m as any).stand = stand;
        const range = c.far - c.near; m.shadow.normalBias = texel * 1.6; m.shadow.bias = -texel * 0.9 / range; m.spread.value = (m as any).softness * range / (2 * want); m.slope.value = 0.55 * 2 * want / range; this.halves[i].value = want;
      }
      const texel = 2 * m.size / this.texels, a = focus.dot(this.right), b = focus.dot(this.up);
      m.middle.copy(focus).addScaledVector(this.right, Math.round(a / texel) * texel - a).addScaledVector(this.up, Math.round(b / texel) * texel - b);
      m.light.target.position.copy(m.middle); m.light.position.copy(m.middle).addScaledVector(this.along, (m as any).stand); this.mids[i].value.copy(m.middle);
      if (i) { m.light.updateMatrixWorld(); m.light.target.updateMatrixWorld(); m.shadow.needsUpdate = true; }
    });
  }
}
