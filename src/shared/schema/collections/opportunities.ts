import type { Opportunity } from '@/shared/types/domain';
import {
  boolField,
  dateField,
  defineCollection,
  linesField,
  publishedField,
  selectField,
  textareaField,
  textField,
  urlField,
} from '../field-helpers';
import { taxonomy, typeLabels } from '../taxonomy';

export const opportunities = defineCollection<Opportunity>({
  label: 'الفرص',
  singular: 'فرصة',
  icon: 'trophy',
  prefix: 'opp',
  titleField: 'title',
  badges: ['type', 'status', 'funding', 'published'],
  meta: ['org', 'deadline'],
  sections: [
    { id: 'basic', label: 'المعلومات الأساسية', hint: 'اللي الزائر بيشوفه الأول.', icon: 'cap' },
    { id: 'status', label: 'الحالة والتصنيف', icon: 'clock' },
    { id: 'details', label: 'التفاصيل', hint: 'كل بند في سطر لوحده.', icon: 'pencil' },
    { id: 'links', label: 'الروابط', icon: 'link' },
    { id: 'publish', label: 'النشر', icon: 'eye' },
  ],
  fields: [
    textField('title', 'عنوان الفرصة', {
      group: 'basic',
      required: true,
      max: 140,
      placeholder: 'مثال: منحة جوجل لتعلّم البرمجة',
    }),
    selectField('type', 'النوع', {
      group: 'basic',
      required: true,
      options: typeLabels,
      default: 'grant',
    }),
    textField('org', 'الجهة', { group: 'basic', max: 120, placeholder: 'اسم الجهة المنظمة' }),
    textareaField('summary', 'نبذة', {
      group: 'basic',
      max: 1500,
      placeholder: 'فقرة قصيرة تشرح الفرصة لأي حد يقرأها لأول مرة',
    }),
    selectField('status', 'الحالة', {
      group: 'status',
      width: 'half',
      options: taxonomy.statuses,
      default: 'open',
      hint: 'لو الموعد عدّى، الموقع بيعرضها "انتهت" تلقائيًا.',
    }),
    dateField('deadline', 'آخر موعد للتقديم', {
      group: 'status',
      width: 'half',
      hint: 'سيبه فاضي لو مفتوحة بدون موعد.',
    }),
    selectField('country', 'الدولة', {
      group: 'status',
      width: 'half',
      options: taxonomy.countries,
      default: 'online',
    }),
    selectField('funding', 'التمويل', {
      group: 'status',
      width: 'half',
      options: taxonomy.funding,
      default: 'free',
    }),
    linesField('eligibility', 'الشروط', { group: 'details', hint: 'كل سطر شرط.' }),
    linesField('benefits', 'المميزات', { group: 'details', hint: 'كل سطر ميزة.' }),
    linesField('steps', 'طريقة التقديم', { group: 'details', hint: 'كل سطر خطوة.' }),
    urlField('applyUrl', 'رابط التقديم الرسمي', { group: 'links' }),
    urlField('sourceVideoUrl', 'رابط فيديو الفرصة على يوتيوب', { group: 'links' }),
    boolField('featured', 'مميّزة (تظهر الأول)', { group: 'publish', default: false }),
    publishedField(),
  ],
});
