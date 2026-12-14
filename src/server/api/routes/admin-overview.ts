import { NO_STORE, jsonResponse } from '@/server/api/http';
import { env } from '@/server/config/env';
import * as content from '@/server/content/content-service';
import { db } from '@/server/db';
import { thumbnailStorageMode } from '@/server/media/thumbnail-storage';
import { pulseConfig } from '@/shared/config/pulse';
import { today } from '@/shared/lib/dates';
import { collectionNames } from '@/shared/schema';

const EMPTY_COUNTS = { total: 0, published: 0, fresh: 0 };

/** GET /api/admin/overview: counts for the dashboard (all queries run in parallel, none loads item bodies). */
export async function adminOverview(): Promise<Response> {
  const day = today();
  const monthKey = 'month:' + day.slice(0, 7);
  const yearKey = 'year:' + day.slice(0, 4);
  const pulsePromise =
    pulseConfig.enabled && db.mode !== 'ephemeral'
      ? db.pulse.counts(['visitors', 'day:' + day, monthKey, yearKey]).catch(() => null)
      : Promise.resolve(null);
  const [counts, settings, tokens, pending, pulseCounts] = await Promise.all([
    db.collectionCounts(),
    content.getSettings(),
    db.tokens.list(),
    db.proposals.pending(),
    pulsePromise,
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
      pulse: pulseCounts
        ? {
            visitors: Number(pulseCounts.visitors || 0),
            today: Number(pulseCounts['day:' + day] || 0),
            month: pulseCounts[monthKey] ?? null,
            year: pulseCounts[yearKey] ?? null,
          }
        : null,
      ai: { enabled: settings.ai.enabled, tokens: tokens.length, pending },
    },
    NO_STORE,
  );
}
