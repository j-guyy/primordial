import * as THREE from 'three/webgpu';
import { attribute, cameraViewMatrix, float, mix, normalWorldGeometry, positionLocal, positionWorld, smoothstep, texture, uniform, vec3, vec4 } from 'three/tsl';
import { clamp, fbm, lerp, noise2, smooth } from '../core/noise.ts';
import { sight } from '../core/thrift.ts';
import { maskTexture, mudTexture } from './textures.ts';
import { hollow } from './wet.ts';

const WORLD = 240; // cm across the detailed patch

/** What makes one sea floor differ from another. Lengths are cm. */
export interface Floor {
  /** Side of the finely modelled square that slides along under the player and can be dug, and how many cells it is cut into. */
  size: number; cells: number;
  /** How deep it can be dug, and how high the mud heaps up beside. */
  deep: number; heap: number;
  height(x: number, z: number): number; material(texture: number): THREE.MeshStandardNodeMaterial;
  /** Share of the ground covered by shells, 0 to 1, for the material. */
  cover?(x: number, z: number): number;
  /** Side of the whole sea floor, and the cell size of the simple floor that shows outside the square. */
  span: number; coarse: number;
}

/** Shape of the undisturbed sea floor, in cm. Flat enough to walk, never flat to the eye. */
export function baseHeight(x: number, z: number): number {
  const X = x + 5000, Z = z + 5000;
  const far = Math.hypot(x, z);
  const swell = (fbm(X / 95, Z / 95, 3, 2) - 0.5) * 17;
  const lumps = (fbm(X / 17, Z / 17, 3, 12) - 0.5) * 3.4;
  const small = (fbm(X / 4.2, Z / 4.2, 3, 22) - 0.5) * 0.75;
  const mound = Math.pow(noise2(X / 7.5, Z / 7.5, 33), 7) * 1.5;
  return swell + lumps + small + mound + smooth(150, 800, far) * 26 * fbm(X / 210, Z / 210, 3, 44);
}

export const BURGESS: Floor = { size: WORLD, cells: 480, deep: 0.8, heap: 0.45, height: baseHeight, material: mudAndMat, span: 3400, coarse: 10 };

const TILE = 32, SLIDE = 16;

/** Some triangles of a shape that is far too large to draw whole. The points themselves are shared. */
function piece(g: THREE.BufferGeometry, index: number[]): THREE.BufferGeometry { const q = new THREE.BufferGeometry(); for (const k in g.attributes) q.setAttribute(k, g.attributes[k]); q.setIndex(new THREE.BufferAttribute(new Uint32Array(index), 1)); return q; }
/**
 * Cuts a square of N by N cells into 8 by 8 patches. In the middle every cell is drawn, and farther out squares of two and of four cells. Where a
 * patch meets a coarser one, its edge takes the steps of that one, so that there is never a crack. The square slides by a multiple of four cells,
 * so the points that are drawn far out stay the same ones on the ground.
 */
