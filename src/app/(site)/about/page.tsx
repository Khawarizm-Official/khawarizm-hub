import { AboutPage } from '@/features/about';
import { createPageMetadata } from '@/shared/seo/create-metadata';

export const revalidate = 300;

export const metadata = createPageMetadata({
  title: 'عن خوارزم وخدماتنا',
  description: 'التعريف بفريق خوارزم وخدماته على الموقع الرسمي، والفرق بينه وبين مجتمع خوارزم.',
  path: '/about',
});

export default AboutPage;
