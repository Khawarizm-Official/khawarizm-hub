import { cache } from 'react';
import { messageOf } from '@/server/api/http';
import { getPublicData } from '@/server/content/public-data';
import type { YoutubeVideo } from '@/shared/types/domain';
import { latestCached } from './index';

const VIDEO_ID_PATTERN = /^[\w-]{11}$/;

/* Server-side YouTube lookup for the home card. Returns null when no channel is configured
   or YouTube is unreachable; the card then shows its placeholder. */
export const getLatestVideo = cache(async (): Promise<YoutubeVideo | null> => {
  try {
    const data = await getPublicData();
    if (!data.live) return null;
    const video = await latestCached(data.settings.youtube);
    if (!video || !VIDEO_ID_PATTERN.test(video.id || '')) return null;
    return video;
  } catch (error) {
    console.error('youtube latest unavailable:', messageOf(error));
    return null;
  }
});
