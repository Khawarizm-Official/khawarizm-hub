import { schema, settings as settingsSchema } from '@/shared/schema';
import type { SettingsGroupName, SiteSettings } from '@/shared/types/domain';
import type { SettingsPatch } from '@/server/db/types';

type GroupValues = Record<string, unknown>;

/** Default values of one settings group, taken from the schema. */
function groupDefaults(group: SettingsGroupName): GroupValues {
  const defaults: GroupValues = {};
  for (const field of settingsSchema[group].fields) {
    defaults[field.key] =
      field.defaultValue !== undefined ? field.defaultValue : field.type === 'bool' ? false : '';
  }
  return defaults;
}

/** Fills every missing settings group and key with its schema default. */
export function withDefaults(stored: SettingsPatch | null | undefined): SiteSettings {
  const source = (stored || {}) as Record<string, GroupValues | null | undefined>;
  const result: Record<string, GroupValues> = {};
  for (const group of Object.keys(schema.settings) as SettingsGroupName[]) {
    result[group] = Object.assign(groupDefaults(group), source[group] || {});
  }
  return result as unknown as SiteSettings;
}
