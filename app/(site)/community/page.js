import Icon from '@/components/Icon';
import Groups from '@/components/Groups';
import Activities from '@/components/Activities';
import SuggestForm from '@/components/SuggestForm';
import { getPublicData } from '@/lib/data';
import { ogImage } from '@/lib/site';

export const revalidate = 300;

export const metadata = {
  title: 'المجتمع',
  description: 'جروبات خوارزم وأنشطتها وورشها، ونموذج لاقتراح تحسينات.',
  alternates: { canonical: '/community' },
  openGraph: {
    title: 'المجتمع | مجتمع خوارزم',
    description: 'جروبات خوارزم وأنشطتها وورشها، ونموذج لاقتراح تحسينات.',
    url: '/community',
    images: [ogImage],
  },
};

export default async function CommunityPage() {
  const data = await getPublicData();
  return (
    <main id="main">
      <section className="container section" id="groups" style={{ paddingTop: 52 }}>
        <p className="t-eyebrow">المجتمع</p>
        <h1 className="t-h3">
          جروباتنا <span className="mark">وأنشطتنا</span>
        </h1>
        <p className="t-body-lg muted" style={{ maxWidth: 640 }}>
          انضم للجروب اللي يناسبك، وشوف شغالين على إيه.
        </p>
        <h2 className="visually-hidden">الجروبات</h2>
        <Groups groups={data.groups} />
      </section>

      <section className="container section--tight">
        <p className="t-eyebrow">النشاط</p>
        <h2 className="t-h3">
          شغالين على <span className="mark">إيه؟</span>
        </h2>
        <Activities activities={data.activities} />
      </section>

      <section className="container section--tight" id="suggest">
        <div className="card sketch fill-yellow pad-lg split split--top" style={{ gap: 44 }}>
          <div>
            <span className="icon-tile sketch">
              <Icon name="bulb" size={32} />
            </span>
            <h2 className="t-h3 mt-1">
              اقترح{' '}
              <span className="mark" style={{ background: '#fff' }}>
                تحسين
              </span>
            </h2>
            <p className="t-body-lg" style={{ marginTop: 12 }}>
              فكرة، مشكلة، أو فرصة عايزينا نعرضها؟ ابعتها هنا.
            </p>
          </div>
          <SuggestForm />
        </div>
      </section>
    </main>
  );
}
