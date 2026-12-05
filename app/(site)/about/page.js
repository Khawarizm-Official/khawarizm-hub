import Icon from '@/components/Icon';
import { getPublicData } from '@/lib/data';
import { ogImage } from '@/lib/site';

export const revalidate = 300;

export const metadata = {
  title: 'عن خوارزم وخدماتنا',
  description: 'التعريف بفريق خوارزم وخدماته على الموقع الرسمي، والفرق بينه وبين مجتمع خوارزم.',
  alternates: { canonical: '/about' },
  openGraph: {
    title: 'عن خوارزم وخدماتنا | مجتمع خوارزم',
    description: 'التعريف بفريق خوارزم وخدماته على الموقع الرسمي، والفرق بينه وبين مجتمع خوارزم.',
    url: '/about',
    images: [ogImage],
  },
};

export default async function AboutPage() {
  const data = await getPublicData();
  const links = data.settings.links || {};
  return (
    <main id="main">
      <section className="container section" style={{ paddingTop: 52 }}>
        <p className="t-eyebrow">عن خوارزم</p>
        <h1 className="t-h3">
          خوارزم <span className="mark">وخدماتنا</span>
        </h1>
        <p className="t-body-lg muted" style={{ maxWidth: 640 }}>
          التفاصيل الرسمية عن فريقنا وخدماتنا على موقع خوارزم الرسمي.
        </p>
        <div className="grid grid--2 mt-3" style={{ '--gap': '36px' }}>
          <article className="card sketch fill-blue lift" style={{ padding: 34 }}>
            <span className="chip">الموقع الرسمي</span>
            <div className="cluster" style={{ margin: '16px 0 8px', '--cluster': '16px' }}>
              <span className="icon-tile sketch">
                <Icon name="users" size={34} />
              </span>
              <h2 className="t-h3">عن خوارزم</h2>
            </div>
            <p className="t-body-lg muted" style={{ marginBottom: 22 }}>
              مين إحنا، ورؤيتنا وفريقنا.
            </p>
            <a className="btn sketch" href={links.officialAbout || '#'} rel="noopener">
              افتح صفحة عن خوارزم ↗
            </a>
          </article>
          <article className="card sketch fill-yellow lift" style={{ padding: 34 }}>
            <span className="chip">الموقع الرسمي</span>
            <div className="cluster" style={{ margin: '16px 0 8px', '--cluster': '16px' }}>
              <span className="icon-tile sketch">
                <Icon name="code" size={34} />
              </span>
              <h2 className="t-h3">خدماتنا</h2>
            </div>
            <p className="t-body-lg muted" style={{ marginBottom: 22 }}>
              محتوى البرمجة وعمل الكورسات وخدماتنا للعملاء.
            </p>
            <a className="btn sketch" href={links.officialServices || '#'} rel="noopener">
              افتح صفحة الخدمات ↗
            </a>
          </article>
        </div>
      </section>

      <section className="container section--tight">
        <p className="t-eyebrow">الفرق</p>
        <h2 className="t-h3">
          ليه الـ Hub <span className="mark">منفصل؟</span>
        </h2>
        <div className="steps mt-3">
          <div className="card sketch fill-green" style={{ padding: 26 }}>
            <h3 className="t-h4" style={{ marginTop: 0 }}>
              مجتمع خوارزم (الـ Hub)
            </h3>
            <p>الفرص والمنح، والمجتمع، والكورسات قريبًا.</p>
          </div>
          <Icon name="arrow" size={64} color="#1971C2" stroke={3} />
          <div className="card sketch fill-purple" style={{ padding: 26 }}>
            <h3 className="t-h4" style={{ marginTop: 0 }}>
              الموقع الرسمي
            </h3>
            <p>التعريف بينا وخدماتنا والتواصل.</p>
          </div>
        </div>
        <p className="center mt-4">
          <a className="btn sketch" href={links.official || '#'} rel="noopener">
            اذهب للموقع الرسمي ↗
          </a>
        </p>
      </section>
    </main>
  );
}
