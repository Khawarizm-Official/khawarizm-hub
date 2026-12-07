import { fmtDate } from '@/shared/lib/dates';
import { safeUrl } from '@/shared/lib/format';
import { taxonomy } from '@/shared/schema';
import type { Opportunity } from '@/shared/types/domain';

/** Side card with the quick facts and the official apply link. */
export function OpportunityAside({ opportunity }: { opportunity: Opportunity }) {
  const facts: [string, string][] = [
    ['الجهة', opportunity.org || '—'],
    ['الدولة', taxonomy.countries[opportunity.country] || ''],
    ['الحالة', taxonomy.statuses[opportunity.status] || ''],
    ['آخر موعد', opportunity.deadline ? fmtDate(opportunity.deadline) : 'مفتوحة'],
  ];
  return (
    <aside className="card sketch pad detail__aside" style={{ padding: 26 }}>
      <h2 className="t-h4" style={{ marginTop: 0 }}>
        ملخص سريع
      </h2>
      <dl style={{ margin: 0 }}>
        {facts.map(([label, value]) => (
          <div className="facts" key={label}>
            <dt>{label}</dt>
            <dd className="placeholder">{value}</dd>
          </div>
        ))}
      </dl>
      {opportunity.applyUrl && opportunity.applyUrl !== '#' ? (
        <a
          className="btn btn--block sketch mt-2"
          href={safeUrl(opportunity.applyUrl)}
          rel="noopener"
        >
          قدّم من الرابط الرسمي ↗
        </a>
      ) : null}
      <p className="hand-note center mt-1">التقديم بيتم عند الجهة نفسها</p>
    </aside>
  );
}
