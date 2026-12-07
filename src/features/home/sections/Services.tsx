import type { IconName } from '@/shared/icons';
import { Icon } from '@/shared/ui/Icon';

const SERVICES: { fill: string; icon: IconName; title: string; text: string; wide?: boolean }[] = [
  {
    fill: 'blue',
    icon: 'code',
    title: 'محتوى برمجة',
    text: 'شرح وفيديوهات برمجة بالعربي.',
    wide: true,
  },
  { fill: 'yellow', icon: 'book', title: 'عمل كورسات', text: 'تصميم وتقديم كورسات برمجة.' },
  {
    fill: 'purple',
    icon: 'clock',
    title: 'كورسات وامتحانات — قريبًا',
    text: 'هنشغلها على الـ Hub في تحديث جاي.',
  },
];

export function Services() {
  return (
    <section className="container section--tight">
      <p className="t-eyebrow">خدماتنا</p>
      <h2 className="t-h3">
        بنقدم <span className="mark">إيه؟</span>
      </h2>
      <p className="t-body-lg muted" style={{ maxWidth: 640 }}>
        برمجة وتعليم بالعربي.
      </p>
      <div className="grid grid--3 mt-3">
        {SERVICES.map((service) => (
          <div
            key={service.title}
            className={`card sketch fill-${service.fill} lift${service.wide ? ' pad-lg' : ''}`}
            style={{ padding: 26 }}
          >
            <span className="icon-tile sketch">
              <Icon name={service.icon} size={28} />
            </span>
            <h3 className="t-h4 card__title">{service.title}</h3>
            <p className="muted">{service.text}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
