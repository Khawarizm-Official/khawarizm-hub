import Link from 'next/link';
import { hasTimeline, levelLabels, videoCount } from '@/features/courses/course-model';
import { hasLink } from '@/shared/lib/format';
import type { Course } from '@/shared/types/domain';
import { Icon } from '@/shared/ui/Icon';
import { CodePlayground } from './CodePlayground.client';

/** What Khawarizm makes, tried rather than listed: run some code, then pick a course path. */
export function Services({ channelUrl, courses }: { channelUrl: string; courses: Course[] }) {
  const shelf = courses.slice(0, 3);
  return (
    <section className="container section--tight" aria-labelledby="services-title">
      <div className="cluster between section-head">
        <div>
          <p className="t-eyebrow">مش بس فرص</p>
          <h2 className="t-h3" id="services-title">
            بنتعلّم برمجة <span className="mark">بالعربي</span>
          </h2>
        </div>
        {hasLink(channelUrl) ? (
          <a className="btn btn--light sketch" href={channelUrl}>
            اتفرّج على القناة ↗
          </a>
        ) : null}
      </div>
      <div className="learn">
        <CodePlayground />
        <div className="learn__side">
          <article className="card sketch fill-yellow learn__shelf">
            <h3 className="t-h4">كمّل من هنا</h3>
            {shelf.length ? (
              <ol className="trail">
                {shelf.map((course) => (
                  <li key={course.id}>
                    <Link href={hasTimeline(course) ? '/courses/' + course.id : '/courses'}>
                      <b>{course.title}</b>
                      <small>
                        {levelLabels[course.level]}
                        {' · '}
                        {hasTimeline(course)
                          ? videoCount(course)
                          : course.status === 'soon'
                            ? 'قريبًا'
                            : 'متاح'}
                      </small>
                      <span aria-hidden="true">←</span>
                    </Link>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="muted">الكورسات بتتجهز، وكل فيديو هيبقى معاه شرح.</p>
            )}
            <Link className="btn btn--light btn--sm sketch" href="/courses">
              كل الكورسات ←
            </Link>
          </article>
          <article className="learn__soon">
            <Icon name="clock" size={22} />
            <p>
              <b>امتحانات على الـ Hub</b> — جاية في تحديث قريب.
            </p>
          </article>
        </div>
      </div>
    </section>
  );
}
