import { collections, collectionNames } from '@/shared/schema';
import type { CollectionName } from '@/shared/types/domain';
import type {
  AiSettingsGroup,
  CollectionPermissions,
  PermissionMode,
  ReadLevel,
  SettingsMode,
  TokenPermissions,
} from './types';

export const PERMISSION_MODES: PermissionMode[] = ['deny', 'approval', 'allow'];
export const READ_LEVELS: ReadLevel[] = ['none', 'published', 'all'];
export const SETTINGS_MODES: SettingsMode[] = ['none', 'read', 'approval', 'write'];
/** The `ai` settings group is never reachable by an AI token. */
export const AI_SETTINGS_GROUPS: AiSettingsGroup[] = ['links', 'announcement', 'youtube'];

export const pick = <T extends string>(value: unknown, allowed: readonly T[], fallback: T): T =>
  allowed.includes(value as T) ? (value as T) : fallback;

export function clamp(value: unknown, min: number, max: number, fallback: number): number {
  const parsed = parseInt(String(value), 10);
  return Number.isNaN(parsed) ? fallback : Math.max(min, Math.min(max, parsed));
}

type LooseCollectionPermissions = Partial<Record<keyof CollectionPermissions, unknown>>;

function normalizeCollection(name: CollectionName, input: unknown): CollectionPermissions {
  const definition = collections[name];
  const given = (input || {}) as LooseCollectionPermissions;
  const keys = definition.fields.map((field) => field.key);
  const canPublish = definition.fields.some((field) => field.key === 'published');
  const denyFields = Array.isArray(given.denyFields) ? (given.denyFields as unknown[]) : [];
  return {
    read: pick(given.read, READ_LEVELS, 'none'),
    create: definition.noCreate ? 'deny' : pick(given.create, PERMISSION_MODES, 'deny'),
    update: pick(given.update, PERMISSION_MODES, 'deny'),
    delete: pick(given.delete, PERMISSION_MODES, 'deny'),
    publish: canPublish ? pick(given.publish, PERMISSION_MODES, 'deny') : 'deny',
    denyFields: denyFields.filter(
      (key): key is string => typeof key === 'string' && keys.includes(key) && key !== 'published',
    ),
  };
}

/** Cleans a permission matrix from the admin: unknown values become the safest option ("deny"). */
export function normalizePermissions(input: unknown): TokenPermissions {
  const given = (input && typeof input === 'object' ? input : {}) as {
    collections?: Record<string, unknown>;
    settings?: Record<string, unknown>;
    youtubePreview?: unknown;
  };
  const result = {
    collections: {} as TokenPermissions['collections'],
    settings: {} as TokenPermissions['settings'],
    youtubePreview: !!given.youtubePreview,
  };
  for (const name of collectionNames) {
    result.collections[name] = normalizeCollection(name, given.collections?.[name]);
  }
  for (const group of AI_SETTINGS_GROUPS) {
    result.settings[group] = pick(given.settings?.[group], SETTINGS_MODES, 'none');
  }
  return result;
}
