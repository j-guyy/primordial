import * as THREE from 'three/webgpu';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { attribute, float, hash, instanceIndex, mix, normalView, positionLocal, positionViewDirection, positionWorld, sin, texture, time, uv, vec3, vec4, cameraViewMatrix, smoothstep, vertexColor } from 'three/tsl';
import { lerp, rng, smooth } from '../core/noise.ts';
import { spongeTexture } from './textures.ts';
import { Solids } from './solid.ts';
import type { Stem } from './community.ts';
import type { Terrain } from './terrain.ts';

/** `r` is the base; `wide` is how far the lowest branches reach, which is what stops an animal on the sea floor. */
export interface Obstacle { x: number; z: number; r: number; wide: number; h: number; top: number }

const START_CLEAR = 9, CELL = 48;

/** Vauxia: a branching sponge made of slim, open-ended tubes. */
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
  const all = mergeGeometries(parts); all.userData.lumps = lumps; return all;
}

/** Choia: a small flat disc sponge with long glassy needles around its edge. */
function choia(): THREE.BufferGeometry {
  const rand = rng(5), parts: THREE.BufferGeometry[] = [new THREE.SphereGeometry(1, 40, 14, 0, 6.2832, 0, Math.PI / 2).scale(1, 0.34, 1).toNonIndexed()];
  for (let i = 0; i < 130; i++) {
    const q = rand() * 6.2832, len = i % 4 === 0 ? 1.5 + rand() * 0.9 : 0.5 + rand() * 0.5, r = i % 4 === 0 ? 0.032 : 0.02;
    parts.push(new THREE.ConeGeometry(r, len, 5).rotateZ(-Math.PI / 2).translate(0.55 + len / 2, 0, 0).rotateZ(-0.1 + rand() * 0.2).rotateY(q).translate(0, 0.13, 0).toNonIndexed());
  }
  return mergeGeometries(parts);
}

/** A tuft of fine, branching filaments, as in Marpolia. */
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

