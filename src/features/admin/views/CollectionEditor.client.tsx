'use client';

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
  type CSSProperties,
} from 'react';
import { categoryColorVars } from '@/shared/config/category-colors';
import { resolveDeadlineStatus } from '@/shared/lib/dates';
import { isThumbnailKey, thumbnailPublicPath } from '@/shared/lib/thumbnails';
import { collections, taxonomy } from '@/shared/schema';
import type { CollectionName } from '@/shared/types/domain';
import { Icon } from '@/shared/ui/Icon';
import { AdminApiError } from '../api/admin-api';
import type { AdminItem } from '../api/api-types';
import { SchemaFields } from '../components/SchemaFields.client';
import { collectFormValues, focusFirstField } from '../lib/collect-form';
import { formatDateTime } from '../lib/format';
import { relativeDays } from '../lib/native-input';
import { useEscapeKey } from '../lib/use-escape-key';
import { useFocusTrap } from '../lib/use-focus-trap';
import {
  clearPendingThumbnailValues,
  resolvePendingThumbnailValues,
  ThumbnailUploadError,
  type ThumbnailUploadProgress,
} from '../lib/thumbnail-pending';
import { useAdmin } from '../use-admin';

interface CollectionEditorProps {
  name: CollectionName;
  /** The item being edited; `undefined` creates a new one. */
  item?: AdminItem;
  onSaved: () => void;
  /** Creating only: save, then open an empty form for the next one. */
  onSaveAndNew?: () => void;
}

type Values = Record<string, unknown>;

const MAX_PREVIEW_SUMMARY = 120;

/** What the visitor will see on the opportunity card, updated while you type. */
function OpportunityPreview({ values }: { values: Values }) {
  const type = taxonomy.types[String(values.type) as keyof typeof taxonomy.types];
  const status = taxonomy.statuses[String(values.status) as keyof typeof taxonomy.statuses];
  const funding = taxonomy.funding[String(values.funding) as keyof typeof taxonomy.funding];
  const deadlineStatus = resolveDeadlineStatus(values);
  const days = deadlineStatus === 'date' ? relativeDays(values.deadline) : null;
  const deadlineLabel = days ? days.label : taxonomy.deadlineStatuses[deadlineStatus];
  const summary = String(values.summary || '');
  const thumbnail = String(values.thumbnail || '');
  const categoryKey = Object.prototype.hasOwnProperty.call(
    taxonomy.types,
    String(values.type || ''),
  )
    ? (values.type as keyof typeof taxonomy.types)
    : 'grant';
  return (
    <aside
      className="live sketch fill-yellow"
      aria-label="معاينة الكارت"
      style={categoryColorVars(categoryKey) as CSSProperties}
    >
      <small className="live__label">كده الكارت هيظهر للزوار</small>
      <div className="live__media">
        {isThumbnailKey(thumbnail) ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={thumbnailPublicPath(thumbnail)} alt="معاينة صورة الكارت" />
        ) : (
          <span className="live__media-fallback">
            <Icon name={type?.icon || 'cap'} size={30} />
          </span>
        )}
      </div>
      <div className="cluster">
        {type ? <span className={'chip chip--sm bg-' + type.bg}>{type.label}</span> : null}
        {status ? <span className="chip chip--sm">{status}</span> : null}
        {funding && values.funding === 'free' ? (
          <span className="chip chip--sm bg-green">{funding}</span>
        ) : null}
        <span
          className={'chip chip--sm' + (days?.late ? ' bg-pink' : days?.soon ? ' bg-yellow' : '')}
        >
          {deadlineLabel}
        </span>
      </div>
      <p className="t-h4 live__title">{String(values.title || '') || 'عنوان الفرصة هيظهر هنا'}</p>
      {values.org ? <p className="muted t-small">{String(values.org)}</p> : null}
      {summary ? (
        <p className="t-small">
          {summary.length > MAX_PREVIEW_SUMMARY
            ? summary.slice(0, MAX_PREVIEW_SUMMARY) + '…'
            : summary}
        </p>
      ) : null}
    </aside>
  );
}

