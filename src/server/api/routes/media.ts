import { fail, jsonResponse, NO_STORE } from '@/server/api/http';
import {
  prepareThumbnail,
  readThumbnail,
  storeThumbnail,
  thumbnailStorageMode,
} from '@/server/media/thumbnail-storage';
import {
  THUMBNAIL_MAX_INPUT_BYTES,
  isThumbnailKey,
  type ImageAspect,
} from '@/shared/lib/thumbnails';
import type { ApiContext } from '../context';

/** Public, same-origin media proxy for private opportunity thumbnails. */
export async function getOpportunityThumbnail({ segments }: ApiContext): Promise<Response> {
  const key = segments.slice(2).join('/');
  if (!isThumbnailKey(key)) throw fail(404, 'not_found', 'Thumbnail not found');
  const object = await readThumbnail(key);
  if (!object) throw fail(404, 'not_found', 'Thumbnail not found');
  return new Response(object.bytes as BodyInit, {
    status: 200,
    headers: {
      'Content-Type': object.contentType,
      'Content-Length': String(object.bytes.byteLength),
      'Cache-Control': 'public, max-age=604800, stale-while-revalidate=2592000',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

/** Admin upload: the browser sends an already cropped/compressed image. */
export async function uploadOpportunityThumbnail({ request }: ApiContext): Promise<Response> {
  const contentLength = Number(request.headers.get('content-length') || 0);
  if (contentLength > THUMBNAIL_MAX_INPUT_BYTES + 1024 * 1024) {
    throw fail(413, 'too_large', 'Image is too large');
  }
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    throw fail(400, 'invalid_upload', 'Invalid image upload');
  }
  const file = form.get('file');
  if (!(file instanceof File)) throw fail(400, 'invalid_upload', 'Missing image file');
  if (!file.size || file.size > THUMBNAIL_MAX_INPUT_BYTES) {
    throw fail(413, 'invalid_thumbnail_size', 'Image must be smaller than 8 MB');
  }
  const aspectValue = String(form.get('aspect') || '16:9');
  if (aspectValue !== '16:9' && aspectValue !== '1:1') {
    throw fail(400, 'invalid_aspect', 'Image aspect must be 16:9 or 1:1');
  }
  const aspect = aspectValue as ImageAspect;
  let prepared;
  try {
    prepared = await prepareThumbnail(new Uint8Array(await file.arrayBuffer()), { aspect });
  } catch (error) {
    const code = error instanceof Error ? error.message : 'invalid_thumbnail';
    throw fail(400, code, 'The image could not be processed');
  }
  const storage = thumbnailStorageMode();
  let stored;
  try {
    stored = await storeThumbnail(prepared);
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    if (detail === 'thumbnail_storage_not_configured') {
      throw fail(
        503,
        'not_configured',
        'Supabase Storage is not configured. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (or SUPABASE_SECRET_KEY), then redeploy.',
      );
    }
    const status = detail.match(/\b(\d{3})\b/)?.[1];
    throw fail(
      502,
      'thumbnail_upload_failed',
      `Could not store the thumbnail${status ? ` (${status})` : ''}. Check the Supabase Storage configuration and permissions.`,
    );
  }
  const sessionHeader = request.headers.get('x-thumbnail-upload-session')?.trim() || '';
  const uploadSession = /^[A-Za-z0-9_-]{8,80}$/.test(sessionHeader) ? sessionHeader : null;
  return jsonResponse(
    201,
    {
      key: stored.key,
      url: stored.url,
      width: stored.width,
      height: stored.height,
      bytes: stored.bytes.length,
      contentType: stored.contentType,
      storage,
      uploadSession,
    },
    NO_STORE,
  );
}
