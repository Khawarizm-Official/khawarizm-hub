import { NO_STORE, jsonResponse, messageOf } from '@/server/api/http';
import { db } from '@/server/db';
import { thumbnailStorageMode } from '@/server/media/thumbnail-storage';

/** GET /api/health: a database round trip. Also the daily cron that keeps a free Supabase project awake. */
export async function getHealth(): Promise<Response> {
  try {
    await db.ping();
    return jsonResponse(
      200,
      { ok: true, storage: db.mode, thumbnailStorage: thumbnailStorageMode() },
      { 'Cache-Control': 'public, max-age=0, s-maxage=60' },
    );
  } catch (error) {
    console.error('health check failed:', messageOf(error));
    return jsonResponse(
      503,
      { ok: false, storage: db.mode, thumbnailStorage: thumbnailStorageMode() },
      NO_STORE,
    );
  }
}
