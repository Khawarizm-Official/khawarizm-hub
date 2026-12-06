import type { IconName } from '@/shared/icons';

export type AdminView =
  | 'overview'
  | 'opportunities'
  | 'courses'
  | 'groups'
  | 'activities'
  | 'suggestions'
  | 'youtube'
  | 'ai'
  | 'settings';

export const ADMIN_NAV: { view: AdminView; label: string; icon: IconName }[] = [
  { view: 'overview', label: 'نظرة عامة', icon: 'globe' },
  { view: 'opportunities', label: 'الفرص', icon: 'trophy' },
  { view: 'courses', label: 'الكورسات', icon: 'book' },
  { view: 'groups', label: 'الجروبات', icon: 'users' },
  { view: 'activities', label: 'الأنشطة', icon: 'pencil' },
  { view: 'suggestions', label: 'الاقتراحات', icon: 'bulb' },
  { view: 'youtube', label: 'اليوتيوب', icon: 'yt' },
  { view: 'ai', label: 'الذكاء الاصطناعي', icon: 'bot' },
  { view: 'settings', label: 'إعدادات الموقع', icon: 'code' },
];

export const READ_LABELS = { none: 'لا', published: 'المنشور فقط', all: 'الكل' };
export const MODE_LABELS = { deny: 'ممنوع', approval: 'بموافقتي', allow: 'مسموح' };
export const SETTINGS_MODE_LABELS = {
  none: 'ممنوع',
  read: 'قراءة فقط',
  approval: 'بموافقتي',
  write: 'تعديل مباشر',
};
export const PROPOSAL_KIND_LABELS: Record<string, string> = {
  create: 'إضافة',
  update: 'تعديل',
  delete: 'حذف',
  settings: 'إعدادات',
};
