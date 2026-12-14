import Link from 'next/link';
import { hasLink } from '@/shared/lib/format';
import { Icon } from '@/shared/ui/Icon';

export function HowToFollow({ youtubeUrl }: { youtubeUrl: string }) {
  return (
    <section className="container section--tight">
      <p className="t-eyebrow">إزاي تعرف؟</p>
      <h2 className="t-h3">
        هتعرف إن الكورس نزل <span className="mark">إزاي؟</span>
      </h2>
      <p className="t-body-lg muted" style={{ maxWidth: 640 }}>
        من غير حساب ولا تسجيل.
      </p>
      <div className="grid grid--3 mt-3">
        <article className="card sketch fill-pink lift" style={{ padding: 26 }}>
          <span className="icon-tile sketch">
            <Icon name="yt" size={28} />
          </span>
          <h3 className="t-h4 card__title">تابع القناة</h3>
          <p className="muted mt-1">الإعلان بينزل على يوتيوب.</p>
          {hasLink(youtubeUrl) ? (
            <a className="btn btn--light sketch mt-2" href={youtubeUrl}>
              افتح القناة ↗
            </a>
          ) : null}
        </article>
        <article className="card sketch fill-green lift" style={{ padding: 26 }}>
          <span className="icon-tile sketch">
            <Icon name="wa" size={28} />
          </span>
          <h3 className="t-h4 card__title">انضم للجروبات</h3>
          <p className="muted mt-1">هتوصلك الأخبار أول بأول.</p>
          <Link className="btn btn--light sketch mt-2" href="/community#groups">
            الجروبات ←
          </Link>
        </article>
        <article className="card sketch fill-yellow lift" style={{ padding: 26 }}>
          <span className="icon-tile sketch">
            <Icon name="bell" size={28} />
          </span>
          <h3 className="t-h4 card__title">شريط في الرئيسية</h3>
          <p className="muted mt-1">هنعلن في أول صفحة الـ Hub.</p>
          <Link className="btn btn--light sketch mt-2" href="/">
            الرئيسية ←
          </Link>
        </article>
      </div>
    </section>
  );
}
