import { fetchWithTimeout } from './request';

export interface OembedInfo {
  title: string;
  channelTitle: string;
  /** Vertical videos (height > width) are Shorts. */
  isShort: boolean;
}

/** Title and Short detection for any public video, without an API key. */
export async function fetchOembed(
  videoId: string,
  revalidateSeconds?: number,
): Promise<OembedInfo | null> {
  const watchUrl = 'https://www.youtube.com/watch?v=' + videoId;
  const response = await fetchWithTimeout(
    'https://www.youtube.com/oembed?format=json&url=' + encodeURIComponent(watchUrl),
    undefined,
    revalidateSeconds,
  );
  if (!response.ok) return null;
  const json = await response.json();
  return {
    title: json.title,
    channelTitle: json.author_name,
    isShort: Number(json.height) > Number(json.width),
  };
}
