/** Plain bodies for the trial: a fish out of a few lumps that bends as it swims, the food, and the ground. */
import * as THREE from 'three';

export const eye = { value: new THREE.Vector3() }, me = { value: new THREE.Vector3() }, haze = { value: new THREE.Vector2(80, 190) }, clear = { value: 6 };
/** Plain matt colour in cloudy water: things fade with their distance from the fish, not from the lens. `veil` makes coral in the way see-through. */
export function matt(color: THREE.ColorRepresentation, veil = false, more: THREE.MeshLambertMaterialParameters = {}): THREE.MeshLambertMaterial {
  const m = new THREE.MeshLambertMaterial({ color, flatShading: true, ...more });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uEye: eye, uMe: me, uHaze: haze, uClear: clear });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt;').replace('#include <project_vertex>', `#include <project_vertex>
      vec4 at4 = vec4(transformed, 1.); \n#ifdef USE_INSTANCING\n at4 = instanceMatrix * at4; \n#endif\n vAt = (modelMatrix * at4).xyz;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt; uniform vec3 uEye; uniform vec3 uMe; uniform vec2 uHaze; uniform float uClear;')
      .replace('#include <clipping_planes_fragment>', veil ? `vec3 ray = uMe - uEye; float len = length(ray); ray /= len; float along = dot(vAt - uEye, ray); float off = length(vAt - uEye - ray * along);
        if (along < len - uClear * .5 && off < uClear) { ivec2 p = ivec2(gl_FragCoord.xy); if ((p.x + p.y) % 2 == 0 || off < uClear * .75 && p.x % 2 == 0) discard; }` : '')
      .replace('#include <opaque_fragment>', `#include <opaque_fragment>
        float fogged = smoothstep(uHaze.x, uHaze.y, distance(vAt.xz, uMe.xz)); gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(.105, .235, .16), fogged);`);
  };
  m.customProgramCacheKey = () => (veil ? 'veil' : 'plain'); return m;
}
const ball = new THREE.IcosahedronGeometry(1, 2);
function lump(m: THREE.Material, sx: number, sy: number, sz: number, x = 0, y = 0, z = 0): THREE.Mesh { const o = new THREE.Mesh(ball, m); o.scale.set(sx, sy, sz); o.position.set(x, y, z); o.castShadow = true; return o; }
function fin(m: THREE.Material, pts: [number, number][]): THREE.Mesh { const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))), o = new THREE.Mesh(new THREE.ShapeGeometry(s), m); o.castShadow = true; return o; }

