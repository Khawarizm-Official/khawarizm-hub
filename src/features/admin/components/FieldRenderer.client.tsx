'use client';

import { useEffect, useRef, useState, type ClipboardEvent, type KeyboardEvent } from 'react';
import type { FieldDefinition } from '@/shared/schema';
import { Icon } from '@/shared/ui/Icon';
import { isoDateFromToday, setInputValue } from '../lib/native-input';
import { GalleryEditor } from './GalleryEditor.client';
import { LessonsEditor } from './LessonsEditor.client';
import { ThumbnailEditor } from './ThumbnailEditor.client';

interface FieldRendererProps {
  field: FieldDefinition;
  /** The stored value; `undefined` means "use the field's default". */
  value: unknown;
  error?: string;
  hidden?: boolean;
}

/** A select with this many options or fewer is shown as chips (one tap instead of a dropdown). */
const MAX_CHIP_OPTIONS = 6;
const DEFAULT_LINES_MAX_ITEMS = 12;
const COUNTER_WARN_RATIO = 0.9;
const URL_PATTERN = /^(https?:\/\/\S+|mailto:\S+|\/\S*|#\S*)?$/;

const DATE_SHORTCUTS: [string, number | null][] = [
  ['النهارده', 0],
  ['بعد أسبوع', 7],
  ['بعد شهر', 30],
  ['مسح', null],
];

function Counter({ length, max }: { length: number; max?: number }) {
  if (!max) return null;
  const near = length >= max * COUNTER_WARN_RATIO;
  return (
    <small className={'counter' + (near ? ' counter--warn' : '')} aria-hidden="true">
      {length}/{max}
    </small>
  );
}

/* ---------------------------------------------------------------- list editor (`lines`) */

let lastItemId = 0;
const makeItem = (text: string): ListItem => ({ id: ++lastItemId, text });

interface ListItem {
  id: number;
  text: string;
}

/** One input per line, with add / remove / reorder. The form reads one hidden input (joined by new lines). */
function ListEditor({ field, value }: { field: FieldDefinition; value: unknown }) {
  const maxItems = field.maxItems || DEFAULT_LINES_MAX_ITEMS;
  const [items, setItems] = useState<ListItem[]>(() =>
    (Array.isArray(value) && value.length ? value.map(String) : ['']).map(makeItem),
  );
  const hidden = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const focusIndex = useRef<number | null>(null);
  const first = useRef(true);
  const joined = items
    .map((item) => item.text.trim())
    .filter(Boolean)
    .join('\n');

  // Tell the form (dirty state, live preview) that the hidden value changed.
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (hidden.current) setInputValue(hidden.current, joined);
  }, [joined]);

  useEffect(() => {
    if (focusIndex.current == null) return;
    listRef.current?.querySelectorAll<HTMLInputElement>('input')[focusIndex.current]?.focus();
    focusIndex.current = null;
  });

  const update = (index: number, text: string) =>
    setItems((list) => list.map((item, i) => (i === index ? { ...item, text } : item)));
  const insertAfter = (index: number, texts: string[]) => {
    setItems((list) => {
      const room = maxItems - list.length;
      if (room <= 0) return list;
      const added = texts.slice(0, room).map(makeItem);
      return [...list.slice(0, index + 1), ...added, ...list.slice(index + 1)];
    });
    focusIndex.current = index + 1;
  };
  const remove = (index: number) => {
    setItems((list) => list.filter((_, i) => i !== index));
    focusIndex.current = Math.max(0, index - 1);
  };
  const move = (index: number, by: -1 | 1) =>
    setItems((list) => {
      const target = index + by;
      if (target < 0 || target >= list.length) return list;
      const copy = list.slice();
      [copy[index], copy[target]] = [copy[target], copy[index]];
      return copy;
    });

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>, index: number) {
    if (event.key === 'Enter') {
      event.preventDefault(); // Enter adds a line; it must not submit the form.
      if (items[index].text.trim()) insertAfter(index, ['']);
    } else if (event.key === 'Backspace' && items[index].text === '' && items.length > 1) {
      event.preventDefault();
      remove(index);
    }
  }

  function onPaste(event: ClipboardEvent<HTMLInputElement>, index: number) {
    const text = event.clipboardData.getData('text');
    if (!/\r?\n/.test(text)) return;
    event.preventDefault(); // A pasted list becomes one item per line.
    const lines = text.split(/\r?\n/).map((line) => line.replace(/^[-•*\d.)\s]+/, '').trim());
    const filled = lines.filter(Boolean);
    if (!filled.length) return;
    setItems((list) => {
      const before = list.slice(0, index);
      const after = list.slice(index + 1);
      const current = list[index].text.trim() ? [list[index]] : [];
      return [...before, ...current, ...filled.map(makeItem), ...after].slice(0, maxItems);
    });
  }

  return (
    <div className="list-editor">
      <input type="hidden" name={field.key} value={joined} ref={hidden} readOnly />
      <ul ref={listRef}>
        {items.map((item, index) => (
          <li className="list-editor__row" key={item.id}>
            <span className="list-editor__n" aria-hidden="true">
              {index + 1}
            </span>
            <input
              className="input"
              value={item.text}
              maxLength={field.max || 240}
              aria-label={`${field.label} ${index + 1}`}
              onChange={(event) => update(index, event.target.value)}
              onKeyDown={(event) => onKeyDown(event, index)}
              onPaste={(event) => onPaste(event, index)}
            />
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
                disabled={index === items.length - 1}
                onClick={() => move(index, 1)}
              >
                ↓
              </button>
              <button
                type="button"
                className="icon-btn icon-btn--bad"
                aria-label="حذف البند"
                onClick={() => remove(index)}
              >
                <Icon name="close" size={16} />
              </button>
            </span>
          </li>
        ))}
      </ul>
      <div className="cluster between">
        <button
          type="button"
          className="btn btn--light btn--sm sketch"
          disabled={items.length >= maxItems}
          onClick={() => insertAfter(items.length - 1, [''])}
        >
          + إضافة بند
        </button>
        <small className="counter">
          {items.filter((item) => item.text.trim()).length}/{maxItems}
        </small>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- field renderer */

/** One form control generated from a schema field (the form is read back with `collectFormValues`). */
export function FieldRenderer({ field, value, error, hidden }: FieldRendererProps) {
  const id = 'f-' + field.key;
  const disabled = field.readonly;
  const hint = field.hint ? <small className="hint">{field.hint}</small> : null;
  const wrapperClass = 'field' + (field.width === 'half' ? ' field--half' : '');
  const startText =
    typeof value === 'string' || typeof value === 'number'
      ? String(value)
      : field.defaultValue === undefined
        ? ''
        : String(field.defaultValue);
  const [length, setLength] = useState(startText.length);
  const [urlText, setUrlText] = useState(startText);
  const dateRef = useRef<HTMLInputElement>(null);
  const errorText = (
    <small className="err" data-err role={error ? 'alert' : undefined}>
      {error || ''}
    </small>
  );

  if (field.type === 'image') {
    return <ThumbnailEditor field={field} value={value} error={error} hidden={hidden} />;
  }

  if (field.type === 'images') {
    return <GalleryEditor field={field} value={value} error={error} hidden={hidden} />;
  }

  if (field.type === 'lessons') {
    return (
      <div className="field field--full" data-f={field.key} hidden={hidden}>
        <span className="label">{field.label}</span>
        <LessonsEditor field={field} value={value} />
        <small className="err" data-err role={error ? 'alert' : undefined}>
          {error || ''}
        </small>
      </div>
    );
  }

  if (field.type === 'bool') {
    const checked = value === undefined ? !!field.defaultValue : !!value;
    return (
      <div className={wrapperClass + ' field--full'} data-f={field.key} hidden={hidden}>
        <label className="toggle">
          <span className="toggle__text">
            <b>{field.label}</b>
            {field.hint ? <small className="hint">{field.hint}</small> : null}
          </span>
          <input
            type="checkbox"
            id={id}
            name={field.key}
            defaultChecked={checked}
            disabled={disabled}
          />
          <span className="toggle__track" aria-hidden="true" />
        </label>
      </div>
    );
  }

  const label = (
    <label htmlFor={id}>
      {field.label}
      {field.required ? (
        <>
          {' '}
          <i title="مطلوب">*</i>
        </>
      ) : null}
    </label>
  );

  if (field.type === 'select') {
    const selected = String(value === undefined ? (field.defaultValue ?? '') : value);
    const entries = Object.entries(field.options || {});
    if (entries.length <= MAX_CHIP_OPTIONS) {
      return (
        <fieldset
          className={wrapperClass + (entries.length > 2 ? ' field--full' : '')}
          data-f={field.key}
          hidden={hidden}
          disabled={disabled}
        >
          <legend>
            {field.label}
            {field.required ? (
              <>
                {' '}
                <i title="مطلوب">*</i>
              </>
            ) : null}
          </legend>
          <div className="choice" role="radiogroup" aria-label={field.label}>
            {entries.map(([optionValue, text]) => (
              <span key={optionValue} style={{ display: 'contents' }}>
                <input
                  type="radio"
                  name={field.key}
                  id={`${id}-${optionValue}`}
                  value={optionValue}
                  defaultChecked={optionValue === selected}
                />
                <label className="chip" htmlFor={`${id}-${optionValue}`}>
                  {text}
                </label>
              </span>
            ))}
          </div>
          {hint}
          {errorText}
        </fieldset>
      );
    }
    return (
      <div className={wrapperClass} data-f={field.key} hidden={hidden}>
        {label}
        <select
          className="input"
          id={id}
          name={field.key}
          defaultValue={selected}
          disabled={disabled}
        >
          {entries.map(([optionValue, text]) => (
            <option value={optionValue} key={optionValue}>
              {text}
            </option>
          ))}
        </select>
        {hint}
        {errorText}
      </div>
    );
  }

  if (field.type === 'lines') {
    return (
      <div className={wrapperClass + ' field--full'} data-f={field.key} hidden={hidden}>
        <span className="label" id={id + '-label'}>
          {field.label}
        </span>
        <ListEditor field={field} value={value} />
        {hint}
        {errorText}
      </div>
    );
  }

  if (field.type === 'textarea') {
    return (
      <div className={wrapperClass + ' field--full'} data-f={field.key} hidden={hidden}>
        {label}
        <textarea
          className="input"
          id={id}
          name={field.key}
          rows={5}
          maxLength={field.max}
          placeholder={field.placeholder}
          defaultValue={startText}
          disabled={disabled}
          onChange={(event) => setLength(event.target.value.length)}
        />
        <div className="cluster between">
          <span>{hint}</span>
          <Counter length={length} max={field.max} />
        </div>
        {errorText}
      </div>
    );
  }

  if (field.type === 'url') {
    const trimmed = urlText.trim();
    const valid = URL_PATTERN.test(trimmed);
    const openable = /^https?:\/\//.test(trimmed) && valid;
    return (
      <div
        className={wrapperClass + (field.width === 'half' ? '' : ' field--full')}
        data-f={field.key}
        hidden={hidden}
      >
        {label}
        <div className="affix">
          <Icon name="link" size={20} />
          <input
            className="input"
            id={id}
            name={field.key}
            type="text"
            dir="ltr"
            inputMode="url"
            placeholder="https://"
            defaultValue={startText}
            disabled={disabled}
            onChange={(event) => setUrlText(event.target.value)}
          />
          {openable ? (
            <a
              className="icon-btn"
              href={trimmed}
              target="_blank"
              rel="noopener"
              aria-label="افتح الرابط"
            >
              ↗
            </a>
          ) : null}
        </div>
        {trimmed && !valid ? (
          <small className="hint hint--warn">لازم الرابط يبدأ بـ https://</small>
        ) : (
          hint
        )}
        {errorText}
      </div>
    );
  }

  if (field.type === 'date') {
    return (
      <div className={wrapperClass} data-f={field.key} hidden={hidden}>
        {label}
        <input
          className="input"
          id={id}
          name={field.key}
          type="date"
          defaultValue={startText}
          disabled={disabled}
          ref={dateRef}
        />
        {disabled ? null : (
          <div className="quick">
            {DATE_SHORTCUTS.map(([text, days]) => (
              <button
                type="button"
                className="quick__btn"
                key={text}
                onClick={() =>
                  dateRef.current &&
                  setInputValue(dateRef.current, days == null ? '' : isoDateFromToday(days))
                }
              >
                {text}
              </button>
            ))}
          </div>
        )}
        {hint}
        {errorText}
      </div>
    );
  }

  const isNumber = field.type === 'number';
  return (
    <div className={wrapperClass} data-f={field.key} hidden={hidden}>
      {label}
      <input
        className="input"
        id={id}
        name={field.key}
        type={isNumber ? 'number' : 'text'}
        {...(isNumber ? { min: field.min, max: field.max, inputMode: 'numeric' as const } : {})}
        maxLength={isNumber ? undefined : field.max}
        placeholder={field.placeholder}
        defaultValue={startText}
        disabled={disabled}
        onChange={(event) => setLength(event.target.value.length)}
      />
      <div className="cluster between">
        <span>{hint}</span>
        {isNumber ? null : <Counter length={length} max={field.max} />}
      </div>
      {errorText}
    </div>
  );
}
