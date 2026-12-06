import type { Course } from '@/shared/types/domain';
import {
  defineCollection,
  orderField,
  publishedField,
  selectField,
  textareaField,
  textField,
  urlField,
} from '../field-helpers';

export const courses = defineCollection<Course>({
  label: 'الكورسات',
  singular: 'كورس',
  icon: 'book',
  prefix: 'crs',
  titleField: 'title',
  badges: ['status', 'level', 'published'],
  meta: ['duration'],
  fields: [
    textField('title', 'اسم الكورس', { required: true, max: 140 }),
    selectField('status', 'الحالة', {
      options: { soon: 'قريبًا', open: 'متاح' },
      default: 'soon',
    }),
    selectField('level', 'المستوى', {
      options: { beginner: 'مبتدئ', intermediate: 'متوسط', advanced: 'متقدم' },
      default: 'beginner',
    }),
    textField('duration', 'المدة', { max: 60 }),
    textareaField('description', 'وصف', { max: 800 }),
    urlField('url', 'رابط الكورس (قائمة التشغيل أو الصفحة)'),
    orderField(),
    publishedField(),
  ],
});
