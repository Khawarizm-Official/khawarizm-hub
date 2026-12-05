import Script from 'next/script';

export const metadata = {
  title: 'لوحة التحكم',
  robots: { index: false, follow: false },
  alternates: { canonical: '/admin' },
};

export default function AdminPage() {
  return (
    <>
      <div id="app" className="admin">
        <p className="center" style={{ padding: '80px 0' }}>
          جاري التحميل...
        </p>
      </div>
      <div className="toast" id="toast" role="status" aria-live="polite" hidden />
      <noscript>
        <p className="center">لوحة التحكم محتاجة JavaScript.</p>
      </noscript>
      <Script src="/legacy/admin-bundle.js" strategy="afterInteractive" />
    </>
  );
}
