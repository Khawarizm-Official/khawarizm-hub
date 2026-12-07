import { arabicNumber, isPlaceholder } from '@/shared/lib/format';
import type { Opportunity } from '@/shared/types/domain';

function BulletSection({ title, items }: { title: string; items: string[] }) {
  if (!items || !items.length) return null;
  return (
    <section>
      <h2>{title}</h2>
      <ul>
        {items.map((item, index) => (
          <li style={{ marginBottom: 8 }} key={index}>
            {isPlaceholder(item) ? <p className="placeholder">{item}</p> : item}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Main column of the detail page: summary, conditions, benefits and numbered steps. */
export function OpportunityBody({ opportunity }: { opportunity: Opportunity }) {
  return (
    <div className="detail__main" style={{ flex: 2 }}>
      {opportunity.notes ? (
        <section className="opp-note card sketch fill-yellow" role="note">
          <p className="t-body">{opportunity.notes}</p>
        </section>
      ) : null}
      {opportunity.summary ? (
        <section>
          <h2>نبذة</h2>
          <p className="t-body-lg">{opportunity.summary}</p>
        </section>
      ) : null}
      <BulletSection title="الشروط" items={opportunity.eligibility} />
      <BulletSection title="المميزات" items={opportunity.benefits} />
      {opportunity.steps && opportunity.steps.length ? (
        <section>
          <h2>طريقة التقديم</h2>
          <ol>
            {opportunity.steps.map((step, index) => (
              <li className="cluster" style={{ marginBottom: 14 }} key={index}>
                <span className="num sketch">{arabicNumber(index + 1)}</span>
                <span style={{ flex: 1 }}>{step}</span>
              </li>
            ))}
          </ol>
        </section>
      ) : null}
    </div>
  );
}
