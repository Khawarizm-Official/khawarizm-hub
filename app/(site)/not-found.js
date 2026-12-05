import NotFoundContent from '@/components/NotFoundContent';

export const metadata = {
  title: 'الصفحة غير موجودة',
  description: 'الصفحة اللي بتدور عليها مش موجودة.',
  robots: { index: false, follow: false },
};

export default function NotFound() {
  return <NotFoundContent />;
}
