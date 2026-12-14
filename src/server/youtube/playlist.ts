import { fail } from '@/server/api/http';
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
const TIMEOUT_MS = 8000;

export interface PlaylistImport {
  lessons: Lesson[];
  source: 'api' | 'feed' | 'video';
  /** `true` when the playlist may hold more videos than were returned. */
  partial: boolean;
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

async function fromApi(playlistId: string, key: string): Promise<PlaylistImport> {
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
    );
    if (response.status === 404) throw fail(404, 'playlist_not_found', 'القائمة دي مش موجودة أو خاصة');
    if (!response.ok) {
      throw fail(502, 'youtube_api_failed', 'يوتيوب رفض الطلب. راجع YOUTUBE_API_KEY والحصة اليومية');
    }
    const page = (await response.json()) as ApiPage;
    lessons.push(...lessonsFromApiPage(page));
    pageToken = page.nextPageToken || '';
  } while (pageToken && lessons.length < MAX_LESSONS);
  return { lessons: lessons.slice(0, MAX_LESSONS), source: 'api', partial: !!pageToken };
}

async function fromFeed(playlistId: string): Promise<PlaylistImport> {
  const response = await fetchWithTimeout(
    'https://www.youtube.com/feeds/videos.xml?playlist_id=' + playlistId,
    TIMEOUT_MS,
  );
  if (!response.ok) throw fail(502, 'feed_failed', 'معرفتش أقرا القائمة. اتأكد إنها عامة');
  const lessons = parseFeed(await response.text()).map((entry) => toLesson(entry.id, entry.title));
  return { lessons, source: 'feed', partial: lessons.length >= FEED_LIMIT };
}

/** Accepts a playlist link, or a single video link to add one lesson by hand. */
export async function importLessons(input: unknown): Promise<PlaylistImport> {
  const playlistId = parsePlaylistId(input);
  let result: PlaylistImport;
  if (playlistId) {
    const key = env.youtubeApiKey;
    result = key ? await fromApi(playlistId, key) : await fromFeed(playlistId);
  } else {
    const videoId = parseVideoId(input);
    if (!videoId) throw fail(400, 'bad_playlist', 'حط رابط قائمة تشغيل أو رابط فيديو من يوتيوب');
    const info = await fetchOembed(videoId);
    if (!info) throw fail(404, 'video_not_found', 'الفيديو مش موجود أو مش عام');
    result = { lessons: [toLesson(videoId, info.title)], source: 'video', partial: false };
  }
  if (!result.lessons.length) throw fail(404, 'no_videos', 'مفيش فيديوهات عامة في القائمة دي');
  return result;
}
