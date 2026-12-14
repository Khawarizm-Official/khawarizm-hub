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

export interface AdminNavItem {
  view: AdminView;
  label: string;
  icon: IconName;
  /** What this screen controls, in the admin's words: shown on the overview cards. */
  where: string;
}

/** The sidebar and the overview read the same groups, so both always match. */
export const ADMIN_NAV: { id: string; label: string; items: AdminNavItem[] }[] = [
  {
    id: 'start',
    label: '',
    items: [{ view: 'overview', label: 'نظرة عامة', icon: 'globe', where: '' }],
  },
  {
    id: 'content',
    label: 'المحتوى',
    items: [
      { view: 'opportunities', label: 'الفرص', icon: 'trophy', where: 'الرئيسية وصفحة الفرص' },
      { view: 'courses', label: 'الكورسات', icon: 'book', where: 'صفحة الكورسات وتايم لاين الفيديوهات' },
      { view: 'activities', label: 'الأنشطة', icon: 'pencil', where: 'صفحة الأنشطة' },
      { view: 'youtube', label: 'فيديو الرئيسية', icon: 'yt', where: 'أول الصفحة الرئيسية' },
    ],
  },
  {
    id: 'community',
    label: 'المجتمع',
    items: [
      { view: 'groups', label: 'الجروبات', icon: 'users', where: 'صفحة الجروبات' },
      { view: 'suggestions', label: 'الاقتراحات', icon: 'bulb', where: 'رسايل الزوار، مش بتتنشر' },
    ],
  },
  {
    id: 'system',
    label: 'الإعدادات',
    items: [
      { view: 'settings', label: 'إعدادات الموقع', icon: 'code', where: 'النصوص والروابط في كل الموقع' },
      { view: 'ai', label: 'الذكاء الاصطناعي', icon: 'bot', where: 'صلاحيات المساعد وموافقاتك' },
    ],
  },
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
