'use client';

import { memo } from 'react';
import type { FieldDefinition, FormSection } from '@/shared/schema';
import { Icon } from '@/shared/ui/Icon';
import { FieldRenderer } from './FieldRenderer.client';

interface SchemaFieldsProps {
  fields: readonly FieldDefinition[];
  values: Record<string, unknown>;
  errors: Record<string, string>;
  /** Field keys to hide (the field stays in the form). */
  hiddenKeys?: readonly string[];
  /** When given, fields are laid out in titled blocks (by `field.group`). */
  sections?: readonly FormSection[];
}

function FieldGrid({
  fields,
  values,
  errors,
  hiddenKeys = [],
}: Omit<SchemaFieldsProps, 'sections'>) {
  return (
    <div className="fgrid">
      {fields.map((field) => (
        <FieldRenderer
          key={field.key}
          field={field}
          value={values[field.key]}
          error={errors[field.key]}
          hidden={hiddenKeys.includes(field.key)}
        />
      ))}
    </div>
  );
}

/** All the controls of a schema, ready to sit inside a `<form>` (memoized: typing elsewhere does not redraw them). */
export const SchemaFields = memo(function SchemaFields(allProps: SchemaFieldsProps) {
  // Fields managed only through the MCP tools are not drawn (saving the form keeps their value).
  const props = { ...allProps, fields: allProps.fields.filter((field) => !field.mcpOnly) };
  const { sections, fields } = props;
  if (!sections?.length) return <FieldGrid {...props} />;
  const firstId = sections[0].id;
  const jump = (id: string) =>
    document.getElementById('sec-' + id)?.closest('section')?.scrollIntoView({
      behavior: 'smooth',
      block: 'start',
    });
  return (
    <>
      {sections.length > 2 ? (
        <nav className="fjump" aria-label="أقسام الفورم">
          {sections.map((section) => {
            const members = fields.filter((field) => (field.group || firstId) === section.id);
            if (!members.length) return null;
            const bad = members.some((field) => props.errors[field.key]);
            return (
              <button type="button" key={section.id} data-bad={bad} onClick={() => jump(section.id)}>
                {section.icon ? <Icon name={section.icon} size={16} /> : null}
                {section.label}
              </button>
            );
          })}
        </nav>
      ) : null}
      {sections.map((section) => {
        const members = fields.filter((field) => (field.group || firstId) === section.id);
        if (!members.length) return null;
        const errorCount = members.filter((field) => props.errors[field.key]).length;
        return (
          <section className="fsec sketch" key={section.id} aria-labelledby={'sec-' + section.id}>
            <header className="fsec__head">
              {section.icon ? (
                <span className="icon-tile icon-tile--sm sketch">
                  <Icon name={section.icon} size={20} />
                </span>
              ) : null}
              <div>
                <h3 id={'sec-' + section.id} className="t-h4">
                  {section.label}
                </h3>
                {section.hint ? <small className="muted">{section.hint}</small> : null}
              </div>
              {errorCount ? (
                <span className="chip bg-pink chip--sm">{errorCount} محتاج مراجعة</span>
              ) : null}
            </header>
            <FieldGrid
              fields={members}
              values={props.values}
              errors={props.errors}
              hiddenKeys={props.hiddenKeys}
            />
          </section>
        );
      })}
    </>
  );
});
