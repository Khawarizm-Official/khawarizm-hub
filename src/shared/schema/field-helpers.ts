import type { IconName } from '@/shared/icons';

export type FieldType =
  | 'text'
  | 'textarea'
  | 'lines'
  | 'url'
  | 'date'
  | 'number'
  | 'select'
  | 'bool'
  | 'image'
  | 'images'
  | 'lessons'
  | 'sections'
  | 'resources';

/** One editable field. Drives validation, the admin form and the AI (MCP) tool schemas. */
export interface FieldDefinition<Key extends string = string> {
  key: Key;
  label: string;
  type: FieldType;
  required?: boolean;
  max?: number;
  min?: number;
  maxItems?: number;
  options?: Readonly<Record<string, string>>;
  defaultValue?: string | number | boolean;
  hint?: string;
  readonly?: boolean;
  /** Admin form only: id of the `sections` entry the field belongs to. */
  group?: string;
  /** Admin form only: `half` puts two fields side by side on wide screens. */
  width?: 'half' | 'full';
  placeholder?: string;
  /** Admin form only: the control that suits this kind of answer. */
  ui?: FieldUi;
  /** Admin form only: ready answers offered as one-tap buttons. */
  suggestions?: readonly string[];
  /** Managed only through the AI (MCP) tools / API: the admin form does not draw it, and saving the form keeps it. */
  mcpOnly?: boolean;
}

/**
 * `cards` / `segmented` / `level` draw a select; `stepper` a number;
 * `check` / `star` / `steps` mark the rows of a list.
 */
export type FieldUi = 'cards' | 'segmented' | 'level' | 'stepper' | 'check' | 'star' | 'steps';

/** Optional settings shared by every field helper. */
export interface FieldOptions {
  group?: string;
  width?: 'half' | 'full';
  placeholder?: string;
  required?: boolean;
  max?: number;
  min?: number;
  maxItems?: number;
  hint?: string;
  readonly?: boolean;
  default?: string | number | boolean;
  ui?: FieldUi;
  suggestions?: readonly string[];
  mcpOnly?: boolean;
}

export interface SelectFieldOptions extends FieldOptions {
  options: Readonly<Record<string, string>>;
}

type KeyOf<T> = keyof T & string;

function buildField<Key extends string>(
  key: Key,
  label: string,
  type: FieldType,
  options: FieldOptions & { options?: Readonly<Record<string, string>> } = {},
): FieldDefinition<Key> {
  const { default: defaultValue, ...rest } = options;
  const field: FieldDefinition<Key> = { key, label, type, ...rest };
  if (defaultValue !== undefined) field.defaultValue = defaultValue;
  return field;
}

export const textField = <Key extends string>(key: Key, label: string, options?: FieldOptions) =>
  buildField(key, label, 'text', options);

export const textareaField = <Key extends string>(
  key: Key,
  label: string,
  options?: FieldOptions,
) => buildField(key, label, 'textarea', options);

export const linesField = <Key extends string>(key: Key, label: string, options?: FieldOptions) =>
  buildField(key, label, 'lines', options);

export const urlField = <Key extends string>(key: Key, label: string, options?: FieldOptions) =>
  buildField(key, label, 'url', options);

export const dateField = <Key extends string>(key: Key, label: string, options?: FieldOptions) =>
  buildField(key, label, 'date', options);

export const numberField = <Key extends string>(key: Key, label: string, options?: FieldOptions) =>
  buildField(key, label, 'number', options);

export const boolField = <Key extends string>(key: Key, label: string, options?: FieldOptions) =>
  buildField(key, label, 'bool', options);

/** Optional image stored as a storage key (empty string = no image). */
export const imageField = <Key extends string>(key: Key, label: string, options?: FieldOptions) =>
  buildField(key, label, 'image', { max: 200, ...options });

/** Optional ordered list of private image storage keys. */
export const imagesField = <Key extends string>(key: Key, label: string, options?: FieldOptions) =>
  buildField(key, label, 'images', { max: 200, maxItems: 6, ...options });

/** Ordered list of course videos: `{ videoId, title, note }`. */
export const lessonsField = <Key extends string>(key: Key, label: string, options?: FieldOptions) =>
  buildField(key, label, 'lessons', { maxItems: 200, ...options });

/** Ordered course sections `{ id, title, note }`; edited through the MCP tools. */
export const sectionsField = <Key extends string>(key: Key, label: string, options?: FieldOptions) =>
  buildField(key, label, 'sections', { maxItems: 40, mcpOnly: true, ...options });

/** Attached links and files `{ title, url, kind }`; edited through the MCP tools. */
export const resourcesField = <Key extends string>(
  key: Key,
  label: string,
  options?: FieldOptions,
) => buildField(key, label, 'resources', { maxItems: 20, mcpOnly: true, ...options });

export const selectField = <Key extends string>(
  key: Key,
  label: string,
  options: SelectFieldOptions,
) => buildField(key, label, 'select', options);

/** The "published" switch shared by every public collection. */
export const publishedField = () =>
  boolField('published', 'منشور على الموقع', {
    group: 'publish',
    default: false,
    hint: 'لو مقفول، بيفضل مسودة ومش بيظهر للزوار.',
  });

/** The "order" number shared by courses and groups (smaller comes first). */
export const orderField = () =>
  numberField('order', 'الترتيب (الأصغر الأول)', {
    ui: 'stepper',
    group: 'publish',
    width: 'half',
    default: 100,
    min: 0,
    max: 9999,
  });

/** Picks the display label of each entry of a `{ key: { label } | string }` map. */
export function labelsOf(
  entries: Readonly<Record<string, string | { readonly label: string }>>,
): Record<string, string> {
  const labels: Record<string, string> = {};
  for (const [key, entry] of Object.entries(entries)) {
    labels[key] = typeof entry === 'string' ? entry : entry.label;
  }
  return labels;
}

/** A titled block of the admin form (the form shows the sections in this order). */
export interface FormSection {
  id: string;
  label: string;
  hint?: string;
  icon?: IconName;
}

export interface CollectionDefinition {
  /** Admin form blocks; fields without a `group` land in the first one. */
  sections?: readonly FormSection[];
  label: string;
  singular: string;
  icon: IconName;
  /** Prefix of generated ids, e.g. `opp` -> `opp-lk3j2x9a`. */
  prefix: string;
  titleField: string;
  /** Fields shown as badges in the admin list. */
  badges: string[];
  /** Fields shown as small meta text in the admin list. */
  meta: string[];
  /** The inbox collection cannot be created from the admin. */
  noCreate?: boolean;
  fields: FieldDefinition[];
}

interface CollectionInput<T> extends Omit<
  CollectionDefinition,
  'titleField' | 'badges' | 'meta' | 'fields'
> {
  titleField: KeyOf<T>;
  badges: KeyOf<T>[];
  meta: KeyOf<T>[];
  fields: FieldDefinition<KeyOf<T>>[];
}

/** Declares a collection; a field key that is not a property of `T` is a compile error. */
export function defineCollection<T>(input: CollectionInput<T>): CollectionDefinition {
  return input;
}

export interface SettingsGroupDefinition {
  label: string;
  fields: FieldDefinition[];
}

/** Declares a settings group; a field key that is not a property of `T` is a compile error. */
export function defineSettingsGroup<T>(input: {
  label: string;
  fields: FieldDefinition<KeyOf<T>>[];
}): SettingsGroupDefinition {
  return input;
}
