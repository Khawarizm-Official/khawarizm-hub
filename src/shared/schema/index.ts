/* Single source of truth for CONTENT STRUCTURE.
   Used by the API (validation), the admin form builder and the AI (MCP) tools.
   Add a field in `collections/` and it appears in the admin form and is validated on the server. */
import type { CollectionName, SettingsGroupName } from '@/shared/types/domain';
import { activities } from './collections/activities';
import { courses } from './collections/courses';
import { groups } from './collections/groups';
import { opportunities } from './collections/opportunities';
import { suggestions } from './collections/suggestions';
import type { CollectionDefinition, SettingsGroupDefinition } from './field-helpers';
import { settings } from './settings';
import { taxonomy } from './taxonomy';

export { labelsOf } from './field-helpers';
export type {
  CollectionDefinition,
  FieldDefinition,
  FormSection,
  SettingsGroupDefinition,
} from './field-helpers';
export { taxonomy } from './taxonomy';
export { isOpportunityType, opportunityTypeKeys, typeLabels } from './taxonomy';
export { settings };

export const collections = {
  opportunities,
  courses,
  groups,
  activities,
  suggestions,
} satisfies Record<CollectionName, CollectionDefinition>;

export const schema = { taxonomy, collections, settings };

export const collectionNames = Object.keys(collections) as CollectionName[];

export function isCollectionName(value: string): value is CollectionName {
  return Object.prototype.hasOwnProperty.call(collections, value);
}

export function getCollection(name: CollectionName): CollectionDefinition {
  return collections[name];
}

export function getSettingsGroup(name: SettingsGroupName): SettingsGroupDefinition {
  return settings[name];
}
