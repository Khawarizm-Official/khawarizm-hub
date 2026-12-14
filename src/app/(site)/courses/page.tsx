import { CoursesPage } from '@/features/courses';
import { createPageMetadata } from '@/shared/seo/create-metadata';

export const revalidate = 300;

export const metadata = createPageMetadata({
  title: 'الكورسات',
  description: 'مسارات برمجة بالعربي: فيديوهات كل كورس بالترتيب مع شرح لكل فيديو، من غير تسجيل.',
  path: '/courses',
});

export default CoursesPage;
