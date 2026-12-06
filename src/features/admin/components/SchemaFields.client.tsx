'use client';

import type { FieldDefinition } from '@/shared/schema';
import { FieldRenderer } from './FieldRenderer.client';

interface SchemaFieldsProps {
  fields: readonly FieldDefinition[];
  values: Record<string, unknown>;
  errors: Record<string, string>;
  /** Field keys to hide (the field stays in the form). */
  hiddenKeys?: readonly string[];
}

/** All the controls of a schema, ready to sit inside a `<form>`. */
export function SchemaFields({ fields, values, errors, hiddenKeys = [] }: SchemaFieldsProps) {
  return (
    <>
      {fields.map((field) => (
        <FieldRenderer
          key={field.key}
          field={field}
          value={values[field.key]}
          error={errors[field.key]}
          hidden={hiddenKeys.includes(field.key)}
        />
      ))}
    </>
  );
}
