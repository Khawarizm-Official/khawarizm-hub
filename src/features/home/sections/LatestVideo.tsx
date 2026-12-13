import type { YoutubeVideo } from '@/shared/types/domain';
import { YouTubeCard } from '@/features/youtube';

interface LatestVideoProps {
  video: YoutubeVideo | null;
  channelUrl: string;
}

/** The latest channel video, shown below the home-page introduction. */
export function LatestVideo({ video, channelUrl }: LatestVideoProps) {
  return (
    <section className="container hero-video" aria-label="آخر فيديو على القناة">
      <p className="hand-note hero-video__note">آخر فيديو نزل على القناة ↙</p>
      <YouTubeCard video={video} channelUrl={channelUrl} />
    </section>
  );
}
