import { bed } from '../core/thrift.ts';
import * as THREE from 'three/webgpu';
import { attribute, bool, cameraPosition, cameraViewMatrix, float, mix, normalView, normalWorldGeometry, positionGeometry, positionWorld, screenCoordinate, smoothstep, texture, uniform, vec2, vec3, vec4 } from 'three/tsl';
import { clamp, lerp, rng, smooth } from '../core/noise.ts';
import { Kit, type P3 } from '../creature/kit.ts';
import type { Colony, Form } from '../game/bay.ts';
import { plain } from './orsten.ts';
import { mudTexture, spongeTexture } from './textures.ts';
import type { Terrain } from './terrain.ts';
import { hollow, settled } from './wet.ts';

/**
 * The corals of the bay. That corals grew here is known, but not which ones, so these are three plain shapes that many corals share: branching bushes,
 * standing fences and low domes. Each is one unit high and reaches one unit to every side.
 */
const TAU = Math.PI * 2, mix3 = (a: P3, b: P3, t: number): P3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)], STONE: P3 = [0.3, 0.27, 0.23], LIVE: P3 = [0.86, 0.8, 0.7];
/** `fine` is 1 close by, 0 from afar, and 2 where the lens comes as close as a tiny animal does. */
function bush(k: Kit, seed: number, fine: number): Kit {
  const r = rng(seed), stems = fine ? 15 : 12;
  for (let i = 0; i < stems; i++) {
    const a = i * 2.4 + r() * 0.5, q = Math.sqrt((i + 0.4) / stems), foot = q * 0.42, out = q * 0.84, high = lerp(0.98, 0.74, q * q) * lerp(0.86, 1, r()), at = (t: number, turn = 0, wide = 1): P3 => [Math.cos(a + turn) * lerp(foot, out * wide, t ** 1.5), -0.06 + t * (high + 0.06), Math.sin(a + turn) * lerp(foot, out * wide, t ** 1.5)];
    const paint = (t: number, v: number): P3 => mix3(STONE, LIVE, smooth(0.3, 1, t) * (0.72 + 0.28 * Math.abs(Math.sin(t * 46) * Math.sin(v * TAU * 2)))), knob = (w: number, t0: number) => (t: number) => { const h = t0 + (1 - t0) * t; return w * lerp(1.25, 0.86, h) * (1 + 0.16 * smooth(0.82, 0.97, t)) * Math.sqrt(clamp((1.03 - t) / 0.07)); }, sides = fine > 1 ? 2 : 1;
    k.tube([at(0), at(0.35), at(0.7), at(1)], knob(0.105, 0), { color: paint }, fine ? 13 * sides : 5, fine ? 8 * sides : 5);
    if (fine) for (const s of [-1, 1]) { const f = 0.3 + r() * 0.25, turn = s * (0.24 + r() * 0.22) * (q < 0.35 ? 2.2 : 1), low = lerp(0.72, 0.95, r()), from = at(f), to: P3 = [Math.cos(a + turn) * Math.min(0.93, out + 0.1), high * low, Math.sin(a + turn) * Math.min(0.93, out + 0.1)]; k.tube([from, [lerp(from[0], to[0], 0.55), lerp(from[1], to[1], 0.4), lerp(from[2], to[2], 0.55)], to], knob(0.082, f), { color: (t, v) => paint(lerp(f, 1, t), v) }, 9 * sides, 7 * sides); }
  }
  return k;
}
/** Walls of upright tubes, one beside the other, that wind through the colony. */
function fence(k: Kit, seed: number, fine: number): Kit {
  const r = rng(seed);
  for (let w = 0; w < 4; w++) { const off = (w - 1.5) * 0.44, half = Math.sqrt(Math.max(0.05, 0.86 - off * off)), p = r() * 6, cells = Math.round(half * 15), way = (u: number): [number, number] => { const x = (u - 0.5) * 2 * half; return [x, off + 0.13 * Math.sin(x * 4 + p)]; };
    for (const s of [-1, 1]) k.surface(fine ? cells * 4 : cells, fine ? 7 : 2, (u, v) => { const [x, z] = way(u), e = Math.pow(Math.abs(Math.sin(u * cells * Math.PI)), 0.6), h = (0.8 + 0.2 * Math.sin(u * 7 + p) + 0.05 * e) * Math.sqrt(clamp((1 - Math.abs(u - 0.5) * 1.72) * 3)); return [x, -0.06 + v * (h * 0.94 + 0.06), z + s * (0.012 + 0.05 * e) * (1 - 0.3 * v ** 6)]; }, { color: (u, v) => mix3(STONE, LIVE, smooth(0.25, 1, v) * (0.55 + 0.45 * Math.abs(Math.sin(u * cells * Math.PI)))) }); }
  return k;
}
function dome(k: Kit, seed: number, fine: number): Kit {
  const r = rng(seed), p = r() * 6, q = r() * 6, n = fine ? 1 + 0.6 * (fine - 1) : 0.4; fine = Math.min(1, fine);
  return k.surface(Math.round(30 * n), Math.round(56 * n), (u, v) => { const a = v * TAU, e = u * 1.72, l = 1 + 0.1 * Math.sin(a * 3 + p) * Math.sin(e) + 0.07 * Math.sin(a * 5 + q + e * 3) * Math.sin(e); return [Math.sin(e) * Math.cos(a) * 0.93 * l, Math.cos(e) * 0.98 * l, Math.sin(e) * Math.sin(a) * 0.93 * l]; }, { color: (u, v) => { const e = u * 1.72, pit = Math.pow(Math.abs(Math.sin(e * 9) * Math.sin(v * TAU * Math.max(2, Math.round(8 * Math.sin(e))))), 0.7); return mix3(mix3(STONE, LIVE, smooth(1.6, 0.5, e)), [0.2, 0.16, 0.13], 0.75 * (1 - pit) * fine); } });
}
const BUILD = { bush, fence, dome };
export const coral = (form: Form, seed: number, fine = 1): THREE.BufferGeometry => plain(BUILD[form](new Kit(1), seed, fine));

