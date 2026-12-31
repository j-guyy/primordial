import type * as THREE from 'three/webgpu';

/** Shows everything in the scene that is hidden, out of view or empty for now, lights aside, so that its shaders can be built ahead of time. What comes back hides it again. */
export function reveal(scene: THREE.Object3D): () => void {
  const undo: (() => void)[] = [];
  scene.traverse((o) => {
    if (!o.visible && !(o as THREE.Light).isLight) { undo.push(() => { o.visible = false; }); o.visible = true; } if (o.frustumCulled) { undo.push(() => { o.frustumCulled = true; }); o.frustumCulled = false; }
    if (!o.layers.mask) { undo.push(() => { o.layers.mask = 0; }); o.layers.mask = 1; }
    // One of each crowd is enough. How far a crowd reaches is worked out again once all of it is back.
    const many = o as THREE.InstancedMesh, g = many.geometry as THREE.InstancedBufferGeometry | undefined;
    if (many.isInstancedMesh) { const { count, boundingSphere } = many; undo.push(() => { many.count = count; many.boundingSphere = boundingSphere; }); many.count = 1; }
    else if (g?.isInstancedBufferGeometry) { const count = g.instanceCount; undo.push(() => { g.instanceCount = count; }); g.instanceCount = 1; }
  });
  return () => { for (const u of undo.reverse()) u(); };
}
