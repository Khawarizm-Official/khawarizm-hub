import { fail } from '@/server/api/http';
import { purgePublicCache } from '@/server/cache/purge';
import { db } from '@/server/db';
import type { HistoryEntry } from '@/server/db';
import { deleteThumbnail } from '@/server/media/thumbnail-storage';
import type { SettingsPatch, StoredItem } from '@/server/db/types';
import { byDate, byOrder } from '@/shared/lib/sort';
import { collections, isCollectionName, schema, settings as settingsSchema } from '@/shared/schema';
import type { CollectionName, SettingsGroupName, SiteSettings } from '@/shared/types/domain';
import { withDefaults } from './defaults';
import { cleanFields } from './validate';

/* Content operations shared by the admin API, the AI/MCP layer and the approval queue
   (one implementation, one set of rules). This is the ONLY write path.
   Every write ends with a cache purge: that is what makes changes appear on the public site. */

export const now = () => new Date().toISOString();

/** A new id such as `opp-lk3j2x9a`. */
export const newId = (prefix: string) =>
  prefix + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);

/** The suggestions inbox is admin-only, so changing it never needs a public cache purge. */
const isPublicCollection = (name: CollectionName) => name !== 'suggestions';

/** Records the first publication time for an opportunity and never replaces it later. */
function withPublishedAt(
  name: CollectionName,
  item: StoredItem,
  timestamp: string,
): StoredItem {
  if (name !== 'opportunities' || item.published !== true || item.publishedAt) return item;
  return { ...item, publishedAt: timestamp };
}

/** Every private image key referenced by one stored opportunity. */
function referencedImageKeys(item: StoredItem): string[] {
  const gallery = Array.isArray(item.gallery) ? item.gallery : [];
  return [String(item.thumbnail || ''), ...gallery.map(String)].filter(Boolean);
}

/** Removes obsolete storage objects without ever failing the saved content operation.
 * Shared keys are kept while any opportunity still references them in either image field. */
export async function removeUnreferencedThumbnails(keys: readonly unknown[]): Promise<void> {
  const normalized = [
    ...new Set(
      keys
        .map(String)
        .map((key) => key.trim())
        .filter(Boolean),
    ),
  ];
  if (!normalized.length) return;
  try {
    const opportunities = await db.list('opportunities');
    const referenced = new Set(opportunities.flatMap(referencedImageKeys));
    await Promise.all(
      normalized.filter((key) => !referenced.has(key)).map((key) => deleteThumbnail(key)),
    );
  } catch (error) {
    console.error('thumbnail cleanup failed:', error);
  }
}

/** Removes one obsolete image key when no opportunity still references it. */
export async function removeUnreferencedThumbnail(key: unknown): Promise<void> {
  await removeUnreferencedThumbnails([key]);
}

/** Who made a write and what to guard: used for the history log and optimistic version checks. */
export interface WriteOptions {
  /** Shown in the history: `admin`, a token name, `approval:<token>`. */
  by?: string;
  /** Rejects the write (409) when the stored item is no longer at this version. */
  expectedVersion?: number;
}

export const versionOf = (item: StoredItem): number => Number(item.version) || 1;

/** Best effort: a failed history line must never fail the save it describes. */
async function recordHistory(
  name: CollectionName,
  item: StoredItem,
  action: HistoryEntry['action'],
  by?: string,
): Promise<void> {
  if (name === 'suggestions') return;
  try {
    await db.history.add({
      itemId: item.id,
      collection: name,
      version: versionOf(item),
      at: String(item.updatedAt || now()),
      by: by || 'admin',
      action,
      snapshot: item,
    });
  } catch (error) {
    console.error('history not written:', error instanceof Error ? error.message : error);
  }
}

function assertVersion(current: StoredItem, expected: number | undefined): void {
  if (expected === undefined || expected === null) return;
  if (versionOf(current) !== Number(expected)) {
    throw fail(
      409,
      'version_conflict',
      `The item changed since you read it (now at version ${versionOf(current)}, you sent ${expected}). Read it again and retry.`,
    );
  }
}

/**
 * Course lessons sent as a whole list are matched to the saved ones by `videoId`: keys the
 * new entry does not mention (description, section, resources...) are kept, never wiped.
 */
function mergeLessonInput(current: StoredItem, input: unknown): unknown {
  const source = input && typeof input === 'object' ? (input as Record<string, unknown>) : {};
  if (!Array.isArray(source.lessons) || !Array.isArray(current.lessons)) return input;
  const saved = new Map(
    (current.lessons as Array<{ videoId: string }>).map((lesson) => [lesson.videoId, lesson]),
  );
  const lessons = source.lessons.map((entry) => {
    const incoming = entry && typeof entry === 'object' ? (entry as Record<string, unknown>) : {};
    const own = saved.get(String(incoming.videoId || '').trim());
    return own ? { ...own, ...incoming } : entry;
  });
  return { ...source, lessons };
}