function uploadStatusText(progress: ThumbnailUploadProgress): string {
  const position =
    progress.imageCount && progress.imageCount > 1 && progress.imageIndex
      ? ` ${progress.imageIndex} من ${progress.imageCount}`
      : '';
  if (progress.phase === 'uploading') return `جاري رفع الصورة${position} — ${progress.percent}%`;
  if (progress.phase === 'processing') return `جاري تجهيز الصورة${position} على الخادم`;
  if (progress.phase === 'complete') return 'تم رفع الصور وحفظ الفرصة';
  return 'فشل رفع الصورة';
}

function thumbnailStorageLabel(storage?: string): string {
  if (storage === 'supabase') return 'Supabase Storage';
  if (storage === 'local') return 'التخزين المحلي';
  return '';
}

/** Side drawer with the schema-generated form of one item: sections, live preview, unsaved-changes guard. */
export function CollectionEditor({ name, item, onSaved, onSaveAndNew }: CollectionEditorProps) {
  const { api, toast, handleError, closeDrawer, confirm } = useAdmin();
  const definition = collections[name];
  const isNew = !item;
  const title = (isNew ? 'إضافة ' : 'تعديل ') + definition.singular;
  const formRef = useRef<HTMLFormElement>(null);
  const [baseline, setBaseline] = useState<string | null>(null);
  const submitMode = useRef<'close' | 'new'>('close');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<ThumbnailUploadProgress | null>(null);
  const [snapshot, setSnapshot] = useState<Values>({});
  const values = useMemo<Values>(() => item || {}, [item]);
  const hasPublished = definition.fields.some((field) => field.key === 'published');

  useFocusTrap(formRef);

  const read = useCallback(
    () => (formRef.current ? collectFormValues(formRef.current, definition.fields) : {}),
    [definition.fields],
  );

  // The first snapshot is the "clean" state; anything different afterwards is an unsaved change.
  useEffect(() => {
    const first = read();
    setBaseline(JSON.stringify(first));
    setSnapshot(first);
    const firstInput = formRef.current?.querySelector<HTMLElement>(
      'input:not([disabled]):not([type=hidden]):not([type=radio]),select:not([disabled]),textarea:not([disabled])',
    );
    firstInput?.focus();
  }, [read]);

  const dirty = baseline !== null && JSON.stringify(snapshot) !== baseline;
  const onEdit = () => setSnapshot(read());

  const requestClose = useCallback(async () => {
    const unsaved = baseline !== null && JSON.stringify(read()) !== baseline;
    if (
      unsaved &&
      !(await confirm({
        title: 'تقفل من غير حفظ؟',
        message: 'فيه تعديلات لسه متحفظتش، وهتضيع لو قفلت.',
        confirmLabel: 'اقفل وامسح التعديلات',
        cancelLabel: 'كمّل تعديل',
        danger: true,
      }))
    ) {
      return;
    }
    closeDrawer();
  }, [baseline, closeDrawer, confirm, read]);

  useEscapeKey(requestClose);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    const form = event.currentTarget;
    setSaving(true);
    try {
      const collected = collectFormValues(form, definition.fields);
      setUploadProgress(null);
      const body = await resolvePendingThumbnailValues(collected, setUploadProgress);
      if (item) await api.updateItem(name, item.id, body);
      else await api.createItem(name, body);
      clearPendingThumbnailValues(collected);
      closeDrawer();
      toast('اتحفظ');
      onSaved();
      if (submitMode.current === 'new') onSaveAndNew?.();
    } catch (error) {
      setSaving(false);
      if (error instanceof ThumbnailUploadError) {
        setErrors((current) => ({ ...current, [error.field]: error.message }));
        focusFirstField(form, { [error.field]: error.message });
        toast(error.message, true);
      } else if (error instanceof AdminApiError && error.status === 422) {
        const fieldErrors = error.fields || {};
        setErrors(fieldErrors);
        focusFirstField(form, fieldErrors);
        toast('راجع الحقول الحمرا', true);
      } else handleError(error);
    }
  }

  function onKeyDown(event: KeyboardEvent<HTMLFormElement>) {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
      event.preventDefault();
      submitMode.current = 'close';
      event.currentTarget.requestSubmit();
    }
  }

  const published = hasPublished ? !!snapshot.published : null;

  return (
    <>
      <div className="scrim" onClick={requestClose} />
      <form
        className="drawer"
        id="ef"
        noValidate
        role="dialog"
        aria-modal="true"
        aria-labelledby="drawer-title"
        ref={formRef}
        onSubmit={onSubmit}
        onInput={onEdit}
        onChange={onEdit}
        onKeyDown={onKeyDown}
      >
        <header className="drawer__head">
          <div className="drawer__title">
            <span className="icon-tile icon-tile--sm sketch">
              <Icon name={isNew ? 'plus' : definition.icon} size={22} />
            </span>
            <div>
              <h2 id="drawer-title" className="t-h4">
                {title}
              </h2>
              <small className="muted">
                {isNew
                  ? 'هتتحفظ كمسودة لحد ما تنشرها.'
                  : 'آخر تعديل: ' + formatDateTime(String(item?.updatedAt || ''))}
              </small>
            </div>
          </div>
          <div className="cluster">
            {name === 'opportunities' && item ? (
              <a
                className="lnk"
                href={'/opportunities/' + encodeURIComponent(item.id)}
                target="_blank"
                rel="noopener"
              >
                معاينة ↗
              </a>
            ) : null}
            <button type="button" className="icon-btn" aria-label="إغلاق" onClick={requestClose}>
              <Icon name="close" size={20} />
            </button>
          </div>
        </header>

        <div className="drawer__body">
          {uploadProgress ? (
            <div
              className={
                'thumbnail-upload-status' +
                (uploadProgress.phase === 'error' ? ' thumbnail-upload-status--error' : '')
              }
              role="status"
              aria-live="polite"
            >
              <div className="cluster between">
                <strong>{uploadStatusText(uploadProgress)}</strong>
                <span>{uploadProgress.phase === 'error' ? '—' : uploadProgress.percent + '%'}</span>
              </div>
              <progress
                max={100}
                value={uploadProgress.phase === 'error' ? 0 : uploadProgress.percent}
              />
              <small>
                جلسة الرفع:{' '}
                <code className="t-code" title={uploadProgress.sessionId}>
                  {uploadProgress.sessionId.slice(0, 8)}
                </code>
                {uploadProgress.storage
                  ? ' · ' + thumbnailStorageLabel(uploadProgress.storage)
                  : ''}
              </small>
            </div>
          ) : null}
          {name === 'opportunities' ? <OpportunityPreview values={snapshot} /> : null}
          <SchemaFields
            fields={definition.fields}
            values={values}
            errors={errors}
            sections={definition.sections}
          />
        </div>

        <footer className="drawer__foot">
          <span className="drawer__state" aria-live="polite">
            {dirty ? <span className="dot dot--warn" /> : <span className="dot" />}
            {dirty ? 'فيه تعديلات لسه متحفظتش' : 'مفيش تعديلات'}
            {published !== null ? (
              <span className={'chip chip--sm ' + (published ? 'bg-green' : '')}>
                {published ? 'منشور' : 'مسودة'}
              </span>
            ) : null}
          </span>
          <div className="cluster">
            <button type="button" className="btn btn--light sketch" onClick={requestClose}>
              إلغاء
            </button>
            {isNew && onSaveAndNew ? (
              <button
                className="btn btn--light sketch"
                type="submit"
                disabled={saving}
                onClick={() => {
                  submitMode.current = 'new';
                }}
              >
                حفظ وإضافة واحدة تانية
              </button>
            ) : null}
            <button
              className="btn sketch"
              type="submit"
              disabled={saving}
              onClick={() => {
                submitMode.current = 'close';
              }}
              title="Ctrl + S"
            >
              {uploadProgress?.phase === 'uploading'
                ? `جاري رفع الصورة${
                    uploadProgress.imageCount && uploadProgress.imageCount > 1
                      ? ` ${uploadProgress.imageIndex} من ${uploadProgress.imageCount}`
                      : ''
                  } ${uploadProgress.percent}%`
                : uploadProgress?.phase === 'processing'
                  ? 'جاري المعالجة...'
                  : saving
                    ? 'بنحفظ...'
                    : 'حفظ'}
            </button>
          </div>
        </footer>
      </form>
    </>
  );
}
