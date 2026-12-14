import { ApiError, fail } from '@/server/api/http';
import { env } from '@/server/config/env';
import type { Lesson } from '@/shared/types/domain';
import { parseFeed, parseVideoId } from './feed';
import { fetchOembed } from './oembed';
import { fetchWithTimeout } from './request';

/* Reads the videos of a playlist for the courses timeline.
   With YOUTUBE_API_KEY: every video (Data API, up to MAX_LESSONS) with a starter note taken from
   its description. Without a key: the public RSS feed, which only carries 15 videos. */

export const MAX_LESSONS = 200;
export const FEED_LIMIT = 15;
const NOTE_MAX = 300;
const TITLE_MAX = 200;
const API_PAGE_SIZE = 50;
const TIMEOUT_MS = 20000;

export interface PlaylistImport {
  lessons: Lesson[];
  source: 'api' | 'feed' | 'video';
  /** `true` when the playlist may hold more videos than were returned. */
  partial: boolean;
  /** Why the API was not used, when a key is set but the feed had to answer instead. */
  warning?: string;
}

interface ApiErrorBody {
  error?: {
    message?: string;
    errors?: { reason?: string }[];
    details?: { reason?: string }[];
  };
}

/** What Google said, turned into the one thing the admin has to change. */
export function apiFailureMessage(status: number, body: unknown): string {
  const error = (body as ApiErrorBody | null)?.error;
  const reasons = [...(error?.errors || []), ...(error?.details || [])]
    .map((entry) => entry.reason || '')
    .filter(Boolean);
  const has = (...names: string[]) => names.some((name) => reasons.includes(name));
  if (has('API_KEY_INVALID', 'keyInvalid') || /API key not valid/i.test(error?.message || '')) {
    return 'مفتاح YOUTUBE_API_KEY غلط. انسخه تاني من Google Cloud ← Credentials';
  }
  if (has('API_KEY_HTTP_REFERRER_BLOCKED', 'API_KEY_IP_ADDRESS_BLOCKED', 'ipRefererBlocked')) {
    return 'المفتاح متقيّد بمواقع أو IP. خلي Application restrictions = None';
  }
  if (has('API_KEY_SERVICE_BLOCKED')) {
    return 'المفتاح مش مسموح له بـ YouTube Data API v3. عدّل API restrictions';
  }
  if (has('SERVICE_DISABLED', 'accessNotConfigured')) {
    return 'YouTube Data API v3 مش متفعّلة في مشروع المفتاح ده. فعّلها من API Library';
  }
  if (has('quotaExceeded', 'dailyLimitExceeded', 'rateLimitExceeded')) {
    return 'حصة يوتيوب اليومية خلصت. جرّب بكرة';
  }
  return 'يوتيوب رفض الطلب (' + [status, ...reasons].join(' ') + ')';
}

export function parsePlaylistId(input: unknown): string | null {
  const text = String(input || '').trim();
  const fromUrl = text.match(/[?&]list=([\w-]{10,})/);
  if (fromUrl) return fromUrl[1];
  return /^(PL|UU|OL|FL)[\w-]{10,}$/.test(text) ? text : null;
}