/** One unit long, nose towards +z, centred on the front third. */
export class Fish {
  group = new THREE.Group(); private joints: THREE.Group[] = []; private jaw = new THREE.Group(); private snout = new THREE.Group(); private phase = 0; private bend = 0;
  constructor(giant: boolean) {
    const back = matt(giant ? 0x3c4a44 : 0xd98a3d), side = matt(giant ? 0x55665c : 0xf0b45e), plate = matt(giant ? 0x6d7a6a : 0xffd98a), dark = matt(giant ? 0x9c2f1c : 0x7a3f1c), thin = matt(giant ? 0x2f3b36 : 0xb8662c, false, { side: THREE.DoubleSide }), white = matt(0xf4efd8), black = matt(0x0c0f0c);
    const g = this.group;
    if (giant) {
      this.snout.add(lump(side, 0.052, 0.04, 0.17, 0, 0.012, 0.1), lump(plate, 0.02, 0.03, 0.025, 0, -0.012, 0.255)); this.jaw.add(lump(back, 0.045, 0.02, 0.15, 0, -0.012, 0.1), lump(dark, 0.034, 0.012, 0.13, 0, 0.004, 0.1));
      for (let i = 0; i < 6; i++) for (const s of [-1, 1]) this.jaw.add(lump(white, 0.006, 0.018, 0.006, s * 0.032, 0.016, 0.06 + i * 0.03));
      for (const s of [-1, 1]) this.snout.add(lump(white, 0.0085, 0.0085, 0.0085, s * 0.041, 0.034, 0.09), lump(black, 0.0055, 0.006, 0.0055, s * 0.046, 0.037, 0.094));
      this.snout.add(lump(back, 0.075, 0.07, 0.11, 0, 0.005, -0.03));
    } else {
      this.snout.add(lump(plate, 0.13, 0.1, 0.17, 0, 0.02, 0.1), lump(side, 0.15, 0.115, 0.15, 0, 0.01, -0.04)); this.jaw.add(lump(side, 0.1, 0.04, 0.13, 0, -0.03, 0.11), lump(dark, 0.08, 0.02, 0.1, 0, -0.005, 0.12));
      for (const s of [-1, 1]) this.snout.add(lump(white, 0.034, 0.034, 0.034, s * 0.105, 0.075, 0.13), lump(black, 0.02, 0.024, 0.02, s * 0.125, 0.085, 0.142));
    }
    this.jaw.position.set(0, -0.02, 0); g.add(this.snout, this.jaw);
    let at: THREE.Object3D = g; const n = 5, w = giant ? 0.085 : 0.13, h = giant ? 0.09 : 0.11;
    for (let i = 0; i < n; i++) {
      const j = new THREE.Group(), t = i / (n - 1), k = 1 - t * 0.82; j.position.z = i ? -0.125 : -0.08; j.add(lump(i % 2 ? side : back, w * k, h * k, 0.1, 0, 0, -0.05));
      if (i === 0) for (const s of [-1, 1]) { const f = fin(thin, [[0, 0], [0.16, -0.12], [0.07, -0.13], [0, -0.09]]); f.rotation.x = Math.PI / 2; f.scale.x = s; f.position.set(s * w * 0.7, -h * 0.4, 0); j.add(f); }
      if (i === (giant ? 2 : 1)) { const f = fin(thin, [[0, 0], [0.12, 0.1], [0.14, 0]]); f.rotation.y = Math.PI / 2; f.position.set(0, h * k * 0.8, 0.02); j.add(f); }
      if (i === n - 1) { const f = fin(thin, [[0, 0], [0.17, 0.15], [0.12, 0], [0.13, -0.08]]); f.rotation.y = Math.PI / 2; f.position.z = -0.08; j.add(f); }
      at.add(j); at = j; this.joints.push(j);
    }
  }
  pose(dt: number, speed: number, turn: number, jaw: number, reach = 0): void {
    this.phase += dt * (3 + speed * 15); this.bend += (Math.max(-1, Math.min(1, turn)) - this.bend) * (1 - Math.exp(-9 * dt)); const a = 0.05 + 0.13 * Math.min(1.3, speed);
    this.joints.forEach((j, i) => { j.rotation.y = Math.sin(this.phase - i * 0.95) * a * (0.35 + i * 0.28) + this.bend * 0.24; }); this.group.children[0].rotation.y = -Math.sin(this.phase) * a * 0.2;
    this.jaw.rotation.x = jaw * 0.62; this.snout.rotation.x = -jaw * 0.3; this.snout.position.z = this.jaw.position.z = reach * 0.13;
  }
}
/** Many of one thing, moved every frame. */
export class Many {
  mesh: THREE.InstancedMesh; private n = 0; private o = new THREE.Object3D();
  constructor(shape: THREE.BufferGeometry, m: THREE.Material, count: number, shadow = true) { this.mesh = new THREE.InstancedMesh(shape, m, count); this.mesh.castShadow = shadow; this.mesh.frustumCulled = false; }
  start(): void { this.n = 0; }
  put(x: number, y: number, z: number, h: number, sx: number, sy = sx, sz = sx, tilt = 0, color?: THREE.Color): void {
    if (this.n >= this.mesh.instanceMatrix.count) return; const o = this.o; o.position.set(x, y, z); o.rotation.set(tilt, h, 0, 'YXZ'); o.scale.set(sx, sy, sz); o.updateMatrix(); this.mesh.setMatrixAt(this.n, o.matrix); if (color) this.mesh.setColorAt(this.n, color); this.n++;
  }
  end(): void { this.mesh.count = this.n; this.mesh.instanceMatrix.needsUpdate = true; if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true; }
}
