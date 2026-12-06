import Link from 'next/link';

export function CommunityBand() {
  return (
    <section className="container section--tight">
      <div className="band sketch fill-ink" style={{ color: '#fff' }}>
        <div>
          <h2 className="t-h3" style={{ color: 'var(--gold)' }}>
            جروباتنا وأنشطتنا
          </h2>
          <p className="t-body-lg" style={{ color: 'var(--night-text)', marginTop: 10 }}>
            الورش وجروبات منح اللغة الألمانية وغيرها. شاركنا اقتراحاتك لتحسين المكان.
          </p>
        </div>
        <div className="band__actions">
          <Link className="btn sketch" href="/community#suggest">
            اقترح تحسين
          </Link>
          <Link className="btn btn--light sketch" href="/community#groups">
            ادخل الجروبات
          </Link>
        </div>
      </div>
    </section>
  );
}
