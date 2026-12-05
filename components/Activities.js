import Icon from './Icon';
import { safeUrl, fmtDate, isPlaceholder } from '@/lib/format';

const STATUS = { active: ['شغال', 'green'], soon: ['قريبًا', 'yellow'], done: ['خلص', 'white'] };

export default function Activities({ activities = [] }) {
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
      {activities.map((x) => {
        const s = STATUS[x.status] || STATUS.active;
        return (
          <div className="activity" key={x.id}>
            <span className={`chip bg-${s[1]}`}>{s[0]}</span>
            <h3 className="t-h4">{x.url ? <a href={safeUrl(x.url)}>{x.title}</a> : x.title}</h3>
            {x.date ? (
              isPlaceholder(x.date) ? (
                <span className="placeholder">{x.date}</span>
              ) : (
                <span className="muted">{fmtDate(x.date)}</span>
              )
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
