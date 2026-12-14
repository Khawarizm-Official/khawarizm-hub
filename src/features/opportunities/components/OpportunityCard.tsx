import Image from 'next/image';
import Link from 'next/link';
import type { CSSProperties } from 'react';
import { categoryColorVars } from '@/shared/config/category-colors';
import { daysLeftLabel, deadlineText } from '@/shared/lib/dates';
import { isThumbnailKey, thumbnailPublicPath } from '@/shared/lib/thumbnails';
import { taxonomy } from '@/shared/schema';
import type { Opportunity } from '@/shared/types/domain';
import { Icon } from '@/shared/ui/Icon';
import { SaveButton } from '@/features/saved';
import { NewBadge } from './NewBadge.client';
import { toSaved } from '../lib/to-saved';

/** One opportunity in a list, grid or related-opportunities section. */
export function OpportunityCard({ opportunity }: { opportunity: Opportunity }) {
  const type = taxonomy.types[opportunity.type] || taxonomy.types.grant;
  const funding = taxonomy.funding[opportunity.funding];
  const hasImage = isThumbnailKey(opportunity.thumbnail);

  return (
    <article
      className={`card opp-card opp-card--${opportunity.type} sketch lift`}
      style={categoryColorVars(opportunity.type) as CSSProperties}
    >
      <div className="opp-card__media">
        {hasImage ? (
          <Image
            src={thumbnailPublicPath(opportunity.thumbnail)}
            alt={`صورة فرصة ${opportunity.title}`}
            fill
            sizes="(max-width: 820px) 100vw, (max-width: 1100px) 50vw, 33vw"
          />
        ) : (
          <div className="opp-card__fallback" aria-hidden="true">
            <span className="opp-card__fallback-orbit" />
            <span className="opp-card__fallback-icon">
              <Icon name={type.icon} size={42} stroke={1.8} />
            </span>
          </div>
        )}
        <span className={`chip opp-card__badge bg-${type.bg}`}>
          <Icon name={type.icon} size={15} stroke={2.2} />
          {type.label}
        </span>
      </div>
      <SaveButton item={toSaved(opportunity)} />

      <div className="opp-card__body">
        <div className="opp-card__topline">
          <div className="opp-card__chips">
            <NewBadge opportunity={opportunity} />
            {funding ? (
              <span
                className={'chip chip--sm' + (opportunity.funding === 'free' ? ' bg-green' : '')}
              >
                {funding}
              </span>
            ) : null}
            {opportunity.daysLeft !== undefined && opportunity.daysLeft <= 7 ? (
              <span className="chip chip--sm bg-coral">{daysLeftLabel(opportunity.daysLeft)}</span>
            ) : null}
          </div>
          <span className="opp-card__status">
            <span
              className={
                'opp-card__status-dot' +
                (opportunity.status === 'ended' ? ' opp-card__status-dot--ended' : '')
              }
            />
            {taxonomy.statuses[opportunity.status] || ''}
          </span>
        </div>

        <h3 className="t-h4 card__title opp-card__title">
          <Link
            className="opp-card__link"
            href={`/opportunities/${encodeURIComponent(opportunity.id)}`}
          >
            {opportunity.title}
          </Link>
        </h3>

        {opportunity.org ? (
          <p className="opp-card__org">
            <Icon name="users" size={16} />
            <span>{opportunity.org}</span>
          </p>
        ) : null}

        <p className="opp-card__deadline">
          <Icon name="clock" size={16} />
          <span>{deadlineText(opportunity)}</span>
        </p>

        <div className="cluster opp-card__tags">
          <span className="chip chip--sm">{taxonomy.countries[opportunity.country] || ''}</span>
        </div>

        <span className="more opp-card__more">
          تفاصيل الفرصة <span aria-hidden="true">←</span>
        </span>
      </div>
    </article>
  );
}
