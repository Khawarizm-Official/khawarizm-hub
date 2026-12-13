import Link from 'next/link';
import { hasLink } from '@/shared/lib/format';
import type { LinkSettings } from '@/shared/types/domain';
import { Icon } from '@/shared/ui/Icon';

/** The closing invitation: the real places to stay in touch. */
export function CommunityBand({ links }: { links: Partial<LinkSettings> }) {
  const channels = [
    { href: links.whatsapp, icon: 'wa', label: 'واتساب', note: 'الفرص أول بأول', fill: 'green' },
    { href: links.telegram, icon: 'tg', label: 'تيليجرام', note: 'أرشيف وملفات', fill: 'blue' },
    { href: links.youtube, icon: 'yt', label: 'يوتيوب', note: 'شرح وفيديوهات', fill: 'coral' },
  ] as const;

  return (
    <section className="container section--tight" aria-labelledby="community-title">
      <div className="join sketch">
        <div className="join__copy">
          <h2 className="t-h3" id="community-title">
            متفوّتش فرصة تاني
          </h2>
          <p className="t-body-lg">
            انضم لجروبات خوارزم: ورش، ومنح اللغة الألمانية، وناس بتساعد بعض.
          </p>
          <div className="cluster" style={{ marginTop: 22 }}>
            <Link className="btn sketch" href="/community#groups">
              ادخل الجروبات
            </Link>
            <Link className="btn btn--light sketch" href="/community#suggest">
              اقترح تحسين
            </Link>
          </div>
        </div>
        <ul className="join__channels">
          {channels
            .filter((channel) => hasLink(channel.href))
            .map((channel) => (
              <li key={channel.label}>
                <a className={`join__channel sketch fill-${channel.fill} lift`} href={channel.href}>
                  <Icon name={channel.icon} size={30} />
                  <span>
                    <b>{channel.label}</b>
                    <small>{channel.note}</small>
                  </span>
                </a>
              </li>
            ))}
        </ul>
      </div>
    </section>
  );
}
