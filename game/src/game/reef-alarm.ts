/** Keep the former 60 fps cadence, counting active seconds below half breath. */
export class ReefAlarm {
  private elapsed = 0;
  reset(): void { this.elapsed = 0; }
  tick(dt: number, submerged: boolean, breath: number): boolean {
    if (!submerged || breath >= 0.5 || breath <= 0) { this.reset(); return false; }
    const interval = 2 / 3;
    this.elapsed += dt;
    if (this.elapsed + 1e-9 < interval) return false;
    // A stalled frame should never queue up missed sounds.
    this.elapsed = (this.elapsed + 1e-9) % interval;
    return true;
  }
}
