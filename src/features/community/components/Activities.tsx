import { fmtDate } from '@/shared/lib/dates';
import { arabicNumber, isPlaceholder, safeUrl } from '@/shared/lib/format';
import type { Activity, ActivityStatus } from '@/shared/types/domain';
import { Icon } from '@/shared/ui/Icon';

const STATUS: Record<ActivityStatus, { label: string; bg: string }> = {
  active: { label: 'شغال', bg: 'green' },
  soon: { label: 'قريبًا', bg: 'yellow' },
  done: { label: 'خلص', bg: 'white' },
};

export function Activities({ activities = [] }: { activities?: Activity[] }) {
  if (!activities.length) {
    return (
      <div className="empty card sketch mt-3">
        <Icon name="pencil" size={54} stroke={1.8} />
        <h3 className="t-h3">مفيش أنشطة معلنة دلوقتي</h3>
        <p className="muted">هنضيفها هنا أول ما نبدأ.</p>
      </div>
    );
  }
  // One column per state, so what is running now is never buried under what ended.
  const columns = (Object.keys(STATUS) as ActivityStatus[])
    .map((key) => ({
      key,
      ...STATUS[key],
      items: activities.filter((activity) => (STATUS[activity.status] ? activity.status : 'active') === key),
    }))
    .filter((column) => column.items.length);
  return (
    <div className="board mt-3">
      {columns.map((column) => (
        <section className={`board__col card sketch fill-${column.bg}`} key={column.key}>
          <h3 className="t-h4">
            {column.label} <span className="chip chip--sm">{arabicNumber(column.items.length)}</span>
          </h3>
          <ul>
            {column.items.map((activity) => (
              <li key={activity.id}>
                <b>
                  {activity.url ? (
                    <a href={safeUrl(activity.url)}>{activity.title}</a>
                  ) : (
                    activity.title
                  )}
                </b>
                {activity.date ? (
                  isPlaceholder(activity.date) ? (
                    <span className="placeholder">{activity.date}</span>
                  ) : (
                    <span className="muted">{fmtDate(activity.date)}</span>
                  )
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
