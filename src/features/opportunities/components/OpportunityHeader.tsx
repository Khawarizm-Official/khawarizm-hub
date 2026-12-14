import Image from 'next/image';
import type { CSSProperties } from 'react';
import { SaveButton } from '@/features/saved';
import { CopyLinkButton } from '@/features/share';
import { categoryColorVars } from '@/shared/config/category-colors';
import { daysLeftLabel, formatDeadline } from '@/shared/lib/dates';
import { isPlaceholder } from '@/shared/lib/format';
import { thumbnailPublicPath } from '@/shared/lib/thumbnails';
import { taxonomy } from '@/shared/schema';
import type { Opportunity } from '@/shared/types/domain';
import { Icon } from '@/shared/ui/Icon';
import { opportunityDetailImages, opportunityHeroImage } from '../lib/opportunity-images';
import { toSaved } from '../lib/to-saved';

/** The detail-page hero: cover media beside the title and the one canonical facts block. */
export function OpportunityHeader({ opportunity }: { opportunity: Opportunity }) {
  const type = taxonomy.types[opportunity.type] || taxonomy.types.grant;
  const heroImage = opportunityHeroImage(opportunity);
  const extraImages = opportunityDetailImages(opportunity);
  const status = taxonomy.statuses[opportunity.status] || '';
  const statusClass =
    opportunity.status === 'ended' ? ' bg-pink' : opportunity.status === 'soon' ? ' bg-yellow' : '';

  return (
    <header
      className="opp-hero card sketch lift"
      style={categoryColorVars(opportunity.type) as CSSProperties}
    >
      <div className="opp-hero__media">
        {heroImage ? (
          <Image
            src={thumbnailPublicPath(heroImage)}
            alt={`صورة فرصة ${opportunity.title}`}
            fill
            sizes="(max-width: 900px) 100vw, 42vw"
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
        {extraImages.length ? (
          <span className="opp-hero__count">
            <Icon name="eye" size={15} /> {extraImages.length}{' '}
            {extraImages.length === 1 ? 'صورة إضافية' : 'صور إضافية'}
          </span>
        ) : null}
      </div>

      <div className="opp-hero__body">
        <div className="cluster opp-hero__topline">
          {status ? <span className={'chip chip--sm' + statusClass}>{status}</span> : null}
          <span className="cluster">
            <SaveButton item={toSaved(opportunity)} label />
            <CopyLinkButton opportunityId={opportunity.id} />
          </span>
        </div>
        <h1 className="t-h3 opp-hero__title">{opportunity.title}</h1>
        {opportunity.org ? (
          <p className={'opp-hero__org' + (isPlaceholder(opportunity.org) ? ' placeholder' : '')}>
            <Icon name="users" size={19} />
            <span>{opportunity.org}</span>
          </p>
        ) : null}

        <dl className="opp-hero__meta">
          <div>
            <dt>
              آخر موعد
              {opportunity.daysLeft !== undefined ? (
                <span className="chip chip--sm bg-coral">{daysLeftLabel(opportunity.daysLeft)}</span>
              ) : null}
            </dt>
            <dd>{formatDeadline(opportunity)}</dd>
          </div>
          <div>
            <dt>الدولة</dt>
            <dd>{taxonomy.countries[opportunity.country] || 'غير محددة'}</dd>
          </div>
          <div>
            <dt>التمويل</dt>
            <dd>{taxonomy.funding[opportunity.funding] || 'غير محدد'}</dd>
          </div>
        </dl>
      </div>
    </header>
  );
}
