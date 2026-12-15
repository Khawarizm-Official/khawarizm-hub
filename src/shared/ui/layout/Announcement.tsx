'use client';

import { useEffect, useState } from 'react';
import { safeUrl } from '@/shared/lib/format';
import type { AnnouncementSettings } from '@/shared/types/domain';
import { Icon } from '@/shared/ui/Icon';

interface AnnouncementProps {
  announcement: AnnouncementSettings | null;
}

const CLOSED_KEY = 'kh.announce.closed';
const TONE_ICONS = { info: 'bell', success: 'check', warning: 'warn' } as const;

/** The notice above every public page; renders nothing when it is off, empty or closed. */
export function Announcement({ announcement }: AnnouncementProps) {
  const text = announcement?.enabled ? announcement.text : '';
  const [closed, setClosed] = useState('');

  useEffect(() => {
    try {
      setClosed(window.localStorage.getItem(CLOSED_KEY) || '');
    } catch {
      // Blocked storage: the notice simply shows again next time.
    }
  }, []);

  // A new text is a new notice, so closing is remembered per text.
  if (!announcement || !text || closed === text) return null;
  const tone = announcement.tone || 'info';

  function close() {
    setClosed(text);
    try {
      window.localStorage.setItem(CLOSED_KEY, text);
    } catch {
      // Closed for this visit only.
    }
  }

  return (
    <div className={`announce announce--${tone}`} role="region" aria-label="إعلان">
      <div className="container">
        <div className="announce__in">
          <span className="announce__icon" aria-hidden="true">
            <Icon name={TONE_ICONS[tone] || 'bell'} size={20} stroke={2.4} color="currentColor" />
          </span>
          <p className="announce__text">{text}</p>
          {announcement.linkUrl ? (
            <a className="announce__link" href={safeUrl(announcement.linkUrl)}>
              {announcement.linkLabel || 'اعرف أكتر'} ←
            </a>
          ) : null}
          <button type="button" className="announce__close" aria-label="إخفاء الإعلان" onClick={close}>
            <Icon name="close" size={18} />
          </button>
        </div>
      </div>
    </div>
  );
}