/** Where the player is and how large, for the corals that would hide it. */
export const seen = { at: uniform(new THREE.Vector3(0, -1e4, 0)), wide: uniform(2) };
/** A texture laid on from three sides, so that it is not drawn out into streaks on steep walls. */
const allround = (map: THREE.Texture, span: number): any => { const p = positionWorld.div(span) as any, n = (normalWorldGeometry as any).abs().pow(4), w = n.div(n.x.add(n.y).add(n.z)); return (texture(map, p.zy) as any).mul(w.x).add((texture(map, p.xz) as any).mul(w.y)).add((texture(map, p.xy) as any).mul(w.z)); };
/** Thins out whatever stands between the lens and the player in a fine grain, and leaves out what is right in front of the lens. */
export function lookThrough<T extends THREE.MeshStandardNodeMaterial>(m: T, /** For large, smooth things like stems, on which a wide band of grain would show: the window in them has a narrow edge. */ clean = false): T {
  const p = positionWorld as any, eye = cameraPosition as any, to = (seen.at as any).sub(eye), far = to.dot(to).max(1e-3), along = p.sub(eye).dot(to).div(far), off = p.sub(eye.add(to.mul(along.clamp(0, 1)))).length(), W = seen.wide as any;
  // Wide at the player and narrower at the lens. Nothing right in front of the lens is drawn at all.
  const open = (clean ? smoothstep(W.mul(1.26), W.mul(1.16), off).mul(smoothstep(0.99, 0.96, along)).max(smoothstep(W.mul(1.9), W.mul(1.78), p.sub(eye).length())) : smoothstep(W.mul(1.5), W.mul(0.75), off).mul(smoothstep(1.04, 0.9, along)).max(smoothstep(W.mul(2.4), W.mul(1.1), p.sub(eye).length()))), s = screenCoordinate as any, dots = s.x.mul(0.06711056).add(s.y.mul(0.00583715)).fract().mul(52.9829189).fract();
  m.maskNode = open.mul(1.02).lessThan(dots.add(0.015)); m.maskShadowNode = bool(true); return m;
}
/** Living corals: tinted one by one, with mud settled on them. Whatever stands between the lens and the player thins out in a fine grain, so that a fish deep in a thicket can still be seen. */
export function coralSkin(size: number, own = true, /** Long dead: bleached and stained, with crusts on it. */ dead = false): THREE.MeshStandardNodeMaterial {
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.82, side: THREE.DoubleSide }), base = (attribute('tint', 'vec4') as any).xyz, h = (positionGeometry as any).y.clamp(0, 1);
  const t = own ? (attribute('hue', 'float') as any) : float(0.2), warm = mix(vec3(0.82, 0.5, 0.3), vec3(0.75, 0.68, 0.34), smoothstep(0, 0.34, t)), cool = mix(vec3(0.48, 0.6, 0.38), vec3(0.72, 0.42, 0.5), smoothstep(0.62, 0.95, t)), hue = dead ? mix(mix(vec3(0.62, 0.58, 0.5), vec3(0.5, 0.42, 0.33), smoothstep(0.1, 0.5, t)), vec3(0.6, 0.44, 0.46), smoothstep(0.6, 0.95, t)) : mix(warm, cool, smoothstep(0.42, 0.56, t));
  const p = positionWorld as any, fine = dead && size > 256, grain = (fine ? allround(mudTexture(size), 6.1) : dead ? texture(mudTexture(size), p.xz.add(p.y.mul(0.8)).div(5.3)) : texture(mudTexture(size), p.xz.add(vec2(p.y.mul(0.8), p.y.mul(0.55))).div(3.1))) as any, pore = fine ? (allround(spongeTexture(size), 9.3) as any).a.mul(0.9).add(0.42) : float(1), paint = base.mul(mix(vec3(0.62, 0.62, 0.6), hue.mul(1.12), smoothstep(0.12, 0.75, h))).mul(pore).mul(dead ? grain.a.mul(0.75).add(0.55) : grain.a.mul(0.95).add(0.45)).mul(hollow(grain.b, dead ? 0.8 : 1)).mul(mix(float(0.42), float(1), smoothstep(0, 0.7, h)));
  const c = settled(paint, dead ? [0.34, 0.32, 0.27] : [0.15, 0.17, 0.11], 0.5, 37, smoothstep(0.1, -0.02, h)); m.colorNode = vec4(c, 1); m.emissiveNode = c.mul(0.05);
  // Small pits and lumps, as the cups of the animals that built it.
  if (!dead) { const dent = grain.xy.sub(0.5).mul(1.15); m.normalNode = normalView.add(cameraViewMatrix.mul(vec4(dent.x, dent.y.mul(0.6), dent.y, 0)).xyz).normalize(); }
  return own ? lookThrough(m) : m;
}

