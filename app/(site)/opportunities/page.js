import OppList from '@/components/OppList';
import { getPublicData } from '@/lib/data';
import { ogImage } from '@/lib/site';

export const revalidate = 300;

export const metadata = {
  title: 'كل الفرص المتاحة',
  description: 'ابحث وفلتر بين المنح والمسابقات والكورسات المجانية والورش، وافتح تفاصيل كل فرصة.',
  alternates: { canonical: '/opportunities' },
  openGraph: {
    title: 'كل الفرص المتاحة | مجتمع خوارزم',
    description: 'ابحث وفلتر بين المنح والمسابقات والكورسات المجانية والورش، وافتح تفاصيل كل فرصة.',
    url: '/opportunities',
    images: [ogImage],
  },
};

export default async function OpportunitiesPage() {
  const data = await getPublicData();
  return (
    <main id="main">
      <section className="container section" style={{ paddingTop: 52 }}>
        <p className="t-eyebrow">الفرص</p>
        <h1 className="t-h3">
          كل <span className="mark">الفرص</span> المتاحة
        </h1>
        <p className="t-body-lg muted" style={{ maxWidth: 640 }}>
          ابحث وفلتر، وافتح التفاصيل.
        </p>
        <h2 className="visually-hidden">قائمة الفرص</h2>
        <OppList opportunities={data.opportunities} filters />
      </section>
    </main>
  );
}
