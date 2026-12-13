import { getPublicData } from '@/server/content/public-data';
import { CategoryNav } from '../components/CategoryNav';
import { OpportunityList } from '../components/OpportunityList.client';
import { TypeRedirect } from '../components/TypeRedirect.client';

/** /opportunities: every published opportunity with search and filters. */
export async function OpportunitiesPage() {
  const data = await getPublicData();
  return (
    <main id="main">
      <TypeRedirect />
      <section className="container section" style={{ paddingTop: 52 }}>
        <p className="t-eyebrow">الفرص</p>
        <h1 className="t-h3">
          كل <span className="mark">الفرص</span> المتاحة
        </h1>
        <p className="t-body-lg muted" style={{ maxWidth: 640 }}>
          ابحث وفلتر، وافتح التفاصيل — منح ومسابقات وكورسات وورش وتدريبات ووظائف وتطوع.
        </p>
        <div className="mt-2">
          <CategoryNav />
        </div>
        <h2 className="visually-hidden">قائمة الفرص</h2>
        <div className="mt-3">
          <OpportunityList opportunities={data.opportunities} filters />
        </div>
      </section>
    </main>
  );
}
