import * as THREE from 'three/webgpu';
import { noise2, smooth } from '../core/noise.ts';
import type { Model } from '../ui/studio.ts';
import { amber, Flaps, GREEN, packet, threads } from '../world/zapla-flora.ts';

/** What lives at Zapla, for the database. */
export function zaplaModels(size: number): Record<string, () => Model> {
  const plate = (color: number, rough: number): THREE.Mesh => { const m = new THREE.Mesh(new THREE.CylinderGeometry(3.3, 3, 0.5, 48), new THREE.MeshStandardNodeMaterial({ color, roughness: rough })); m.position.y = -0.27; m.receiveShadow = true; return m; };
  return {
    sprout: () => { const group = new THREE.Group(), f = new Flaps(60, false, size); let n = 0; for (let arm = 0; arm < 5; arm++) { let a = arm * 1.257, x = 0, z = 0; for (let i = 0; i < 9; i++) { a += Math.sin(i * 1.3 + arm) * 0.22; x += Math.sin(a) * 0.3; z += Math.cos(a) * 0.3; const s = i % 2 ? 1 : -1; f.put(n++, x + Math.cos(a) * s * 0.2, 0.06 + 0.02 * (i % 3), z - Math.sin(a) * s * 0.2, 0.46 - i * 0.015, [Math.sin(a) * -0.05, Math.cos(a) * -0.05], a + s * 0.7, -99 + i * 12.4, 1e9, 0, (i * 0.37 + arm * 0.2) % 1, 0); } } f.send(n); const s = new THREE.Mesh(packet(20), amber(size)); s.scale.setScalar(0.7); s.position.set(2.3, 0.35, 1.5); group.add(plate(0x6a3a2e, 0.9), f.mesh, s); return { group, size: 3.4, mid: 0.2, live: (dt) => { GREEN.clock.value += dt; s.rotation.y += dt * 0.4; } }; },
    'zapla-fungus': () => { const group = new THREE.Group(), m = new THREE.Mesh(threads([{ x: 0, z: 0, r: 0.85 }], () => 0, false), new THREE.MeshStandardNodeMaterial({ color: 0xe2dccb, roughness: 0.55 })); group.add(plate(0x4a2a24, 0.7), m); return { group, size: 3.2, mid: 0.1 }; },
    'zapla-mat': () => {
      // A wrinkled, slippery film over red mud, torn open here and there.
      const group = new THREE.Group(), flat = new THREE.RingGeometry(0.01, 3.1, 96, 60); flat.rotateX(-Math.PI / 2); const p = flat.attributes.position, c = new Float32Array(p.count * 3);
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), far = Math.hypot(x, z) / 3.1, w = noise2(x * 1.1, z * 1.1, 5), fold = Math.abs(Math.sin(x * 2.1 + 3 * w + 2 * noise2(x * 2, z * 2, 9))), edge = smooth(0.95, 0.8, far + 0.35 * (w - 0.5)), tear = smooth(0.3, 0.36, noise2(x * 0.9 + 7, z * 0.9, 3)), on = edge * tear; p.setY(i, 0.02 + on * (0.06 + 0.17 * (1 - fold) ** 3 + 0.05 * noise2(x * 4, z * 4, 2))); const k = 0.6 + 0.6 * noise2(x * 3, z * 3, 8); c.set([(on * 0.05 + (1 - on) * 0.2) * k, (on * 0.036 + (1 - on) * 0.08) * k, (on * 0.02 + (1 - on) * 0.055) * k], i * 3); }
      flat.setAttribute('color', new THREE.BufferAttribute(c, 3)); flat.computeVertexNormals(); const film = new THREE.Mesh(flat, new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.78 })); film.castShadow = film.receiveShadow = true; group.add(plate(0x5a2c22, 0.85), film); return { group, size: 3.4, mid: 0 };
    },
  };
}
