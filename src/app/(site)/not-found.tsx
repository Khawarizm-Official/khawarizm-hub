import type { Metadata } from 'next';
import { NotFoundContent } from '@/shared/ui/NotFoundContent';

export const metadata: Metadata = {
  title: 'الصفحة غير موجودة',
  description: 'الصفحة اللي بتدور عليها مش موجودة.',
  robots: { index: false, follow: false },
};

export default function NotFound() {
  return <NotFoundContent />;
}
