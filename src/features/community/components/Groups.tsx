import { safeUrl } from '@/shared/lib/format';
import type { Group } from '@/shared/types/domain';
import { Icon } from '@/shared/ui/Icon';
import { PlaceholderLine } from '@/shared/ui/PlaceholderLine';

const CARD_FILLS = ['blue', 'yellow', 'purple'];

function JoinButtons({ group }: { group: Group }) {
  const buttons = [];
  if (group.whatsappUrl) {
    buttons.push(
      <a
        className="btn btn--light sketch"
        href={safeUrl(group.whatsappUrl)}
        rel="noopener"
        key="wa"
      >
        <Icon name="wa" size={18} stroke={2.2} /> واتساب
      </a>,
    );
  }
  if (group.telegramUrl) {
    buttons.push(
      <a
        className="btn btn--light sketch"
        href={safeUrl(group.telegramUrl)}
        rel="noopener"
        key="tg"
      >
        <Icon name="tg" size={18} stroke={2.2} /> تيليجرام
      </a>,
    );
  }
  return buttons.length ? buttons : <span className="placeholder">رابط الانضمام قريبًا</span>;
}

export function Groups({ groups = [] }: { groups?: Group[] }) {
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
      {groups.map((group, index) => (
        <article
          className={`card sketch fill-${CARD_FILLS[index % CARD_FILLS.length]} lift`}
          style={{ padding: 26 }}
          key={group.id}
        >
          <div className="cluster between">
            <span className="icon-tile sketch">
              <Icon name="users" size={28} />
            </span>
            {group.members ? <span className="chip">{group.members} عضو</span> : null}
          </div>
          <h3 className="t-h4 card__title">{group.title}</h3>
          {group.description ? <PlaceholderLine text={group.description} /> : null}
          <div className="cluster mt-2">
            <JoinButtons group={group} />
          </div>
        </article>
      ))}
    </div>
  );
}
