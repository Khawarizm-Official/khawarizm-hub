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
  sections: [
    { id: 'content', label: 'الاقتراح', icon: 'bulb' },
    { id: 'handling', label: 'المتابعة', icon: 'check' },
  ],
  fields: [
    textField('name', 'الاسم', { group: 'content', width: 'half', max: 80, readonly: true }),
    selectField('kind', 'النوع', {
      group: 'content',
      width: 'half',
      options: { idea: 'فكرة', problem: 'مشكلة', opportunity: 'فرصة نعرضها' },
      default: 'idea',
      readonly: true,
    }),
    textareaField('text', 'الاقتراح', {
      group: 'content',
      required: true,
      max: 1500,
      readonly: true,
    }),
    selectField('status', 'الحالة', {
      group: 'handling',
      options: { new: 'جديد', read: 'اتقرا', done: 'اتنفذ' },
      ui: 'segmented',
      default: 'new',
    }),
  ],
});
