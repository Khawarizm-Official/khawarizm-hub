import { cache } from 'react';
import { messageOf } from '@/server/api/http';
import { getPublicData } from '@/server/content/public-data';
import { syncLessons } from '@/shared/lib/lessons';
import type { Course } from '@/shared/types/domain';
import { importLessons, parsePlaylistId } from './playlist';

/** A new upload shows on the site within this long, without anyone opening the admin. */
const REFRESH_SECONDS = 10 * 60;

async function withPlaylist(course: Course): Promise<Course> {
  if (course.autoSync === 'manual' || !parsePlaylistId(course.playlistUrl)) return course;
  try {
    const live = await importLessons(course.playlistUrl, {
      order: course.lessonOrder,
      cacheSeconds: REFRESH_SECONDS,
    });
    return { ...course, lessons: syncLessons(course.lessons || [], live.lessons, !live.partial) };
  } catch (error) {
    console.error('playlist sync unavailable:', messageOf(error));
    return course;
  }
}

/** The published courses with their playlists as they are on YouTube now. */
export const getLiveCourses = cache(async (): Promise<Course[]> => {
  const data = await getPublicData();
  if (!data.live) return data.courses;
  return Promise.all(data.courses.map(withPlaylist));
});
