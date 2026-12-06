import { fmtDate } from '@/shared/lib/dates';
import { isPlaceholder, safeUrl } from '@/shared/lib/format';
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
  return (
    <div className="card sketch mt-3" style={{ padding: '10px 28px' }}>
      {activities.map((activity) => {
        const status = STATUS[activity.status] || STATUS.active;
        return (
          <div className="activity" key={activity.id}>
            <span className={`chip bg-${status.bg}`}>{status.label}</span>
            <h3 className="t-h4">
              {activity.url ? <a href={safeUrl(activity.url)}>{activity.title}</a> : activity.title}
            </h3>
            {activity.date ? (
              isPlaceholder(activity.date) ? (
                <span className="placeholder">{activity.date}</span>
              ) : (
                <span className="muted">{fmtDate(activity.date)}</span>
              )
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
