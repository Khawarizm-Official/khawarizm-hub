import Link from 'next/link';
import Icon from '@/components/Icon';
import OppList from '@/components/OppList';
import YouTubeCard from '@/components/YouTubeCard';
import { getPublicData } from '@/lib/data';
import { getLatestVideo } from '@/lib/youtube-data';
import { ogImage } from '@/lib/site';

export const revalidate = 300;

export const metadata = {
  title: { absolute: 'كل منحة ومسابقة مجانية في مكان واحد | مجتمع خوارزم' },
  description:
    'بنجمع لك المنح والمسابقات والفرص المجانية بتفاصيلها، ونقدم محتوى برمجة وكورسات بالعربي.',
  alternates: { canonical: '/' },
  openGraph: {
    title: 'كل منحة ومسابقة مجانية في مكان واحد | مجتمع خوارزم',
    description:
      'بنجمع لك المنح والمسابقات والفرص المجانية بتفاصيلها، ونقدم محتوى برمجة وكورسات بالعربي.',
    url: '/',
    images: [ogImage],
  },
};

export default async function HomePage() {
  const data = await getPublicData();
  const video = await getLatestVideo();
  const links = data.settings.links || {};
  const youtube = links.youtube || '#';

  return (
    <main id="main">
      <section className="container hero split">
        <div className="stack" style={{ '--stack': '20px' }}>
          <span className="chip bg-yellow">Khawarizm Hub · مجتمع خوارزم</span>
          <h1 className="t-h2">
            كل منحة ومسابقة <span className="mark mark--draw">مجانية</span>، في مكان واحد.
          </h1>
          <p className="t-body-lg muted" style={{ maxWidth: 520 }}>
            بنجمع لك الفرص والمنح اللي بننزلها على قناة Khawarizm Opportunity Family، ونعرضها
            بتفاصيلها بشكل واضح.
          </p>
          <div className="cluster" style={{ '--cluster': '18px' }}>
            <Link className="btn sketch" href="/opportunities">
              شوف أحدث الفرص
            </Link>
            <a className="btn btn--light sketch" href={youtube}>
              تابع القناة ↗
            </a>
          </div>
        </div>
        <div className="hero__media">
          <p className="hand-note">آخر فيديو نزل على القناة ↙</p>
          <YouTubeCard video={video} channelUrl={youtube} />
        </div>
      </section>

      <section className="container section--tight">
        <p className="t-eyebrow">إزاي بتشتغل؟</p>
        <h2 className="t-h3">
          ٣ خطوات <span className="mark">بسيطة</span>
        </h2>
        <p className="t-body-lg muted" style={{ maxWidth: 640 }}>
          من غير تسجيل ولا حسابات.
        </p>
        <div className="steps mt-3">
          <div className="card sketch fill-yellow lift pad">
            <span className="num sketch">١</span>
            <h3 className="t-h4 card__title">شوف الفرصة</h3>
            <p className="muted">بنعرضها بتفاصيلها وتصنيفها.</p>
          </div>
          <Icon name="arrow" size={64} color="#1971C2" stroke={3} />
          <div className="card sketch fill-blue lift pad">
            <span className="num sketch">٢</span>
            <h3 className="t-h4 card__title">اقرا التفاصيل</h3>
            <p className="muted">الشروط والمواعيد والمميزات.</p>
          </div>
          <Icon name="arrow" size={64} color="#1971C2" stroke={3} />
          <div className="card sketch fill-green lift pad">
            <span className="num sketch">٣</span>
            <h3 className="t-h4 card__title">قدّم من الرابط الرسمي</h3>
            <p className="muted">التقديم بيتم عند الجهة نفسها.</p>
          </div>
        </div>
      </section>

      <section className="container section--tight">
        <div className="cluster between section-head" style={{ alignItems: 'flex-end' }}>
          <div className="stack" style={{ '--stack': '0' }}>
            <p className="t-eyebrow">الفرص</p>
            <h2 className="t-h3">
              أحدث <span className="mark">الفرص</span>
            </h2>
            <p className="t-body-lg muted" style={{ maxWidth: 640 }}>
              منح ومسابقات وفرص، معظمها مجاني.
            </p>
          </div>
          <Link className="btn sketch" href="/opportunities">
            كل الفرص ←
          </Link>
        </div>
        <OppList opportunities={data.opportunities} limit={3} />
      </section>

      <section className="container section--tight">
        <p className="t-eyebrow">خدماتنا</p>
        <h2 className="t-h3">
          بنقدم <span className="mark">إيه؟</span>
        </h2>
        <p className="t-body-lg muted" style={{ maxWidth: 640 }}>
          برمجة وتعليم بالعربي.
        </p>
        <div className="grid grid--3 mt-3">
          <div className="card sketch fill-blue lift pad-lg" style={{ padding: 26 }}>
            <span className="icon-tile sketch">
              <Icon name="code" size={28} />
            </span>
            <h3 className="t-h4 card__title">محتوى برمجة</h3>
            <p className="muted">شرح وفيديوهات برمجة بالعربي.</p>
          </div>
          <div className="card sketch fill-yellow lift" style={{ padding: 26 }}>
            <span className="icon-tile sketch">
              <Icon name="book" size={28} />
            </span>
            <h3 className="t-h4 card__title">عمل كورسات</h3>
            <p className="muted">تصميم وتقديم كورسات برمجة.</p>
          </div>
          <div className="card sketch fill-purple lift" style={{ padding: 26 }}>
            <span className="icon-tile sketch">
              <Icon name="clock" size={28} />
            </span>
            <h3 className="t-h4 card__title">كورسات وامتحانات — قريبًا</h3>
            <p className="muted">هنشغلها على الـ Hub في تحديث جاي.</p>
          </div>
        </div>
      </section>

      <section className="container section--tight">
        <div className="band sketch fill-ink" style={{ color: '#fff' }}>
          <div>
            <h2 className="t-h3" style={{ color: 'var(--gold)' }}>
              جروباتنا وأنشطتنا
            </h2>
            <p className="t-body-lg" style={{ color: 'var(--night-text)', marginTop: 10 }}>
              الورش وجروبات منح اللغة الألمانية وغيرها. شاركنا اقتراحاتك لتحسين المكان.
            </p>
          </div>
          <div className="band__actions">
            <Link className="btn sketch" href="/community#suggest">
              اقترح تحسين
            </Link>
            <Link className="btn btn--light sketch" href="/community#groups">
              ادخل الجروبات
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
