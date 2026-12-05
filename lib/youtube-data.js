import { cache } from 'react';
import yt from './youtube';
import { getPublicData } from './data';

/* Server-side YouTube lookup for the home card. Returns null when no channel is configured
   or YouTube is unreachable; the card then shows the same fallback as before. */
export const getLatestVideo = cache(async () => {
  try {
    const data = await getPublicData();
    if (!data.live) return null;
    const v = await yt.latestCached(data.settings.youtube);
    if (!v || !/^[\w-]{11}$/.test(v.id || '')) return null;
    return v;
  } catch (e) {
    console.error('youtube latest unavailable:', e && e.message);
    return null;
  }
});
