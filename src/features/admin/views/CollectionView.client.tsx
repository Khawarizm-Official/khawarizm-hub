'use client';

import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { resolveDeadlineStatus } from '@/shared/lib/dates';
import { collections, taxonomy, type CollectionDefinition } from '@/shared/schema';
import type { CollectionName } from '@/shared/types/domain';
import { Icon } from '@/shared/ui/Icon';
import type { AdminItem } from '../api/api-types';
import { AdminHead } from '../components/AdminHead.client';
import { ListSkeleton } from '../components/Skeleton.client';
import { formatShortDate } from '../lib/format';
import { relativeDays } from '../lib/native-input';
import { useAdmin } from '../use-admin';
import { CollectionEditor } from './CollectionEditor.client';
import { CollectionViewer } from './CollectionViewer.client';

const MAX_TITLE_LENGTH = 90;
const OPEN_NEW_DELAY_MS = 150;

type Action = 'edit' | 'toggle' | 'dup' | 'del' | 'status';
type SortKey = 'newest' | 'oldest' | 'title';

const SORTS: [SortKey, string][] = [
  ['newest', 'الأحدث'],
  ['oldest', 'الأقدم'],
  ['title', 'أبجدي'],
];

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

function matchesFilter(item: AdminItem, filter: string, published: boolean): boolean {
  if (filter === 'all') return true;
  return published ? (filter === 'yes') === !!item.published : item.status === filter;
}

function titleOf(definition: CollectionDefinition, item: AdminItem): string {
  const title = String(item[definition.titleField] || '(بدون عنوان)');
  return title.length > MAX_TITLE_LENGTH ? title.slice(0, MAX_TITLE_LENGTH) + '…' : title;
}

/* ---------------------------------------------------------------- one row */

interface ItemRowProps {
  definition: CollectionDefinition;
  item: AdminItem;
  selected: boolean;
  onSelect: (id: string, selected: boolean) => void;
  onAction: (action: Action, item: AdminItem, value?: string) => void;
}

const ItemRow = memo(function ItemRow({
  definition,
  item,
  selected,
  onSelect,
  onAction,
}: ItemRowProps) {
  const published = hasPublishedField(definition);
  const statusField = definition.fields.find((field) => field.key === 'status');
  const title = titleOf(definition, item);
  const deadlineStatus = definition.meta.includes('deadline') ? resolveDeadlineStatus(item) : null;
  const days = deadlineStatus === 'date' ? relativeDays(item.deadline) : null;
  const deadline = deadlineStatus
    ? {
        label: days?.label || taxonomy.deadlineStatuses[deadlineStatus],
        late: days?.late ?? false,
        soon: days?.soon ?? false,
      }
    : null;
  return (
    <article className={'row sketch' + (selected ? ' row--selected' : '')} data-id={item.id}>
      <input
        type="checkbox"
        className="check"
        aria-label={'تحديد: ' + title}
        checked={selected}
        onChange={(event) => onSelect(item.id, event.target.checked)}
      />
      <div className="row__main">
        <h3 className="t-h4">
          <button type="button" className="row__title" onClick={() => onAction('edit', item)}>
            {title}
          </button>
        </h3>
        <div className="cluster">
          {definition.badges.map((field) => {
            if (field === 'published') {
              return (
                <span className={'chip chip--sm ' + (item.published ? 'bg-green' : '')} key={field}>
                  {item.published ? 'منشور' : 'مسودة'}
                </span>
              );
            }
            const options = definition.fields.find((f) => f.key === field)?.options;
            const label = options && options[String(item[field])];
            return label ? (
              <span className="chip chip--sm" key={field}>
                {label}
              </span>
            ) : null;
          })}
          {deadline ? (
            <span
              className={
                'chip chip--sm' + (deadline.late ? ' bg-pink' : deadline.soon ? ' bg-yellow' : '')
              }
            >
              {deadline.label}
            </span>
          ) : null}
          {definition.meta
            .filter((field) => field !== 'deadline')
            .map((field) =>
              item[field] ? (
                <span className="muted t-small" key={field}>
                  {formatShortDate(item[field])}
                </span>
              ) : null,
            )}
        </div>
      </div>
      <div className="row__act">
        {published ? (
          <label
            className="mini-toggle"
            title={item.published ? 'إخفاء من الموقع' : 'نشر على الموقع'}
          >
            <input
              type="checkbox"
              checked={!!item.published}
              onChange={() => onAction('toggle', item)}
              aria-label={item.published ? 'إخفاء من الموقع' : 'نشر على الموقع'}
            />
            <span className="mini-toggle__track" aria-hidden="true" />
          </label>
        ) : statusField ? (
          <select
            className="input input--sm"
            aria-label="الحالة"
            value={String(item.status ?? '')}
            onChange={(event) => onAction('status', item, event.target.value)}
          >
            {Object.entries(statusField.options || {}).map(([value, label]) => (
              <option value={value} key={value}>
                {label}
              </option>
            ))}
          </select>
        ) : null}
        <button
          type="button"
          className="icon-btn"
          aria-label="تعديل"
          title="تعديل"
          onClick={() => onAction('edit', item)}
        >
          <Icon name={definition.noCreate ? 'eye' : 'edit'} size={18} />
        </button>
        {definition.noCreate ? null : (
          <button
            type="button"
            className="icon-btn"
            aria-label="نسخ كمسودة"
            title="نسخ كمسودة"
            onClick={() => onAction('dup', item)}
          >
            <Icon name="copy" size={18} />
          </button>
        )}
        <button
          type="button"
          className="icon-btn icon-btn--bad"
          aria-label="حذف"
          title="حذف"
          onClick={() => onAction('del', item)}
        >
          <Icon name="trash" size={18} />
        </button>
      </div>
    </article>
  );
});

