import type { Course } from '@/shared/types/domain';
import {
  defineCollection,
  lessonsField,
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
  sections: [
    { id: 'basic', label: 'المعلومات الأساسية', icon: 'book' },
    { id: 'details', label: 'التفاصيل', icon: 'clock' },
    { id: 'lessons', label: 'تايم لاين الفيديوهات', icon: 'yt' },
    { id: 'publish', label: 'الترتيب والنشر', icon: 'eye' },
  ],
  fields: [
    textField('title', 'اسم الكورس', { group: 'basic', width: 'full', required: true, max: 140 }),
    textareaField('description', 'وصف', { group: 'basic', max: 800 }),
    selectField('status', 'الحالة', {
      group: 'details',
      width: 'half',
      options: { soon: 'قريبًا', open: 'متاح' },
      ui: 'segmented',
      default: 'soon',
    }),
    selectField('level', 'المستوى', {
      group: 'details',
      width: 'half',
      options: { beginner: 'مبتدئ', intermediate: 'متوسط', advanced: 'متقدم' },
      ui: 'level',
      default: 'beginner',
    }),
    textField('duration', 'المدة', {
      group: 'details',
      width: 'half',
      max: 60,
      suggestions: ['٤ ساعات', 'أسبوعين', 'شهر', 'شهرين'],
    }),
    urlField('url', 'رابط الكورس (قائمة التشغيل أو الصفحة)', { group: 'details' }),
    urlField('playlistUrl', 'رابط قائمة التشغيل على يوتيوب', {
      group: 'lessons',
      hint: 'الصق الرابط واحفظ. الشرح اللي تكتبه بيفضل لو سحبت تاني.',
    }),
    selectField('lessonOrder', 'ترتيب الدروس', {
      group: 'lessons',
      width: 'half',
      options: { reverse: 'عكس القائمة', playlist: 'زي القائمة' },
      ui: 'segmented',
      default: 'reverse',
    }),
    selectField('autoSync', 'الفيديوهات الجديدة', {
      group: 'lessons',
      width: 'half',
      options: { auto: 'تنزل لوحدها', manual: 'أنا بسحبها' },
      ui: 'segmented',
      default: 'auto',
    }),
    lessonsField('lessons', 'الفيديوهات وشرح كل واحد', { group: 'lessons' }),
    orderField(),
    publishedField(),
  ],
});
