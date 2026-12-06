import { safeUrl } from '@/shared/lib/format';
import type { AnnouncementSettings } from '@/shared/types/domain';

interface AnnouncementProps {
  announcement: AnnouncementSettings | null;
}

/** The bar above every public page; renders nothing when it is off or empty. */
export function Announcement({ announcement }: AnnouncementProps) {
  if (!announcement || !announcement.enabled || !announcement.text) return null;
  const tone = announcement.tone || 'info';
  return (
    <div className={`announce announce--${tone}`} role="region" aria-label="إعلان">
      <div className="container announce__in">
        <span>{announcement.text}</span>
        {announcement.linkUrl ? (
          <a className="announce__link" href={safeUrl(announcement.linkUrl)}>
            {announcement.linkLabel || 'اعرف أكتر'} ←
          </a>
        ) : null}
      </div>
    </div>
  );
}
