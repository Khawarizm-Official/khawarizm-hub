import Link from 'next/link';
import { safeUrl } from '@/shared/lib/format';
import type { Course } from '@/shared/types/domain';
import { Icon } from '@/shared/ui/Icon';
import { CourseProgress } from './CourseProgress.client';
import { hasTimeline, levelLabels, videoCount, videoThumbnail } from '../course-model';

export function Courses({ courses = [] }: { courses?: Course[] }) {
  if (!courses.length) {
    return (
      <div className="empty card sketch mt-3">
        <Icon name="book" size={54} stroke={1.8} />
        <h3 className="t-h3">أول كورس جاي قريب</h3>
        <p className="muted">تابع القناة والجروبات عشان تعرف أول ما ينزل.</p>
      </div>
    );
  }
  return (
    <div className="grid grid--3 mt-3">
      {courses.map((course) => {
        const timeline = hasTimeline(course);
        const open = timeline || course.status === 'open';
        return (
          <article className="card sketch lift course-card" key={course.id}>
            {timeline ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                className="course-card__cover"
                src={videoThumbnail(course.lessons![0].videoId)}
                alt=""
                loading="lazy"
              />
            ) : null}
            <div className="cluster">
              <span className={`chip bg-${open ? 'green' : 'yellow'}`}>
                <Icon name={open ? 'check' : 'clock'} size={16} stroke={2.2} />
                {open ? 'متاح' : 'قريبًا'}
              </span>
              {timeline ? <span className="chip bg-blue">{videoCount(course)}</span> : null}
            </div>
            <h3 className="t-h4 card__title">{course.title}</h3>
            {levelLabels[course.level] ? (
              <p className="muted">المستوى: {levelLabels[course.level]}</p>
            ) : null}
            {course.duration ? <p className="muted">المدة: {course.duration}</p> : null}
            {course.description ? <p className="muted mt-1">{course.description}</p> : null}
            {timeline ? (
              <CourseProgress
                courseId={course.id}
                videoIds={course.lessons!.map((lesson) => lesson.videoId)}
              />
            ) : null}
            {timeline ? (
              <Link className="btn sketch mt-2" href={'/courses/' + encodeURIComponent(course.id)}>
                ابدأ المسار ←
              </Link>
            ) : open && course.url ? (
              <a className="btn sketch mt-2" href={safeUrl(course.url)} rel="noopener">
                ابدأ الكورس ←
              </a>
            ) : null}
          </article>
        );
      })}
    </div>
  );
}
