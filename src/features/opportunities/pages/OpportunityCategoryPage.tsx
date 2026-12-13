import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getPublicData } from '@/server/content/public-data';
import { opportunitiesPath, opportunityCategoryPath } from '@/shared/config/categories';
import { siteConfig } from '@/shared/config/site';
import { isOpportunityType, taxonomy } from '@/shared/schema';
import type { OpportunityType } from '@/shared/types/domain';
import { buildBreadcrumbJsonLd, type JsonLdData } from '@/shared/seo/json-ld';
import { JsonLd } from '@/shared/ui/JsonLd';
import { CategoryNav } from '../components/CategoryNav';
import { OpportunityList } from '../components/OpportunityList.client';
import { categoryCopy } from '../lib/categories';

const MAX_ITEM_LIST = 30;

function buildCategoryJsonLd(
  type: OpportunityType,
  items: { id: string; title: string }[],
): JsonLdData {
  const copy = categoryCopy[type];
  const url = siteConfig.url + opportunityCategoryPath(type);
  return {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: copy.title,
    description: copy.description,
    url,
    inLanguage: 'ar',
    isPartOf: { '@type': 'WebSite', name: 'مجتمع خوارزم', url: siteConfig.url },
    mainEntity: {
      '@type': 'ItemList',
      numberOfItems: Math.min(items.length, MAX_ITEM_LIST),
      itemListElement: items.slice(0, MAX_ITEM_LIST).map((item, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        name: item.title,
        url: siteConfig.url + '/opportunities/' + encodeURIComponent(item.id),
      })),
    },
  };
}

/** `/opportunities/type/[type]`: one category listing with its own metadata and breadcrumbs. */
export async function OpportunityCategoryPage({ params }: { params: Promise<{ type: string }> }) {
  const { type } = await params;
  if (!isOpportunityType(type)) notFound();
  const style = taxonomy.types[type];
  const copy = categoryCopy[type];
  const data = await getPublicData();
  const opportunities = data.opportunities.filter((opportunity) => opportunity.type === type);
  const url = siteConfig.url + opportunityCategoryPath(type);

  return (
    <main id="main">
      <JsonLd
        data={buildBreadcrumbJsonLd([
          { name: 'الرئيسية', url: siteConfig.url + '/' },
          { name: 'الفرص', url: siteConfig.url + opportunitiesPath },
          { name: copy.title, url },
        ])}
      />
      <JsonLd data={buildCategoryJsonLd(type, opportunities)} />
      <section className="container section" style={{ paddingTop: 36 }}>
        <nav className="crumbs t-small" aria-label="مسار الصفحة">
          <Link href="/">الرئيسية</Link> / <Link href={opportunitiesPath}>الفرص</Link> /{' '}
          <span className="crumbs__current">{style.label}</span>
        </nav>
        <p className="t-eyebrow">الفرص</p>
        <h1 className="t-h3">
          <span className="mark">{copy.title}</span>
        </h1>
        <p className="t-body-lg muted" style={{ maxWidth: 640 }}>
          {copy.description}
        </p>
        <div className="mt-2">
          <CategoryNav active={type} />
        </div>
        <div className="mt-3">
          <OpportunityList
            key={type}
            opportunities={opportunities}
            filters
            initialType={type}
            lockType
          />
        </div>
      </section>
    </main>
  );
}
