import { NO_STORE, jsonResponse } from '@/server/api/http';
import { env } from '@/server/config/env';
import * as content from '@/server/content/content-service';
import { db } from '@/server/db';
import { collectionNames } from '@/shared/schema';

/** GET /api/admin/overview: counts for the dashboard. */
export async function adminOverview(): Promise<Response> {
  const collections: Record<string, { total: number; published: number; fresh: number }> = {};
  for (const name of collectionNames) {
    const items = await db.list(name);
    collections[name] = {
      total: items.length,
      published: items.filter((item) => item.published).length,
      fresh: items.filter((item) => item.status === 'new').length,
    };
  }
  const overview = {
    storage: db.mode,
    youtubeChannelInEnv: !!env.youtubeChannelId,
    collections,
    ai: {
      enabled: (await content.getSettings()).ai.enabled,
      tokens: (await db.tokens.list()).length,
      pending: await db.proposals.pending(),
    },
  };
  return jsonResponse(200, overview, NO_STORE);
}
