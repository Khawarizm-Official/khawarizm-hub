import Link from 'next/link';
import { fmtDate } from '@/shared/lib/dates';
import { taxonomy } from '@/shared/schema';
import type { Opportunity } from '@/shared/types/domain';
import { Icon } from '@/shared/ui/Icon';
import { PlaceholderLine } from '@/shared/ui/PlaceholderLine';

/** One opportunity in a list or grid. */
export function OpportunityCard({ opportunity }: { opportunity: Opportunity }) {
  const type = taxonomy.types[opportunity.type] || taxonomy.types.grant;
  const funding = taxonomy.funding[opportunity.funding];
  return (
    <article className="card opp-card sketch lift">
      <div className="opp-card__top">
        <span className={`chip bg-${type.bg}`}>
          <Icon name={type.icon} size={16} stroke={2.2} />
          {type.label}
        </span>
        {funding ? (
          <span className={`chip${opportunity.funding === 'free' ? ' bg-green' : ''}`}>
            {funding}
          </span>
        ) : null}
      </div>
      <h3 className="t-h4 card__title">
        <Link
          className="opp-card__link"
          href={`/opportunities/${encodeURIComponent(opportunity.id)}`}
        >
          {opportunity.title}
        </Link>
      </h3>
      {opportunity.org ? <PlaceholderLine text={opportunity.org} /> : null}
      <div style={{ height: 8 }} />
      {opportunity.deadline ? (
        <PlaceholderLine text={'آخر موعد: ' + fmtDate(opportunity.deadline)} />
      ) : (
        <p className="muted">مفتوحة بدون موعد محدد</p>
      )}
      <div className="cluster opp-card__tags">
        <span className="chip chip--sm">{taxonomy.countries[opportunity.country] || ''}</span>
        <span className="chip chip--sm">{taxonomy.statuses[opportunity.status] || ''}</span>
      </div>
      <span className="more">التفاصيل ←</span>
    </article>
  );
}
