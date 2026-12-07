import { fail } from '@/server/api/http';
import { fetchWithTimeout } from './request';

const CHANNEL_PAGE_TIMEOUT_MS = 8000;
const CHANNEL_ID_PATTERN = /^UC[\w-]{22}$/;
const resolved = new Map<string, string>();

/** Accepts a `UC...` id, a channel URL or an @handle; handles are resolved by reading the page. */
export async function resolveChannelId(
  input: unknown,
  revalidateSeconds?: number,
): Promise<string | null> {
  const text = String(input || '').trim();
  if (!text) return null;
  if (CHANNEL_ID_PATTERN.test(text)) return text;
  const direct = text.match(/channel\/(UC[\w-]{22})/);
  if (direct) return direct[1];
  const cached = resolved.get(text);
  if (cached) return cached;

  let pageUrl = text;
  if (!/^https?:\/\//.test(pageUrl)) {
    pageUrl = 'https://www.youtube.com/' + (pageUrl.startsWith('@') ? pageUrl : '@' + pageUrl);
  }
  if (!/^https:\/\/(www\.|m\.)?youtube\.com\//.test(pageUrl)) {
    throw fail(400, 'bad_channel', 'Channel must be a YouTube URL, @handle or channel ID');
  }
  const response = await fetchWithTimeout(pageUrl, CHANNEL_PAGE_TIMEOUT_MS, revalidateSeconds);
  if (!response.ok) throw fail(502, 'channel_lookup_failed', 'Could not open the channel page');
  const html = await response.text();
  const match =
    html.match(/"(?:channelId|externalId)":"(UC[\w-]{22})"/) ||
    html.match(/channel\/(UC[\w-]{22})/);
  if (!match) {
    throw fail(
      502,
      'channel_lookup_failed',
      'Could not find the channel ID. Paste the channel ID (UC...) instead',
    );
  }
  resolved.set(text, match[1]);
  return match[1];
}
