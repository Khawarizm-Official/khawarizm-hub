import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { OpportunityViewTracker } from '@/features/pulse';
import { ActionBar, AfterApplyNudge, SharedArrival } from '@/features/share';
import { getPublicData } from '@/server/content/public-data';
import { opportunityCategoryPath } from '@/shared/config/categories';
import { taxonomy } from '@/shared/schema';
import { JsonLd } from '@/shared/ui/JsonLd';
import { OpportunityAside } from '../components/OpportunityAside';
import { OpportunityBody } from '../components/OpportunityBody';
import { OpportunityCard } from '../components/OpportunityCard';
import { OpportunityGallery } from '../components/OpportunityGallery';
import { OpportunityHeader } from '../components/OpportunityHeader';
import { buildOpportunityBreadcrumb, buildOpportunityJsonLd } from '../lib/build-article-json-ld';
import { findOpportunity } from '../lib/find-opportunity';
import { opportunityDetailImages } from '../lib/opportunity-images';

const RELATED_COUNT = 3;

/** /opportunities/[id]: the full details of one opportunity. */
export async function OpportunityDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const data = await getPublicData();
  const opportunity = findOpportunity(data, id);
  if (!opportunity) notFound();
  const style = taxonomy.types[opportunity.type];
  // Same category first, then the rest (the array is a filtered copy, so sorting is safe).
  const related = data.opportunities
    .filter((item) => item.id !== opportunity.id)
    .sort((a, b) => Number(b.type === opportunity.type) - Number(a.type === opportunity.type))
    .slice(0, RELATED_COUNT);

  return (
    <main id="main">
      <JsonLd data={buildOpportunityBreadcrumb(opportunity)} />
      <JsonLd data={buildOpportunityJsonLd(opportunity)} />
      <OpportunityViewTracker opportunityId={opportunity.id} />
      <Suspense fallback={null}>
        <SharedArrival opportunity={opportunity} />
      </Suspense>
      <AfterApplyNudge opportunity={opportunity} />
      <section className="container opportunity-detail-page" id="detail">
        <nav className="crumbs t-small" aria-label="مسار الصفحة">
          <Link href="/">الرئيسية</Link> / <Link href="/opportunities">الفرص</Link>
          {style ? (
            <>
              {' / '}
              <Link href={opportunityCategoryPath(opportunity.type)}>{style.label}</Link>
            </>
          ) : null}{' '}
          / <span className="crumbs__current">{opportunity.title}</span>
        </nav>
        <OpportunityHeader opportunity={opportunity} />
        <div className="detail__layout">
          <OpportunityBody opportunity={opportunity} />
          <OpportunityAside opportunity={opportunity} />
        </div>
        <OpportunityGallery
          title={opportunity.title}
          images={opportunityDetailImages(opportunity)}
        />
        {related.length ? (
          <div className="mt-4">
            <p className="t-eyebrow">كمان</p>
            <h2 className="t-h3">
              فرص <span className="mark">ممكن تعجبك</span>
            </h2>
            <div className="grid grid--3 mt-3" id="related">
              {related.map((item) => (
                <OpportunityCard key={item.id} opportunity={item} />
              ))}
            </div>
          </div>
        ) : null}
        <ActionBar opportunity={opportunity} />
      </section>
    </main>
  );
}
