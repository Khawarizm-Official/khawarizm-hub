import { fail } from '@/server/api/http';
import { env } from '@/server/config/env';
import type { YoutubeMode, YoutubeVideo } from '@/shared/types/domain';
import { resolveChannelId } from './channel';
import { parseFeed, parseVideoId, type FeedEntry } from './feed';
import { fetchOembed } from './oembed';
import { fetchWithTimeout } from './request';

export { parseFeed, parseVideoId } from './feed';

/* YouTube integration with NO API key: channel RSS feed (latest uploads) + oEmbed (title of any
   video, and Short detection). "latest" = newest upload (optionally skipping Shorts),
   "pinned" = a specific video chosen in the admin. */

const SHORTS_SCAN_LIMIT = 8;
const CACHE_TTL_MS = 5 * 60 * 1000;
/** Server-rendered pages keep the YouTube answers in the shared Next data cache this long. */
const DATA_CACHE_SECONDS = 15 * 60;

export interface YoutubeConfig {
  mode?: string;
  channel?: string;
  pinned?: string;
  hideShorts?: boolean;
}

interface VideoParts {
  id: string;
  title: string;
  publishedAt?: string | null;
  channelTitle?: string;
  isShort?: boolean | null;
}

function toVideo(video: VideoParts, mode: YoutubeMode): YoutubeVideo {
  return {
    id: video.id,
    title: video.title,
    url: 'https://www.youtube.com/watch?v=' + video.id,
    thumbnail: `https://i.ytimg.com/vi/${video.id}/hqdefault.jpg`,
    publishedAt: video.publishedAt || null,
    channelTitle: video.channelTitle || '',
    isShort: video.isShort == null ? null : video.isShort,
    mode,
  };
}

async function pinnedVideo(config: YoutubeConfig, cacheSeconds?: number): Promise<YoutubeVideo> {
  const id = parseVideoId(config.pinned);
  if (!id) throw fail(400, 'no_pinned_video', 'Paste a video URL or ID for the pinned video');
  const info = await fetchOembed(id, cacheSeconds);
  if (!info) throw fail(404, 'video_not_found', 'Video not found or not embeddable');
  return toVideo({ id, ...info }, 'pinned');
}

async function pickLatest(
  entries: FeedEntry[],
  hideShorts: boolean,
  cacheSeconds?: number,
): Promise<VideoParts> {
  let pick: VideoParts = entries[0];
  let isShort: boolean | null = null;
  if (hideShorts) {
    for (const entry of entries.slice(0, SHORTS_SCAN_LIMIT)) {
      const info = await fetchOembed(entry.id, cacheSeconds);
      if (info && info.isShort) continue;
      pick = entry;
      isShort = info ? false : null;
      break;
    }
  }
  return { ...pick, isShort };
}

/** Looks up the video the home card should show for a configuration. */
export async function latest(
  config: YoutubeConfig = {},
  cacheSeconds?: number,
): Promise<YoutubeVideo> {
  if (config.mode === 'pinned') return pinnedVideo(config, cacheSeconds);
  const channel = await resolveChannelId(config.channel || env.youtubeChannelId, cacheSeconds);
  if (!channel) {
    throw fail(
      400,
      'no_channel',
      'No channel configured (set it in the admin or YOUTUBE_CHANNEL_ID)',
    );
  }
  const response = await fetchWithTimeout(
    'https://www.youtube.com/feeds/videos.xml?channel_id=' + channel,
    undefined,
    cacheSeconds,
  );
  if (!response.ok) throw fail(502, 'feed_failed', 'YouTube feed unavailable');
  const entries = parseFeed(await response.text());
  if (!entries.length) throw fail(404, 'no_videos', 'The channel has no public videos');
  return toVideo(await pickLatest(entries, !!config.hideShorts, cacheSeconds), 'latest');
}

const cached = new Map<string, { time: number; video: YoutubeVideo }>();

/** Same as `latest`, remembered for 5 minutes per configuration; stale on failure. */
export async function latestCached(config: YoutubeConfig): Promise<YoutubeVideo> {
  const key = JSON.stringify([
    config.mode,
    config.channel,
    config.pinned,
    config.hideShorts,
    env.youtubeChannelId || '',
  ]);
  const hit = cached.get(key);
  if (hit && Date.now() - hit.time < CACHE_TTL_MS) return hit.video;
  try {
    const video = await latest(config, DATA_CACHE_SECONDS);
    cached.set(key, { time: Date.now(), video });
    return video;
  } catch (error) {
    if (hit) return hit.video;
    throw error;
  }
}
