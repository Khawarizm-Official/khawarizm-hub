import { fmtDate } from '@/shared/lib/dates';
import { taxonomy } from '@/shared/schema';
import type { Opportunity } from '@/shared/types/domain';
import { Icon } from '@/shared/ui/Icon';

/** The blue card at the top of the detail page: chips, title, organization and deadline. */
export function OpportunityHeader({ opportunity }: { opportunity: Opportunity }) {
  const type = taxonomy.types[opportunity.type] || taxonomy.types.grant;
  return (
    <header className="card sketch fill-blue pad-lg" style={{ padding: 36, marginBottom: 44 }}>
      <div className="cluster">
        <span className="chip bg-yellow">
          <Icon name={type.icon} size={16} stroke={2.2} />
          {type.label}
        </span>
        <span className="chip bg-green">{taxonomy.funding[opportunity.funding] || ''}</span>
        <span className="chip">{taxonomy.statuses[opportunity.status] || ''}</span>
      </div>
      <h1 className="t-h3" style={{ margin: '14px 0 10px' }}>
        {opportunity.title}
      </h1>
      <p className="t-body-lg">
        <span>{opportunity.org || '—'}</span> · آخر موعد{' '}
        <span>{opportunity.deadline ? fmtDate(opportunity.deadline) : 'مفتوحة'}</span>
      </p>
    </header>
  );
}
