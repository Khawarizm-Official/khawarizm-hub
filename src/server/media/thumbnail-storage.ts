import { randomUUID } from 'node:crypto';
import { mkdir, readFile as readFileBytes, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { env } from '@/server/config/env';
import {
  THUMBNAIL_BUCKET,
  THUMBNAIL_HEIGHT,
  THUMBNAIL_MAX_INPUT_BYTES,
  THUMBNAIL_MAX_STORED_BYTES,
  THUMBNAIL_MIME_TYPES,
  THUMBNAIL_WIDTH,
  SQUARE_SIZE,
  isThumbnailKey,
  mimeTypeForImage,
  thumbnailContentType,
  type ImageAspect,
} from '@/shared/lib/thumbnails';

/* Opportunity thumbnails live in a private Supabase Storage bucket. The browser only sees the
   site's media proxy, never the service-role key or a direct storage URL. Local development uses
   the same key format in `.data/thumbnails`, so the whole workflow works without Supabase. */

const REQUEST_TIMEOUT_MS = 15_000;
const STORAGE_QUALITIES = [84, 76, 68, 60] as const;

export interface PreparedThumbnail {
  bytes: Buffer;
  contentType: 'image/webp';
  width: number;
  height: number;
}

export interface StoredThumbnail extends PreparedThumbnail {
  key: string;
  url: string;
}

export interface PrepareThumbnailOptions {
  aspect?: ImageAspect;
  fit?: 'cover' | 'contain';
}

export type ThumbnailStorageMode = 'supabase' | 'local' | 'unconfigured';

/** Reports the active thumbnail backend so the admin UI can expose silent fallback problems. */
export function thumbnailStorageMode(): ThumbnailStorageMode {
  const supabaseReady = !!(env.supabaseUrl && env.supabaseKey);
  if (env.isVercel) return supabaseReady ? 'supabase' : 'unconfigured';
  if (env.thumbnailDir) return 'local';
  return supabaseReady ? 'supabase' : 'local';
}

const useLocalStorage = thumbnailStorageMode() === 'local';
const localRoot = path.resolve(
  /* turbopackIgnore: true */
  env.thumbnailDir || path.join(process.cwd(), '.data', 'thumbnails'),
);

function safeLocalPath(key: string): string {
  if (!isThumbnailKey(key)) throw new Error('invalid_thumbnail_key');
  const target = path.resolve(localRoot, key);
  if (target !== localRoot && !target.startsWith(localRoot + path.sep)) {
    throw new Error('invalid_thumbnail_key');
  }
  return target;
}

function storageHeaders(extra: Record<string, string> = {}): Record<string, string> {
  const headers: Record<string, string> = { apikey: env.supabaseKey, ...extra };
  // New sb_secret_... keys are API keys, not JWTs. Supabase expects them in `apikey` only.
  // Legacy service-role JWTs still require the Authorization header.
  if (env.supabaseKey.startsWith('eyJ')) {
    headers.Authorization = 'Bearer ' + env.supabaseKey;
  }
  return headers;
}

function assertStorageReady(): void {
  if (!useLocalStorage && !(env.supabaseUrl && env.supabaseKey)) {
    throw new Error('thumbnail_storage_not_configured');
  }
}

async function storageFetch(pathname: string, init: RequestInit = {}): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    return await fetch(env.supabaseUrl + '/storage/v1/' + pathname, {
      ...init,
      headers: storageHeaders(init.headers as Record<string, string> | undefined),
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

/** Creates the private bucket on first use. The migration creates it too; this keeps fresh
    projects and local deployments self-contained. */
async function ensureBucket(): Promise<void> {
  const existing = await storageFetch('bucket/' + encodeURIComponent(THUMBNAIL_BUCKET));
  if (existing.ok) return;
  if (existing.status !== 404) {
    throw new Error('storage_bucket_check_failed ' + existing.status);
  }
  const created = await storageFetch('bucket', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      id: THUMBNAIL_BUCKET,
      name: THUMBNAIL_BUCKET,
      public: false,
      file_size_limit: THUMBNAIL_MAX_INPUT_BYTES,
      allowed_mime_types: THUMBNAIL_MIME_TYPES,
    }),
  });
  if (!created.ok && created.status !== 409) {
    throw new Error('storage_bucket_create_failed ' + created.status);
  }
}

function newThumbnailKey(square: boolean): string {
  const suffix = square ? '-sq' : '';
  return `opportunities/${Date.now().toString(36)}-${randomUUID().slice(0, 12)}${suffix}.webp`;
}