/** First meaningful line of a video description: links, hashtags and chapter stamps are skipped. */
export function starterNote(description: unknown): string {
  const line = String(description || '')
    .split(/\r?\n/)
    .map((part) => part.trim())
    .find((part) => part && !/^(https?:\/\/|#|\d{1,2}:\d{2})/.test(part));
  return (line || '').slice(0, NOTE_MAX);
}

const toLesson = (videoId: string, title: string, note = ''): Lesson => ({
  videoId,
  title: title.slice(0, TITLE_MAX),
  note,
});

interface ApiPage {
  nextPageToken?: string;
  items?: {
    snippet?: { title?: string; description?: string; resourceId?: { videoId?: string } };
  }[];
}

/** Lessons of one Data API page; deleted and private videos are left out. */
export function lessonsFromApiPage(page: ApiPage): Lesson[] {
  return (page.items || []).flatMap((item) => {
    const snippet = item.snippet;
    const videoId = snippet?.resourceId?.videoId;
    const title = snippet?.title || '';
    if (!videoId || title === 'Private video' || title === 'Deleted video') return [];
    return [toLesson(videoId, title, starterNote(snippet?.description))];
  });
}

export interface ImportOptions {
  /** `reverse` (the default) turns a newest-first playlist into a course that starts at lesson one. */
  order?: string;
  /** Set on public pages: how long YouTube's answer is reused. Without it the read is fresh. */
  cacheSeconds?: number;
}

async function fromApi(playlistId: string, key: string, cache?: number): Promise<PlaylistImport> {
  const lessons: Lesson[] = [];
  let pageToken = '';
  do {
    const query = new URLSearchParams({
      part: 'snippet',
      maxResults: String(API_PAGE_SIZE),
      playlistId,
      key,
      ...(pageToken ? { pageToken } : {}),
    });
    const response = await fetchWithTimeout(
      'https://www.googleapis.com/youtube/v3/playlistItems?' + query,
      TIMEOUT_MS,
      cache,
    );
    if (response.status === 404) throw fail(404, 'playlist_not_found', 'القائمة دي مش موجودة أو خاصة');
    if (!response.ok) {
      const message = apiFailureMessage(response.status, await response.json().catch(() => null));
      throw fail(502, 'youtube_api_failed', message);
    }
    const page = (await response.json()) as ApiPage;
    lessons.push(...lessonsFromApiPage(page));
    pageToken = page.nextPageToken || '';
  } while (pageToken && lessons.length < MAX_LESSONS);
  return { lessons: lessons.slice(0, MAX_LESSONS), source: 'api', partial: !!pageToken };
}

async function fromFeed(playlistId: string, cache?: number): Promise<PlaylistImport> {
  const response = await fetchWithTimeout(
    'https://www.youtube.com/feeds/videos.xml?playlist_id=' + playlistId,
    TIMEOUT_MS,
    cache,
  );
  if (!response.ok) throw fail(502, 'feed_failed', 'معرفتش أقرا القائمة. اتأكد إنها عامة');
  const lessons = parseFeed(await response.text()).map((entry) => toLesson(entry.id, entry.title));
  return { lessons, source: 'feed', partial: lessons.length >= FEED_LIMIT };
}

/** A timeout or a dropped connection becomes a readable error instead of a server crash. */
async function reachable<T>(work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw fail(504, 'youtube_unreachable', 'معرفتش أوصل ليوتيوب. راجع الاتصال وجرّب تاني');
  }
}

/** The whole playlist when the key works; otherwise the 15 of the feed, saying why. */
async function fromPlaylist(playlistId: string, cache?: number): Promise<PlaylistImport> {
  const key = env.youtubeApiKey;
  if (!key) return reachable(() => fromFeed(playlistId, cache));
  let problem: ApiError;
  try {
    if (/^UC[\w-]{22}$/.test(key)) {
      throw fail(502, 'youtube_api_failed', 'القيمة اللي في YOUTUBE_API_KEY هي Channel ID مش مفتاح');
    }
    return await reachable(() => fromApi(playlistId, key, cache));
  } catch (error) {
    problem = error as ApiError;
  }
  if (problem.status === 404) throw problem;
  console.error('YouTube Data API failed:', problem.message);
  try {
    const feed = await reachable(() => fromFeed(playlistId, cache));
    return { ...feed, warning: problem.message };
  } catch {
    throw problem;
  }
}

/** Accepts a playlist link, or a single video link to add one lesson by hand. */
export async function importLessons(
  input: unknown,
  { order, cacheSeconds }: ImportOptions = {},
): Promise<PlaylistImport> {
  const playlistId = parsePlaylistId(input);
  let result: PlaylistImport;
  if (playlistId) {
    result = await fromPlaylist(playlistId, cacheSeconds);
    if (order !== 'playlist') result.lessons.reverse();
  } else {
    const videoId = parseVideoId(input);
    if (!videoId) throw fail(400, 'bad_playlist', 'حط رابط قائمة تشغيل أو رابط فيديو من يوتيوب');
    const info = await reachable(() => fetchOembed(videoId));
    if (!info) throw fail(404, 'video_not_found', 'الفيديو مش موجود أو مش عام');
    result = { lessons: [toLesson(videoId, info.title)], source: 'video', partial: false };
  }
  if (!result.lessons.length) throw fail(404, 'no_videos', 'مفيش فيديوهات عامة في القائمة دي');
  return result;
}
