'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { settings as settingsSchema } from '@/shared/schema';
import type { AdminSettings, YoutubePreview } from '../api/api-types';
import { AdminApiError } from '../api/admin-api';
import { AdminHead } from '../components/AdminHead.client';
import { PanelSkeleton, Skeleton } from '../components/Skeleton.client';
import { SchemaFields } from '../components/SchemaFields.client';
import { collectFormValues, focusFirstField } from '../lib/collect-form';
import { formatShortDate } from '../lib/format';
import { useAdmin } from '../use-admin';

const fields = settingsSchema.youtube.fields;

type PreviewState =
  | { status: 'loading' }
  | { status: 'ready'; video: YoutubePreview }
  | { status: 'error'; message: string };

function PreviewBox({ state }: { state: PreviewState }) {
  if (state.status === 'loading') {
    return (
      <div className="panel sketch">
        <div className="preview">
          <Skeleton w={260} h={146} r={10} />
          <div style={{ flex: 1, minWidth: 200 }}>
            <Skeleton w="80%" h={24} style={{ marginBottom: 12 }} />
            <Skeleton w="50%" h={16} />
          </div>
        </div>
      </div>
    );
  }
  if (state.status === 'error') {
    return (
      <div className="panel sketch">
        <p className="note note--bad">{state.message}</p>
      </div>
    );
  }
  const video = state.video;
  return (
    <div className="panel sketch">
      <h2 className="t-h4">هيظهر كده:</h2>
      <div className="preview">
        {video.id ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img alt="" src={`https://i.ytimg.com/vi/${video.id}/hqdefault.jpg`} />
        ) : null}
        <div>
          <p className="t-h4" style={{ margin: '0 0 6px' }}>
            {video.title}
          </p>
          <p className="muted">
            {video.channelTitle || ''}
            {video.publishedAt ? ' · ' + formatShortDate(video.publishedAt) : ''}
          </p>
          <p className="mt-1">
            <span className="chip">{video.mode === 'pinned' ? 'فيديو مثبّت' : 'آخر فيديو'}</span>{' '}
            {video.isShort ? <span className="chip bg-yellow">شورت</span> : null}
          </p>
        </div>
      </div>
    </div>
  );
}

function YoutubeForm({ settings }: { settings: AdminSettings }) {
  const { api, toast, handleError } = useAdmin();
  const formRef = useRef<HTMLFormElement>(null);
  const [mode, setMode] = useState<string>(settings.youtube.mode);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [preview, setPreview] = useState<PreviewState | null>(null);
  const pinned = mode === 'pinned';

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    try {
      await api.saveSettings({ youtube: collectFormValues(form, fields) });
      toast('اتحفظ');
    } catch (error) {
      if (error instanceof AdminApiError && error.status === 422) {
        setErrors(error.fields || {});
        focusFirstField(form, error.fields || {});
      }
      handleError(error);
    }
  }

  async function showPreview() {
    const form = formRef.current;
    if (!form) return;
    setPreview({ status: 'loading' });
    try {
      const video = await api.previewYoutube(collectFormValues(form, fields));
      setPreview({ status: 'ready', video });
    } catch (error) {
      setPreview({
        status: 'error',
        message: error instanceof Error ? error.message : String(error),
      });
    }
  }

  return (
    <>
      <form
        className="panel sketch"
        id="yf"
        noValidate
        ref={formRef}
        onSubmit={onSubmit}
        onChange={(event) => {
          const target = event.target;
          if (target instanceof HTMLSelectElement && target.name === 'mode') setMode(target.value);
        }}
      >
        <SchemaFields
          fields={fields}
          values={settings.youtube}
          errors={errors}
          hiddenKeys={pinned ? ['channel', 'hideShorts'] : ['pinned']}
        />
        <div className="cluster">
          <button className="btn sketch" type="submit">
            حفظ
          </button>
          <button type="button" className="btn btn--light sketch" id="yp" onClick={showPreview}>
            معاينة النتيجة
          </button>
        </div>
      </form>
      {preview ? <PreviewBox state={preview} /> : null}
    </>
  );
}

export function YouTubeView() {
  const { api, handleError } = useAdmin();
  const [settings, setSettings] = useState<AdminSettings | null>(null);

  useEffect(() => {
    api.getSettings().then(setSettings).catch(handleError);
  }, [api, handleError]);

  return (
    <>
      <AdminHead title="فيديو الصفحة الرئيسية" />
      {settings ? (
        <>
          <p className="muted" style={{ marginBottom: 20 }}>
            اختار إن الكارت في الرئيسية يعرض دايمًا آخر فيديو نزل على القناة، أو فيديو معين إنت
            بتحدده. التغيير بيظهر للزوار خلال دقايق.
          </p>
          <YoutubeForm settings={settings} />
        </>
      ) : (
        <PanelSkeleton />
      )}
    </>
  );
}
