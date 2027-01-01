import type { Rift } from '../data/rift-skeleton.ts';
import type { Hide } from './flesh.ts';
import { KnownFlesh } from './known-flesh.ts';
import { mainBone } from './pieces.ts';
import { Beast } from './redbed-beasts.ts';
import { RIFT_COAT, RiftHide, Wings } from './rift-beasts.ts';

/** What no fossil of them shows: of the glider the end of its tail, of the other two a good skull. */
const MADE: Record<Rift, (bone: string, z: number) => boolean> = { coelurosauravus: (_b, z) => z < -0.3, hovasaurus: (b) => b === 'head' || b === 'jaw', thadeosaurus: (b) => b === 'head' || b === 'jaw' };
const made = (id: Rift, h: Hide): Float32Array => { const { data, wide } = h.raw; return new Float32Array(h.points).map((_, i) => (MADE[id](h.bones[mainBone(h, i)].name, data[i * wide + 2]) ? 1 : 0)); };

/** An animal of the rift lake on the last screen, and as it lies in the mud. */
export class KnownRift extends KnownFlesh {
  private wings: Wings | null = null; private clock = 0; /** Dead, and lying on its belly with its legs spread. */ dead = false;
  constructor(id: Rift, high: boolean) {
    const hide = new RiftHide(id, high ? 1.5 : 0.9); super(id, high, { art: new Beast(hide), coat: RIFT_COAT[id], made: made(id, hide), step: 0.0085, dot: 0.0016 }); if (id === 'coelurosauravus') { this.wings = new Wings(!high, this.bare); this.group.add(this.wings.mesh); }
  }
  override set(at: { x: number; y: number; z: number }, size: number, yaw: number, bare: number): void {
    this.gait = this.dead ? { speed: 0, land: 0, soar: 1 } : this.wings ? { speed: 0.1, land: 0, soar: 1 } : { speed: 0.22, land: 1 }; super.set(at, size, yaw, bare); this.clock += 1 / 60; this.wings?.pose(this.art as Beast, this.dead ? 0.35 : 1, 0, this.dead ? 0 : 0.5, this.clock);
  }
}
