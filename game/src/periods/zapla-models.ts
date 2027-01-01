import * as THREE from 'three/webgpu';
import type { Model } from '../ui/studio.ts';
import { amber, Flaps, GREEN, packet, threads } from '../world/zapla-flora.ts';

/** What lives at Zapla, for the database. */
export function zaplaModels(size: number): Record<string, () => Model> {
  const plate = (color: number, rough: number): THREE.Mesh => { const m = new THREE.Mesh(new THREE.CylinderGeometry(3.3, 3, 0.5, 48), new THREE.MeshStandardNodeMaterial({ color, roughness: rough })); m.position.y = -0.27; m.receiveShadow = true; return m; };
  return {
    sprout: () => { const group = new THREE.Group(), f = new Flaps(60, false, size); let n = 0; for (let arm = 0; arm < 5; arm++) { let a = arm * 1.257, x = 0, z = 0; for (let i = 0; i < 9; i++) { a += Math.sin(i * 1.3 + arm) * 0.22; x += Math.sin(a) * 0.3; z += Math.cos(a) * 0.3; const s = i % 2 ? 1 : -1; f.put(n++, x + Math.cos(a) * s * 0.2, 0.06 + 0.02 * (i % 3), z - Math.sin(a) * s * 0.2, 0.46 - i * 0.015, [Math.sin(a) * -0.05, Math.cos(a) * -0.05], a + s * 0.7, -99 + i * 12.4, 1e9, 0, (i * 0.37 + arm * 0.2) % 1, 0); } } f.send(n); const s = new THREE.Mesh(packet(20), amber(size)); s.scale.setScalar(0.7); s.position.set(2.3, 0.35, 1.5); group.add(plate(0x6a3a2e, 0.9), f.mesh, s); return { group, size: 3.4, mid: 0.2, live: (dt) => { GREEN.clock.value += dt; s.rotation.y += dt * 0.4; } }; },
    'zapla-fungus': () => { const group = new THREE.Group(), m = new THREE.Mesh(threads([{ x: 0, z: 0, r: 1.1 }], () => 0, false), new THREE.MeshStandardNodeMaterial({ color: 0xe2dccb, roughness: 0.55 })); group.add(plate(0x4a2a24, 0.7), m); return { group, size: 3.2, mid: 0.1 }; },
    'zapla-mat': () => { const group = new THREE.Group(); group.add(plate(0x1e1611, 0.22)); return { group, size: 3.4, mid: 0 }; },
  };
}
