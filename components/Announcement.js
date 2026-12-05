import { safeUrl } from '@/lib/format';

export default function Announcement({ announcement }) {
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
