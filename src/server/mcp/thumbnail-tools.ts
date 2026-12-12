import { ToolError } from '@/server/ai';
import * as content from '@/server/content/content-service';
import { prepareThumbnail, storeThumbnail } from '@/server/media/thumbnail-storage';
import {
  THUMBNAIL_MAX_INPUT_BYTES,
  isThumbnailKey,
  thumbnailPublicPath,
} from '@/shared/lib/thumbnails';
import type { AiToken } from '@/server/ai/types';
import { denied, type ToolContext } from './collection-tools';

type Args = Record<string, unknown>;

const MAX_BASE64_LENGTH = Math.ceil((THUMBNAIL_MAX_INPUT_BYTES * 4) / 3) + 1024;

function decodeImageBase64(value: unknown): Buffer {
  if (typeof value !== 'string' || !value.trim()) {
    throw new ToolError('image_base64 is required');
  }
  if (value.length > MAX_BASE64_LENGTH) {
    throw new ToolError('The image is too large (maximum 8 MB).');
  }
  const comma = value.indexOf(',');
  const encoded = (comma >= 0 ? value.slice(comma + 1) : value).trim();
  if (!encoded || !/^[A-Za-z0-9+/_-]+={0,2}$/.test(encoded)) {
    throw new ToolError('image_base64 must be a base64 image or data URL.');
  }
  const bytes = Buffer.from(encoded, 'base64');
  if (!bytes.length || bytes.length > THUMBNAIL_MAX_INPUT_BYTES) {
    throw new ToolError('The image is empty or larger than 8 MB.');
  }
  return bytes;
}

/** Prepares a 16:9 WebP image and returns it as a portable base64 payload. */
export async function prepareThumbnailTool(args: Args) {
  const prepared = await prepareThumbnail(decodeImageBase64(args.image_base64));
  return {
    status: 'prepared',
    contentType: prepared.contentType,
    width: prepared.width,
    height: prepared.height,
    bytes: prepared.bytes.length,
    image_base64: prepared.bytes.toString('base64'),
    instructions:
      'Pass image_base64 from this result to upload_opportunity_thumbnail, then pass the returned key to thumbnail or gallery[] in create_opportunity or update_opportunity.',
  };
}

/** Uploads a prepared or raw image and returns the storage key to associate with a record. */
export async function uploadThumbnailTool(args: Args) {
  const prepared = await prepareThumbnail(decodeImageBase64(args.image_base64));
  const stored = await storeThumbnail(prepared);
  return {
    status: 'uploaded',
    key: stored.key,
    url: stored.url,
    contentType: stored.contentType,
    width: stored.width,
    height: stored.height,
    bytes: stored.bytes.length,
    instructions:
      'Associate this key with thumbnail or gallery[]. Use an empty string or [] to remove images and omit those fields to preserve existing images.',
  };
}

/** Retrieves the image references of one opportunity without exposing the storage service key. */
export async function getThumbnailTool(token: AiToken, args: Args) {
  const access = token.permissions.collections.opportunities;
  if (access.read === 'none') throw denied('read', 'opportunities');
  const id = String(args.id || '').trim();
  if (!id) throw new ToolError('id is required');
  const item = await content.get('opportunities', id);
  if (access.read === 'published' && !item.published) throw new ToolError('Not found');
  const key = String(item.thumbnail || '');
  const gallery = Array.isArray(item.gallery)
    ? [...new Set(item.gallery.map(String).filter((galleryKey) => isThumbnailKey(galleryKey)))]
    : [];
  return {
    id: item.id,
    title: item.title,
    thumbnail: key,
    gallery,
    hasThumbnail: isThumbnailKey(key),
    url: isThumbnailKey(key) ? thumbnailPublicPath(key) : null,
    galleryUrls: gallery.map((galleryKey) => thumbnailPublicPath(galleryKey)),
    width: 1200,
    height: 675,
  };
}

export function thumbnailToolContext(ctx: ToolContext): void {
  ctx.write = true;
  ctx.collection = 'opportunities';
}
