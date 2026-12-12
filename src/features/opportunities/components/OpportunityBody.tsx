import type { IconName } from '@/shared/icons';
import { arabicNumber, isPlaceholder } from '@/shared/lib/format';
import type { Opportunity } from '@/shared/types/domain';
import { Icon } from '@/shared/ui/Icon';

const SUMMARY_LEAD_MAX = 360;

function SectionHeading({
  eyebrow,
  title,
  icon,
}: {
  eyebrow: string;
  title: string;
  icon: IconName;
}) {
  return (
    <header className="detail__section-head">
      <span className="icon-tile icon-tile--sm sketch" aria-hidden="true">
        <Icon name={icon} size={22} />
      </span>
      <span>
        <span className="t-eyebrow detail__section-kicker">{eyebrow}</span>
        <h2>{title}</h2>
      </span>
    </header>
  );
}

function BulletSection({
  eyebrow,
  title,
  icon,
  items,
}: {
  eyebrow: string;
  title: string;
  icon: IconName;
  items: string[];
}) {
  if (!items || !items.length) return null;
  return (
    <section className="detail__section">
      <SectionHeading eyebrow={eyebrow} title={title} icon={icon} />
      <ul className="detail__list">
        {items.map((item, index) => (
          <li key={index}>
            <span className="detail__list-icon" aria-hidden="true">
              <Icon name="check" size={15} stroke={2.4} />
            </span>
            {isPlaceholder(item) ? <p className="placeholder">{item}</p> : <span>{item}</span>}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Keeps a long legacy summary scannable without hiding the remaining text. */
function splitSummary(summary: string): { lead: string; rest: string } {
  const text = summary.trim();
  if (text.length <= SUMMARY_LEAD_MAX) return { lead: text, rest: '' };
  const candidate = text.slice(0, SUMMARY_LEAD_MAX + 1);
  const boundary = Math.max(
    candidate.lastIndexOf(' '),
    candidate.lastIndexOf('.'),
    candidate.lastIndexOf('،'),
    candidate.lastIndexOf('\n'),
  );
  const cut = boundary > 160 ? boundary + 1 : SUMMARY_LEAD_MAX;
  return { lead: text.slice(0, cut).trim(), rest: text.slice(cut).trim() };
}

/** Main content: one concise overview followed by scannable, source-backed sections. */
export function OpportunityBody({ opportunity }: { opportunity: Opportunity }) {
  const summary = opportunity.summary?.trim();
  const summaryParts = summary ? splitSummary(summary) : { lead: '', rest: '' };

  return (
    <div className="detail__main">
      {summaryParts.lead ? (
        <section className="detail__section detail__summary-section">
          <SectionHeading eyebrow="نظرة سريعة" title="عن الفرصة" icon="cap" />
          <p className="detail__summary">{summaryParts.lead}</p>
          {summaryParts.rest ? (
            <details className="detail__summary-more">
              <summary>اقرأ بقية التفاصيل</summary>
              <p>{summaryParts.rest}</p>
            </details>
          ) : null}
        </section>
      ) : null}

      <BulletSection
        eyebrow="الشروط"
        title="من يمكنه التقديم؟"
        icon="users"
        items={opportunity.eligibility}
      />
      <BulletSection
        eyebrow="المميزات"
        title="ماذا تشمل الفرصة؟"
        icon="trophy"
        items={opportunity.benefits}
      />

      {opportunity.steps && opportunity.steps.length ? (
        <section className="detail__section">
          <SectionHeading eyebrow="طريقة التقديم" title="كيف تتقدم؟" icon="pencil" />
          <ol className="detail__steps">
            {opportunity.steps.map((step, index) => (
              <li key={index}>
                <span className="num sketch" aria-hidden="true">
                  {arabicNumber(index + 1)}
                </span>
                <span className={isPlaceholder(step) ? 'placeholder' : ''}>{step}</span>
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      {opportunity.notes ? (
        <section className="opp-note" role="note">
          <span className="opp-note__icon" aria-hidden="true">
            <Icon name="warn" size={20} />
          </span>
          <div>
            <h2>معلومة مهمة</h2>
            <p>{opportunity.notes}</p>
          </div>
        </section>
      ) : null}
    </div>
  );
}
