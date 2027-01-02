/** Keep water guidance consistent with the two ways to recover in LongRun. */
export function waterCue(r: { water: number; hidden: boolean; drinks: boolean }, target: boolean, busy: boolean) {
  if (busy) return '';
  if (r.drinks) return 'Drinking. Stay here to refill your water.';
  if (r.hidden && r.water < 0.98) return 'The damp litter is restoring your water.';
  if (r.water >= 0.3) return '';
  return target ? 'Follow the arrow to wet ground and drink.' : 'Find dark, wet ground or hide under damp litter.';
}
export function seekWater(r: { water: number; hidden: boolean; drinks: boolean }, busy: boolean) {
  return !busy && r.water < 0.3 && !r.hidden && !r.drinks;
}
