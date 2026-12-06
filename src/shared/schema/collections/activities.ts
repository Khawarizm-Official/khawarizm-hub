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
  fields: [
    textField('title', 'اسم النشاط', { required: true, max: 140 }),
    selectField('status', 'الحالة', {
      options: { active: 'شغال', soon: 'قريبًا', done: 'خلص' },
      default: 'active',
    }),
    textField('date', 'الموعد (نص حر)', { max: 60 }),
    urlField('url', 'رابط (اختياري)'),
    publishedField(),
  ],
});
