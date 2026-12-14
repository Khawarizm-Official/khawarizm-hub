import Link from 'next/link';
import { OpportunityList } from '@/features/opportunities';
import type { Opportunity } from '@/shared/types/domain';
import { Icon } from '@/shared/ui/Icon';

const CLOSING_COUNT = 3;
const CLOSING_WINDOW_DAYS = 7;

type ClosingOpportunity = Opportunity & { daysLeft: number };

/** Open opportunities whose confirmed deadline is at most a week away. */
export function ClosingSoon({ opportunities }: { opportunities: Opportunity[] }) {
  const closing = opportunities
    .map((opportunity, index) => ({ opportunity, index }))
    .filter(
      (entry): entry is { opportunity: ClosingOpportunity; index: number } =>
        entry.opportunity.status === 'open' &&
        entry.opportunity.daysLeft !== undefined &&
        entry.opportunity.daysLeft <= CLOSING_WINDOW_DAYS,
    )
    .sort(
      (a, b) =>
        a.opportunity.daysLeft - b.opportunity.daysLeft || a.index - b.index,
    )
    .slice(0, CLOSING_COUNT)
    .map((entry) => entry.opportunity);

  if (!closing.length) return null;

  return (
    <section className="container section--tight" aria-labelledby="closing-title">
      <div className="urgent">
        <div className="cluster between section-head">
          <div>
            <p className="t-eyebrow urgent__eyebrow">
              <Icon name="clock" size={18} stroke={2.4} />
              الحق قدّم
            </p>
            <h2 className="t-h3" id="closing-title">
              بتقفل <mark>خلال أسبوع</mark>
            </h2>
          </div>
          <Link className="btn btn--light sketch" href="/opportunities?status=open">
            كل الفرص المفتوحة ←
          </Link>
        </div>
        <OpportunityList opportunities={closing} />
      </div>
    </section>
  );
}
