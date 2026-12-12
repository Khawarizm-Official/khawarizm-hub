import { safeUrl } from '@/shared/lib/format';
import type { Opportunity } from '@/shared/types/domain';
import { Icon } from '@/shared/ui/Icon';

/** Sticky action card: application and source links only, without repeating page facts. */
export function OpportunityAside({ opportunity }: { opportunity: Opportunity }) {
  const applyUrl =
    opportunity.applyUrl && opportunity.applyUrl !== '#' ? safeUrl(opportunity.applyUrl) : '';
  const sourceVideoUrl =
    opportunity.sourceVideoUrl && opportunity.sourceVideoUrl !== '#'
      ? safeUrl(opportunity.sourceVideoUrl)
      : '';

  return (
    <aside className="detail__aside" aria-label="روابط التقديم">
      <div className="card sketch detail__apply-card">
        <p className="t-eyebrow">التقديم</p>
        <h2 className="t-h4">سجّل من الموقع الرسمي</h2>
        <p className="t-small muted">الطلب النهائي بيتسجل على موقع الجهة الرسمي.</p>
        {applyUrl ? (
          <a
            className="btn btn--block sketch mt-2"
            href={applyUrl}
            target="_blank"
            rel="noopener noreferrer"
          >
            قدّم الآن <span aria-hidden="true">↗</span>
          </a>
        ) : (
          <p className="detail__apply-missing">رابط التقديم الرسمي غير متاح حاليًا.</p>
        )}
        <small className="hand-note center">التقديم بيتم عند الجهة نفسها</small>
      </div>

      {sourceVideoUrl ? (
        <a
          className="detail__source-link"
          href={sourceVideoUrl}
          target="_blank"
          rel="noopener noreferrer"
        >
          <span className="icon-tile icon-tile--sm sketch">
            <Icon name="yt" size={21} />
          </span>
          <span>
            <strong>شاهد الفيديو</strong>
            <small>مصدر أو شرح إضافي للفرصة</small>
          </span>
          <span aria-hidden="true">↗</span>
        </a>
      ) : null}
    </aside>
  );
}
