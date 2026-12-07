import { env } from '@/server/config/env';
import { revalidatePublicPages } from './revalidate';

/* Cache policy for the public API on Vercel (no extra server). Layers:
   1. The Vercel CDN keeps the answer 5 min and serves it stale for a day while it refreshes.
   2. EVERY write (admin, AI/MCP, approval queue; all go through content-service) purges the CDN
      by tag, so visitors see changes right away. The 5 min TTL is only the safety net.
   3. Browsers always revalidate with an ETag (304 = no body). */

export const CACHE_TAG = 'hub-public';

const PUBLIC_DATA_SECONDS = 300;
const PUBLIC_STALE_SECONDS = 30;
const VIDEO_SECONDS = 900;
const STALE_WHILE_REVALIDATE_SECONDS = 86400;

function cdnHeaders(cdnPolicy: string): Record<string, string> {
  return {
    'Cache-Control': 'public, max-age=0, must-revalidate',
    'Vercel-CDN-Cache-Control': cdnPolicy,
    'Vercel-Cache-Tag': CACHE_TAG,
  };
}

export const publicDataHeaders = () =>
  cdnHeaders(
    `public, s-maxage=${PUBLIC_DATA_SECONDS}, stale-while-revalidate=${STALE_WHILE_REVALIDATE_SECONDS}`,
  );

/** Used when the answer came from the last good copy because the database failed: look again soon. */
export const publicStaleHeaders = () => cdnHeaders(`public, s-maxage=${PUBLIC_STALE_SECONDS}`);

export const videoHeaders = () =>
  cdnHeaders(
    `public, s-maxage=${VIDEO_SECONDS}, stale-while-revalidate=${STALE_WHILE_REVALIDATE_SECONDS}`,
  );

async function purgeCdn(): Promise<void> {
  try {
    const functions = await import('@vercel/functions');
    if (functions.dangerouslyDeleteByTag) await functions.dangerouslyDeleteByTag(CACHE_TAG);
    else await functions.invalidateByTag(CACHE_TAG);
  } catch (error) {
    console.error(
      'cache purge failed (content is saved; the CDN refreshes within 5 min):',
      error instanceof Error ? error.message : error,
    );
  }
}

/** Called after EVERY public content write (the only place that refreshes the site).
    1. Marks the Next.js pages stale (cheap, synchronous).
    2. Purges the CDN copy of the API; on Vercel this runs after the response is sent (waitUntil),
       so saving in the admin does not wait for it. Never throws: the content is already saved. */
export async function purgePublicCache(): Promise<void> {
  await revalidatePublicPages();
  if (!env.isVercel) return;
  try {
    const { waitUntil } = await import('@vercel/functions');
    waitUntil(purgeCdn());
  } catch {
    await purgeCdn();
  }
}
