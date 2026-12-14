'use client';

import { useEffect, useState } from 'react';
import { arabicNumber } from '@/shared/lib/format';

/** How far this device got through a course, shown on its card. */
export function CourseProgress({ courseId, videoIds }: { courseId: string; videoIds: string[] }) {
  const [done, setDone] = useState(0);
  const ids = videoIds.join(',');

  useEffect(() => {
    try {
      const stored: unknown = JSON.parse(localStorage.getItem('hub.watched.' + courseId) || '[]');
      if (Array.isArray(stored)) {
        const known = new Set(ids.split(','));
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setDone(stored.filter((id) => known.has(String(id))).length);
      }
    } catch {
      // No stored progress to show.
    }
  }, [courseId, ids]);

  if (!done) return null;
  return (
    <div className="course-card__progress">
      <progress max={videoIds.length} value={done} aria-label="تقدمك في الكورس" />
      <span>
        {done === videoIds.length
          ? 'خلّصت المسار 🎉'
          : `شفت ${arabicNumber(done)} من ${arabicNumber(videoIds.length)}، كمّل`}
      </span>
    </div>
  );
}
