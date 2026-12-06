const VIDEO_ID_PATTERN = /^[\w-]{11}$/;
const VIDEO_URL_PATTERN = /(?:[?&]v=|youtu\.be\/|shorts\/|embed\/|live\/)([\w-]{11})/;

/** Extracts the 11-character video id from an id or any common YouTube URL. */
export function parseVideoId(input: unknown): string | null {
  if (!input) return null;
  const text = String(input).trim();
  if (VIDEO_ID_PATTERN.test(text)) return text;
  const match = text.match(VIDEO_URL_PATTERN);
  return match ? match[1] : null;
}

export interface FeedEntry {
  id: string;
  title: string;
  publishedAt: string | null;
  channelTitle: string;
}

const decodeEntities = (text: string) =>
  text
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&amp;/g, '&');

/** Reads the uploads of a channel RSS feed (newest first, as YouTube sends them). */
export function parseFeed(xml: string): FeedEntry[] {
  const entries: FeedEntry[] = [];
  const entryPattern = /<entry>([\s\S]*?)<\/entry>/g;
  let match: RegExpExecArray | null;
  while ((match = entryPattern.exec(xml))) {
    const entry = match[1];
    const id = (entry.match(/<yt:videoId>([\w-]{11})<\/yt:videoId>/) || [])[1];
    if (!id) continue;
    entries.push({
      id,
      title: decodeEntities((entry.match(/<title>([\s\S]*?)<\/title>/) || [])[1] || '').trim(),
      publishedAt: (entry.match(/<published>(.*?)<\/published>/) || [])[1] || null,
      channelTitle: decodeEntities(
        (entry.match(/<author>\s*<name>([\s\S]*?)<\/name>/) || [])[1] || '',
      ),
    });
  }
  return entries;
}
