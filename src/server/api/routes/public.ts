import { messageOf, sendCached } from '@/server/api/http';
import { publicDataHeaders, publicStaleHeaders, videoHeaders } from '@/server/cache/purge';
import { buildApiBundle } from '@/server/content/public-bundle';
import * as content from '@/server/content/content-service';
import { db } from '@/server/db';
import { latestCached } from '@/server/youtube';
import type { PublicApiBundle } from '@/shared/types/domain';
import type { ApiContext } from '../context';

/** The last bundle that was built successfully (per warm instance); served if the database is down. */
let lastGoodBundle: PublicApiBundle | null = null;

/** GET /api/public: published content + public settings (CDN-cached, purged on every write). */
export async function getPublic({ request }: ApiContext): Promise<Response> {
  let body: PublicApiBundle;
  let stale = false;
  try {
    body = buildApiBundle(await db.publicBundle());
    lastGoodBundle = body;
  } catch (error) {
    if (!lastGoodBundle) throw error;
    console.error('public bundle failed, serving the last good copy:', messageOf(error));
    body = lastGoodBundle;
    stale = true;
  }
  const headers = stale ? publicStaleHeaders() : publicDataHeaders();
  return sendCached(request, { generatedAt: content.now(), ...body }, headers, body);
}

/** GET /api/youtube/latest: the video for the home page (latest or pinned). */
export async function getLatestVideoRoute({ request }: ApiContext): Promise<Response> {
  const settings = await content.getSettings();
  return sendCached(request, await latestCached(settings.youtube), videoHeaders());
}
