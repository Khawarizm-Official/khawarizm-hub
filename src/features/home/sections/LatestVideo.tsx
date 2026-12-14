import type { YoutubeVideo } from '@/shared/types/domain';
import { YouTubeCard } from '@/features/youtube';
import { ChannelStats } from '@/shared/ui/ChannelStats';
import { Icon } from '@/shared/ui/Icon';

interface LatestVideoProps {
  video: YoutubeVideo | null;
  channelUrl: string;
  stats?: Parameters<typeof ChannelStats>[0]['stats'];
}

/** The latest channel video, the visual half of the home hero. */
export function LatestVideo({ video, channelUrl, stats = null }: LatestVideoProps) {
  return (
    <div className="hero__video" aria-label="آخر فيديو على القناة" role="region">
      <p className="hero__ribbon sketch">
        <Icon name="yt" size={20} />
        آخر فيديو نزل
      </p>
      <YouTubeCard video={video} channelUrl={channelUrl} />
      <ChannelStats stats={stats} />
    </div>
  );
}
