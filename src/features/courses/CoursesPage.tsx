import { getPublicData } from '@/server/content/public-data';
import { cssVars } from '@/shared/lib/css-vars';
import { Icon } from '@/shared/ui/Icon';
import { Courses } from './components/Courses';
import { HowToFollow } from './components/HowToFollow';

/** /courses: "coming soon" banner, how to follow, and the courses we are preparing. */
export async function CoursesPage() {
  const data = await getPublicData();
  const youtubeUrl = data.settings.links.youtube || '#';
  return (
    <main id="main">
      <section className="container section" style={{ paddingTop: 52 }}>
        <div className="card sketch fill-blue pad-xl split" style={{ padding: 44 }}>
          <div className="stack" style={cssVars({ '--stack': '14px' })}>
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

      <HowToFollow youtubeUrl={youtubeUrl} />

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
