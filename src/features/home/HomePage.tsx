import { PulseStage } from '@/features/pulse';
import { getPublicData } from '@/server/content/public-data';
import { getLatestVideo } from '@/server/youtube/get-latest-video';
import { getLiveCourses } from '@/server/youtube/live-courses';
import { getChannelStats } from '@/server/youtube/stats';
import { CategoryTiles } from './sections/CategoryTiles';
import { CommunityBand } from './sections/CommunityBand';
import { ClosingSoon } from './sections/ClosingSoon';
import { Hero } from './sections/Hero';
import { HowItWorks } from './sections/HowItWorks';
import { LatestOpportunities } from './sections/LatestOpportunities';
import { Services } from './sections/Services';

/** Home order: promise + latest video → visitor pulse → categories → urgent → latest → about. */
export async function HomePage() {
  const data = await getPublicData();
  const [video, stats, courses] = await Promise.all([
    getLatestVideo(),
    getChannelStats(),
    getLiveCourses(),
  ]);
  const channelUrl = data.settings.links.youtube || '#';
  const openCount = data.opportunities.filter((item) => item.status === 'open').length;
  return (
    <main id="main">
      <Hero video={video} channelUrl={channelUrl} openCount={openCount} stats={stats} />
      <PulseStage opportunities={data.opportunities} />
      <CategoryTiles opportunities={data.opportunities} />
      <ClosingSoon opportunities={data.opportunities} />
      <LatestOpportunities opportunities={data.opportunities} />
      <HowItWorks />
      <Services channelUrl={channelUrl} courses={courses} />
      <CommunityBand links={data.settings.links} />
    </main>
  );
}
