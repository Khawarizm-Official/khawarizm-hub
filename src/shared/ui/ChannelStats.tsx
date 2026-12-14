import { compactNumber } from '@/shared/lib/format';
import { Icon } from '@/shared/ui/Icon';
import type { IconName } from '@/shared/icons';

interface ChannelStatsProps {
  stats: { subscribers: number | null; views: number; videos: number } | null;
}

/** The YouTube channel in three numbers. Renders nothing until there is something real to show. */
export function ChannelStats({ stats }: ChannelStatsProps) {
  if (!stats) return null;
  const items: { icon: IconName; fill: string; value: number; label: string }[] = [
    { icon: 'users', fill: 'coral', value: stats.subscribers || 0, label: 'مشترك' },
    { icon: 'eye', fill: 'blue', value: stats.views, label: 'مشاهدة' },
    { icon: 'play', fill: 'yellow', value: stats.videos, label: 'فيديو' },
  ];
  const shown = items.filter((item) => item.value > 0);
  if (!shown.length) return null;
  return (
    <dl className="yt-stats" aria-label="أرقام القناة على يوتيوب">
      {shown.map((item) => (
        <div className={`yt-stats__item sketch fill-${item.fill}`} key={item.label}>
          <Icon name={item.icon} size={22} stroke={2.2} />
          <dt>{item.label}</dt>
          <dd>{compactNumber(item.value)}</dd>
        </div>
      ))}
    </dl>
  );
}
