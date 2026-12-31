import * as THREE from 'three/webgpu';
import { PAINT, type Surface } from './paint.ts';

const made = new Map<string, THREE.DataTexture>(); let waiting: Promise<void>[] = [];

/** Paints in a worker, so that several can go at once while the sea is being built. Where workers are not allowed, it paints here. */
function painted(kind: Surface, size: number): Promise<Uint8Array<ArrayBuffer>> {
  return new Promise<Uint8Array<ArrayBuffer>>((done, fail) => {
    const w = new Worker(new URL('./paint-worker.ts', import.meta.url), { type: 'module' }), late = setTimeout(() => { w.terminate(); fail(); }, 15000);
    w.postMessage({ kind, size }); w.onmessage = (e) => { clearTimeout(late); w.terminate(); done(e.data); }; w.onerror = () => { clearTimeout(late); w.terminate(); fail(); };
  }).catch(() => PAINT[kind](size));
}

/** One texture of each kind and size, shared by everything that asks for it. Its pixels arrive a little later: see `texturesReady`. */
function surface(kind: Surface, size: number): THREE.DataTexture {
  const key = kind + size, old = made.get(key); if (old) return old;
  const t = new THREE.DataTexture(new Uint8Array(size * size * 4), size, size, THREE.RGBAFormat); made.set(key, t);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = size <= 512 ? 2 : 8;
  waiting.push(painted(kind, size).then((data) => { t.image.data = data; t.needsUpdate = true; })); return t;
}
/** Wait for this before the first picture that uses a new texture. */
export async function texturesReady(): Promise<void> { while (waiting.length) { const now = waiting; await Promise.all(now); waiting = waiting.filter((x) => !now.includes(x)); } }

export const mudTexture = (size: number) => surface('mud', size), cuticleTexture = (size: number) => surface('cuticle', size), spongeTexture = (size: number) => surface('sponge', size), maskTexture = (size: number) => surface('mask', size), shaleTexture = (size: number) => surface('shale', size), hashTexture = (size: number) => surface('hash', size), rippleTexture = (size: number) => surface('ripple', size);
