import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getPublicData } from '@/server/content/public-data';
import { opportunitiesPath, opportunityCategoryPath } from '@/shared/config/categories';
import { siteConfig } from '@/shared/config/site';
import { isOpportunityType, taxonomy } from '@/shared/schema';
import type { OpportunityType } from '@/shared/types/domain';
import { buildBreadcrumbJsonLd, type JsonLdData } from '@/shared/seo/json-ld';
import { CategoryArt } from '@/shared/ui/art/CategoryArt';
import { JsonLd } from '@/shared/ui/JsonLd';
import { PageHero } from '@/shared/ui/PageHero';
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
  const counts: Record<string, number> = {};
  for (const item of data.opportunities) {
    if (item.status === 'open') counts[item.type] = (counts[item.type] || 0) + 1;
  }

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
        <PageHero
          eyebrow="الفرص"
          title={<span className="mark">{copy.title}</span>}
          lead={copy.description}
          fill={style.bg}
          stats={[
            { label: 'مفتوحة دلوقتي', value: counts[type] || 0 },
            { label: 'إجمالي المنشور', value: opportunities.length },
          ]}
          art={<CategoryArt type={type} accent={style.accent} />}
        />
        <CategoryNav active={type} counts={counts} />
        <div>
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
