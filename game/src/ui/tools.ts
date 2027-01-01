import * as THREE from 'three/webgpu';

/** A geologist's hammer, with its handle along -y from the middle of its head. */
export function hammer(): THREE.Group { const steel = new THREE.MeshStandardNodeMaterial({ color: 0x8f969c, metalness: 0.85, roughness: 0.35 }), wood = new THREE.MeshStandardNodeMaterial({ color: 0x7a4a26, roughness: 0.6 }), head = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.75, 1.5), steel), pick = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.5, 4), steel), grip = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.25, 6.4, 14), wood); pick.rotation.x = -Math.PI / 2; pick.rotation.y = Math.PI / 4; pick.position.z = -1.4; head.position.z = 0.1; grip.position.y = -3.2; const h = new THREE.Group(); h.add(head, pick, grip); h.rotation.set(Math.PI / 2, 0, 0); return h; }
