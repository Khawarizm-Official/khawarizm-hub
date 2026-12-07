'use client';

import { useRef, useState } from 'react';
import { collections } from '@/shared/schema';
import type { CollectionName } from '@/shared/types/domain';
import { Icon } from '@/shared/ui/Icon';
import type { AdminItem } from '../api/api-types';
import { formatDateTime } from '../lib/format';
import { useEscapeKey } from '../lib/use-escape-key';
import { useFocusTrap } from '../lib/use-focus-trap';
import { useAdmin } from '../use-admin';

interface CollectionViewerProps {
  name: CollectionName;
  item: AdminItem;
  /** Called after a status change or a delete so the list can refresh. */
  onChanged: () => void;
}

const isLongField = (type: string) => type === 'textarea' || type === 'lines';

/**
 * Read-only drawer for collections the admin cannot create (`noCreate`, currently the suggestion
 * inbox). The submitted content is never editable; only its status can move forward.
 */
export function CollectionViewer({ name, item, onChanged }: CollectionViewerProps) {
  const { api, toast, handleError, closeDrawer, confirm } = useAdmin();
  const definition = collections[name];
  const box = useRef<HTMLDivElement>(null);
  const statusField = definition.fields.find((field) => field.key === 'status' && !field.readonly);
  const [status, setStatus] = useState(String(item.status ?? statusField?.defaultValue ?? ''));
  const [saving, setSaving] = useState(false);

  useFocusTrap(box);
  useEscapeKey(closeDrawer);

  const readonlyFields = definition.fields.filter(
    (field) => field.readonly && field.key !== 'status',
  );

  async function changeStatus(value: string) {
    if (!statusField || saving) return;
    const previous = status;
    setStatus(value);
    setSaving(true);
    try {
      await api.updateItem(name, item.id, { status: value });
      toast('اتحدثت الحالة');
      onChanged();
    } catch (error) {
      setStatus(previous);
      handleError(error);
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    const label = String(item[definition.titleField] || 'الاقتراح').slice(0, 60);
    const ok = await confirm({
      title: 'تحذف "' + label + '"؟',
      message: 'الحذف نهائي ومفيش رجوع.',
      confirmLabel: 'احذف',
      danger: true,
    });
    if (!ok) return;
    try {
      await api.deleteItem(name, item.id);
      closeDrawer();
      toast('اتحذف');
      onChanged();
    } catch (error) {
      handleError(error);
    }
  }

  const kindField = definition.fields.find((field) => field.key === 'kind');
  const kind = kindField?.options?.[String(item.kind)];

  return (
    <>
      <div className="scrim" onClick={closeDrawer} />
      <div
        className="drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby="drawer-title"
        ref={box}
      >
        <header className="drawer__head">
          <div className="drawer__title">
            <span className="icon-tile icon-tile--sm sketch fill-yellow">
              <Icon name={definition.icon} size={22} />
            </span>
            <div>
              <h2 id="drawer-title" className="t-h4">
                اقتراح من {String(item.name || 'زائر')}
              </h2>
              <small className="muted">وصل في {formatDateTime(String(item.createdAt || ''))}</small>
            </div>
          </div>
          <button type="button" className="icon-btn" aria-label="إغلاق" onClick={closeDrawer}>
            <Icon name="close" size={20} />
          </button>
        </header>

        <div className="drawer__body">
          <div className="viewer__badges">
            {kind ? <span className="chip chip--sm bg-blue">{kind}</span> : null}
            {statusField ? (
              <span className={'chip chip--sm' + (status === 'done' ? ' bg-green' : '')}>
                {statusField.options?.[status] || status}
              </span>
            ) : null}
          </div>

          {readonlyFields.map((field) => {
            const value = item[field.key];
            if (value == null || value === '') return null;
            if (isLongField(field.type)) {
              return (
                <section className="viewer__block" key={field.key}>
                  <h3 className="viewer__label">{field.label}</h3>
                  <p className="viewer__text sketch">{String(value)}</p>
                </section>
              );
            }
            const label = field.options?.[String(value)] || String(value);
            return (
              <div className="viewer__meta" key={field.key}>
                <span className="viewer__label">{field.label}</span>
                <span className="viewer__value">{label}</span>
              </div>
            );
          })}

          {statusField ? (
            <div className="field viewer__status">
              <label htmlFor="viewer-status">الحالة</label>
              <select
                id="viewer-status"
                className="input"
                value={status}
                disabled={saving}
                onChange={(event) => changeStatus(event.target.value)}
              >
                {Object.entries(statusField.options || {}).map(([value, label]) => (
                  <option value={value} key={value}>
                    {label}
                  </option>
                ))}
              </select>
              <small className="hint">الحالة بتتحدث لوحدها أول ما تختار.</small>
            </div>
          ) : null}
        </div>

        <footer className="drawer__foot">
          <span className="drawer__state">
            <span className="dot" aria-hidden="true" />
            المحتوى وصل من الزائر ومش قابل للتعديل
          </span>
          <div className="cluster">
            <button type="button" className="btn btn--light sketch" onClick={closeDrawer}>
              إغلاق
            </button>
            <button type="button" className="btn btn--light sketch" onClick={remove}>
              حذف
            </button>
          </div>
        </footer>
      </div>
    </>
  );
}
