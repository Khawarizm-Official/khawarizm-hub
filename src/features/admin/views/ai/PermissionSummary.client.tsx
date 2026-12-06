'use client';

import { collectionNames, collections, settings as settingsSchema } from '@/shared/schema';
import type { TokenPermissions } from '@/shared/types/ai';
import { SETTINGS_MODE_LABELS } from '../../lib/admin-text';
import { AI_SETTINGS_GROUPS } from '../../lib/ai-settings-groups';

const ACTION_LABELS = {
  read: 'قراءة',
  create: 'إضافة',
  update: 'تعديل',
  delete: 'حذف',
  publish: 'نشر',
};
const WRITE_ACTIONS = ['create', 'update', 'delete', 'publish'] as const;

/** Chips that summarize what a token may do ("*" = after owner approval). */
export function PermissionSummary({ permissions }: { permissions: TokenPermissions }) {
  const chips: { key: string; text: string }[] = [];
  for (const name of collectionNames) {
    const access = permissions.collections?.[name];
    if (!access) continue;
    const actions: string[] = [];
    if (access.read && access.read !== 'none') {
      actions.push(ACTION_LABELS.read + (access.read === 'published' ? ' (منشور)' : ''));
    }
    for (const action of WRITE_ACTIONS) {
      if (access[action] === 'allow') actions.push(ACTION_LABELS[action]);
      else if (access[action] === 'approval') actions.push(ACTION_LABELS[action] + '*');
    }
    if (actions.length)
      chips.push({ key: name, text: collections[name].label + ': ' + actions.join('، ') });
  }
  for (const group of AI_SETTINGS_GROUPS) {
    const mode = permissions.settings?.[group];
    if (mode && mode !== 'none') {
      chips.push({
        key: 's:' + group,
        text: settingsSchema[group].label.split(' (')[0] + ': ' + SETTINGS_MODE_LABELS[mode],
      });
    }
  }
  if (!chips.length) return <span className="muted t-small">من غير أي صلاحية</span>;
  return (
    <>
      {chips.map((chip) => (
        <span className="chip chip--sm" key={chip.key}>
          {chip.text}
        </span>
      ))}
    </>
  );
}
