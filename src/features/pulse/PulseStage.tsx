import type { Opportunity } from '@/shared/types/domain';
import { BadgeShelf } from './BadgeShelf.client';
import { PulseCounter } from './PulseCounter.client';

/** The home page's living part: today's visitors beside this device's own badges. */
export function PulseStage({ opportunities }: { opportunities: Opportunity[] }) {
  return (
    <section className="container section--tight pulse-stage" aria-label="نبض خوارزم">
      <PulseCounter />
      <BadgeShelf opportunities={opportunities} />
    </section>
  );
}
