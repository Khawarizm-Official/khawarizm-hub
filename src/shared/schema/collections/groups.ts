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
  sections: [
    { id: 'basic', label: 'المعلومات الأساسية', icon: 'users' },
    { id: 'links', label: 'روابط الانضمام', icon: 'link' },
    { id: 'publish', label: 'الترتيب والنشر', icon: 'eye' },
  ],
  fields: [
    textField('title', 'اسم الجروب', { group: 'basic', width: 'full', required: true, max: 120 }),
    textareaField('description', 'وصف', { group: 'basic', max: 400 }),
    textField('members', 'عدد الأعضاء (نص)', { group: 'basic', width: 'half', max: 30 }),
    urlField('whatsappUrl', 'رابط واتساب', { group: 'links', width: 'half' }),
    urlField('telegramUrl', 'رابط تيليجرام', { group: 'links', width: 'half' }),
    orderField(),
    publishedField(),
  ],
});
