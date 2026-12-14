import type { Activity } from '@/shared/types/domain';
import {
  defineCollection,
  publishedField,
  selectField,
  textField,
  urlField,
} from '../field-helpers';

export const activities = defineCollection<Activity>({
  label: 'الأنشطة',
  singular: 'نشاط',
  icon: 'pencil',
  prefix: 'act',
  titleField: 'title',
  badges: ['status', 'published'],
  meta: ['date'],
  sections: [
    { id: 'basic', label: 'المعلومات الأساسية', icon: 'pencil' },
    { id: 'publish', label: 'النشر', icon: 'eye' },
  ],
  fields: [
    textField('title', 'اسم النشاط', { group: 'basic', width: 'full', required: true, max: 140 }),
    selectField('status', 'الحالة', {
      group: 'basic',
      width: 'half',
      options: { active: 'شغال', soon: 'قريبًا', done: 'خلص' },
      ui: 'segmented',
      default: 'active',
    }),
    textField('date', 'الموعد (نص حر)', {
      group: 'basic',
      width: 'half',
      max: 60,
      suggestions: ['كل أسبوع', 'كل جمعة', 'قريبًا', 'خلال الشهر'],
    }),
    urlField('url', 'رابط (اختياري)', { group: 'basic' }),
    publishedField(),
  ],
});