interface Batch { near: THREE.InstancedMesh; far: THREE.InstancedMesh; list: Colony[] }
/** Every coral in the bay, of which those around the eye are drawn: in full close by, and more simply from afar. */
export class Corals {
  readonly group = new THREE.Group(); private batches: Batch[] = []; private last = new THREE.Vector3(1e9, 0, 0); private reach = 0; private terrain: Terrain; private low: boolean;
  constructor(terrain: Terrain, colonies: Colony[], size: number, low: boolean, dead = false) {
    this.terrain = terrain; this.low = low; const skin = coralSkin(size, true, dead), forms: [Form, number][] = [['bush', 3], ['bush', 11], ['fence', 5], ['fence', 9], ['dome', 7]];
    forms.forEach(([form, seed], i) => { const twin = forms.filter(([f]) => f === form).length, mine = forms.slice(0, i).filter(([f]) => f === form).length, list = colonies.filter((c) => c.form === form).filter((_, n) => n % twin === mine);
      const make = (fine: number, most: number) => { const g = coral(form, seed, fine); g.setAttribute('hue', new THREE.InstancedBufferAttribute(new Float32Array(most), 1)); const m = new THREE.InstancedMesh(g, skin, most); m.frustumCulled = false; m.receiveShadow = true; m.castShadow = !!fine || !low; m.count = 0; this.group.add(m); bed(m, ['hue']); return m; };
      this.batches.push({ near: make(dead && !low ? 2 : 1, low ? 24 : 64), far: make(0, low ? 200 : 380), list }); });
  }
  /** How far they are drawn at most. In a dark sea nobody sees the far ones. */ most = 1e9;
  update(eye: THREE.Vector3, scale: number): void {
    const reach = Math.min(this.most, lerp(210, 560, clamp(scale / 2.4)) * (this.low ? 0.8 : 1)); if (Math.hypot(eye.x - this.last.x, eye.z - this.last.z) < 9 && Math.abs(reach - this.reach) < 25) return; this.last.copy(eye); this.reach = reach;
    const M = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), at = new THREE.Vector3(), size = new THREE.Vector3(), fine = this.most < 1e9 && this.low ? 80 : lerp(75, 150, clamp(scale / 2.4));
    for (const b of this.batches) {
      const close = b.list.map((c) => ({ c, d: Math.hypot(c.x - eye.x, c.z - eye.z) - c.r })).filter((e) => e.d < reach).sort((x, y) => x.d - y.d); let n = 0, f = 0;
      for (const { c, d } of close) { const m = d < fine && n < b.near.instanceMatrix.count ? b.near : b.far, i = m === b.near ? n++ : f++; if (i >= m.instanceMatrix.count) break; M.compose(at.set(c.x, this.terrain.floor.height(c.x, c.z) - 0.3, c.z), q.setFromAxisAngle(up, c.yaw), size.set(c.r, c.h, c.r)); m.setMatrixAt(i, M); (m.geometry.attributes.hue as THREE.BufferAttribute).setX(i, c.tone); }
      for (const [m, count] of [[b.near, n], [b.far, Math.min(f, b.far.instanceMatrix.count)]] as const) { m.count = count; m.visible = count > 0; m.instanceMatrix.needsUpdate = m.geometry.attributes.hue.needsUpdate = true; }
    }
  }
}
