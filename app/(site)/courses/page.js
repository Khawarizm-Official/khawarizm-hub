import Link from 'next/link';
import Icon from '@/components/Icon';
import Courses from '@/components/Courses';
import { getPublicData } from '@/lib/data';
import { ogImage } from '@/lib/site';

export const revalidate = 300;

export const metadata = {
  title: 'الكورسات — قريبًا',
  description: 'الكورسات والامتحانات جاية على مجتمع خوارزم قريبًا، ومن غير تسجيل.',
  alternates: { canonical: '/courses' },
  openGraph: {
    title: 'الكورسات — قريبًا | مجتمع خوارزم',
    description: 'الكورسات والامتحانات جاية على مجتمع خوارزم قريبًا، ومن غير تسجيل.',
    url: '/courses',
    images: [ogImage],
  },
};

export default async function CoursesPage() {
  const data = await getPublicData();
  const youtube = data.settings.links.youtube || '#';
  return (
    <main id="main">
      <section className="container section" style={{ paddingTop: 52 }}>
        <div className="card sketch fill-blue pad-xl split" style={{ padding: 44 }}>
          <div className="stack" style={{ '--stack': '14px' }}>
            <span className="chip bg-yellow">قريبًا</span>
            <h1 className="t-h2">
              الكورسات{' '}
              <span className="mark" style={{ background: '#fff' }}>
                جاية
              </span>{' '}
              على الـ Hub
            </h1>
            <p className="t-body-lg">
              هنشغّل الكورسات والامتحانات هنا في تحديث جاي، من غير ما تحتاج تسجل.
            </p>
          </div>
          <div
            className="sketch fill-yellow hatch cluster"
            style={{ height: 230, justifyContent: 'center', gap: 24, flex: 1 }}
          >
            <Icon name="book" size={90} stroke={1.6} />
            <Icon name="code" size={70} stroke={1.8} />
          </div>
        </div>
      </section>

      <section className="container section--tight">
        <p className="t-eyebrow">إزاي تعرف؟</p>
        <h2 className="t-h3">
          هتعرف إن الكورس نزل <span className="mark">إزاي؟</span>
        </h2>
        <p className="t-body-lg muted" style={{ maxWidth: 640 }}>
          من غير حساب ولا تسجيل.
        </p>
        <div className="grid grid--3 mt-3">
          <article className="card sketch fill-pink lift" style={{ padding: 26 }}>
            <span className="icon-tile sketch">
              <Icon name="yt" size={28} />
            </span>
            <h3 className="t-h4 card__title">تابع القناة</h3>
            <p className="muted mt-1">الإعلان بينزل على يوتيوب.</p>
            <a className="btn btn--light sketch mt-2" href={youtube}>
              افتح القناة ↗
            </a>
          </article>
          <article className="card sketch fill-green lift" style={{ padding: 26 }}>
            <span className="icon-tile sketch">
              <Icon name="wa" size={28} />
            </span>
            <h3 className="t-h4 card__title">انضم للجروبات</h3>
            <p className="muted mt-1">هتوصلك الأخبار أول بأول.</p>
            <Link className="btn btn--light sketch mt-2" href="/community#groups">
              الجروبات ←
            </Link>
          </article>
          <article className="card sketch fill-yellow lift" style={{ padding: 26 }}>
            <span className="icon-tile sketch">
              <Icon name="bell" size={28} />
            </span>
            <h3 className="t-h4 card__title">شريط في الرئيسية</h3>
            <p className="muted mt-1">هنعلن في أول صفحة الـ Hub.</p>
            <Link className="btn btn--light sketch mt-2" href="/">
              الرئيسية ←
            </Link>
          </article>
        </div>
      </section>

      <section className="container section--tight">
        <p className="t-eyebrow">اللي جاي</p>
        <h2 className="t-h3">
          بنجهّز <span className="mark">إيه؟</span>
        </h2>
        <Courses courses={data.courses} />
      </section>
    </main>
  );
}
