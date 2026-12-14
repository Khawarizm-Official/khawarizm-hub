import { fail } from '@/server/api/http';
import { purgePublicCache } from '@/server/cache/purge';
import { db } from '@/server/db';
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

export async function create(name: CollectionName, input: unknown): Promise<StoredItem> {
  const definition = collections[name];
  if (definition.noCreate) throw fail(405, 'not_allowed', 'Cannot create this item type here');
  const timestamp = now();
  const item = withPublishedAt(
    name,
    {
      id: newId(definition.prefix),
      createdAt: timestamp,
      updatedAt: timestamp,
      ...cleanFields(definition.fields, input),
    },
    timestamp,
  );
  await db.put(name, item);
  if (isPublicCollection(name)) await purgePublicCache();
  return item;
}

export async function update(
  name: CollectionName,
  id: string,
  input: unknown,
): Promise<StoredItem> {
  const definition = collections[name];
  const current = await get(name, id);
  const editableFields = definition.fields.filter((field) => !field.readonly);
  const timestamp = now();
  const item = withPublishedAt(
    name,
    {
      ...current,
      ...cleanFields(editableFields, input, { partial: true }),
      updatedAt: timestamp,
    },
    timestamp,
  );
  await db.put(name, item);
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

export async function remove(name: CollectionName, id: string): Promise<{ ok: true }> {
  const current = await get(name, id);
  if (!(await db.del(name, id))) throw fail(404, 'not_found', 'Item not found');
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
