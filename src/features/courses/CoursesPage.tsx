import { getPublicData } from '@/server/content/public-data';
import { hasLink } from '@/shared/lib/format';
import { Courses } from './components/Courses';
import { HowToFollow } from './components/HowToFollow';
import { hasTimeline } from './course-model';

/** /courses: every learning path; "how to follow" shows until the first timeline is published. */
export async function CoursesPage() {
  const data = await getPublicData();
  const youtubeUrl = data.settings.links.youtube || '#';
  // Ready paths first; the admin's own order is kept within each group.
  const courses = [...data.courses].sort((a, b) => Number(hasTimeline(b)) - Number(hasTimeline(a)));
  const ready = courses.some(hasTimeline);
  return (
    <main id="main">
      <header className="container course-head">
        <p className="t-eyebrow">من غير تسجيل</p>
        <h1 className="t-h2">
          مسارات <span className="mark">التعلّم</span>
        </h1>
        <p className="t-body-lg muted">
          كل كورس تايم لاين: الفيديوهات بالترتيب، وتحت كل واحد هو بيشرح إيه.
        </p>
        {hasLink(youtubeUrl) ? (
          <a className="btn btn--light sketch" href={youtubeUrl}>
            تابع القناة ↗
          </a>
        ) : null}
      </header>
      <section className="container section--tight" aria-label="الكورسات">
        <Courses courses={courses} />
      </section>
      {ready ? null : <HowToFollow youtubeUrl={youtubeUrl} />}
    </main>
  );
}
