import { BURIALS, dateText, epoch, FINE, PLACE, PLACE_SOURCE, REST, TOLD, YEARS } from '../data/zapla-burial.ts';
import { SporeSlide } from '../ui/spore-slide.ts';
import { SporeYears } from '../ui/spore-years.ts';
import { GOAL } from './sowing.ts';
import type { Story } from './stump-ending.ts';
import { SHALE } from './garnett-rock.ts';

/** The end of the life at Zapla: no slab of rock, but dust under a microscope. */
export const ZAPLA_STORY: Story = {
  burials: BURIALS, dateText, epoch, place: PLACE, source: PLACE_SOURCE, rest: REST, years: YEARS, told: TOLD, rock: SHALE, back: 'Back to the mudflat', fine: FINE,
  film: (renderer, quality, environment) => new SporeYears(renderer, quality, environment), slab: (renderer, quality, texture, environment, canvas, active) => new SporeSlide(renderer, quality, texture, environment, canvas, active),
  lived: (l) => `You began as four cells on the wind, ${l.deaths ? `died ${l.deaths} ${l.deaths === 1 ? 'time' : 'times'} on the way` : 'never died on the way'}, and your spores took root in at least ${GOAL} new places.`,
};