/** Validates a collection name that came from a URL; throws 404 for an unknown one. */
export function assertCollection(name: string | undefined): CollectionName {
  if (!name || !isCollectionName(name)) throw fail(404, 'unknown_collection', 'Unknown collection');
  return name;
}

export async function list(name: CollectionName): Promise<StoredItem[]> {
  const items = await db.list(name);
  return items.sort(name === 'courses' || name === 'groups' ? byOrder : byDate);
}

export async function get(name: CollectionName, id: string): Promise<StoredItem> {
  const item = await db.get(name, id);
  if (!item) throw fail(404, 'not_found', 'Item not found');
  return item;
}

export async function create(
  name: CollectionName,
  input: unknown,
  options: WriteOptions = {},
): Promise<StoredItem> {
  const definition = collections[name];
  if (definition.noCreate) throw fail(405, 'not_allowed', 'Cannot create this item type here');
  const timestamp = now();
  const item = withPublishedAt(
    name,
    {
      id: newId(definition.prefix),
      createdAt: timestamp,
      updatedAt: timestamp,
      version: 1,
      ...cleanFields(definition.fields, input),
    },
    timestamp,
  );
  await db.put(name, item);
  await recordHistory(name, item, 'create', options.by);
  if (isPublicCollection(name)) await purgePublicCache();
  return item;
}

/** The item as it would be after applying `input` (validated); nothing is saved. */
function buildUpdated(name: CollectionName, current: StoredItem, input: unknown): StoredItem {
  const editableFields = collections[name].fields.filter((field) => !field.readonly);
  const timestamp = now();
  const merged = name === 'courses' ? mergeLessonInput(current, input) : input;
  return withPublishedAt(
    name,
    {
      ...current,
      ...cleanFields(editableFields, merged, { partial: true }),
      updatedAt: timestamp,
      version: versionOf(current) + 1,
    },
    timestamp,
  );
}

/** Dry run of `update`: validates and returns both sides so callers can show a diff. */
export async function previewUpdate(name: CollectionName, id: string, input: unknown) {
  const current = await get(name, id);
  return { current, next: buildUpdated(name, current, input) };
}

export async function update(
  name: CollectionName,
  id: string,
  input: unknown,
  options: WriteOptions & { action?: HistoryEntry['action'] } = {},
): Promise<StoredItem> {
  const current = await get(name, id);
  assertVersion(current, options.expectedVersion);
  const item = buildUpdated(name, current, input);
  // Items saved before versioning existed get their old state recorded as version 1.
  if (current.version === undefined) await recordHistory(name, current, 'baseline', 'system');
  await db.put(name, item);
  await recordHistory(name, item, options.action || 'update', options.by);
  if (name === 'opportunities') {
    const oldKeys = referencedImageKeys(current);
    const newKeys = new Set(referencedImageKeys(item));
    const removed = oldKeys.filter((key) => !newKeys.has(key));
    // The record is already safe; an orphaned object must never fail the content update.
    if (removed.length) await removeUnreferencedThumbnails(removed);
  }
  if (isPublicCollection(name)) await purgePublicCache();
  return item;
}

export async function remove(
  name: CollectionName,
  id: string,
  options: WriteOptions = {},
): Promise<{ ok: true }> {
  const current = await get(name, id);
  assertVersion(current, options.expectedVersion);
  if (!(await db.del(name, id))) throw fail(404, 'not_found', 'Item not found');
  await recordHistory(
    name,
    { ...current, version: versionOf(current) + 1, updatedAt: now() },
    'delete',
    options.by,
  );
  if (name === 'opportunities') {
    const keys = referencedImageKeys(current);
    if (keys.length) await removeUnreferencedThumbnails(keys);
  }
  if (isPublicCollection(name)) await purgePublicCache();
  return { ok: true };
}

export async function getSettings(): Promise<SiteSettings> {
  return withDefaults(await db.getSettings());
}

/** Merges validated values into the stored settings. Groups missing from `patch` stay untouched. */
export async function saveSettings(patch: Record<string, unknown>): Promise<SiteSettings> {
  const current = await getSettings();
  for (const group of Object.keys(schema.settings) as SettingsGroupName[]) {
    if (patch[group]) {
      const values = cleanFields(settingsSchema[group].fields, patch[group], { partial: true });
      Object.assign(current[group], values);
    }
  }
  await db.setSettings(current as SettingsPatch);
  await purgePublicCache();
  return current;
}
