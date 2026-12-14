import { cache } from 'react';
import { messageOf } from '@/server/api/http';
import { getPublicData } from '@/server/content/public-data';
import { env } from '@/server/config/env';
import { resolveChannelId } from './channel';
import { fetchWithTimeout } from './request';

/* Public numbers of the channel and of single videos. They need YOUTUBE_API_KEY; without it
   (or when YouTube fails) the site simply shows no numbers. */

const REFRESH_SECONDS = 60 * 60;
const TIMEOUT_MS = 8000;
const IDS_PER_REQUEST = 50;

export interface ChannelStats {
  /** `null` when the channel hides it. YouTube rounds this number itself. */
  subscribers: number | null;
  views: number;
  videos: number;
}

export type VideoStats = Record<string, { views: number; likes: number | null }>;

interface StatsItem {
  id?: string;
  statistics?: {
    subscriberCount?: string;
    hiddenSubscriberCount?: boolean;
    viewCount?: string;
    videoCount?: string;
    likeCount?: string;
  };
}

async function statistics(resource: 'channels' | 'videos', id: string): Promise<StatsItem[]> {
  const key = env.youtubeApiKey;
  if (!key) return [];
  const query = new URLSearchParams({ part: 'statistics', id, key });
  const response = await fetchWithTimeout(
    `https://www.googleapis.com/youtube/v3/${resource}?${query}`,
    TIMEOUT_MS,
    REFRESH_SECONDS,
  );
  if (!response.ok) throw new Error(`YouTube ${resource} statistics: ${response.status}`);
  return ((await response.json()) as { items?: StatsItem[] }).items || [];
}

export function toChannelStats(item: StatsItem | undefined): ChannelStats | null {
  const numbers = item?.statistics;
  if (!numbers) return null;
  return {
    subscribers: numbers.hiddenSubscriberCount ? null : Number(numbers.subscriberCount || 0),
    views: Number(numbers.viewCount || 0),
    videos: Number(numbers.videoCount || 0),
  };
}

export const getChannelStats = cache(async (): Promise<ChannelStats | null> => {
  try {
    const data = await getPublicData();
    if (!data.live || !env.youtubeApiKey) return null;
    const channel = await resolveChannelId(
      data.settings.youtube.channel || env.youtubeChannelId || data.settings.links.youtube,
      REFRESH_SECONDS,
    );
    if (!channel) return null;
    return toChannelStats((await statistics('channels', channel))[0]);
  } catch (error) {
    console.error('channel statistics unavailable:', messageOf(error));
    return null;
  }
});

export async function getVideoStats(ids: string[]): Promise<VideoStats> {
  const result: VideoStats = {};
  try {
    for (let start = 0; start < ids.length; start += IDS_PER_REQUEST) {
      const batch = ids.slice(start, start + IDS_PER_REQUEST).join(',');
      for (const item of await statistics('videos', batch)) {
        if (!item.id || !item.statistics) continue;
        const { viewCount, likeCount } = item.statistics;
        result[item.id] = {
          views: Number(viewCount || 0),
          likes: likeCount === undefined ? null : Number(likeCount),
        };
      }
    }
  } catch (error) {
    console.error('video statistics unavailable:', messageOf(error));
  }
  return result;
}
