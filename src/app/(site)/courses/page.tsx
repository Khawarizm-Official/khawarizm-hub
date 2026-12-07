import { CoursesPage } from '@/features/courses';
import { createPageMetadata } from '@/shared/seo/create-metadata';

export const revalidate = 300;

export const metadata = createPageMetadata({
  title: 'الكورسات — قريبًا',
  description: 'الكورسات والامتحانات جاية على مجتمع خوارزم قريبًا، ومن غير تسجيل.',
  path: '/courses',
});

export default CoursesPage;
