import { NO_STORE, asRecord, jsonResponse, readJsonBody } from '@/server/api/http';
import * as content from '@/server/content/content-service';
import { cleanFields } from '@/server/content/validate';
import { latest } from '@/server/youtube';
import { importLessons } from '@/server/youtube/playlist';
import { settings } from '@/shared/schema';
import type { ApiContext } from '../context';

/** GET /api/admin/settings */
export async function getSettingsRoute(): Promise<Response> {
  return jsonResponse(200, await content.getSettings(), NO_STORE);
}

/** PUT /api/admin/settings */
export async function putSettings({ request }: ApiContext): Promise<Response> {
  const patch = asRecord(await readJsonBody(request));
  return jsonResponse(200, await content.saveSettings(patch), NO_STORE);
}

/** POST /api/admin/youtube/preview: which video the home card would show (does not save). */
export async function previewYoutube({ request }: ApiContext): Promise<Response> {
  const config = cleanFields(settings.youtube.fields, await readJsonBody(request));
  return jsonResponse(200, await latest(config), NO_STORE);
}

/** POST /api/admin/youtube/playlist: the videos of a playlist (or one video). Does not save. */
export async function importPlaylist({ request }: ApiContext): Promise<Response> {
  const body = asRecord(await readJsonBody(request));
  return jsonResponse(200, await importLessons(body.url, { order: String(body.order || '') }), NO_STORE);
}
