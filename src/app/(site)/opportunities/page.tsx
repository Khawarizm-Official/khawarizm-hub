import { OpportunitiesPage } from '@/features/opportunities';
import { createPageMetadata } from '@/shared/seo/create-metadata';

export const revalidate = 300;

export const metadata = createPageMetadata({
  title: 'كل الفرص المتاحة',
  description:
    'ابحث وفلتر بين المنح والمسابقات والكورسات المجانية والورش والتدريبات والوظائف وفرص التطوع، وافتح تفاصيل كل فرصة.',
  path: '/opportunities',
});

export default OpportunitiesPage;
