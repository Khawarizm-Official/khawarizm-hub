'use client';

import type { FieldDefinition } from '@/shared/schema';

interface FieldRendererProps {
  field: FieldDefinition;
  /** The stored value; `undefined` means "use the field's default". */
  value: unknown;
  error?: string;
  hidden?: boolean;
}

type InputValue = string | number;

/** One form control generated from a schema field (the form is read back with `collectFormValues`). */
export function FieldRenderer({ field, value, error, hidden }: FieldRendererProps) {
  const id = 'f-' + field.key;
  const disabled = field.readonly;
  const hint = field.hint ? <small className="hint">{field.hint}</small> : null;

  if (field.type === 'bool') {
    const checked = value === undefined ? !!field.defaultValue : !!value;
    return (
      <div className="field" data-f={field.key} hidden={hidden}>
        <label className="switch">
          <input
            type="checkbox"
            id={id}
            name={field.key}
            defaultChecked={checked}
            disabled={disabled}
          />
          {field.label}
        </label>
        {hint}
      </div>
    );
  }

  let control;
  if (field.type === 'select') {
    const selected = value === undefined ? field.defaultValue : value;
    control = (
      <select
        className="input"
        id={id}
        name={field.key}
        defaultValue={selected === undefined ? undefined : String(selected)}
        disabled={disabled}
      >
        {Object.entries(field.options || {}).map(([optionValue, label]) => (
          <option value={optionValue} key={optionValue}>
            {label}
          </option>
        ))}
      </select>
    );
  } else if (field.type === 'textarea' || field.type === 'lines') {
    control = (
      <textarea
        className="input"
        id={id}
        name={field.key}
        rows={field.type === 'lines' ? 4 : 5}
        defaultValue={Array.isArray(value) ? value.join('\n') : (value as string) || ''}
        disabled={disabled}
      />
    );
  } else {
    const type = field.type === 'date' ? 'date' : field.type === 'number' ? 'number' : 'text';
    const initial =
      value === undefined ? (field.defaultValue === undefined ? '' : field.defaultValue) : value;
    control = (
      <input
        className="input"
        id={id}
        name={field.key}
        type={type}
        {...(field.type === 'url' ? { dir: 'ltr', inputMode: 'url', placeholder: 'https://' } : {})}
        defaultValue={initial as InputValue}
        disabled={disabled}
      />
    );
  }

  return (
    <div className="field" data-f={field.key} hidden={hidden}>
      <label htmlFor={id}>
        {field.label}
        {field.required ? (
          <>
            {' '}
            <i>*</i>
          </>
        ) : null}
      </label>
      {control}
      {hint}
      <small className="err" data-err>
        {error || ''}
      </small>
    </div>
  );
}