/** Crops, resizes and compresses an uploaded image to the requested WebP format. */
export async function prepareThumbnail(
  input: Uint8Array,
  options: PrepareThumbnailOptions = {},
): Promise<PreparedThumbnail> {
  if (!input.length || input.length > THUMBNAIL_MAX_INPUT_BYTES) {
    throw new Error('invalid_thumbnail_size');
  }
  const detected = mimeTypeForImage(input);
  if (!detected) throw new Error('invalid_thumbnail_type');

  const aspect = options.aspect || '16:9';
  const width = aspect === '1:1' ? SQUARE_SIZE : THUMBNAIL_WIDTH;
  const height = aspect === '1:1' ? SQUARE_SIZE : THUMBNAIL_HEIGHT;
  const decoded = sharp(input, { failOn: 'error', animated: false }).rotate();
  const metadata = await decoded.metadata();
  if (!metadata.width || !metadata.height) throw new Error('invalid_thumbnail_type');

  const source = options.fit === 'contain' ? decoded.flatten({ background: '#FBF6EA' }) : decoded;
  const targetRatio = width / height;
  const sourceRatio = metadata.autoOrient.width / metadata.autoOrient.height;
  const nearlySameRatio = Math.abs(sourceRatio - targetRatio) / targetRatio <= 0.02;
  const fit = options.fit === 'contain' && nearlySameRatio ? 'cover' : options.fit || 'cover';

  let background = { r: 251, g: 246, b: 234, alpha: 1 };
  if (fit === 'contain') {
    const pixel = await source
      .clone()
      .extract({ left: 0, top: 0, width: 1, height: 1 })
      .raw()
      .toBuffer({ resolveWithObject: true });
    background = { r: pixel.data[0], g: pixel.data[1], b: pixel.data[2], alpha: 1 };
  }

  const render = (quality: number) =>
    source
      .clone()
      .resize(width, height, { fit, position: 'centre', background })
      .webp({ quality, effort: 4 })
      .toBuffer();

  let output = await render(STORAGE_QUALITIES[0]);
  for (const quality of STORAGE_QUALITIES.slice(1)) {
    if (output.length <= THUMBNAIL_MAX_STORED_BYTES) break;
    output = await render(quality);
  }
  if (output.length > THUMBNAIL_MAX_STORED_BYTES) {
    throw new Error('thumbnail_too_large');
  }
  return {
    bytes: output,
    contentType: 'image/webp',
    width,
    height,
  };
}

/** Stores an already prepared thumbnail under a fresh, non-guessable key. */
export async function storeThumbnail(prepared: PreparedThumbnail): Promise<StoredThumbnail> {
  const key = newThumbnailKey(prepared.width === prepared.height);
  if (!useLocalStorage) {
    assertStorageReady();
    await ensureBucket();
    const response = await storageFetch(
      'object/' + encodeURIComponent(THUMBNAIL_BUCKET) + '/' + encodeStorageKey(key),
      {
        method: 'POST',
        headers: {
          'Content-Type': prepared.contentType,
          'Cache-Control': '31536000',
          'x-upsert': 'false',
        },
        body: new Uint8Array(prepared.bytes) as unknown as BodyInit,
      },
    );
    if (!response.ok) throw new Error('thumbnail_upload_failed ' + response.status);
  } else {
    const target = safeLocalPath(key);
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, prepared.bytes);
  }
  return {
    ...prepared,
    key,
    url: `/api/media/${THUMBNAIL_BUCKET}/${key.split('/').map(encodeURIComponent).join('/')}`,
  };
}

function encodeStorageKey(key: string): string {
  return key.split('/').map(encodeURIComponent).join('/');
}

export interface ThumbnailObject {
  bytes: Uint8Array;
  contentType: string;
}

/** Reads one stored thumbnail for the public media proxy. */
export async function readThumbnail(key: string): Promise<ThumbnailObject | null> {
  if (!isThumbnailKey(key)) return null;
  if (!useLocalStorage) {
    assertStorageReady();
    const response = await storageFetch(
      'object/' + encodeURIComponent(THUMBNAIL_BUCKET) + '/' + encodeStorageKey(key),
    );
    if (response.status === 404) return null;
    if (!response.ok) throw new Error('thumbnail_read_failed ' + response.status);
    return {
      bytes: new Uint8Array(await response.arrayBuffer()),
      contentType: response.headers.get('content-type') || thumbnailContentType(key),
    };
  }
  try {
    const bytes = await readFileBytes(/* turbopackIgnore: true */ safeLocalPath(key));
    return { bytes, contentType: thumbnailContentType(key) };
  } catch {
    return null;
  }
}

/** Removes an obsolete thumbnail. Missing objects are treated as already removed. */
export async function deleteThumbnail(key: string): Promise<void> {
  if (!key || !isThumbnailKey(key)) return;
  if (!useLocalStorage) {
    assertStorageReady();
    const response = await storageFetch(
      'object/' + encodeURIComponent(THUMBNAIL_BUCKET) + '/' + encodeStorageKey(key),
      { method: 'DELETE' },
    );
    if (!response.ok && response.status !== 404) {
      throw new Error('thumbnail_delete_failed ' + response.status);
    }
    return;
  }
  try {
    await unlink(safeLocalPath(key));
  } catch {
    // Already absent.
  }
}
