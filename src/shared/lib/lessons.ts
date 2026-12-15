import type { Lesson } from '@/shared/types/domain';

/**
 * Joins the saved lessons with what the playlist holds now. Text the admin wrote always wins.
 * With `follow`, the order is the playlist's and saved videos that are not in it go last
 * (added by hand); without it, the saved order stays and new videos are added at the end.
 */
export function syncLessons(saved: Lesson[], incoming: Lesson[], follow: boolean): Lesson[] {
  const byId = new Map(saved.map((lesson) => [lesson.videoId, lesson]));
  if (!follow) return [...saved, ...incoming.filter((lesson) => !byId.has(lesson.videoId))];
  const listed = new Set(incoming.map((lesson) => lesson.videoId));
  return [
    ...incoming.map((lesson) => {
      const own = byId.get(lesson.videoId);
      if (!own) return lesson;
      // Everything the admin wrote (title, notes, description, section, resources) wins.
      return { ...lesson, ...own, title: own.title || lesson.title, note: own.note || lesson.note };
    }),
    ...saved.filter((lesson) => !listed.has(lesson.videoId)),
  ];
}