export function quilt(N: number): { index: number[]; cells: [number, number, number, number] }[] {
  const ROW = N + 1, half = N / 2, B = 8, cut = Array.from({ length: B + 1 }, (_, k) => (k === 0 ? 0 : k === B ? N : half + Math.round(((k - B / 2) * N) / B / 8) * 8)), out: { index: number[]; cells: [number, number, number, number] }[] = [];
  const step = (a: number, b: number): number => { if (a < 0 || b < 0 || a >= B || b >= B) return 1; const r = Math.max(Math.abs(a - 3.5), Math.abs(b - 3.5)); return r < 1 ? 1 : r < 2 ? 2 : 4; };
  const lines = (from: number, to: number, s: number): number[] => { const l = [from]; for (let i = half + (Math.floor((from - half) / s) + 1) * s; i < to; i += s) l.push(i); l.push(to); return l; };
  const snap = (v: number, from: number, to: number, s: number) => (v === to ? v : Math.max(from, half + Math.floor((v - half) / s) * s));
  for (let b = 0; b < B; b++) for (let a = 0; a < B; a++) {
    const s = step(a, b), i0 = cut[a], i1 = cut[a + 1], j0 = cut[b], j1 = cut[b + 1], I = lines(i0, i1, s), J = lines(j0, j1, s), west = Math.max(s, step(a - 1, b)), east = Math.max(s, step(a + 1, b)), north = Math.max(s, step(a, b - 1)), south = Math.max(s, step(a, b + 1)), index: number[] = [];
    const at = (i: number, j: number) => { if (i === i0) j = snap(j, j0, j1, west); else if (i === i1) j = snap(j, j0, j1, east); if (j === j0) i = snap(i, i0, i1, north); else if (j === j1) i = snap(i, i0, i1, south); return j * ROW + i; }, tri = (p: number, q: number, r: number) => { if (p !== q && q !== r && r !== p) index.push(p, q, r); };
    for (let y = 1; y < J.length; y++) for (let x = 1; x < I.length; x++) { const p = at(I[x - 1], J[y - 1]), q = at(I[x], J[y - 1]), r = at(I[x - 1], J[y]), t = at(I[x], J[y]); tri(p, r, q); tri(q, r, t); }
    out.push({ index, cells: [i0, j0, i1, j1] });
  }
  return out;
}

export class Terrain {
  readonly mesh = new THREE.Group(); readonly floor: Floor;
  private base: Float32Array; private delta: Float32Array; private cover: Float32Array | null;
  private pos: THREE.BufferAttribute; private nor: THREE.BufferAttribute; private dug: THREE.BufferAttribute; private shells: THREE.BufferAttribute | null = null; private plain: THREE.BufferAttribute;
  private rough: Float32Array; private readonly across: number;
  private near: THREE.Mesh; private readonly cell: number; private patches: { ball: THREE.Sphere; cells: [number, number, number, number]; mesh: THREE.Mesh }[] = [];
  /** Where the middle of the square is, in cells, and the same in cm for the coarse floor, which leaves that square open. */
  private ox = 0; private oz = 0; private middle = uniform(new THREE.Vector2());
  /** Everything ever dug, in tiles, so that a furrow is still there when the player comes back. */
  private kept = new Map<string, Float32Array>();
  /** Set when the whole square has to go to the graphics card again. */
  private whole = false;
  /** Told where the floor has just been dug, so that whatever lies there can move. */
  onDig: (x: number, z: number, radius: number) => void = () => {};

