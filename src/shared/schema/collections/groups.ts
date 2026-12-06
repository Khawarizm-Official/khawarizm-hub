import type { Group } from '@/shared/types/domain';
import {
  defineCollection,
  orderField,
  publishedField,
  textareaField,
  textField,
  urlField,
} from '../field-helpers';

export const groups = defineCollection<Group>({
  label: 'الجروبات',
  singular: 'جروب',
  icon: 'users',
  prefix: 'grp',
  titleField: 'title',
  badges: ['published'],
  meta: ['members'],
  fields: [
    textField('title', 'اسم الجروب', { required: true, max: 120 }),
    textareaField('description', 'وصف', { max: 400 }),
    urlField('whatsappUrl', 'رابط واتساب'),
    urlField('telegramUrl', 'رابط تيليجرام'),
    textField('members', 'عدد الأعضاء (نص)', { max: 30 }),
    orderField(),
    publishedField(),
  ],
});
