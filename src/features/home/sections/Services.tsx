import Link from 'next/link';
import { hasLink } from '@/shared/lib/format';
import { Icon } from '@/shared/ui/Icon';

const LESSONS = [
  { title: 'الأساسيات', done: true },
  { title: 'أول مشروع', done: true },
  { title: 'التطبيق العملي', done: false },
];

/** What Khawarizm makes, shown rather than listed: code, a course path and what is coming. */
export function Services({ channelUrl }: { channelUrl: string }) {
  return (
    <section className="container section--tight" aria-labelledby="services-title">
      <div className="section-head">
        <p className="t-eyebrow">مش بس فرص</p>
        <h2 className="t-h3" id="services-title">
          بنتعلّم برمجة <span className="mark">بالعربي</span>
        </h2>
      </div>
      <div className="bento">
        <article className="bento__code card sketch">
          <div className="code-window" dir="ltr" aria-hidden="true">
            <span className="code-window__dots">
              <i />
              <i />
              <i />
            </span>
            <pre>
              <code>
                <em>package</em> main{'\n\n'}
                <em>func</em> <b>main</b>() {'{'}
                {'\n'}
                {'  '}println(<q>أهلًا بيك في خوارزم</q>){'\n'}
                {'}'}
              </code>
            </pre>
          </div>
          <h3 className="t-h4">محتوى برمجة</h3>
          <p>شرح وفيديوهات برمجة بالعربي، خطوة بخطوة.</p>
          {hasLink(channelUrl) ? (
            <a className="btn sketch" href={channelUrl}>
              اتفرّج على القناة ↗
            </a>
          ) : null}
        </article>
        <article className="card sketch fill-yellow bento__courses">
          <h3 className="t-h4">كورسات مرتبة</h3>
          <p className="muted">كل كورس تايم لاين: كل فيديو وفيه إيه.</p>
          <ul className="mini-path">
            {LESSONS.map((lesson) => (
              <li data-done={lesson.done} key={lesson.title}>
                {lesson.title}
              </li>
            ))}
          </ul>
          <Link className="btn btn--light btn--sm sketch" href="/courses">
            شوف الكورسات ←
          </Link>
        </article>
        <article className="card sketch fill-purple bento__soon">
          <span className="icon-tile sketch">
            <Icon name="clock" size={28} />
          </span>
          <div>
            <h3 className="t-h4">امتحانات على الـ Hub</h3>
            <p className="muted">جاية في تحديث قريب.</p>
          </div>
        </article>
      </div>
    </section>
  );
}
