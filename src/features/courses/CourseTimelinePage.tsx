import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getVideoStats } from '@/server/youtube/stats';
import { safeUrl } from '@/shared/lib/format';
import { levelLabels, videoCount } from './course-model';
import { findCourse } from './course-params';
import { LessonTimeline } from './components/LessonTimeline.client';

/** /courses/:id — every video of the course, in order, with what it covers. */
export async function CourseTimelinePage({ params }: { params: Promise<{ id: string }> }) {
  const course = await findCourse((await params).id);
  if (!course) notFound();
  const stats = await getVideoStats((course.lessons || []).map((lesson) => lesson.videoId));
  return (
    <main id="main">
      <header className="container course-head">
        <Link className="course-head__back" href="/courses">
          → كل الكورسات
        </Link>
        <h1 className="t-h2">{course.title}</h1>
        {course.description ? <p className="t-body-lg muted">{course.description}</p> : null}
        <div className="cluster">
          {levelLabels[course.level] ? (
            <span className="chip bg-blue">{levelLabels[course.level]}</span>
          ) : null}
          <span className="chip bg-yellow">{videoCount(course)}</span>
          {course.duration ? <span className="chip">{course.duration}</span> : null}
          {course.playlistUrl ? (
            <a className="btn btn--light btn--sm sketch" href={safeUrl(course.playlistUrl)}>
              القائمة على يوتيوب ↗
            </a>
          ) : null}
        </div>
      </header>
      <LessonTimeline courseId={course.id} lessons={course.lessons || []}
        sections={course.sections || []}
        stats={stats}
      />
    </main>
  );
}
