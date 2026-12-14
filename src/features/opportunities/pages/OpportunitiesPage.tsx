import { getPublicData } from '@/server/content/public-data';
import { taxonomy } from '@/shared/schema';
import { CategoryArt } from '@/shared/ui/art/CategoryArt';
import { PageHero } from '@/shared/ui/PageHero';
import { CategoryNav } from '../components/CategoryNav';
import { OpportunityList } from '../components/OpportunityList.client';
import { TypeRedirect } from '../components/TypeRedirect.client';

/** /opportunities: every published opportunity with search and filters. */
export async function OpportunitiesPage() {
  const data = await getPublicData();
  const open = data.opportunities.filter((item) => item.status === 'open');
  const counts: Record<string, number> = {};
  for (const item of open) counts[item.type] = (counts[item.type] || 0) + 1;
  return (
    <main id="main">
      <TypeRedirect />
      <section className="container section" style={{ paddingTop: 36 }}>
        <PageHero
          eyebrow="الفرص"
          title={
            <>
              كل <span className="mark">الفرص</span> المتاحة
            </>
          }
          lead="منح ومسابقات وكورسات وورش وتدريبات ووظائف وتطوع. ابحث وفلتر، وقدّم من المصدر."
          stats={[
            { label: 'مفتوحة دلوقتي', value: open.length },
            {
              label: 'مجانية',
              value: open.filter((item) => item.funding === 'free').length,
            },
            {
              label: 'بتقفل خلال أسبوع',
              value: open.filter((item) => item.daysLeft !== undefined && item.daysLeft <= 7)
                .length,
            },
          ]}
          art={<CategoryArt type="grant" accent={taxonomy.types.grant.accent} />}
        />
        <CategoryNav counts={counts} />
        <h2 className="visually-hidden">قائمة الفرص</h2>
        <OpportunityList opportunities={data.opportunities} filters />
      </section>
    </main>
  );
}