/* ---------------------------------------------------------------- the list */

interface CollectionViewProps {
  name: CollectionName;
  /** Open the "new item" drawer right after the view appears. */
  startWithNew?: boolean;
}

/** The list of one collection: search, filters with counts, sorting, bulk actions and row actions. */
export function CollectionView({ name, startWithNew }: CollectionViewProps) {
  const { api, toast, handleError, refreshBadges, openDrawer, confirm } = useAdmin();
  const definition = collections[name];
  const published = hasPublishedField(definition);
  // Collections with a `type` field (opportunities) can be filtered by category.
  const typeField = definition.fields.find((field) => field.key === 'type');
  // The last list is shown immediately (if we have it) and refreshed in the background.
  const [items, setItems] = useState<AdminItem[] | null>(() => api.peekItems(name));
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [sort, setSort] = useState<SortKey>('newest');
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const searchRef = useRef<HTMLInputElement>(null);

  const reload = useCallback(
    () => api.listItems(name).then(setItems).catch(handleError),
    [api, handleError, name],
  );
  useEffect(() => {
    reload();
  }, [reload]);

  const openEditor = useCallback(
    (item?: AdminItem) => {
      // Read-only collections (the suggestion inbox) open a viewer: nothing the visitor wrote
      // may be edited, only its status can move forward.
      if (definition.noCreate) {
        if (!item) return;
        openDrawer(
          <CollectionViewer
            name={name}
            item={item}
            onChanged={() => {
              setItems(api.peekItems(name));
              reload().then(refreshBadges);
            }}
          />,
        );
        return;
      }
      openDrawer(
        <CollectionEditor
          name={name}
          item={item}
          onSaved={() => {
            // The api client already patched its cache; show it now, then confirm with the server.
            setItems(api.peekItems(name));
            reload().then(refreshBadges);
          }}
          onSaveAndNew={() => openEditor()}
        />,
      );
    },
    [api, definition.noCreate, name, openDrawer, reload, refreshBadges],
  );

  useEffect(() => {
    if (!startWithNew) return;
    const timer = setTimeout(() => openEditor(), OPEN_NEW_DELAY_MS);
    return () => clearTimeout(timer);
  }, [startWithNew, openEditor]);

  // Keyboard: "/" focuses the search, "n" starts a new item (never while typing or with a drawer open).
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (target && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) return;
      if (document.querySelector('.drawer, .dialog')) return;
      if (event.key === '/') {
        event.preventDefault();
        searchRef.current?.focus();
      } else if (event.key.toLowerCase() === 'n' && !definition.noCreate) {
        event.preventDefault();
        openEditor();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [definition.noCreate, openEditor]);

  const counts = useMemo(() => {
    const result: Record<string, number> = {};
    for (const [value] of filterChoices(definition)) {
      result[value] = (items || []).filter((item) => matchesFilter(item, value, published)).length;
    }
    return result;
  }, [items, definition, published]);

  const visible = useMemo(() => {
    const list = (items || []).filter(
      (item) =>
        matchesFilter(item, filter, published) &&
        (typeFilter === 'all' || !typeField || item.type === typeFilter) &&
        (!query || JSON.stringify(item).toLowerCase().includes(query)),
    );
    if (sort === 'title') {
      list.sort((a, b) =>
        String(a[definition.titleField] || '').localeCompare(
          String(b[definition.titleField] || ''),
          'ar',
        ),
      );
    } else if (sort === 'oldest') list.reverse();
    return list;
  }, [items, filter, published, query, sort, typeFilter, typeField, definition.titleField]);

  const patchLocal = (id: string, patch: Partial<AdminItem>) =>
    setItems((list) => (list || []).map((item) => (item.id === id ? { ...item, ...patch } : item)));

  const runAction = useCallback(
    async (action: Action, item: AdminItem, value?: string) => {
      try {
        if (action === 'edit') return openEditor(item);
        if (action === 'toggle' || action === 'status') {
          // Optimistic: the switch moves at once; a failure puts it back.
          const patch = action === 'toggle' ? { published: !item.published } : { status: value };
          patchLocal(item.id, patch);
          try {
            await api.updateItem(name, item.id, patch);
          } catch (error) {
            patchLocal(
              item.id,
              action === 'toggle' ? { published: item.published } : { status: item.status },
            );
            throw error;
          }
          if (action === 'toggle') toast(item.published ? 'اتخبّت من الموقع' : 'اتنشرت على الموقع');
          return refreshBadges();
        }
        if (action === 'dup') {
          const copy: Record<string, unknown> = {};
          for (const field of definition.fields)
            if (!field.readonly) copy[field.key] = item[field.key];
          copy[definition.titleField] = (copy[definition.titleField] || '') + ' (نسخة)';
          copy.published = false;
          await api.createItem(name, copy);
          setItems(api.peekItems(name));
          toast('اتعمل نسخة كمسودة');
          return refreshBadges();
        }
        const ok = await confirm({
          title: 'تحذف "' + titleOf(definition, item) + '"؟',
          message: 'الحذف نهائي ومفيش رجوع.',
          confirmLabel: 'احذف',
          danger: true,
        });
        if (!ok) return;
        await api.deleteItem(name, item.id);
        setItems(api.peekItems(name));
        setSelected((current) => {
          const next = new Set(current);
          next.delete(item.id);
          return next;
        });
        toast('اتحذف');
        return refreshBadges();
      } catch (error) {
        handleError(error);
      }
    },
    [api, confirm, definition, handleError, name, openEditor, refreshBadges, toast],
  );

  const onSelect = useCallback((id: string, on: boolean) => {
    setSelected((current) => {
      const next = new Set(current);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
  }, []);

  const allVisibleSelected = visible.length > 0 && visible.every((item) => selected.has(item.id));
  const chosen = (items || []).filter((item) => selected.has(item.id));

  async function bulk(kind: 'publish' | 'hide' | 'delete') {
    if (!chosen.length) return;
    if (
      kind === 'delete' &&
      !(await confirm({
        title: `تحذف ${chosen.length} عنصر؟`,
        message: 'الحذف نهائي ومفيش رجوع.',
        confirmLabel: 'احذف الكل',
        danger: true,
      }))
    ) {
      return;
    }
    let failed = 0;
    for (const item of chosen) {
      try {
        if (kind === 'delete') await api.deleteItem(name, item.id);
        else await api.updateItem(name, item.id, { published: kind === 'publish' });
      } catch {
        failed++;
      }
    }
    setItems(api.peekItems(name));
    setSelected(new Set());
    toast(failed ? `خلصت، بس ${failed} فشلوا` : 'اتنفّذ على ' + chosen.length + ' عنصر', failed > 0);
    reload().then(refreshBadges);
  }

  const total = items?.length ?? 0;
  return (
    <>
      <AdminHead title={definition.label}>
        {definition.noCreate ? null : (
          <button type="button" className="btn sketch" id="add" onClick={() => openEditor()}>
            + إضافة {definition.singular} <kbd>N</kbd>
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
            ref={searchRef}
            placeholder="ابحث...  ( / )"
            onChange={(event) => setQuery(event.target.value.trim().toLowerCase())}
          />
        </label>
        <label className="sort">
          <span className="muted t-small">ترتيب</span>
          <select
            className="input input--sm"
            value={sort}
            onChange={(event) => setSort(event.target.value as SortKey)}
          >
            {SORTS.map(([value, label]) => (
              <option value={value} key={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        {typeField ? (
          <label className="sort">
            <span className="muted t-small">النوع</span>
            <select
              className="input input--sm"
              value={typeFilter}
              onChange={(event) => setTypeFilter(event.target.value)}
            >
              <option value="all">الكل</option>
              {Object.entries(typeField.options || {}).map(([value, label]) => (
                <option value={value} key={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        ) : null}
      </div>
      <div className="choice" id="flt" role="radiogroup" aria-label="فلتر">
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
              {label} <b className="chip__n">{counts[value] ?? 0}</b>
            </label>
          </span>
        ))}
      </div>

      {chosen.length ? (
        <div className="bulk sketch fill-yellow" role="region" aria-label="إجراءات على المحدد">
          <b>{chosen.length} محدد</b>
          <div className="cluster">
            {published ? (
              <>
                <button
                  type="button"
                  className="btn btn--sm sketch"
                  onClick={() => bulk('publish')}
                >
                  نشر
                </button>
                <button
                  type="button"
                  className="btn btn--light btn--sm sketch"
                  onClick={() => bulk('hide')}
                >
                  إخفاء
                </button>
              </>
            ) : null}
            <button
              type="button"
              className="btn btn--light btn--sm sketch"
              onClick={() => bulk('delete')}
            >
              حذف
            </button>
            <button type="button" className="lnk" onClick={() => setSelected(new Set())}>
              إلغاء التحديد
            </button>
          </div>
        </div>
      ) : null}

      <div id="list" className="stack-list mt-2">
        {items === null ? (
          <ListSkeleton />
        ) : visible.length ? (
          <>
            <label className="select-all">
              <input
                type="checkbox"
                className="check"
                checked={allVisibleSelected}
                onChange={(event) =>
                  setSelected(
                    event.target.checked ? new Set(visible.map((item) => item.id)) : new Set(),
                  )
                }
              />
              <span className="muted t-small">
                تحديد الكل · {visible.length} من {total}
              </span>
            </label>
            {visible.map((item) => (
              <ItemRow
                key={item.id}
                definition={definition}
                item={item}
                selected={selected.has(item.id)}
                onSelect={onSelect}
                onAction={runAction}
              />
            ))}
          </>
        ) : (
          <div className="empty card sketch">
            <Icon name={total ? 'search' : definition.icon} size={48} />
            <h3 className="t-h3">{total ? 'مفيش نتايج' : 'لسه مفيش ' + definition.label}</h3>
            <p className="muted">
              {total
                ? 'جرّب تغيّر البحث أو الفلتر.'
                : definition.noCreate
                  ? 'أول ما حد يبعت حاجة هتظهر هنا.'
                  : 'ضيف أول ' + definition.singular + ' وهتظهر هنا.'}
            </p>
            {!total && !definition.noCreate ? (
              <button type="button" className="btn sketch mt-2" onClick={() => openEditor()}>
                + إضافة {definition.singular}
              </button>
            ) : null}
          </div>
        )}
      </div>
    </>
  );
}
