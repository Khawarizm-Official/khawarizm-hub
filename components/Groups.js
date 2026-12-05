import Icon from './Icon';
import { Line } from './OpportunityCard';
import { safeUrl } from '@/lib/format';

const FILLS = ['blue', 'yellow', 'purple'];

export default function Groups({ groups = [] }) {
  if (!groups.length) {
    return (
      <div className="empty card sketch mt-3">
        <Icon name="users" size={54} stroke={1.8} />
        <h3 className="t-h3">الجروبات قريبًا</h3>
        <p className="muted">تابعنا على يوتيوب وهنعلن أول ما تتفتح.</p>
      </div>
    );
  }
  return (
    <div className="grid grid--3 mt-3">
      {groups.map((x, i) => {
        const buttons = [];
        if (x.whatsappUrl)
          buttons.push(
            <a
              className="btn btn--light sketch"
              href={safeUrl(x.whatsappUrl)}
              rel="noopener"
              key="wa"
            >
              <Icon name="wa" size={18} stroke={2.2} /> واتساب
            </a>,
          );
        if (x.telegramUrl)
          buttons.push(
            <a
              className="btn btn--light sketch"
              href={safeUrl(x.telegramUrl)}
              rel="noopener"
              key="tg"
            >
              <Icon name="tg" size={18} stroke={2.2} /> تيليجرام
            </a>,
          );
        return (
          <article
            className={`card sketch fill-${FILLS[i % 3]} lift`}
            style={{ padding: 26 }}
            key={x.id}
          >
            <div className="cluster between">
              <span className="icon-tile sketch">
                <Icon name="users" size={28} />
              </span>
              {x.members ? <span className="chip">{x.members} عضو</span> : null}
            </div>
            <h3 className="t-h4 card__title">{x.title}</h3>
            {x.description ? <Line text={x.description} /> : null}
            <div className="cluster mt-2">
              {buttons.length ? buttons : <span className="placeholder">رابط الانضمام قريبًا</span>}
            </div>
          </article>
        );
      })}
    </div>
  );
}
