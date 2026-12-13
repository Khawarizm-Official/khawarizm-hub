import Link from 'next/link';
import { OpportunityList } from '@/features/opportunities';
import { cssVars } from '@/shared/lib/css-vars';
import type { Opportunity } from '@/shared/types/domain';

const LATEST_COUNT = 3;

export function LatestOpportunities({ opportunities }: { opportunities: Opportunity[] }) {
  const active = opportunities.filter((opportunity) => opportunity.status !== 'ended');
  // Anything already shown under "closing soon" is not repeated while others exist.
  const fresh = active.filter(
    (opportunity) =>
      !(opportunity.status === 'open' && opportunity.daysLeft !== undefined && opportunity.daysLeft <= 7),
  );
  const visible = fresh.length >= LATEST_COUNT ? fresh : active.length ? active : opportunities;

  return (
    <section className="container section--tight">
      <div className="cluster between section-head" style={{ alignItems: 'flex-end' }}>
        <div className="stack" style={cssVars({ '--stack': '0' })}>
          <p className="t-eyebrow">الفرص</p>
          <h2 className="t-h3">
            أحدث <span className="mark">الفرص</span>
          </h2>
          <p className="t-body-lg muted" style={{ maxWidth: 640 }}>
            منح ومسابقات وفرص، معظمها مجاني.
          </p>
        </div>
        <Link className="btn sketch" href="/opportunities">
          كل الفرص ←
        </Link>
      </div>
      <OpportunityList opportunities={visible} limit={LATEST_COUNT} />
    </section>
  );
}
