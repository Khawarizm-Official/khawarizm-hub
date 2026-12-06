'use client';

import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { collections } from '@/shared/schema';
import type { CollectionName } from '@/shared/types/domain';
import { AdminApiError } from '../api/admin-api';
import type { AdminItem } from '../api/api-types';
import { SchemaFields } from '../components/SchemaFields.client';
import { collectFormValues, focusFirstField } from '../lib/collect-form';
import { useEscapeKey } from '../lib/use-escape-key';
import { useAdmin } from '../use-admin';

interface CollectionEditorProps {
  name: CollectionName;
  /** The item being edited; `undefined` creates a new one. */
  item?: AdminItem;
  onSaved: () => void;
}

/** Side drawer with the schema-generated form of one item. */
export function CollectionEditor({ name, item, onSaved }: CollectionEditorProps) {
  const { api, toast, handleError, closeDrawer } = useAdmin();
  const definition = collections[name];
  const isNew = !item;
  const title = (isNew ? 'إضافة ' : 'تعديل ') + definition.singular;
  const formRef = useRef<HTMLFormElement>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  useEscapeKey(closeDrawer);
  useEffect(() => {
    const first = formRef.current?.querySelector<HTMLElement>(
      'input:not([disabled]),select:not([disabled]),textarea:not([disabled])',
    );
    if (first) first.focus();
  }, []);

  const onSubmit = useCallback(
    async (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      const form = event.currentTarget;
      setSaving(true);
      const values = collectFormValues(form, definition.fields);
      try {
        if (item) await api.updateItem(name, item.id, values);
        else await api.createItem(name, values);
        closeDrawer();
        toast('اتحفظ');
        onSaved();
      } catch (error) {
        setSaving(false);
        if (error instanceof AdminApiError && error.status === 422) {
          const fieldErrors = error.fields || {};
          setErrors(fieldErrors);
          focusFirstField(form, fieldErrors);
          toast('راجع الحقول الحمرا', true);
        } else handleError(error);
      }
    },
    [api, closeDrawer, definition.fields, handleError, item, name, onSaved, toast],
  );

  return (
    <>
      <div className="scrim" onClick={closeDrawer} />
      <form
        className="drawer"
        id="ef"
        noValidate
        aria-label={title}
        ref={formRef}
        onSubmit={onSubmit}
      >
        <div className="drawer__head">
          <h2 className="t-h4">{title}</h2>
          <span>
            {name === 'opportunities' && item ? (
              <a
                className="lnk"
                href={'/opportunities/' + encodeURIComponent(item.id)}
                target="_blank"
                rel="noopener"
              >
                معاينة ↗
              </a>
            ) : null}{' '}
            <button type="button" className="lnk" onClick={closeDrawer}>
              إغلاق
            </button>
          </span>
        </div>
        <SchemaFields fields={definition.fields} values={item || {}} errors={errors} />
        <div className="drawer__foot">
          <button className="btn sketch" type="submit" disabled={saving}>
            حفظ
          </button>
          <button type="button" className="btn btn--light sketch" onClick={closeDrawer}>
            إلغاء
          </button>
        </div>
      </form>
    </>
  );
}
