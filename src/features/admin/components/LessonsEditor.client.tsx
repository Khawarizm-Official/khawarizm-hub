'use client';

import { useEffect, useRef, useState } from 'react';
import type { FieldDefinition } from '@/shared/schema';
import type { Lesson } from '@/shared/types/domain';
import { Icon } from '@/shared/ui/Icon';
import { setInputValue } from '../lib/native-input';
import { useAdmin } from '../use-admin';

/** New videos are appended; existing ones keep the admin's title, note and position. */
export function mergeLessons(current: Lesson[], incoming: Lesson[]): Lesson[] {
  const known = new Set(current.map((lesson) => lesson.videoId));
  return [...current, ...incoming.filter((lesson) => !known.has(lesson.videoId))];
}

const asLessons = (value: unknown): Lesson[] => (Array.isArray(value) ? (value as Lesson[]) : []);

/** The course timeline: import from a playlist, explain each video, reorder. */
export function LessonsEditor({ field, value }: { field: FieldDefinition; value: unknown }) {
  const { api, toast, handleError } = useAdmin();
  const [lessons, setLessons] = useState<Lesson[]>(() => asLessons(value));
  const [videoUrl, setVideoUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [warning, setWarning] = useState('');
  const hidden = useRef<HTMLInputElement>(null);
  const first = useRef(true);
  const json = JSON.stringify(lessons);

  // Tell the form (dirty state) that the hidden value changed.
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (hidden.current) setInputValue(hidden.current, json);
  }, [json]);

  async function pull(url: string) {
    if (!url.trim()) {
      toast('الصق الرابط الأول', true);
      return;
    }
    setBusy(true);
    setWarning('');
    try {
      const result = await api.importPlaylist(url.trim());
      const added = mergeLessons(lessons, result.lessons).length - lessons.length;
      setLessons((list) => mergeLessons(list, result.lessons));
      setWarning(result.warning || '');
      toast(
        result.warning
          ? `اتضاف ${added} بس من غير المفتاح، شوف السبب تحت الزرار`
          : result.partial && result.source === 'feed'
          ? `اتضاف ${added}. من غير YOUTUBE_API_KEY يوتيوب بيدي ١٥ فيديو بس`
          : added
            ? `اتضاف ${added} فيديو`
            : 'مفيش فيديوهات جديدة',
      );
      setVideoUrl('');
    } catch (error) {
      handleError(error);
    } finally {
      setBusy(false);
    }
  }

  const change = (index: number, patch: Partial<Lesson>) =>
    setLessons((list) => list.map((item, i) => (i === index ? { ...item, ...patch } : item)));
  const move = (index: number, by: -1 | 1) =>
    setLessons((list) => {
      const target = index + by;
      if (target < 0 || target >= list.length) return list;
      const copy = list.slice();
      [copy[index], copy[target]] = [copy[target], copy[index]];
      return copy;
    });

  return (
    <div className="lessons">
      <input type="hidden" name={field.key} value={json} ref={hidden} readOnly />
      <div className="cluster">
        <button
          type="button"
          className="btn btn--sm sketch"
          disabled={busy}
          onClick={(event) => {
            const input = event.currentTarget.form?.elements.namedItem('playlistUrl');
            void pull(input instanceof HTMLInputElement ? input.value : '');
          }}
        >
          {busy ? 'بيسحب…' : 'اسحب الفيديوهات'}
        </button>
        <small className="counter">{lessons.length} فيديو</small>
      </div>

      {warning ? (
        <p className="lessons__warning" role="alert">
          {warning}. لحد ما تتصلّح، يوتيوب بيدي ١٥ فيديو بس.
        </p>
      ) : null}

      <ol className="lessons__list">
        {lessons.map((lesson, index) => (
          <li className="lessons__row" key={lesson.videoId}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`https://i.ytimg.com/vi/${lesson.videoId}/mqdefault.jpg`} alt="" />
            <div className="lessons__fields">
              <input
                className="input"
                value={lesson.title}
                maxLength={200}
                aria-label={`عنوان الفيديو ${index + 1}`}
                onChange={(event) => change(index, { title: event.target.value })}
              />
              <textarea
                className="input"
                rows={2}
                value={lesson.note}
                maxLength={500}
                placeholder="الفيديو ده فيه إيه؟"
                aria-label={`شرح الفيديو ${index + 1}`}
                onChange={(event) => change(index, { note: event.target.value })}
              />
            </div>
            <span className="list-editor__act">
              <button
                type="button"
                className="icon-btn"
                aria-label="فوق"
                disabled={index === 0}
                onClick={() => move(index, -1)}
              >
                ↑
              </button>
              <button
                type="button"
                className="icon-btn"
                aria-label="تحت"
                disabled={index === lessons.length - 1}
                onClick={() => move(index, 1)}
              >
                ↓
              </button>
              <button
                type="button"
                className="icon-btn icon-btn--bad"
                aria-label="حذف الفيديو"
                onClick={() => setLessons((list) => list.filter((_, i) => i !== index))}
              >
                <Icon name="close" size={16} />
              </button>
            </span>
          </li>
        ))}
      </ol>

      <div className="affix">
        <Icon name="link" size={20} />
        <input
          className="input"
          dir="ltr"
          value={videoUrl}
          placeholder="https://youtu.be/…"
          aria-label="رابط فيديو تضيفه لوحده"
          onChange={(event) => setVideoUrl(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== 'Enter') return;
            event.preventDefault();
            void pull(videoUrl);
          }}
        />
        <button
          type="button"
          className="btn btn--light btn--sm sketch"
          disabled={busy}
          onClick={() => void pull(videoUrl)}
        >
          + فيديو
        </button>
      </div>
    </div>
  );
}
