import type { Metadata } from 'next';
import { AdminApp } from '@/features/admin';

export const metadata: Metadata = {
  title: 'لوحة التحكم',
  robots: { index: false, follow: false },
  alternates: { canonical: '/admin' },
};

export default function AdminPage() {
  return (
    <>
      <AdminApp />
      <noscript>
        <p className="center">لوحة التحكم محتاجة JavaScript.</p>
      </noscript>
    </>
  );
}
