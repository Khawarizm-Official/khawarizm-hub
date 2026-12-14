import { getPublicData } from '@/server/content/public-data';
import { getLiveCourses } from '@/server/youtube/live-courses';
import { getChannelStats } from '@/server/youtube/stats';
import { hasLink } from '@/shared/lib/format';
import { taxonomy } from '@/shared/schema';
import { CategoryArt } from '@/shared/ui/art/CategoryArt';
import { ChannelStats } from '@/shared/ui/ChannelStats';
import { PageHero } from '@/shared/ui/PageHero';
import { Courses } from './components/Courses';
import { HowToFollow } from './components/HowToFollow';
import { hasTimeline } from './course-model';

/** /courses: every learning path; "how to follow" shows until the first timeline is published. */
export async function CoursesPage() {
  const data = await getPublicData();
  const [live, stats] = await Promise.all([getLiveCourses(), getChannelStats()]);
  const youtubeUrl = data.settings.links.youtube || '#';
  // Ready paths first; the admin's own order is kept within each group.
  const courses = [...live].sort((a, b) => Number(hasTimeline(b)) - Number(hasTimeline(a)));
  const ready = courses.some(hasTimeline);
  return (
    <main id="main">
      <section className="container" style={{ paddingTop: 36 }}>
        <PageHero
          eyebrow="من غير تسجيل"
          title={
            <>
              مسارات <span className="mark">التعلّم</span>
            </>
          }
          lead="كل كورس تايم لاين: الفيديوهات بالترتيب، وتحت كل واحد هو بيشرح إيه."
          fill="purple"
          stats={[
            { label: 'كورس', value: courses.length },
            {
              label: 'فيديو مشروح',
              value: courses.reduce((sum, course) => sum + (course.lessons?.length || 0), 0),
            },
          ]}
          art={<CategoryArt type="course" accent={taxonomy.types.course.accent} />}
        >
          {hasLink(youtubeUrl) ? (
            <a className="btn sketch mt-2" href={youtubeUrl}>
              تابع القناة ↗
            </a>
          ) : null}
        </PageHero>
        <ChannelStats stats={stats} />
      </section>
      <section className="container section--tight" aria-label="الكورسات">
        <Courses courses={courses} />
      </section>
      {ready ? null : <HowToFollow youtubeUrl={youtubeUrl} />}
    </main>
  );
}
