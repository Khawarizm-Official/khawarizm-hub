import type { Suggestion } from '@/shared/types/domain';
import { defineCollection, selectField, textareaField, textField } from '../field-helpers';

export const suggestions = defineCollection<Suggestion>({
  label: 'الاقتراحات',
  singular: 'اقتراح',
  icon: 'bulb',
  prefix: 'sug',
  titleField: 'text',
  badges: ['kind', 'status'],
  meta: ['name', 'createdAt'],
  noCreate: true,
  fields: [
    textField('name', 'الاسم', { max: 80, readonly: true }),
    selectField('kind', 'النوع', {
      options: { idea: 'فكرة', problem: 'مشكلة', opportunity: 'فرصة نعرضها' },
      default: 'idea',
      readonly: true,
    }),
    textareaField('text', 'الاقتراح', { required: true, max: 1500, readonly: true }),
    selectField('status', 'الحالة', {
      options: { new: 'جديد', read: 'اتقرا', done: 'اتنفذ' },
      default: 'new',
    }),
  ],
});
