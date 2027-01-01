import * as THREE from 'three/webgpu';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { attribute, float, hash, instanceIndex, mix, normalView, positionGeometry, positionLocal, positionViewDirection, positionWorld, sin, texture, time, uv, vec3, vec4, cameraViewMatrix, smoothstep, uniform, vertexColor } from 'three/tsl';
import { lerp, noise2, rng, smooth } from '../core/noise.ts';
import { bed, cluster } from '../core/thrift.ts';
import { Kit } from '../creature/kit.ts';
import type { Model } from '../ui/studio.ts';
import type { Spot } from './orsten.ts';
import { beds, finsponge, Garden, netweed, rooted, shaped, thornbag } from './garden.ts';
import { spongeTexture } from './textures.ts';
import { HIDE, hollow, settled } from './wet.ts';
import { Solids } from './solid.ts';
import type { Stem } from './community.ts';
import type { Terrain } from './terrain.ts';
import { BIG, SMALL } from './bounds.ts';

/** `r` is the base; `wide` is how far the lowest branches reach, which is what stops an animal on the sea floor. `slim` marks the thin branches of Vauxia. */
export interface Obstacle { x: number; z: number; r: number; wide: number; h: number; top: number; slim: boolean }

const START_CLEAR = 9, CELL = 48, INNER = SMALL + 20, OUTER = BIG + 200;
/** How far off, in cm, sponges, discs, tufts and stones are still drawn. */
const STAND = 330, DISC = 160, TUFT = 125, CHIP = 90;

/** Vauxia: a branching sponge made of slim, open-ended tubes. Rare here, and no taller than 8 cm. */
function vauxia(seed: number): THREE.BufferGeometry {
  const lumps: number[] = [], rand = rng(seed), parts: THREE.BufferGeometry[] = [];
  const branch = (from: THREE.Vector3, dir: THREE.Vector3, length: number, radius: number, depth: number) => {
    const pts = [from.clone()], p = from.clone(), d = dir.clone();
    for (let i = 0; i < 5; i++) {
      d.x += (rand() - 0.5) * 0.35; d.z += (rand() - 0.5) * 0.35; d.y += 0.12; d.normalize();
      p.addScaledVector(d, length / 5); pts.push(p.clone());
    }
    const curve = new THREE.CatmullRomCurve3(pts), rings = 16, sides = 14;
    const g = new THREE.TubeGeometry(curve, rings, radius, sides, false), a = g.attributes.position as THREE.BufferAttribute, uvs = g.attributes.uv as THREE.BufferAttribute;
    const c = new THREE.Vector3(), v = new THREE.Vector3(), tip = depth === 0;
    for (let i = 0; i <= rings; i++) {
      const t = i / rings; curve.getPointAt(t, c);
      const swell = lerp(0.8, 1.12, Math.sin(t * Math.PI * 0.8)) * (tip ? 1 - 0.35 * smooth(0.8, 1, t) : 1) * (1 + 0.05 * Math.sin(t * 19 + seed));
      for (let k = 0; k <= sides; k++) {
        const n = i * (sides + 1) + k, lump = 1 + 0.07 * Math.sin((k / sides) * Math.PI * 2 * 3 + t * 9);
        v.fromBufferAttribute(a, n).sub(c).multiplyScalar(swell * lump).add(c); a.setXYZ(n, v.x, v.y, v.z);
        uvs.setXY(n, (k / sides) * Math.max(1, Math.round(radius * 3)), t * length * 0.42);
      }
    }
    g.computeVertexNormals(); parts.push(g); for (let i = 0; i <= 7; i++) { curve.getPointAt(i / 7, c); lumps.push(c.x, c.y, c.z, radius * 0.95); }
    if (depth > 0) {
      const n = rand() < 0.35 ? 3 : 2, turn = rand() * Math.PI * 2;
      for (let i = 0; i < n; i++) {
        const q = turn + (i / n) * Math.PI * 2, at = curve.getPointAt(0.72 + 0.24 * rand());
        branch(at, new THREE.Vector3(Math.cos(q) * 0.75, 0.8, Math.sin(q) * 0.75).normalize(), length * lerp(0.62, 0.85, rand()), radius * 0.82, depth - 1);
      }
    }
  };
  const stems = 1 + Math.floor(rand() * 3);
  for (let i = 0; i < stems; i++) {
    const q = rand() * 6.28;
    branch(new THREE.Vector3(Math.cos(q) * 0.3 * i, -0.4, Math.sin(q) * 0.3 * i), new THREE.Vector3(Math.cos(q) * 0.3, 1, Math.sin(q) * 0.3).normalize(), 2.6 + rand() * 1.3, 0.52, 2);
  }
  return sized(parts, lumps, true);
}

