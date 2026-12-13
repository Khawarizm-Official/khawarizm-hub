import { ImpactPanel } from './ImpactPanel.client';
import { PulseCounter } from './PulseCounter.client';

/** The home page's living part: today's visitors and this device's own impact. */
export function PulseStage() {
  return (
    <section className="container section--tight pulse-stage" aria-label="نبض خوارزم">
      <PulseCounter />
      <ImpactPanel />
    </section>
  );
}
