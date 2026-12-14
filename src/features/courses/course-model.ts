import { collections } from '@/shared/schema';
import { pluralAr, type ArabicPluralForms } from '@/shared/lib/format';
import type { Course } from '@/shared/types/domain';

export const levelLabels: Readonly<Record<string, string>> =
  collections.courses.fields.find((field) => field.key === 'level')?.options || {};

const VIDEO_FORMS: ArabicPluralForms = {
  zero: 'فيديو',
  one: 'فيديو واحد',
  two: 'فيديوهين',
  few: '{n} فيديوهات',
  many: '{n} فيديو',
  other: '{n} فيديو',
};

export const videoCount = (course: Course) => pluralAr(course.lessons?.length || 0, VIDEO_FORMS);

export const videoThumbnail = (videoId: string) =>
  `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`;

export const hasTimeline = (course: Course) => !!course.lessons?.length;
