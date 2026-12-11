import Image from 'next/image';
import type { CSSProperties } from 'react';
import { categoryColorVars } from '@/shared/config/category-colors';
import { deadlineText } from '@/shared/lib/dates';
import { isThumbnailKey, thumbnailPublicPath } from '@/shared/lib/thumbnails';
import { taxonomy } from '@/shared/schema';
import type { Opportunity } from '@/shared/types/domain';
import { Icon } from '@/shared/ui/Icon';

/** The premium opportunity header: optional image, category badge and the key facts. */
export function OpportunityHeader({ opportunity }: { opportunity: Opportunity }) {
  const type = taxonomy.types[opportunity.type] || taxonomy.types.grant;
  const hasImage = isThumbnailKey(opportunity.thumbnail);

  return (
    <header
      className="opp-hero card sketch lift"
      style={categoryColorVars(opportunity.type) as CSSProperties}
    >
      <div className="opp-hero__media">
        {hasImage ? (
          <Image
            src={thumbnailPublicPath(opportunity.thumbnail)}
            alt={`صورة فرصة ${opportunity.title}`}
            fill
            sizes="(max-width: 1200px) 100vw, 1160px"
            priority
          />
        ) : (
          <div className="opp-hero__fallback" aria-hidden="true">
            <span className="opp-hero__fallback-icon">
              <Icon name={type.icon} size={54} stroke={1.6} />
            </span>
          </div>
        )}
        <span className={`chip opp-hero__badge bg-${type.bg}`}>
          <Icon name={type.icon} size={16} stroke={2.2} />
          {type.label}
        </span>
      </div>
      <div className="opp-hero__body">
        <div className="cluster opp-hero__chips">
          <span className="chip">{taxonomy.funding[opportunity.funding] || ''}</span>
          <span className="chip">{taxonomy.statuses[opportunity.status] || ''}</span>
        </div>
        <h1 className="t-h3 opp-hero__title">{opportunity.title}</h1>
        <div className="opp-hero__facts">
          <span>
            <Icon name="users" size={18} />
            {opportunity.org || 'الجهة غير محددة'}
          </span>
          <span>
            <Icon name="clock" size={18} />
            {deadlineText(opportunity)}
          </span>
        </div>
      </div>
    </header>
  );
}
