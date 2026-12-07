import type { SiteSettings } from '@/shared/types/domain';

/** One row of a table, as the REST API or the JSON file returns it. */
export type Row = Record<string, unknown>;

/** A content item as stored in the `data` column of `hub_items`. */
export type StoredItem = { id: string; [key: string]: unknown };

export type SettingsPatch = { [Group in keyof SiteSettings]?: Partial<SiteSettings[Group]> | null };

/** Everything the public site needs, as read from storage. */
export interface RawPublicBundle {
  settings: SettingsPatch;
  opportunities: StoredItem[];
  courses: StoredItem[];
  groups: StoredItem[];
  activities: StoredItem[];
}

export type FilterValue = string | number;

export interface SelectOptions {
  /** PostgREST `select` list (for example `id,published`). The file driver always returns whole rows. */
  columns?: string;
  eq?: Record<string, FilterValue>;
  lt?: Record<string, FilterValue>;
  /** `column.asc` or `column.desc`. */
  order?: string;
  limit?: number;
  offset?: number;
}

export interface DeleteOptions {
  eq?: Record<string, FilterValue>;
  lt?: Record<string, FilterValue>;
}

/** Low-level storage. Two implementations: Supabase REST and a local JSON file. */
export interface DbDriver {
  select(table: string, options?: SelectOptions): Promise<Row[]>;
  upsert(table: string, row: Row, conflictColumns: string): Promise<Row | undefined>;
  insert(table: string, row: Row): Promise<Row | undefined>;
  delete(table: string, options: DeleteOptions): Promise<Row[]>;
  rpc(functionName: string, args?: Record<string, unknown>): Promise<unknown>;
}

/** A delete without any filter would wipe a table, so both drivers refuse it. */
export function assertSafeDelete(options: DeleteOptions): void {
  const hasEq = Object.keys(options.eq || {}).length > 0;
  const hasLt = Object.keys(options.lt || {}).length > 0;
  if (!hasEq && !hasLt) throw new Error('unsafe_delete');
}
