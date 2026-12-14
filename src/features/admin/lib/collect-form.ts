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
    if (field.type === 'bool') {
      values[field.key] = (element as HTMLInputElement).checked;
    } else if (field.type === 'lessons') {
      try {
        const parsed: unknown = JSON.parse(element.value);
        values[field.key] = Array.isArray(parsed) ? parsed : [];
      } catch {
        values[field.key] = [];
      }
    } else if (field.type === 'images') {
      try {
        const parsed = JSON.parse(element.value);
        values[field.key] = Array.isArray(parsed) ? parsed.map(String) : [];
      } catch {
        values[field.key] = [];
      }
    } else {
      values[field.key] = element.value;
    }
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
  if (element) {
    element.focus();
    return;
  }
  // Image lists are edited with custom controls: focus the first visible one.
  const custom = form.querySelector<HTMLElement>(
    `[data-f="${CSS.escape(first)}"] [tabindex]:not([tabindex="-1"])`,
  );
  if (custom) {
    custom.focus();
    return;
  }
  form.querySelector<HTMLElement>(`[data-f="${CSS.escape(first)}"] input`)?.focus();
}