/** Joins the parts of one sponge and notes its shape for collisions and how tall it stands, so that it can be scaled to a size in cm. */
function sized(parts: THREE.BufferGeometry[], lumps: number[], slim: boolean): THREE.BufferGeometry {
  const all = mergeGeometries(parts); all.computeBoundingBox(); Object.assign(all.userData, { lumps, tall: all.boundingBox!.max.y, slim }); return all;
}

/**
 * Hazelia: the commonest sponge of the main quarry. Thin-walled cups and cones, single or as lobes from one base, up to 15 cm tall.
 * The exact outline of each one here is ours.
 */
function hazelia(seed: number, lobes: number): THREE.BufferGeometry {
  const rand = rng(seed), lumps: number[] = [], parts: THREE.BufferGeometry[] = [], turn = rand() * 6.28, sides = 30, outer = 22, inner = 14;
  for (let l = 0; l < lobes; l++) {
    const q = turn + (l / lobes) * 6.28 + (rand() - 0.5) * 0.7, away = lobes > 1 ? 0.3 + rand() * 0.16 : 0.08, height = (l ? 0.55 + rand() * 0.3 : 1) * 7, mouth = height * lerp(0.17, 0.25, rand()) * (lobes > 2 ? 0.85 : 1), foot = 0.42 + rand() * 0.12, flare = 0.75 + rand() * 0.7, wall = 0.16;
    const dx = Math.cos(q) * away, dz = Math.sin(q) * away, bend = (rand() - 0.5) * 0.9, wave = 2 + Math.floor(rand() * 3), f1 = rand() * 6.28, f2 = rand() * 6.28;
    const axis = new THREE.CatmullRomCurve3([[0, -0.5], [0.24, height * 0.22], [0.6, height * 0.6], [1, height]].map(([t, y]) => new THREE.Vector3(dx * height * t * t * 0.9 + dx * 0.9, y, dz * height * t * t * 0.9 + dz * 0.9 + bend * t * t)));
    const radius = (t: number) => lerp(foot, mouth, Math.pow(smooth(0.02, 1, t), flare)), pos: number[] = [], uvs: number[] = [], idx: number[] = [], c = new THREE.Vector3();
    // Up the outside, over the lip and down the inside.
    const rows = [...Array.from({ length: outer + 1 }, (_, i) => [i / outer, 0]), ...Array.from({ length: inner }, (_, i) => [1 - ((i + 1) / inner) * 0.78, 1])]; let run = 0;
    rows.forEach(([t, inside], i) => {
      axis.getPointAt(t, c); const r = radius(t); if (i) run += height / outer;
      for (let k = 0; k <= sides; k++) {
        const a = (k / sides) * 6.2832, ripple = 1 + smooth(0.25, 1, t) * (0.09 * Math.sin(a * wave + f1) + 0.045 * Math.sin(a * 5 + f2 + t * 3)) + 0.03 * Math.sin(t * 17 + a * 2 + f1), R = Math.max(0.03, r * ripple - inside * wall), lip = smooth(0.75, 1, t) * (0.05 * Math.sin(a * wave + f2) + 0.012 * Math.sin(a * 5 + f1)) * height;
        pos.push(c.x + Math.cos(a) * R, c.y + lip, c.z + Math.sin(a) * R); uvs.push((k / sides) * Math.max(2, Math.round(mouth * 2)), run * 0.3);
      }
      if (i) for (let k = 0; k < sides; k++) { const b = i * (sides + 1) + k, d = b - sides - 1; idx.push(d, b, d + 1, b, b + 1, d + 1); }
    });
    const end = pos.length / 3; axis.getPointAt(rows[rows.length - 1][0], c); pos.push(c.x, c.y, c.z); uvs.push(0, run * 0.3); for (let k = 0; k < sides; k++) idx.push(end - sides - 1 + k, end, end - sides + k);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); g.setIndex(idx); g.computeVertexNormals(); parts.push(g);
    // Solid all through: nothing swims into a cup. Rings of small balls keep the rim from bulging upwards.
    for (let y = 0.1; y < height - 0.2; y += 0.75) {
      axis.getPointAt((y + 0.5) / (height + 0.5), c); const r = radius((y + 0.5) / (height + 0.5)), ball = Math.min(r, 0.5), ring = r - ball; lumps.push(c.x, c.y, c.z, Math.min(r, Math.max(ball, height - y)));
      if (ring > 0.1) { const n = Math.ceil((6.28 * ring) / 0.75); for (let k = 0; k < n; k++) { const a = (k / n) * 6.28; lumps.push(c.x + Math.cos(a) * ring, c.y, c.z + Math.sin(a) * ring, ball); } }
    }
  }
  return sized(parts, lumps, false);
}

