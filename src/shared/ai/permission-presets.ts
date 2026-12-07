import { collectionNames } from '@/shared/schema';
import type { CollectionPermissions, TokenPermissions } from '@/shared/types/ai';
import type { CollectionName } from '@/shared/types/domain';

export type PresetName = 'drafts' | 'approval' | 'readonly' | 'full';

function emptyCollections(): Record<CollectionName, CollectionPermissions> {
  const collections = {} as Record<CollectionName, CollectionPermissions>;
  for (const name of collectionNames) {
    collections[name] = {
      read: 'none',
      create: 'deny',
      update: 'deny',
      delete: 'deny',
      publish: 'deny',
      denyFields: [],
    };
  }
  return collections;
}

/** Only the opportunities permissions differ between presets. */
function preset(opportunities: Partial<CollectionPermissions>): TokenPermissions {
  const collections = emptyCollections();
  Object.assign(collections.opportunities, opportunities);
  return {
    collections,
    settings: { links: 'none', announcement: 'none', youtube: 'none' },
    youtubePreview: false,
  };
}

export const PRESETS: Record<PresetName, () => TokenPermissions> = {
  readonly: () => preset({ read: 'all' }),
  drafts: () => preset({ read: 'all', create: 'allow', update: 'allow' }),
  approval: () =>
    preset({
      read: 'all',
      create: 'approval',
      update: 'approval',
      delete: 'approval',
      publish: 'approval',
    }),
  full: () =>
    preset({ read: 'all', create: 'allow', update: 'allow', delete: 'allow', publish: 'allow' }),
};

export const PRESET_BUTTONS: [PresetName, string][] = [
  ['drafts', 'مسودات بس (مُوصى بيه)'],
  ['approval', 'كل حاجة بعد موافقتي'],
  ['readonly', 'قراءة بس'],
  ['full', 'تحكم كامل في الفرص'],
];

/** Presets an OAuth client may request from the consent screen (no full control by default). */
export const OAUTH_PRESETS: [Extract<PresetName, 'drafts' | 'approval' | 'readonly'>, string][] = [
  ['drafts', 'مسودات بس (مُوصى بيه)'],
  ['approval', 'كل حاجة بعد موافقتي'],
  ['readonly', 'قراءة بس'],
];

export type OAuthPresetName = (typeof OAUTH_PRESETS)[number][0];

export function isOAuthPreset(value: unknown): value is OAuthPresetName {
  return OAUTH_PRESETS.some(([name]) => name === value);
}