  constructor(texSize: number, floor: Floor = BURGESS) {
    this.floor = floor;
    const { size, cells: N } = floor, CELL = this.cell = size / N, ROW = N + 1, material = floor.material(texSize);
    this.base = new Float32Array(ROW * ROW); this.delta = new Float32Array(ROW * ROW); this.cover = floor.cover ? new Float32Array(ROW * ROW) : null;
    const n = this.across = Math.round(floor.span / floor.coarse); this.rough = new Float32Array((n + 1) ** 2);
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) this.rough[j * (n + 1) + i] = floor.height((i - n / 2) * floor.coarse, (j - n / 2) * floor.coarse) - 0.05;
    const g = new THREE.BufferGeometry(), pos = new Float32Array(ROW * ROW * 3);
    for (let j = 0; j < ROW; j++) for (let i = 0; i < ROW; i++) { const n = j * ROW + i; pos[n * 3] = i * CELL - size / 2; pos[n * 3 + 2] = j * CELL - size / 2; }
    const live = (a: Float32Array, n: number) => new THREE.BufferAttribute(a, n).setUsage(THREE.DynamicDrawUsage);
    this.pos = live(pos, 3); this.nor = live(new Float32Array(ROW * ROW * 3), 3); this.dug = live(new Float32Array(ROW * ROW), 1); this.plain = live(new Float32Array(ROW * ROW), 1);
    this.fill(0, 0, N, N);
    g.setAttribute('position', this.pos); g.setAttribute('normal', this.nor); g.setAttribute('dug', this.dug); g.setAttribute('plain', this.plain);
    if (this.cover) g.setAttribute('cover', this.shells = live(this.cover, 1));
    this.normals(0, 0, N, N);
    // Towards its rim the square eases into the simple floor, so that no step shows where they meet.
    const rim = positionLocal.xz.abs(), ease = smoothstep(size * 0.42, size * 0.492, rim.x.max(rim.y));
    material.positionNode = vec3(positionLocal.x, mix(positionLocal.y, attribute('plain', 'float'), ease), positionLocal.z);
    // Cut into patches, so that those behind the lens are left out, and coarser away from the middle, where the player is.
    g.setDrawRange(0, 0); this.near = new THREE.Mesh(g, material); this.near.frustumCulled = false; const slack = size * 0.05;
    for (const { index, cells } of quilt(N)) { const q = piece(g, index), m = new THREE.Mesh(q, material), ball = new THREE.Sphere(); m.receiveShadow = true; m.frustumCulled = false; m.onBeforeRender = () => { this.whole = false; }; this.near.add(m); this.patches.push({ ball, cells, mesh: m }); }
    sight.add({ mesh: this.near, prepare: () => { /* the ground has only one shape */ }, thin: () => { sight.ground = this;
      const p = this.pos.array as Float32Array, at = this.near.position; for (const { ball, cells: [i0, j0, i1, j1], mesh } of this.patches) {
        let low = Infinity, high = -Infinity; for (let j = j0; j <= j1; j += 10) for (let i = i0; i <= i1; i += 10) { const y = p[(j * ROW + i) * 3 + 1]; low = Math.min(low, y); high = Math.max(high, y); }
        ball.center.set(((i0 + i1) / 2) * CELL - size / 2 + at.x, (low + high) / 2, ((j0 + j1) / 2) * CELL - size / 2 + at.z); ball.radius = Math.hypot((i1 - i0) * CELL, (j1 - j0) * CELL, high - low) / 2 + slack; mesh.visible = sight.sees(ball);
      }
    } });
    this.mesh.add(this.near, this.beyond(floor.material(texSize)));
  }

  /** Works out the ground of some cells of the square, with whatever was dug there before. */
  private fill(i0: number, j0: number, i1: number, j1: number): void {
    const { cells: N, height, cover } = this.floor, ROW = N + 1, CELL = this.cell, p = this.pos.array as Float32Array, d = this.dug.array as Float32Array;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const n = j * ROW + i, a = i - N / 2 + this.ox, b = j - N / 2 + this.oz, x = a * CELL, z = b * CELL;
      this.base[n] = height(x, z); if (cover) this.cover![n] = cover(x, z);
      const v = this.delta[n] = this.kept.size ? this.tile(a, b)?.[this.spot(a, b)] ?? 0 : 0;
      p[n * 3 + 1] = this.base[n] + v; d[n] = Math.max(-v, Math.max(0, v) * 1.4); (this.plain.array as Float32Array)[n] = this.simple(x, z);
    }
  }
  /** Height of the simple floor, exactly as its triangles run. */
  private simple(x: number, z: number): number {
    const n = this.across, c = this.floor.coarse, a = clamp(x / c + n / 2, 0, n - 1e-3), b = clamp(z / c + n / 2, 0, n - 1e-3), i = Math.floor(a), j = Math.floor(b), u = a - i, v = b - j, k = j * (n + 1) + i, R = this.rough;
    return u + v < 1 ? R[k] + u * (R[k + 1] - R[k]) + v * (R[k + n + 1] - R[k]) : R[k + n + 2] + (1 - u) * (R[k + n + 1] - R[k + n + 2]) + (1 - v) * (R[k + 1] - R[k + n + 2]);
  }
  private tile(a: number, b: number, make = false): Float32Array | undefined { const k = `${Math.floor(a / TILE)} ${Math.floor(b / TILE)}`; let t = this.kept.get(k); if (!t && make) this.kept.set(k, t = new Float32Array(TILE * TILE)); return t; }
  private spot(a: number, b: number): number { return (((b % TILE) + TILE) % TILE) * TILE + (((a % TILE) + TILE) % TILE); }

  /** Slides the square along when the player nears its rim. Only the strip that comes into it has to be worked out. */
  follow(x: number, z: number): void {
    const N = this.floor.cells, move = (v: number, o: number) => { const d = v / this.cell - o; return Math.abs(d) < SLIDE * 1.2 ? 0 : Math.round(d / SLIDE) * SLIDE; };
    const dx = move(x, this.ox), dz = move(z, this.oz); if (!dx && !dz) return; this.cutaway(null);
    this.ox += dx; this.oz += dz; const ROW = N + 1; this.near.position.set(this.ox * this.cell, 0, this.oz * this.cell); this.middle.value.set(this.near.position.x, this.near.position.z);
    if (Math.abs(dx) >= N || Math.abs(dz) >= N) { this.fill(0, 0, N, N); this.normals(0, 0, N, N); }
    else {
      // Rows are moved in the order that never overwrites one still to be read.
      const cols = ROW - Math.abs(dx), rows = ROW - Math.abs(dz), si = Math.max(0, dx), ti = Math.max(0, -dx), p = this.pos.array as Float32Array;
      for (let q = 0; q < rows; q++) {
        const to = dz >= 0 ? q : ROW - 1 - q, s = (to + dz) * ROW + si, t = to * ROW + ti;
        for (const a of [this.base, this.delta, this.dug.array as Float32Array, this.plain.array as Float32Array, ...(this.cover ? [this.cover] : [])]) a.copyWithin(t, s, s + cols);
        (this.nor.array as Float32Array).copyWithin(t * 3, s * 3, (s + cols) * 3);
      }
      for (let n = 0; n < ROW * ROW; n++) p[n * 3 + 1] = this.base[n] + this.delta[n];
      if (dx) this.fill(dx > 0 ? N - dx + 1 : 0, 0, dx > 0 ? N : -dx - 1, N); if (dz) this.fill(0, dz > 0 ? N - dz + 1 : 0, N, dz > 0 ? N : -dz - 1);
      if (dx) this.normals(dx > 0 ? N - dx - 1 : 0, 0, dx > 0 ? N : -dx + 1, N); if (dz) this.normals(0, dz > 0 ? N - dz - 1 : 0, N, dz > 0 ? N : -dz + 1);
    }
    this.whole = true; for (const a of [this.pos, this.nor, this.dug, this.plain, this.shells]) if (a) { a.clearUpdateRanges(); a.needsUpdate = true; }
  }

  /** The simple floor of a wide level. It leaves out the square that is drawn in full. */
  private beyond(material: THREE.MeshStandardNodeMaterial): THREE.Group {
    const { span, cover } = this.floor, n = this.across, g = new THREE.PlaneGeometry(span, span, n, n).rotateX(-Math.PI / 2), p = g.attributes.position as THREE.BufferAttribute, shells = new Float32Array(p.count);
    for (let i = 0; i < p.count; i++) { p.setY(i, this.rough[i]); shells[i] = cover?.(p.getX(i), p.getZ(i)) ?? 0; }
    g.setAttribute('dug', new THREE.BufferAttribute(new Float32Array(p.count), 1)); if (this.cover) g.setAttribute('cover', new THREE.BufferAttribute(shells, 1)); g.computeVertexNormals();
    const away = positionWorld.xz.sub(this.middle).abs(); material.maskNode = away.x.max(away.y).greaterThan(this.floor.size / 2 - this.cell * 2);
    const all = new THREE.Group(), p3 = p.array as Float32Array, step = Math.ceil(n / 8), from = g.index!.array;
    for (let j = 0; j < n; j += step) for (let i = 0; i < n; i += step) {
      const index: number[] = [], box = new THREE.Box3(), v = new THREE.Vector3(); for (let b = j; b < Math.min(n, j + step); b++) for (let a = i; a < Math.min(n, i + step); a++) for (let k = 0; k < 6; k++) { const q = from[(b * n + a) * 6 + k]; index.push(q); box.expandByPoint(v.fromArray(p3, q * 3)); }
      const q = piece(g, index); q.boundingSphere = box.getBoundingSphere(new THREE.Sphere()); q.boundingBox = box; const m = new THREE.Mesh(q, material); m.receiveShadow = true; all.add(m);
    }
    return all;
  }

  private normals(i0: number, j0: number, i1: number, j1: number): void {
    const N = this.floor.cells, CELL = this.cell, ROW = N + 1;
    const p = this.pos.array as Float32Array, n = this.nor.array as Float32Array;
    for (let j = Math.max(0, j0); j <= Math.min(N, j1); j++) for (let i = Math.max(0, i0); i <= Math.min(N, i1); i++) {
      const at = (a: number, b: number) => p[(clamp(b, 0, N) * ROW + clamp(a, 0, N)) * 3 + 1];
      const nx = at(i - 1, j) - at(i + 1, j), nz = at(i, j - 1) - at(i, j + 1), l = Math.hypot(nx, 2 * CELL, nz);
      const k = (j * ROW + i) * 3; n[k] = nx / l; n[k + 1] = (2 * CELL) / l; n[k + 2] = nz / l;
    }
  }

  height(x: number, z: number): number {
    const { size, cells: N, height } = this.floor, ROW = N + 1, lx = x - this.ox * this.cell, lz = z - this.oz * this.cell;
    if (Math.abs(lx) > size / 2 - 1 || Math.abs(lz) > size / 2 - 1) return height(x, z) - 0.05; // outside the square that can be dug
    const u = clamp((lx + size / 2) / this.cell, 0, N - 1e-3), v = clamp((lz + size / 2) / this.cell, 0, N - 1e-3);
    const i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j, n = j * ROW + i;
    const S = this.sunk, h = (k: number) => this.base[k] + this.delta[k] - (S ? S[k] : 0);
    return lerp(lerp(h(n), h(n + 1), f), lerp(h(n + ROW), h(n + ROW + 1), f), g);
  }

  /** The ground as it is, also where it is cut open to show what lies under it. */
  surface(x: number, z: number): number { const S = this.sunk; this.sunk = null; const h = this.height(x, z); this.sunk = S; return h; }
  /** How far the ground is cut away in each cell, and the cells where it is. */ private sunk: Float32Array | null = null; private open: [number, number, number, number] | null = null;
  /**
   * Cuts the ground open around a place, out to `r`, so that the player can look into a tunnel. `shape` is given a place and the height of the ground there, and says how high the cut lies.
   * In the material `dug` is below 0 there: how deep the place lay. With no shape the ground closes again.
   */
  cutaway(shape: ((x: number, z: number, ground: number) => number) | null, x = 0, z = 0, r = 0): void {
    if (!shape && !this.open) return; const { cells: N } = this.floor, CELL = this.cell, ROW = N + 1, S = (this.sunk ??= new Float32Array(ROW * ROW)), p = this.pos.array as Float32Array, d = this.dug.array as Float32Array, was = this.open, on = (v: number) => clamp(Math.round(v), 0, N);
    if (was) for (let j = was[1]; j <= was[3]; j++) for (let i = was[0]; i <= was[2]; i++) { const n = j * ROW + i, v = this.delta[n]; if (!S[n]) continue; S[n] = 0; p[n * 3 + 1] = this.base[n] + v; d[n] = Math.max(-v, Math.max(0, v) * 1.4); }
    const ci = x / CELL + N / 2 - this.ox, cj = z / CELL + N / 2 - this.oz, k = r / CELL, now = (this.open = shape ? [on(ci - k), on(cj - k), on(ci + k), on(cj + k)] : null);
    if (shape && now) for (let j = now[1]; j <= now[3]; j++) for (let i = now[0]; i <= now[2]; i++) { const n = j * ROW + i, h = this.base[n] + this.delta[n], y = Math.min(h, shape((i - N / 2 + this.ox) * CELL, (j - N / 2 + this.oz) * CELL, h)); if (h - y < 0.02) continue; S[n] = h - y; p[n * 3 + 1] = y; d[n] = y - h; }
    const all = was && now ? [Math.min(was[0], now[0]), Math.min(was[1], now[1]), Math.max(was[2], now[2]), Math.max(was[3], now[3])] : (was ?? now)!; this.normals(all[0] - 1, all[1] - 1, all[2] + 1, all[3] + 1);
    const start = Math.max(0, all[1] - 1) * ROW, count = (Math.min(N, all[3] + 1) - Math.max(0, all[1] - 1) + 1) * ROW; for (const [a, s] of [[this.pos, 3], [this.nor, 3], [this.dug, 1]] as const) { if (!this.whole) { if (a.updateRanges.length > 6) a.clearUpdateRanges(), a.addUpdateRange(0, a.array.length); else a.addUpdateRange(start * s, count * s); } a.needsUpdate = true; }
  }

  /** New mud settles in every furrow and leaves only this share of its depth. */
  bury(left: number): void {
    const N = this.floor.cells, p = this.pos.array as Float32Array, d = this.dug.array as Float32Array; for (const t of this.kept.values()) for (let i = 0; i < t.length; i++) t[i] *= left;
    for (let n = 0; n < this.delta.length; n++) { const v = this.delta[n] *= left; p[n * 3 + 1] = this.base[n] + v; d[n] = Math.max(-v, Math.max(0, v) * 1.4); }
    this.normals(0, 0, N, N); this.whole = true; for (const a of [this.pos, this.nor, this.dug]) { a.clearUpdateRanges(); a.needsUpdate = true; }
  }

  /** How far the mud has been dug out here, in cm. */
  depth(x: number, z: number): number {
    const { size, cells: N } = this.floor, i = Math.round((x + size / 2) / this.cell) - this.ox, j = Math.round((z + size / 2) / this.cell) - this.oz;
    return i < 0 || j < 0 || i > N || j > N ? 0 : -this.delta[j * (N + 1) + i];
  }

  /** Scoops mud out around a point and heaps some of it at the rim. `most` is how deep this digger can get. */
  dig(x: number, z: number, radius: number, amount: number, most = this.floor.deep): void {
    const { size, cells: N, deep, heap } = this.floor, CELL = this.cell, ROW = N + 1;
    const reach = radius * 1.7, ci = (x + size / 2) / CELL - this.ox, cj = (z + size / 2) / CELL - this.oz, r = Math.ceil(reach / CELL);
    const i0 = Math.max(0, Math.floor(ci) - r), i1 = Math.min(N, Math.ceil(ci) + r);
    const j0 = Math.max(0, Math.floor(cj) - r), j1 = Math.min(N, Math.ceil(cj) + r);
    if (i0 > i1 || j0 > j1) return;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const d = Math.hypot(i - ci, j - cj) * CELL / radius, n = j * ROW + i, a = i - N / 2 + this.ox, b = j - N / 2 + this.oz;
      const scoop = d < 1 ? -((1 - d * d) ** 1.5) : 0, rim = 0.4 * Math.exp(-(((d - 1.22) / 0.2) ** 2));
      const rough = 0.6 + 0.8 * noise2(a * 0.7 + 900, b * 0.7 + 900, 5), old = this.delta[n], v = this.delta[n] = clamp(old + (scoop + rim) * amount * rough, Math.max(-deep, Math.min(old, -most)), Math.max(old, Math.min(heap, most)));
      this.tile(a, b, true)![this.spot(a, b)] = v;
      (this.pos.array as Float32Array)[n * 3 + 1] = this.base[n] + v;
      (this.dug.array as Float32Array)[n] = Math.max(-v, Math.max(0, v) * 1.4);
    }
    this.normals(i0 - 1, j0 - 1, i1 + 1, j1 + 1);
    const start = Math.max(0, j0 - 1) * ROW, count = (Math.min(N, j1 + 1) - Math.max(0, j0 - 1) + 1) * ROW;
    for (const [a, s] of [[this.pos, 3], [this.nor, 3], [this.dug, 1]] as const) {
      if (!this.whole) { if (a.updateRanges.length > 6) a.clearUpdateRanges(), a.addUpdateRange(0, a.array.length); else a.addUpdateRange(start * s, count * s); } a.needsUpdate = true;
    }
    this.onDig(x, z, radius);
  }
}

