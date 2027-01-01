import * as THREE from 'three/webgpu';

/** A geologist's hammer, with its handle along -y from the middle of its head. */
export function hammer(): THREE.Group { const steel = new THREE.MeshStandardNodeMaterial({ color: 0x8f969c, metalness: 0.7, roughness: 0.5 }), wood = new THREE.MeshStandardNodeMaterial({ color: 0x7a4a26, roughness: 0.6 }), head = new THREE.Mesh(flat(new THREE.LatheGeometry([[0, -0.75], [0.4, -0.75], [0.53, -0.52], [0.53, 0.64], [0.45, 0.75], [0, 0.75]].map(([x, y]) => new THREE.Vector2(x, y)), 4).rotateY(Math.PI / 4).rotateX(Math.PI / 2)), steel), pick = new THREE.Mesh(flat(new THREE.ConeGeometry(0.5, 1.9, 4, 1, true)), steel), grip = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.25, 6.4, 14), wood); pick.rotation.x = -Math.PI / 2; pick.rotation.y = Math.PI / 4; pick.position.z = -1.35; head.position.z = 0.1; grip.position.y = -3.2; const h = new THREE.Group(); h.add(head, pick, grip); h.rotation.set(Math.PI / 2, 0, 0); return h; }
/** Every side flat, with its own way to face: rounded over, a corner would shine like a wire. */
function flat(g: THREE.BufferGeometry): THREE.BufferGeometry { const f = g.toNonIndexed(); f.computeVertexNormals(); return f; }
