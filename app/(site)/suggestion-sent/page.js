import Link from 'next/link';

export const metadata = {
  title: 'وصلنا اقتراحك',
  description: 'تم استلام اقتراحك، شكرًا لمساعدتنا في تحسين مجتمع خوارزم.',
  robots: { index: false, follow: false },
  alternates: { canonical: '/suggestion-sent' },
};

export default function SuggestionSentPage() {
  return (
    <main id="main">
      <section className="container narrow" style={{ paddingBlock: '56px 90px' }}>
        <div className="card sketch fill-green center" style={{ padding: 50 }}>
          <svg width="110" height="110" viewBox="0 0 110 110" aria-hidden="true">
            <circle
              cx="55"
              cy="55"
              r="46"
              fill="#fff"
              stroke="#0B1F44"
              strokeWidth="3"
              filter="url(#hub-rough)"
            />
            <path
              className="draw-path"
              pathLength="1"
              d="M32 57l16 16 31-34"
              fill="none"
              stroke="#1971C2"
              strokeWidth="7"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <h1 className="t-h3" style={{ margin: '18px 0 8px' }}>
            وصلنا اقتراحك!
          </h1>
          <p className="t-body-lg" style={{ marginBottom: 26 }}>
            شكرًا إنك ساعدتنا نحسّن المكان. بنقرأ كل اقتراح.
          </p>
          <div className="cluster" style={{ justifyContent: 'center', '--cluster': '18px' }}>
            <Link className="btn sketch" href="/community">
              ارجع للمجتمع
            </Link>
            <Link className="btn btn--light sketch" href="/opportunities">
              شوف الفرص
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
