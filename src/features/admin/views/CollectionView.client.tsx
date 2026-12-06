'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { collections, type CollectionDefinition } from '@/shared/schema';
import type { CollectionName } from '@/shared/types/domain';
import { Icon } from '@/shared/ui/Icon';
import type { AdminItem } from '../api/api-types';
import { AdminHead } from '../components/AdminHead.client';
import { formatShortDate } from '../lib/format';
import { useAdmin } from '../use-admin';
import { CollectionEditor } from './CollectionEditor.client';

const OPEN_NEW_DELAY_MS = 150;
const MAX_TITLE_LENGTH = 90;

const hasPublishedField = (definition: CollectionDefinition) =>
  definition.fields.some((field) => field.key === 'published');

function filterChoices(definition: CollectionDefinition): [string, string][] {
  if (hasPublishedField(definition)) {
    return [
      ['all', 'الكل'],
      ['yes', 'منشور'],
      ['no', 'مسودة'],
    ];
  }
  const status = definition.fields.find((field) => field.key === 'status');
  return [['all', 'الكل'], ...Object.entries(status?.options || {})];
}

function Badge({
  definition,
  item,
  field,
}: {
  definition: CollectionDefinition;
  item: AdminItem;
  field: string;
}) {
  if (field === 'published') {
    return (
      <span className={'chip ' + (item.published ? 'bg-green' : '')}>
        {item.published ? 'منشور' : 'مسودة'}
      </span>
    );
  }
  const options = definition.fields.find((f) => f.key === field)?.options;
  const label = options && options[String(item[field])];
  return label ? <span className="chip chip--sm">{label}</span> : null;
}

interface ItemRowProps {
  definition: CollectionDefinition;
  item: AdminItem;
  onAction: (action: 'edit' | 'toggle' | 'dup' | 'del', item: AdminItem) => void;
}

function ItemRow({ definition, item, onAction }: ItemRowProps) {
  let title = String(item[definition.titleField] || '(بدون عنوان)');
  if (title.length > MAX_TITLE_LENGTH) title = title.slice(0, MAX_TITLE_LENGTH) + '…';
  return (
    <article className="row sketch" data-id={item.id}>
      <div className="row__main">
        <h3 className="t-h4">{title}</h3>
        <div className="cluster">
          {definition.badges.map((field) => (
            <Badge key={field} definition={definition} item={item} field={field} />
          ))}
          {definition.meta.map((field) =>
            item[field] ? (
              <span className="muted t-small" key={field}>
                {formatShortDate(item[field])}
              </span>
            ) : null,
          )}
        </div>
      </div>
      <div className="row__act">
        <button type="button" className="lnk" onClick={() => onAction('edit', item)}>
          {definition.noCreate ? 'فتح' : 'تعديل'}
        </button>
        {hasPublishedField(definition) ? (
          <button type="button" className="lnk" onClick={() => onAction('toggle', item)}>
            {item.published ? 'إخفاء' : 'نشر'}
          </button>
        ) : null}
        {definition.noCreate ? null : (
          <button type="button" className="lnk" onClick={() => onAction('dup', item)}>
            نسخ
          </button>
        )}
        <button type="button" className="lnk lnk--bad" onClick={() => onAction('del', item)}>
          حذف
        </button>
      </div>
    </article>
  );
}

interface CollectionViewProps {
  name: CollectionName;
  /** Open the "new item" drawer right after the view appears. */
  startWithNew?: boolean;
}

/** The list of one collection with search, filters and row actions. */
export function CollectionView({ name, startWithNew }: CollectionViewProps) {
  const { api, toast, handleError, refreshBadges, openDrawer } = useAdmin();
  const definition = collections[name];
  const published = hasPublishedField(definition);
  const [items, setItems] = useState<AdminItem[] | null>(null);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');

  const reload = useCallback(() => {
    return api.listItems(name).then(setItems).catch(handleError);
  }, [api, handleError, name]);

  useEffect(() => {
    reload();
  }, [reload]);

  const openEditor = useCallback(
    (item?: AdminItem) =>
      openDrawer(
        <CollectionEditor
          name={name}
          item={item}
          onSaved={() => {
            reload().then(refreshBadges);
          }}
        />,
      ),
    [name, openDrawer, reload, refreshBadges],
  );

  useEffect(() => {
    if (!startWithNew) return;
    const timer = setTimeout(() => openEditor(), OPEN_NEW_DELAY_MS);
    return () => clearTimeout(timer);
  }, [startWithNew, openEditor]);

  const visible = useMemo(
    () =>
      (items || []).filter((item) => {
        if (query && JSON.stringify(item).toLowerCase().indexOf(query) < 0) return false;
        if (filter === 'all') return true;
        return published ? (filter === 'yes') === !!item.published : item.status === filter;
      }),
    [items, query, filter, published],
  );

  async function runAction(action: 'edit' | 'toggle' | 'dup' | 'del', item: AdminItem) {
    const refresh = () => reload().then(refreshBadges);
    try {
      if (action === 'edit') return openEditor(item);
      if (action === 'toggle') {
        await api.updateItem(name, item.id, { published: !item.published });
        toast(item.published ? 'اتخبّت من الموقع' : 'اتنشرت على الموقع');
        return refresh();
      }
      if (action === 'dup') {
        const copy: Record<string, unknown> = {};
        for (const field of definition.fields)
          if (!field.readonly) copy[field.key] = item[field.key];
        copy[definition.titleField] = (copy[definition.titleField] || '') + ' (نسخة)';
        copy.published = false;
        await api.createItem(name, copy);
        toast('اتعمل نسخة كمسودة');
        return refresh();
      }
      if (window.confirm('متأكد إنك عايز تحذف؟ مفيش رجوع.')) {
        await api.deleteItem(name, item.id);
        toast('اتحذف');
        return refresh();
      }
    } catch (error) {
      handleError(error);
    }
  }

  return (
    <>
      <AdminHead title={definition.label}>
        {definition.noCreate ? null : (
          <button type="button" className="btn sketch" id="add" onClick={() => openEditor()}>
            + إضافة {definition.singular}
          </button>
        )}
      </AdminHead>
      <div className="toolbar">
        <label className="search sketch">
          <Icon name="search" size={20} />
          <span className="visually-hidden">بحث</span>
          <input
            type="search"
            id="q"
            placeholder="ابحث..."
            onChange={(event) => setQuery(event.target.value.toLowerCase())}
          />
        </label>
        <div className="choice" id="flt">
          {filterChoices(definition).map(([value, label]) => (
            <span key={value} style={{ display: 'contents' }}>
              <input
                type="radio"
                name="flt"
                id={'fl-' + value}
                value={value}
                checked={filter === value}
                onChange={() => setFilter(value)}
              />
              <label className="chip" htmlFor={'fl-' + value}>
                {label}
              </label>
            </span>
          ))}
        </div>
      </div>
      <div id="list" className="stack-list">
        {items === null ? (
          <div className="card sketch">
            <div className="skeleton" style={{ height: 28, width: '50%' }} />
          </div>
        ) : visible.length ? (
          visible.map((item) => (
            <ItemRow key={item.id} definition={definition} item={item} onAction={runAction} />
          ))
        ) : (
          <div className="empty card sketch">
            <Icon name="search" size={48} />
            <h3 className="t-h3">مفيش حاجة هنا</h3>
            <p className="muted">
              جرّب تغيّر البحث أو الفلتر
              {definition.noCreate ? '.' : '، أو ضيف ' + definition.singular + ' جديد.'}
            </p>
          </div>
        )}
      </div>
    </>
  );
}