export function buildFlora(terrain: Terrain, density: number, texSize: number): { group: THREE.Group; obstacles: Obstacle[]; solids: Solids; stem: Stem; update(eye: THREE.Vector3): void } {
  const solids = new Solids(), spot3 = new THREE.Vector3(), walls: THREE.InstancedMesh[] = [], group = new THREE.Group(), obstacles: Obstacle[] = [], parts: { mesh: THREE.InstancedMesh; range: number }[] = [], rand = rng(2024);
  const up = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
  // Living things gather in patches, so scatter around a set of centres.
  const patches = Array.from({ length: 17 }, () => { const a = rand() * 6.2832, r = 20 + Math.sqrt(rand()) * 96; return [Math.cos(a) * r, Math.sin(a) * r]; });
  patches[0] = [9, 21]; patches[1] = [-17, 13];
  const spot = (spread: number, clear: number): [number, number] => {
    for (;;) {
      const c = patches[Math.floor(rand() * patches.length)], a = rand() * 6.2832, r = Math.pow(rand(), 0.7) * spread;
      const x = c[0] + Math.cos(a) * r, z = c[1] + Math.sin(a) * r;
      if (Math.hypot(x, z) > clear && Math.abs(x) < 114 && Math.abs(z) < 114) return [x, z];
    }
  };
  // The outer sea floor, which only the big swimmer reaches: the same life, thinner on the ground.
  const groves = Array.from({ length: 34 }, () => { const a = rand() * 6.2832, r = 135 + Math.sqrt(rand()) * 300; return [Math.cos(a) * r, Math.sin(a) * r]; });
  const distant = (): [number, number] => { for (;;) { const c = groves[Math.floor(rand() * groves.length)], a = rand() * 6.2832, r = Math.pow(rand(), 0.7) * 26, x = c[0] + Math.cos(a) * r, z = c[1] + Math.sin(a) * r; if (Math.max(Math.abs(x), Math.abs(z)) > 122) return [x, z]; } };
  // Instances are grouped into square cells, so that cells out of view, or outside a shadow, cost nothing.
  const scatter = (shape: THREE.BufferGeometry, material: THREE.Material, count: number, spread: number, clear: number, size: () => number, sink: number, tilt: number, range: number, solid = 0, far = false) => {
    const cells = new Map<number, THREE.Matrix4[]>();
    for (let i = 0; i < count; i++) {
      const [x, z] = far ? distant() : spot(spread, clear), k = size();
      p.set(x, terrain.height(x, z) - sink * k, z);
      q.setFromAxisAngle(up, rand() * 6.2832).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler((rand() - 0.5) * tilt, 0, (rand() - 0.5) * tilt)));
      const cell = Math.floor((x + 600) / (far ? 100 : CELL)) * 100 + Math.floor((z + 600) / (far ? 100 : CELL));
      const place = new THREE.Matrix4().compose(p, q, s.setScalar(k)); cells.set(cell, [...(cells.get(cell) ?? []), place]);
      if (solid) { const from = shape.userData.lumps as number[], to = new Float32Array(from.length); for (let n = 0; n < from.length; n += 4) { spot3.set(from[n], from[n + 1], from[n + 2]).applyMatrix4(place); to.set([spot3.x, spot3.y, spot3.z, from[n + 3] * k], n); } solids.add(x, z, to);
        const ground = terrain.height(x, z); let wide = solid * k; for (let n = 0; n < to.length; n += 4) if (to[n + 1] - to[n + 3] < ground + 2) wide = Math.max(wide, Math.hypot(to[n] - x, to[n + 2] - z) + to[n + 3]); obstacles.push({ x, z, r: solid * k, wide, h: 5 * k, top: ground + 5 * k }); }
    }
    for (const list of cells.values()) {
      const mesh = new THREE.InstancedMesh(shape, material, list.length);
      list.forEach((m, i) => mesh.setMatrixAt(i, m)); mesh.computeBoundingSphere();
      mesh.castShadow = mesh.receiveShadow = true; group.add(mesh); parts.push({ mesh, range }); if (solid) walls.push(mesh);
    }
  };

  const wall = new THREE.MeshPhysicalNodeMaterial({ roughness: 0.72 });
  const net = texture(spongeTexture(texSize / 2), uv()), rim = float(1).sub(normalView.dot(positionViewDirection).abs()).pow(2);
  const warm = mix(vec3(0.34, 0.2, 0.1), vec3(0.46, 0.33, 0.17), hash(instanceIndex));
  wall.colorNode = vec4(mix(warm.mul(0.2), warm, smoothstep(0.15, 0.7, net.a)), 1);
  wall.emissiveNode = warm.mul(rim.mul(0.07).add(0.006));
  wall.normalNode = normalView.add(cameraViewMatrix.mul(vec4(net.x.sub(0.5), net.y.sub(0.5), 0, 0)).xyz.mul(0.9)).normalize();
  const lean = positionLocal.y.max(0).mul(0.012);
  wall.positionNode = positionLocal.add(vec3(sin(time.mul(0.8).add(positionWorld.x.mul(0.05))).mul(lean), 0, sin(time.mul(0.63).add(2)).mul(lean).mul(0.7)));
  for (let v = 0; v < 5; v++) scatter(vauxia(100 + v * 7), wall, 17, 17, START_CLEAR + 2, () => 0.75 + rand() * 0.75, 0, 0.16, 999, 0.95);
  for (let v = 0; v < 3; v++) scatter(vauxia(200 + v * 7), wall, Math.round(70 * (0.5 + density / 2)), 0, 0, () => 0.9 + rand() * 0.9, 0.1, 0.16, 330, 0.95, true);

  const glass = new THREE.MeshPhysicalNodeMaterial({ color: 0x9a8f72, roughness: 0.35, clearcoat: 0.3 });
  glass.emissiveNode = vec3(0.32, 0.3, 0.24).mul(rim).mul(0.12);
  scatter(choia(), glass, 60, 30, 5, () => 0.6 + rand() * 0.7, 0.03, 0.12, 160);

  const thread = new THREE.MeshStandardNodeMaterial({ roughness: 0.6, side: THREE.DoubleSide });
  const tip = attribute('tip', 'float'), green = mix(vec3(0.02, 0.036, 0.022), vec3(0.1, 0.105, 0.045), hash(instanceIndex.add(7)));
  thread.colorNode = vec4(mix(green.mul(0.45), green.mul(1.7), tip), 1);
  thread.emissiveNode = green.mul(tip).mul(0.12);
  const phase = hash(instanceIndex).mul(6.28), wave = tip.mul(tip).mul(0.16);
  thread.positionNode = positionLocal.add(vec3(sin(time.mul(1.1).add(phase)).mul(wave), 0, sin(time.mul(0.83).add(phase.mul(1.7))).mul(wave)));
  for (let v = 0; v < 3; v++) scatter(tuft(300 + v), thread, Math.round(620 * density), 24, 3, () => 0.6 + rand() * 1.1, 0.02, 0.3, 125);
  scatter(tuft(310), thread, Math.round(900 * density), 0, 0, () => 1.2 + rand() * 1.6, 0.06, 0.3, 190, 0, true);

  // Shell hash: broken plates and small cones lying on the mud.
  const chip = new THREE.MeshPhysicalNodeMaterial({ roughness: 0.55, vertexColors: true, side: THREE.DoubleSide });
  chip.colorNode = vec4(vertexColor().rgb.mul(mix(float(0.35), float(1.1), hash(instanceIndex.add(3)))), 1);
  const paint = (g: THREE.BufferGeometry, r: number, gr: number, b: number) => { const n = g.attributes.position.count, c = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.set([r, gr, b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; };
  const plateChip = paint(new THREE.SphereGeometry(0.34, 14, 6, 0, 4.4, 0, 0.9).scale(1, 0.7, 0.75).translate(0, -0.2, 0), 0.4, 0.34, 0.25);
  const cone = paint(new THREE.CylinderGeometry(0.16, 0.012, 1.1, 14, 5, true).scale(1, 1, 0.7).rotateZ(1.5), 0.36, 0.28, 0.2);
  const rock = new THREE.IcosahedronGeometry(0.3, 2); rock.deleteAttribute('normal'); rock.deleteAttribute('uv'); const lump = mergeVertices(rock); { const a = lump.attributes.position as THREE.BufferAttribute, r = rng(3); const o = r(); for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i), z = a.getZ(i), k = 1 + 0.22 * Math.sin(x * 11 + o) * Math.cos(z * 9 + y * 7); a.setXYZ(i, x * k, y * k * 0.55, z * k); } lump.computeVertexNormals(); }
  scatter(plateChip, chip, Math.round(700 * density), 60, 1.5, () => 0.35 + rand() * 0.8, -0.05, 0.9, 90);
  scatter(cone, chip, Math.round(120 * density), 60, 3, () => 0.5 + rand() * 0.8, -0.12, 0.4, 100);
  scatter(paint(lump, 0.17, 0.15, 0.125), chip, Math.round(1600 * density), 70, 1.5, () => 0.15 + Math.pow(rand(), 3) * 1.3, 0, 0.5, 90);
  const update = (eye: THREE.Vector3) => {
    for (const { mesh, range } of parts) { const b = mesh.boundingSphere!; mesh.visible = b.center.distanceTo(eye) - b.radius < range; }
  };
  const ray = new THREE.Raycaster(), from = new THREE.Vector3(), along = new THREE.Vector3();
  const stem: Stem = (o, a, y) => { ray.set(from.set(o.x + Math.sin(a) * 6, y, o.z + Math.cos(a) * 6), along.set(-Math.sin(a), 0, -Math.cos(a))); ray.far = 7; const hit = ray.intersectObjects(walls, false)[0]; return hit ? hit.point.clone() : null; };
  return { group, obstacles, solids, stem, update };
}
