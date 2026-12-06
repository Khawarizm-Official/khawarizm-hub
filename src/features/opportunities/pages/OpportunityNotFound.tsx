import Link from 'next/link';
import { Icon } from '@/shared/ui/Icon';

/** The in-page "not found" card of the detail route, served with a real 404 status. */
export function OpportunityNotFound() {
  return (
    <main id="main">
      <section className="container section" id="not-found">
        <div className="empty card sketch">
          <Icon name="question" size={54} stroke={1.8} />
          <h1 className="t-h3">الفرصة دي مش موجودة</h1>
          <p className="muted">يمكن الرابط اتغير أو الفرصة اتشالت.</p>
          <Link className="btn sketch mt-2" href="/opportunities">
            كل الفرص
          </Link>
        </div>
      </section>
    </main>
  );
}
