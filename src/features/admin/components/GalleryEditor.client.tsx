'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { isThumbnailKey } from '@/shared/lib/thumbnails';
import type { FieldDefinition } from '@/shared/schema';
import { Icon } from '@/shared/ui/Icon';
import { setInputValue } from '../lib/native-input';
import { discardPendingThumbnail } from '../lib/thumbnail-pending';
import { ThumbnailEditor } from './ThumbnailEditor.client';

interface GalleryEditorProps {
  field: FieldDefinition;
  value: unknown;
  error?: string;
  hidden?: boolean;
}

interface GalleryItem {
  id: number;
  value: string;
}

const DEFAULT_MAX_ITEMS = 6;
let nextItemId = 0;

function initialItems(value: unknown, maxItems: number): GalleryItem[] {
  const keys = Array.isArray(value) ? value.map(String).filter(isThumbnailKey) : [];
  return keys.slice(0, maxItems).map((key) => ({ id: ++nextItemId, value: key }));
}

/** Ordered private image slots. Every crop is uploaded only when the form is saved. */
export function GalleryEditor({ field, value, error, hidden }: GalleryEditorProps) {
  const maxItems = field.maxItems || DEFAULT_MAX_ITEMS;
  const [items, setItems] = useState<GalleryItem[]>(() => initialItems(value, maxItems));
  const hiddenRef = useRef<HTMLInputElement>(null);
  const sentValue = useRef('');
  const serialized = useMemo(() => JSON.stringify(items.map((item) => item.value)), [items]);

  useEffect(() => {
    const element = hiddenRef.current;
    if (!element) return;
    if (!sentValue.current) sentValue.current = serialized;
    if (sentValue.current === serialized) return;
    sentValue.current = serialized;
    setInputValue(element, serialized);
  }, [serialized]);

  function updateItem(id: number, nextValue: string) {
    setItems((current) => {
      if (!nextValue) return current.filter((item) => item.id !== id);
      return current.map((item) => (item.id === id ? { ...item, value: nextValue } : item));
    });
  }

  function removeItem(id: number) {
    const item = items.find((entry) => entry.id === id);
    if (item?.value.startsWith('pending:')) {
      discardPendingThumbnail(item.value.slice('pending:'.length));
    }
    setItems((current) => current.filter((entry) => entry.id !== id));
  }

  function moveItem(id: number, by: -1 | 1) {
    setItems((current) => {
      const index = current.findIndex((entry) => entry.id === id);
      const target = index + by;
      if (index < 0 || target < 0 || target >= current.length) return current;
      const next = [...current];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  }

  function addItem() {
    if (items.length >= maxItems) return;
    setItems((current) => [...current, { id: ++nextItemId, value: '' }]);
  }

  return (
    <div className="field field--full gallery-editor" data-f={field.key} hidden={hidden}>
      <span className="label" id={'f-' + field.key + '-label'}>
        {field.label}
      </span>
      <input ref={hiddenRef} type="hidden" name={field.key} value={serialized} readOnly />

      {items.length ? (
        <div className="gallery-editor__items">
          {items.map((item, index) => (
            <section className="gallery-editor__item" key={item.id}>
              <header className="gallery-editor__head">
                <strong>صورة {index + 1}</strong>
                <div className="cluster">
                  <button
                    type="button"
                    className="icon-btn"
                    aria-label={`تحريك الصورة ${index + 1} للأعلى`}
                    disabled={index === 0}
                    onClick={() => moveItem(item.id, -1)}
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    className="icon-btn"
                    aria-label={`تحريك الصورة ${index + 1} للأسفل`}
                    disabled={index === items.length - 1}
                    onClick={() => moveItem(item.id, 1)}
                  >
                    ↓
                  </button>
                  <button
                    type="button"
                    className="icon-btn icon-btn--bad"
                    aria-label={`إزالة الصورة ${index + 1}`}
                    onClick={() => removeItem(item.id)}
                  >
                    <Icon name="trash" size={16} />
                  </button>
                </div>
              </header>
              <ThumbnailEditor
                field={field}
                value={item.value}
                variant="gallery"
                onValueChange={(nextValue) => updateItem(item.id, nextValue)}
              />
            </section>
          ))}
        </div>
      ) : (
        <div className="gallery-editor__empty">
          <Icon name="eye" size={22} />
          <span>مفيش صور إضافية. أضف صورة واحدة على الأقل لعرضها في معرض التفاصيل.</span>
        </div>
      )}

      <button
        type="button"
        className="btn btn--light btn--sm gallery-editor__add"
        disabled={items.length >= maxItems}
        onClick={addItem}
      >
        <Icon name="plus" size={16} /> إضافة صورة
      </button>
      <div className="cluster between">
        <small className="hint">{field.hint}</small>
        <small className="counter">
          {items.length}/{maxItems}
        </small>
      </div>
      {error ? (
        <small className="err" data-err role="alert">
          {error}
        </small>
      ) : null}
    </div>
  );
}
