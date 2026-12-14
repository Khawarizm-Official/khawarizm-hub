import Link from 'next/link';
import { ShareBox } from '@/features/share';
import { opportunityCategoryPath } from '@/shared/config/categories';
import { siteConfig } from '@/shared/config/site';
import { arabicNumber, safeUrl } from '@/shared/lib/format';
import type { Opportunity } from '@/shared/types/domain';
import { Icon } from '@/shared/ui/Icon';
import { deadlineCalendarUrl } from '../lib/calendar';

/** Sticky action card: application and source links only, without repeating page facts. */
export function OpportunityAside({ opportunity }: { opportunity: Opportunity }) {
  const applyUrl =
    opportunity.applyUrl && opportunity.applyUrl !== '#' ? safeUrl(opportunity.applyUrl) : '';
  const sourceVideoUrl =
    opportunity.sourceVideoUrl && opportunity.sourceVideoUrl !== '#'
      ? safeUrl(opportunity.sourceVideoUrl)
      : '';
  const ended = opportunity.status === 'ended';
  const soon = opportunity.status === 'soon';
  const days = opportunity.daysLeft;
  const calendarUrl =
    !ended && days !== undefined && days >= 0
      ? deadlineCalendarUrl(
          opportunity.deadline,
          opportunity.title,
          siteConfig.url + '/opportunities/' + encodeURIComponent(opportunity.id),
        )
      : '';

  return (
    <aside className="detail__aside" aria-label="روابط التقديم">
      <div className="card sketch detail__apply-card">
        <p className="t-eyebrow">التقديم</p>
        {ended ? (
          <>
            <h2 className="t-h4">التقديم خلص</h2>
            <p className="t-small muted">الفرصة دي اتقفلت. شوف فرص مفتوحة زيها.</p>
            <Link
              className="btn btn--block sketch mt-2"
              href={`${opportunityCategoryPath(opportunity.type)}?status=open`}
            >
              شوف فرص مفتوحة
            </Link>
            {applyUrl ? (
              <a
                className="btn btn--block btn--light sketch mt-2"
                href={applyUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                صفحة الجهة الرسمية ↗
              </a>
            ) : null}
          </>
        ) : (
          <>
            {calendarUrl && days !== undefined ? (
              <div className="countdown" data-urgent={days <= 7}>
                <b>{days === 0 ? 'النهارده' : arabicNumber(days)}</b>
                <span>{days === 0 ? 'آخر يوم للتقديم' : 'يوم باقي على القفل'}</span>
                <a href={calendarUrl} target="_blank" rel="noopener noreferrer">
                  <Icon name="bell" size={15} /> فكّرني في التقويم
                </a>
              </div>
            ) : null}
            <h2 className="t-h4">سجّل من الموقع الرسمي</h2>
            <p className="t-small muted">الطلب النهائي بيتسجل على موقع الجهة الرسمي.</p>
            {applyUrl ? (
              <a
                className="btn btn--block sketch mt-2"
                href={applyUrl}
                target="_blank"
                rel="noopener noreferrer"
                data-hub-apply-id={opportunity.id}
              >
                {soon ? (
                  'صفحة التقديم الرسمية ↗'
                ) : (
                  <>
                    قدّم الآن <span aria-hidden="true">↗</span>
                  </>
                )}
              </a>
            ) : (
              <p className="detail__apply-missing">رابط التقديم الرسمي غير متاح حاليًا.</p>
            )}
            {soon ? <small className="hand-note center">التقديم لسه مفتحش</small> : null}
          </>
        )}
        {!ended ? <small className="hand-note center">التقديم بيتم عند الجهة نفسها</small> : null}
      </div>

      <ShareBox opportunity={opportunity} />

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
