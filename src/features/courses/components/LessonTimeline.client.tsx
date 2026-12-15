'use client';

import { Fragment, useEffect, useState, type CSSProperties } from 'react';
import { arabicNumber, compactNumber } from '@/shared/lib/format';
import { Markdown } from '@/shared/lib/markdown';
import type { CourseSection, Lesson } from '@/shared/types/domain';
import { Icon } from '@/shared/ui/Icon';
import { videoThumbnail } from '../course-model';

const storageKey = (courseId: string) => 'hub.watched.' + courseId;

/** The course path. "Watched" marks stay on this device only, so people can pick up where they left. */
export function LessonTimeline({
  courseId,
  lessons,
  sections = [],
  stats = {},
}: {
  courseId: string;
  lessons: Lesson[];
  sections?: CourseSection[];
  stats?: Record<string, { views: number; likes: number | null }>;
}) {
  const [watched, setWatched] = useState<string[]>([]);
  const [playing, setPlaying] = useState<string | null>(null);

  useEffect(() => {
    try {
      const stored: unknown = JSON.parse(localStorage.getItem(storageKey(courseId)) || '[]');
      if (Array.isArray(stored)) setWatched(stored.map(String));
    } catch {
      // Private mode or blocked storage: progress simply is not remembered.
    }
  }, [courseId]);

  function toggle(videoId: string) {
    setWatched((current) => {
      const next = current.includes(videoId)
        ? current.filter((id) => id !== videoId)
        : [...current, videoId];
      try {
        localStorage.setItem(storageKey(courseId), JSON.stringify(next));
      } catch {
        // Keep the in-memory marks.
      }
      return next;
    });
  }

  const done = lessons.filter((lesson) => watched.includes(lesson.videoId)).length;

  return (
    <section className="container section--tight" aria-label="فيديوهات الكورس">
      <div className="course-progress">
        <span>
          خلّصت {arabicNumber(done)} من {arabicNumber(lessons.length)}
        </span>
        <span className="course-progress__bar">
          <span style={{ '--progress': `${(done / lessons.length) * 100}%` } as CSSProperties} />
        </span>
      </div>
      <ol className="timeline">
        {lessons.map((lesson, index) => {
          const isDone = watched.includes(lesson.videoId);
          const numbers = stats[lesson.videoId];
          const section = sections.find((entry) => entry.id === lesson.sectionId);
          const previous = lessons[index - 1];
          const startsSection = !!section && (!previous || previous.sectionId !== lesson.sectionId);
          return (
            <Fragment key={lesson.videoId}>
              {startsSection && section ? (
                <li className="timeline__section">
                  <strong>{section.title}</strong>
                  {section.note ? <span className="muted">{section.note}</span> : null}
                </li>
              ) : null}
            <li className="timeline__item" data-done={isDone}>
              <span className="timeline__node" aria-hidden="true">
                {isDone ? <Icon name="check" size={20} stroke={3} /> : arabicNumber(index + 1)}
              </span>
              <article className="lesson card sketch">
                <div className="lesson__media">
                  {playing === lesson.videoId ? (
                    <iframe
                      src={`https://www.youtube-nocookie.com/embed/${lesson.videoId}?autoplay=1&rel=0`}
                      title={lesson.title}
                      allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
                      allowFullScreen
                    />
                  ) : (
                    <button
                      type="button"
                      aria-label={'شغّل: ' + lesson.title}
                      onClick={() => setPlaying(lesson.videoId)}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={videoThumbnail(lesson.videoId)} alt="" loading="lazy" />
                      <span className="lesson__play" aria-hidden="true">
                        ▶
                      </span>
                    </button>
                  )}
                </div>
                <div className="lesson__body">
                  <h2 className="t-h4">{lesson.title}</h2>
                  {lesson.note ? <p className="muted">{lesson.note}</p> : null}
                  {lesson.description ? (
                    <details className="lesson__more">
                      <summary>اقرأ الشرح</summary>
                      <Markdown text={lesson.description} />
                    </details>
                  ) : null}
                  {lesson.resources && lesson.resources.length ? (
                    <ul className="lesson__files">
                      {lesson.resources.map((file) => (
                        <li key={file.url}>
                          <a href={file.url} target="_blank" rel="noopener noreferrer">
                            <span className="chip">{file.kind}</span> {file.title} ↗
                          </a>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                  {numbers ? (
                    <p className="lesson__stats">
                      <span>
                        <Icon name="eye" size={16} stroke={2.2} />
                        {compactNumber(numbers.views)} مشاهدة
                      </span>
                      {numbers.likes ? (
                        <span>
                          <Icon name="heart" size={16} stroke={2.2} />
                          {compactNumber(numbers.likes)} إعجاب
                        </span>
                      ) : null}
                    </p>
                  ) : null}
                  <div className="cluster">
                    <button
                      type="button"
                      className={'chip lesson__done' + (isDone ? ' bg-green' : '')}
                      aria-pressed={isDone}
                      onClick={() => toggle(lesson.videoId)}
                    >
                      {isDone ? 'شفته ✓' : 'علّم إني شفته'}
                    </button>
                    <a
                      href={`https://www.youtube.com/watch?v=${lesson.videoId}`}
                      target="_blank"
                      rel="noopener"
                    >
                      افتح على يوتيوب ↗
                    </a>
                  </div>
                </div>
              </article>
            </li>
            </Fragment>
          );
        })}
      </ol>
    </section>
  );
}
