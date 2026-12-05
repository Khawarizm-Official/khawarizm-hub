import Link from 'next/link';

export default function NotFoundContent() {
  return (
    <main id="main">
      <section className="container center" style={{ paddingBlock: '60px 90px' }}>
        <p className="hand-note" style={{ display: 'inline-block' }}>
          ضعنا هنا؟ ↙
        </p>
        <div>
          <span className="big-404 mark mark--draw" style={{ background: 'none' }}>
            ٤٠٤
          </span>
        </div>
        <h1 className="t-h3" style={{ margin: '26px 0 10px' }}>
          الصفحة دي مش موجودة
        </h1>
        <p className="t-body-lg muted" style={{ marginBottom: 30 }}>
          يمكن الرابط اتغير، أو الفرصة اتشالت.
        </p>
        <div className="cluster" style={{ justifyContent: 'center', '--cluster': '18px' }}>
          <Link className="btn sketch" href="/">
            ارجع للرئيسية
          </Link>
          <Link className="btn btn--light sketch" href="/opportunities">
            شوف الفرص
          </Link>
        </div>
      </section>
    </main>
  );
}
