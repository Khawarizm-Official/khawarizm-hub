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
  fields: [
    textField('title', 'عنوان الفرصة', { required: true, max: 140 }),
    selectField('type', 'النوع', { required: true, options: typeLabels, default: 'grant' }),
    selectField('status', 'الحالة', {
      options: taxonomy.statuses,
      default: 'open',
      hint: 'لو الموعد عدّى، الموقع بيعرضها "انتهت" تلقائيًا.',
    }),
    selectField('country', 'الدولة', { options: taxonomy.countries, default: 'online' }),
    selectField('funding', 'التمويل', { options: taxonomy.funding, default: 'free' }),
    textField('org', 'الجهة', { max: 120 }),
    dateField('deadline', 'آخر موعد للتقديم', { hint: 'سيبه فاضي لو مفتوحة بدون موعد.' }),
    textareaField('summary', 'نبذة', { max: 1500 }),
    linesField('eligibility', 'الشروط', { hint: 'كل سطر شرط.' }),
    linesField('benefits', 'المميزات', { hint: 'كل سطر ميزة.' }),
    linesField('steps', 'طريقة التقديم', { hint: 'كل سطر خطوة.' }),
    urlField('applyUrl', 'رابط التقديم الرسمي'),
    urlField('sourceVideoUrl', 'رابط فيديو الفرصة على يوتيوب'),
    boolField('featured', 'مميّزة (تظهر الأول)', { default: false }),
    publishedField(),
  ],
});
