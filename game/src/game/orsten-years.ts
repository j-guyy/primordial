import { smooth } from '../core/noise.ts';

/** The timetable of the ending in Sweden, in seconds, and how many million years ago it begins. */
export const SINK = 7.5, YEARS = 18, AGE = 498;
/** What happens to the body and the mud, each with the point in the count (0 to 1) where it is shown. */
export const EPOCHS: [number, string][] = [
  [0, 'There is no oxygen in the mud, so nothing comes to eat you.'],
  [0.16, 'Within days, a skin of phosphate begins to grow over your body, thinner than a hair, over every bristle.'],
  [0.38, 'The mud turns to shale. Here and there, lumps of dark limestone grow in it, and you are inside one.'],
  [0.6, 'Hot rock spreads over the layers and hardens. It will protect the hill of Kinnekulle while the land around it wears away.'],
  [0.8, '1975. Klaus Müller finds the first of these fossils in Sweden. The limestone is dissolved in acid, and tiny whole animals are left behind.'],
];
export const epoch = (part: number): string => EPOCHS.filter(([at]) => at <= part).pop()![1];
export const dateText = (part: number): string => (part >= 0.96 ? 'Today' : part >= 0.8 ? '1975' : part < 0.03 ? 'The first days' : `${Math.max(1, Math.round(AGE * (1 - smooth(0.2, 0.81, part))))} million years ago`);
