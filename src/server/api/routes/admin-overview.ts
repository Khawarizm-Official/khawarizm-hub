import { NO_STORE, jsonResponse } from '@/server/api/http';
import { env } from '@/server/config/env';
import * as content from '@/server/content/content-service';
import { db } from '@/server/db';
import { thumbnailStorageMode } from '@/server/media/thumbnail-storage';
import { collectionNames } from '@/shared/schema';

const EMPTY_COUNTS = { total: 0, published: 0, fresh: 0 };

/** GET /api/admin/overview: counts for the dashboard (all queries run in parallel, none loads item bodies). */
export async function adminOverview(): Promise<Response> {
  const [counts, settings, tokens, pending] = await Promise.all([
    db.collectionCounts(),
    content.getSettings(),
    db.tokens.list(),
    db.proposals.pending(),
  ]);
  const collections: Record<string, { total: number; published: number; fresh: number }> = {};
  for (const name of collectionNames) collections[name] = counts[name] || EMPTY_COUNTS;
  return jsonResponse(
    200,
    {
      storage: db.mode,
      thumbnailStorage: thumbnailStorageMode(),
      youtubeChannelInEnv: !!env.youtubeChannelId,
      collections,
      ai: { enabled: settings.ai.enabled, tokens: tokens.length, pending },
    },
    NO_STORE,
  );
}
