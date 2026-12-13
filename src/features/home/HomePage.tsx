import { PulseStrip } from '@/features/pulse';
import { getPublicData } from '@/server/content/public-data';
import { getLatestVideo } from '@/server/youtube/get-latest-video';
import { CommunityBand } from './sections/CommunityBand';
import { ClosingSoon } from './sections/ClosingSoon';
import { Hero } from './sections/Hero';
import { HowItWorks } from './sections/HowItWorks';
import { LatestOpportunities } from './sections/LatestOpportunities';
import { LatestVideo } from './sections/LatestVideo';
import { Services } from './sections/Services';

/** The home page: hero with the latest video, how it works, latest opportunities, services. */
export async function HomePage() {
  const data = await getPublicData();
  const video = await getLatestVideo();
  const channelUrl = data.settings.links.youtube || '#';
  return (
    <main id="main">
      <PulseStrip opportunities={data.opportunities} />
      <Hero channelUrl={channelUrl} />
      <LatestVideo video={video} channelUrl={channelUrl} />
      <ClosingSoon opportunities={data.opportunities} />
      <LatestOpportunities opportunities={data.opportunities} />
      <HowItWorks />
      <Services />
      <CommunityBand />
    </main>
  );
}
