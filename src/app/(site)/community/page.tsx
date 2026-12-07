import { CommunityPage } from '@/features/community';
import { createPageMetadata } from '@/shared/seo/create-metadata';

export const revalidate = 300;

export const metadata = createPageMetadata({
  title: 'المجتمع',
  description: 'جروبات خوارزم وأنشطتها وورشها، ونموذج لاقتراح تحسينات.',
  path: '/community',
});

export default CommunityPage;
