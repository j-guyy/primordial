import { clamp, smooth } from '../core/noise.ts';

/** The years between the last storm in Ohio and today. No graphics here. */
export const OHIO_AGE = 446e6;
export const OHIO_EPOCHS: [number, string][] = [
  [0, 'The storm passes. The mud it dropped lies thick over you, and nothing digs you out.'],
  [0.2, 'Storm after storm adds mud and broken shells. Your soft parts rot away.'],
  [0.42, 'Mud hardens into shale, and beds of shells into limestone.'],
  [0.64, 'The sea drains, comes back, and leaves for good. Rivers, and much later ice, cut down into the old sea floor.'],
  [0.82, 'The 1970s. A dam is built at Caesar Creek in Ohio, and beside it a wide channel is cut through the rock.'],
];
export const ohioEpoch = (part: number): string => OHIO_EPOCHS.filter(([at]) => at <= part).pop()![1];
/** The date shown at this point in the count: it races through the middle, stops at the dam, and ends today. */
export function ohioDate(part: number): string {
  if (part >= 0.96) return 'Today'; if (part >= 0.82) return 'The 1970s';
  return `${Math.max(1, Math.round((OHIO_AGE * (1 - smooth(0, 0.84, clamp(part)))) / 1e6))} million years ago`;
}
