import Link from 'next/link';
import Icon from './Icon';
import schema from '@/lib/schema';
import { fmtDate, isPlaceholder } from '@/lib/format';

const T = schema.taxonomy;

/* Bracketed placeholder values get the dashed style automatically (same rule as the old site). */
export function Line({ text, className = 'muted' }) {
  if (text == null || text === '') return null;
  return isPlaceholder(text) ? (
    <p className="placeholder">{String(text)}</p>
  ) : (
    <p className={className}>{String(text)}</p>
  );
}

export default function OpportunityCard({ o }) {
  const t = T.types[o.type] || T.types.grant;
  const f = T.funding[o.funding];
  return (
    <article className="card opp-card sketch lift">
      <div className="opp-card__top">
        <span className={`chip bg-${t.bg}`}>
          <Icon name={t.icon} size={16} stroke={2.2} />
          {t.label}
        </span>
        {f ? <span className={`chip${o.funding === 'free' ? ' bg-green' : ''}`}>{f}</span> : null}
      </div>
      <h3 className="t-h4 card__title">
        <Link className="opp-card__link" href={`/opportunities/${encodeURIComponent(o.id)}`}>
          {o.title}
        </Link>
      </h3>
      {o.org ? <Line text={o.org} /> : null}
      <div style={{ height: 8 }} />
      {o.deadline ? (
        <Line text={'آخر موعد: ' + fmtDate(o.deadline)} />
      ) : (
        <p className="muted">مفتوحة بدون موعد محدد</p>
      )}
      <div className="cluster opp-card__tags">
        <span className="chip chip--sm">{T.countries[o.country] || ''}</span>
        <span className="chip chip--sm">{T.statuses[o.status] || ''}</span>
      </div>
      <span className="more">التفاصيل ←</span>
    </article>
  );
}
