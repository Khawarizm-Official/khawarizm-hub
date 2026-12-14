import { getPublicData } from '@/server/content/public-data';
import { getLiveCourses } from '@/server/youtube/live-courses';
import { createPageMetadata } from '@/shared/seo/create-metadata';
import { hasTimeline } from './course-model';

export async function findCourse(id: string) {
  const courses = await getLiveCourses();
  return courses.find((course) => course.id === id && hasTimeline(course));
}

export async function listCourseParams() {
  const data = await getPublicData();
  return data.courses.filter(hasTimeline).map((course) => ({ id: course.id }));
}

export async function buildCourseMetadata(id: string) {
  const course = await findCourse(id);
  return createPageMetadata({
    title: course?.title || 'كورس',
    description: course?.description || 'تايم لاين الكورس فيديو بفيديو على مجتمع خوارزم.',
    path: '/courses/' + encodeURIComponent(id),
  });
}