/** The Burgess Shale: soft grey-brown mud under patches of microbial mat. */
function mudAndMat(size: number): THREE.MeshStandardNodeMaterial {
  const m = new THREE.MeshStandardNodeMaterial();
  const mud = mudTexture(size), mask = maskTexture(size);
  const p = positionWorld.xz;
  const a = texture(mud, p.div(7.3)), b = texture(mud, p.mul(0.383).add(0.37).div(1.1).yx), c = texture(mud, p.div(31).add(0.2));
  const big = texture(mask, p.div(83)), mid = texture(mask, p.div(29).add(0.31).yx);
  const dug = smoothstep(0.05, 0.5, attribute('dug', 'float'));
  // The painted patterns repeat within a metre. A slow swell that never does shifts how much mat there is and its tone, so that no two places look alike from above.
  const wide = p.x.mul(0.021).add(p.y.mul(0.013).sin().mul(1.7)).sin().mul(p.y.mul(0.017).add(p.x.mul(0.011).add(2).sin().mul(1.3)).sin()), hue = big.g.mul(0.6).add(mid.g.mul(0.4)).add(wide.mul(0.22));
  // Microbial mat: a thin dark sheet with ragged edges and holes, as in Morania. Round it and in its holes the mud has a thin green film.
  const lay = big.r.mul(0.7).add(mid.r.mul(0.4)).add(a.a.sub(0.5).mul(0.16)).add(wide.mul(0.09)), bare = float(1).sub(dug), film = smoothstep(0.26, 0.56, lay.add(b.a.sub(0.5).mul(0.3))).mul(bare);
  const sheet = smoothstep(0.46, 0.54, lay).mul(smoothstep(0.3, 0.6, mid.b.add(a.a.sub(0.45).mul(1.7)).add(b.a.sub(0.45).mul(0.9)))).mul(bare), lip = sheet.mul(sheet.oneMinus()).mul(4);
  const wet = vec3(0.105, 0.088, 0.066), dry = vec3(0.2, 0.172, 0.132), deep = vec3(0.06, 0.056, 0.05);
  const tone = a.a.mul(0.5).add(b.a.mul(0.3)).add(big.g.mul(0.35));
  let mudColor = mix(wet, dry, smoothstep(0.3, 0.85, tone)).mul(mid.a.mul(0.35).add(0.82)).mul(mix(vec3(0.84, 0.93, 0.96), vec3(1.14, 1.0, 0.82), smoothstep(0.2, 0.75, hue)));
  mudColor = mix(mix(mudColor, mudColor.mul(vec3(0.6, 0.74, 0.62)), film.mul(0.7)), deep, dug.mul(0.7));
  const old = mix(vec3(0.016, 0.032, 0.03), vec3(0.03, 0.025, 0.017), smoothstep(0.35, 0.8, hue)), young = mix(vec3(0.05, 0.075, 0.05), vec3(0.088, 0.076, 0.034), smoothstep(0.3, 0.75, hue)), mat = mix(old, young, smoothstep(0.35, 0.8, b.a));
  // The torn rim of the sheet curls up and shades the mud beside it.
  m.colorNode = vec4(mix(mudColor, mat, sheet.mul(0.92)).mul(lip.mul(0.38).oneMinus()).mul(hollow(a.b)).mul(hollow(b.b, 0.7)), 1);
  m.roughnessNode = mix(float(0.95), float(0.7), sheet).sub(a.a.mul(0.08));
  const bump = a.xy.sub(0.5).mul(1.15).add(b.xy.sub(0.5).yx.mul(0.9)).add(c.xy.sub(0.5).mul(0.6)).mul(mix(float(1.25), float(0.6), sheet));
  const n = normalWorldGeometry.add(vec3(bump.x, 0, bump.y)).normalize();
  m.normalNode = cameraViewMatrix.mul(vec4(n, 0)).xyz.normalize();
  m.metalness = 0;
  return m;
}