/** Choia: a small flat disc sponge with long glassy needles around its edge. */
function choia(): THREE.BufferGeometry {
  const rand = rng(5), parts: THREE.BufferGeometry[] = [new THREE.SphereGeometry(1, 40, 14, 0, 6.2832, 0, Math.PI / 2).scale(1, 0.34, 1).toNonIndexed()];
  for (let i = 0; i < 130; i++) {
    const q = rand() * 6.2832, len = i % 4 === 0 ? 1.2 + rand() * 0.8 : 0.5 + rand() * 0.5, r = i % 4 === 0 ? 0.032 : 0.02;
    parts.push(new THREE.ConeGeometry(r, len, 5).rotateZ(-Math.PI / 2).translate(0.55 + len / 2, 0, 0).rotateZ(-0.1 + rand() * 0.2).rotateY(q).translate(0, 0.13, 0).toNonIndexed());
  }
  return mergeGeometries(parts);
}

/** A tuft of fine, branching filaments, as in Marpolia, which was probably a colony of blue-green bacteria. */
function tuft(seed: number): THREE.BufferGeometry {
  const rand = rng(seed), pos: number[] = [], nor: number[] = [], tip: number[] = [];
  for (let i = 0; i < 44; i++) {
    const q = rand() * 6.2832, lean = 0.5 + rand() * 1.1, h = 0.35 + rand() * 0.75, w = 0.01 + rand() * 0.012, curl = (rand() - 0.5) * 3.2;
    const c = Math.cos(q), s = Math.sin(q), P = (t: number, e: number): number[] => {
      const r = lean * h * t * t + 0.06, a = curl * t * t, cw = w * (1 - t * 0.8) * e;
      return [Math.cos(q + a) * r - s * cw, h * t * (1 - 0.42 * lean * t), Math.sin(q + a) * r + c * cw];
    };
    const steps = 6;
    for (let k = 0; k < steps; k++) {
      const t0 = k / steps, t1 = (k + 1) / steps, A = P(t0, -1), B = P(t0, 1), C = P(t1, -1), D = P(t1, 1);
      for (const [v, t] of [[A, t0], [C, t1], [B, t0], [B, t0], [C, t1], [D, t1]] as [number[], number][]) { pos.push(...v); nor.push(c * 0.4, 0.9, s * 0.4); tip.push(t); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('tip', new THREE.Float32BufferAttribute(tip, 1));
  return g;
}

/** Where the picture is taken from. Whatever is about to leave its range has sunk into the mud by then, so that nothing pops up or blinks out: a big swimmer sees that far. */
const eye = uniform(new THREE.Vector3()), sunk = (p: any, range: any, deep: number): any => vec3(p.x, p.y.sub(smoothstep(float(range).mul(0.66), float(range).mul(0.97), p.sub(eye).length()).mul(deep)), p.z);
/** Quiet tints for whole clumps of sponges, so that one stand differs from the next. No colour is known for any of them: all guesses. */
const TINTS: [number, number, number][] = [[1.12, 1.06, 0.98], [1.1, 0.8, 0.58], [0.74, 0.84, 0.72], [0.72, 0.56, 0.5], [1.02, 0.96, 0.7], [1.04, 0.72, 0.66]];
/** What the sponges here are made of, for the sea floor and for the database alike. `wild` ones stand in the sea, where the far ones sink away. */
function skins(size: number, wild = false) {
  const low = (p: any, range: any, deep: number) => (wild ? sunk(p, range, deep) : p);
  // No colour is known for any of these sponges, so these are quiet guesses.
  const rim = float(1).sub(normalView.dot(positionViewDirection).abs()).pow(2), lean = positionLocal.y.max(0).mul(0.012);
  const fibre = (one: [number, number, number], two: [number, number, number], pores: number, fine: number) => {
    const net = texture(spongeTexture(size), uv().mul(fine)), broad = texture(spongeTexture(size), uv().mul(0.31)).a, wall = new THREE.MeshStandardNodeMaterial({ roughness: 0.85 }), warm = mix(vec3(...one), vec3(...two), hash(instanceIndex));
    // Darker and stained towards the foot, paler along the growing rim, with mud where it could settle.
    const high = (positionGeometry as any).y.div(7).clamp(0, 1), foot = smoothstep(0.75, -0.1, (positionGeometry as any).y), live = mix(warm.mul(vec3(0.62, 0.66, 0.6)), warm.mul(1.18), smoothstep(0, 0.95, high.add(broad.sub(0.5).mul(0.7))));
    wall.colorNode = vec4(settled(mix(live.mul(pores), live, smoothstep(0.2, 0.62, net.a)).mul(hollow(net.b, 1.6)).mul(mix(float(0.7), float(1.15), broad)), [0.15, 0.128, 0.096], 0.7, 6, foot), 1);
    wall.emissiveNode = warm.mul(rim.mul(0.05).add(0.004)).mul(high);
    wall.normalNode = normalView.add(cameraViewMatrix.mul(vec4(net.x.sub(0.5), net.y.sub(0.5), 0, 0)).xyz.mul(1.5)).normalize();
    wall.positionNode = low(positionLocal, STAND, 17).add(vec3(sin(time.mul(0.8).add(positionWorld.x.mul(0.05))).mul(lean), 0, sin(time.mul(0.63).add(2)).mul(lean).mul(0.7))); return wall;
  };
  const glass = new THREE.MeshPhysicalNodeMaterial({ color: 0x9a8f72, roughness: 0.4, ior: HIDE });
  glass.colorNode = vec4(settled(vec3(0.33, 0.28, 0.17), [0.15, 0.128, 0.096], 0.75, 1.7), 1); glass.emissiveNode = vec3(0.32, 0.3, 0.24).mul(rim).mul(0.12); if (wild) glass.positionNode = low(positionLocal, DISC, 1.6);
  const thread = new THREE.MeshStandardNodeMaterial({ roughness: 0.6, side: THREE.DoubleSide });
  const tip = attribute('tip', 'float'), green = mix(vec3(0.02, 0.036, 0.022), vec3(0.1, 0.105, 0.045), hash(instanceIndex.add(7)));
  thread.colorNode = vec4(mix(green.mul(0.45), green.mul(1.7), tip), 1);
  thread.emissiveNode = green.mul(tip).mul(0.12);
  const phase = hash(instanceIndex).mul(6.28), wave = tip.mul(tip).mul(0.16);
  thread.positionNode = low(positionLocal, (positionLocal as any).xz.length().greaterThan(INNER).select(float(TUFT + 65), float(TUFT)), 3).add(vec3(sin(time.mul(1.1).add(phase)).mul(wave), 0, sin(time.mul(0.83).add(phase.mul(1.7))).mul(wave)));
  return { cup: fibre([0.4, 0.27, 0.15], [0.42, 0.36, 0.24], 0.42, 3), twig: fibre([0.34, 0.2, 0.1], [0.46, 0.33, 0.17], 0.2, 1), glass, thread };
}
/** Models for the database: Vauxia, Hazelia, Choia and Marpolia. */
export const sponge = (id: 'vauxia' | 'hazelia' | 'canadachoia' | 'marpolia', size: number) => (): Model => {
  const skin = skins(size / 2), group = new THREE.Group(), add = (g: THREE.BufferGeometry, m: THREE.Material, tall: number, x = 0, z = 0) => { const mesh = new THREE.Mesh(g, m); mesh.position.set(x, 0, z); mesh.scale.setScalar(tall); mesh.castShadow = mesh.receiveShadow = true; group.add(mesh); };
  if (id === 'vauxia') { const g = vauxia(107); add(g, skin.twig, 6.4 / g.userData.tall); } else if (id === 'hazelia') { const g = hazelia(414, 3); add(g, skin.cup, 6 / g.userData.tall); }
  else if (id === 'canadachoia') add(choia(), skin.glass, 2.1); else { skin.thread.colorNode = vec4(mix(vec3(0.05, 0.08, 0.035), vec3(0.24, 0.31, 0.12), attribute('tip', 'float') as any), 1); for (let i = 0; i < 6; i++) add(tuft(300 + i), skin.thread, 4.8 - i * 0.35, Math.sin(i * 2.4) * 0.22 * i, Math.cos(i * 2.4) * 0.22 * i); }
  return { group, size: 4, mid: id === 'canadachoia' ? 0.6 : id === 'marpolia' ? 1.7 : 3 };
};

export function buildFlora(terrain: Terrain, density: number, texSize: number): { group: THREE.Group; obstacles: Obstacle[]; solids: Solids; stem: Stem; garden: Garden; update(eye: THREE.Vector3, me: { position: THREE.Vector3; scale: number }): void } {
  const solids = new Solids(), spot3 = new THREE.Vector3(), walls = new Map<Obstacle, THREE.Mesh>(), group = new THREE.Group(), obstacles: Obstacle[] = [], parts: { mesh: THREE.InstancedMesh; range: number }[] = [], rand = rng(2024), hue = rng(77), tint = new THREE.Color();
  const up = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
  // Living things gather in patches, so scatter around a set of centres.
  // Gardens with open mud between them: no two centres are closer than a short swim.
  const patches: number[][] = [], garden = 135;
  for (let k = 0; patches.length < garden && k < 9000; k++) { const a = rand() * 6.2832, r = 20 + Math.sqrt(rand()) * (INNER - 22), x = Math.cos(a) * r, z = Math.sin(a) * r; if (!patches.some((p) => Math.hypot(p[0] - x, p[1] - z) < 24)) patches.push([x, z]); }
  patches[0] = [9, 21]; patches[1] = [-17, 13];
  const spot = (spread: number, clear: number): [number, number] => {
    for (;;) {
      const c = patches[Math.floor(rand() * patches.length)], a = rand() * 6.2832, r = Math.pow(rand(), 0.7) * spread;
      const x = c[0] + Math.cos(a) * r, z = c[1] + Math.sin(a) * r;
      if (Math.hypot(x, z) > clear && Math.hypot(x, z) < INNER) return [x, z];
    }
  };
  // The outer sea floor, which only the big swimmer reaches: the same life, thinner on the ground.
  const groves = Array.from({ length: 110 }, () => { const a = rand() * 6.2832, r = Math.sqrt(lerp(INNER * INNER, OUTER * OUTER, rand())); return [Math.cos(a) * r, Math.sin(a) * r]; });
  const distant = (): [number, number] => { for (;;) { const c = groves[Math.floor(rand() * groves.length)], a = rand() * 6.2832, r = Math.pow(rand(), 0.7) * 26, x = c[0] + Math.cos(a) * r, z = c[1] + Math.sin(a) * r; if (Math.hypot(x, z) > INNER) return [x, z]; } };
  // Instances are grouped into square cells, so that cells out of view, or outside a shadow, cost nothing.
  const met: Record<string, Spot[]> = {};
  const scatter = (shape: THREE.BufferGeometry, material: THREE.Material, count: number, spread: number, clear: number, size: () => number, sink: number, tilt: number, range: number, solid = 0, far = false, id = '') => {
    const cells = new Map<number, THREE.Matrix4[]>();
    for (let i = 0; i < count; i++) {
      const [x, z] = far ? distant() : spot(spread, clear), k = size();
      p.set(x, terrain.height(x, z) - sink * k, z); if (id) (met[id] ??= []).push({ x, z, size: k * (shape.userData.tall ?? (id === 'marpolia' ? 1 : 2)), yaw: 0, tilt: 0, sink: 0 });
      q.setFromAxisAngle(up, rand() * 6.2832).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler((rand() - 0.5) * tilt, 0, (rand() - 0.5) * tilt)));
      const wide = far || solid ? 100 : CELL, cell = Math.floor((x + 2000) / wide) * 1000 + Math.floor((z + 2000) / wide);
      const place = new THREE.Matrix4().compose(p, q, s.setScalar(k)); const list = cells.get(cell); if (list) list.push(place); else cells.set(cell, [place]);
      if (solid) { const tall = (shape.userData.tall as number) * 0.75, from = shape.userData.lumps as number[], to = new Float32Array(from.length); for (let n = 0; n < from.length; n += 4) { spot3.set(from[n], from[n + 1], from[n + 2]).applyMatrix4(place); to.set([spot3.x, spot3.y, spot3.z, from[n + 3] * k], n); } solids.add(x, z, to);
        const ground = terrain.height(x, z); let wide = solid * k; for (let n = 0; n < to.length; n += 4) if (to[n + 1] - to[n + 3] < ground + 2) wide = Math.max(wide, Math.hypot(to[n] - x, to[n + 2] - z) + to[n + 3]); const o = { x, z, r: solid * k, wide, h: tall * k, top: ground + tall * k, slim: shape.userData.slim }, one = new THREE.Mesh(shape, material); one.matrixWorld.copy(place); obstacles.push(o); walls.set(o, one); }
    }
    for (const list of cells.values()) {
      const mesh = new THREE.InstancedMesh(shape, material, list.length);
      list.forEach((m, i) => mesh.setMatrixAt(i, m)); mesh.computeBoundingSphere();
      // One tint for about every clump, a little different from one sponge to the next.
      if (solid) list.forEach((m, i) => { const e = m.elements, t = TINTS[Math.floor(noise2(e[12] / 21 + 300, e[14] / 21 + 300, 61) * 37) % TINTS.length], k = 0.86 + hue() * 0.28; mesh.setColorAt(i, tint.setRGB(t[0] * k, t[1] * k, t[2] * k)); }); mesh.matrixAutoUpdate = false;
      mesh.castShadow = mesh.receiveShadow = true; group.add(mesh); parts.push({ mesh, range }); if (material === glass && !mesh.instanceColor) bed(mesh); else if (material !== thread) cluster(mesh);
    }
  };

  // Hazelia makes up most of the cover, as it does in the quarry. Vauxia was rare there: a few clumps. Sizes are heights in cm.
  const { cup, twig, glass, thread } = skins(texSize / 2, true);
  const stand = (shape: THREE.BufferGeometry, material: THREE.Material, count: number, low: number, high: number, solid: number, far = false) => scatter(shape, material, count, 17, START_CLEAR + 2, () => lerp(low, high, rand()) / shape.userData.tall, far ? 0.1 : 0, 0.16, STAND, solid, far, material === cup ? 'hazelia' : 'vauxia');
  for (let v = 0; v < 6; v++) stand(hazelia(400 + v * 7, 1 + (v % 4)), cup, 84, 5, 11, 1.15);
  for (let v = 0; v < 3; v++) stand(vauxia(100 + v * 7), twig, 28, 5, 7.8, 0.95);
  const lots = 0.5 + density / 2;
  for (let v = 0; v < 4; v++) stand(hazelia(500 + v * 7, 1 + (v % 4)), cup, Math.round(150 * lots), 7, 14.5, 1.15, true);
  stand(vauxia(200), twig, Math.round(36 * lots), 6, 7.8, 0.95, true);

  scatter(choia(), glass, 460, 30, 5, () => 0.6 + rand() * 0.7, 0.03, 0.12, DISC, 0, false, 'canadachoia');

  for (let v = 0; v < 3; v++) scatter(tuft(300 + v), thread, Math.round(900 * density), 24, 3, () => 0.6 + rand() * 1.1, 0.02, 0.3, TUFT, 0, false, 'marpolia');
  scatter(tuft(310), thread, Math.round(640 * density), 0, 0, () => 1.2 + rand() * 1.6, 0.06, 0.3, TUFT + 65, 0, true, 'marpolia');

  // Shell hash: broken plates and small cones lying on the mud.
  const chip = new THREE.MeshPhysicalNodeMaterial({ roughness: 0.55, vertexColors: true, side: THREE.DoubleSide });
  chip.colorNode = vec4(settled(vertexColor().rgb.mul(mix(float(0.35), float(1.1), hash(instanceIndex.add(3)))), [0.15, 0.128, 0.096], 0.8, 2.3), 1);
  chip.positionNode = sunk(positionLocal, CHIP, 1.5);
  const paint = (g: THREE.BufferGeometry, r: number, gr: number, b: number) => { const n = g.attributes.position.count, c = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.set([r, gr, b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; };
  const plateChip = paint(new THREE.SphereGeometry(0.34, 14, 6, 0, 4.4, 0, 0.9).scale(1, 0.7, 0.75).translate(0, -0.2, 0), 0.4, 0.34, 0.25);
  const cone = paint(new THREE.CylinderGeometry(0.16, 0.012, 1.1, 14, 5, true).scale(1, 1, 0.7).rotateZ(1.5), 0.36, 0.28, 0.2);
  const rock = new THREE.IcosahedronGeometry(0.3, 2); rock.deleteAttribute('normal'); rock.deleteAttribute('uv'); const lump = mergeVertices(rock); { const a = lump.attributes.position as THREE.BufferAttribute, r = rng(3); const o = r(); for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i), z = a.getZ(i), k = 1 + 0.22 * Math.sin(x * 11 + o) * Math.cos(z * 9 + y * 7); a.setXYZ(i, x * k, y * k * 0.55, z * k); } lump.computeVertexNormals(); }
  scatter(plateChip, chip, Math.round(6500 * density), 60, 1.5, () => 0.35 + rand() * 0.8, -0.05, 0.9, CHIP);
  scatter(cone, chip, Math.round(1100 * density), 60, 3, () => 0.5 + rand() * 0.8, -0.12, 0.4, CHIP);
  scatter(paint(lump, 0.17, 0.15, 0.125), chip, Math.round(15000 * density), 70, 1.5, () => 0.15 + Math.pow(rand(), 3) * 1.3, 0, 0.5, CHIP);
  // Smaller things between them, all of them soft: the fin-bladed sponge Takakkawia, which was common; the net-like seaweed Dictyophycus; and now and then a tall Chancelloria.
  const small = new Garden(terrain), mud: [number, number, number] = [0.15, 0.128, 0.096], lush = 0.5 + density / 2, low = density < 1, built = low ? 0.6 : 1, near = (r: () => number): [number, number] => { const c = patches[Math.floor(r() * patches.length)], a = r() * 6.2832, d = r() ** 0.7 * 15; return [c[0] + Math.cos(a) * d, c[1] + Math.sin(a) * d]; }, open = (x: number, z: number) => Math.hypot(x, z) > 5 && Math.hypot(x, z) < INNER;
  const fins = beds(5051, { clumps: Math.round(250 * lush), each: [2, 7], apart: 4.5, size: [2.2, 4.4], at: near, ok: open }), nets = beds(5052, { clumps: Math.round(210 * lush), each: [2, 6], apart: 4, size: [1.6, 4.6], mostly: 2, tilt: 0.4, at: near, ok: open }), tall = beds(5053, { clumps: 46, each: [1, 2], apart: 6, size: [7, 18], mostly: 2, at: near, ok: open });
  small.add([1, 2].map((s) => shaped(finsponge(new Kit(built), s))), rooted(mud, 0.55, 2), Math.round(190 * lush), fins, { id: 'takakkawia', shadow: !low }).add([3, 4, 5].map((s) => shaped(netweed(new Kit(built), s))), rooted(mud, 1, 2, true), Math.round(190 * lush), nets, { id: 'dictyophycus', shadow: !low }).add([shaped(thornbag(new Kit(built), 7, 0.1, 0.075))], rooted(mud, 0.3), 26, tall, { id: 'chancelloria' }); group.add(small.group); for (const [id, spots] of Object.entries(met)) small.note(id, spots);
  const seen = new THREE.Vector3(1e9, 0, 0);
  const update = (from: THREE.Vector3, me: { position: THREE.Vector3; scale: number }) => { eye.value.copy(from); small.update(from, me, 150); if (seen.distanceToSquared(from) < 1) return; seen.copy(from); // there are thousands of these
    for (const { mesh, range } of parts) { const b = mesh.boundingSphere!; mesh.visible = b.center.distanceTo(from) - b.radius < range; }
  };
  // Each sponge is felt for by itself, as a mesh that is never drawn: trying all of them held up the picture.
  const ray = new THREE.Raycaster(), from = new THREE.Vector3(), along = new THREE.Vector3();
  const stem: Stem = (o, a, y) => { ray.set(from.set(o.x + Math.sin(a) * 6, y, o.z + Math.cos(a) * 6), along.set(-Math.sin(a), 0, -Math.cos(a))); ray.far = 7; const hit = ray.intersectObject(walls.get(o)!, false)[0]; return hit ? hit.point.clone() : null; };
  return { group, obstacles, solids, stem, garden: small, update };
}
