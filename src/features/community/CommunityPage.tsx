import { SuggestForm } from '@/features/suggestions';
import { getPublicData } from '@/server/content/public-data';
import { Icon } from '@/shared/ui/Icon';
import { taxonomy } from '@/shared/schema';
import { CategoryArt } from '@/shared/ui/art/CategoryArt';
import { PageHero } from '@/shared/ui/PageHero';
import { Activities } from './components/Activities';
import { Groups } from './components/Groups';

/** /community: groups, activities and the suggestion form. */
export async function CommunityPage() {
  const data = await getPublicData();
  return (
    <main id="main">
      <section className="container" style={{ paddingTop: 36 }}>
        <PageHero
          eyebrow="المجتمع"
          title={
            <>
              مش لوحدك <span className="mark">في السكة</span>
            </>
          }
          lead="انضم للجروب اللي يناسبك، شوف شغالين على إيه، وقولّنا نحسّن إيه."
          fill="pink"
          stats={[
            { label: 'جروب', value: data.groups.length },
            {
              label: 'نشاط شغال',
              value: data.activities.filter((item) => item.status === 'active').length,
            },
          ]}
          art={<CategoryArt type="volunteering" accent={taxonomy.types.volunteering.accent} />}
        >
          <nav className="hero-jumps" aria-label="أقسام الصفحة">
            <a className="btn sketch" href="#groups">
              الجروبات
            </a>
            <a className="btn btn--light sketch" href="#activities">
              الأنشطة
            </a>
            <a className="btn btn--light sketch" href="#suggest">
              ابعت اقتراح
            </a>
          </nav>
        </PageHero>
      </section>

      <section className="container section--tight" id="groups">
        <p className="t-eyebrow">الجروبات</p>
        <h2 className="t-h3">
          اختار <span className="mark">جروبك</span>
        </h2>
        <Groups groups={data.groups} />
      </section>

      <section className="container section--tight" id="activities">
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
