import type { FieldDefinition } from '@/shared/schema';

type Control = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement | RadioNodeList;

/** Reads the current values of the editable fields from a form (checkboxes give booleans). */
export function collectFormValues(
  form: HTMLFormElement,
  fields: readonly FieldDefinition[],
): Record<string, unknown> {
  const values: Record<string, unknown> = {};
  for (const field of fields) {
    if (field.readonly) continue;
    const element = form.elements.namedItem(field.key) as Control | null;
    if (!element) continue;
    values[field.key] =
      field.type === 'bool' ? (element as HTMLInputElement).checked : element.value;
  }
  return values;
}

/** Moves focus to the first field that has an error. */
export function focusFirstField(form: HTMLFormElement, errors: Record<string, string>): void {
  const first = Object.keys(errors)[0];
  if (!first) return;
  const element = form.querySelector<HTMLElement>(
    `[name="${CSS.escape(first)}"]:not([type=hidden])`,
  );
  if (element) element.focus();
  else form.querySelector<HTMLElement>(`[data-f="${CSS.escape(first)}"] input`)?.focus();
}
