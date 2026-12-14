import { ToolError } from '@/server/ai';
import * as content from '@/server/content/content-service';
import { downloadImage } from '@/server/media/remote-image';
import { prepareThumbnail, storeThumbnail } from '@/server/media/thumbnail-storage';
import {
  THUMBNAIL_MAX_INPUT_BYTES,
  isThumbnailKey,
  thumbnailPublicPath,
  type ImageAspect,
} from '@/shared/lib/thumbnails';
import type { AiToken } from '@/server/ai/types';
import { denied, type ToolContext } from './collection-tools';

type Args = Record<string, unknown>;
type ImageFit = 'cover' | 'contain';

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

function imageAspect(value: unknown): ImageAspect {
  if (value == null) return '16:9';
  if (value === '16:9' || value === '1:1') return value;
  throw new ToolError('aspect must be 16:9 or 1:1.');
}

function imageFit(value: unknown, fallback: ImageFit): ImageFit {
  if (value == null) return fallback;
  if (value === 'cover' || value === 'contain') return value;
  throw new ToolError('fit must be cover or contain.');
}

function chatImageFile(value: unknown): { downloadUrl: string; fileId: string } {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new ToolError('The image file is invalid.');
  }
  const file = value as Record<string, unknown>;
  const downloadUrl = typeof file.download_url === 'string' ? file.download_url.trim() : '';
  const fileId = typeof file.file_id === 'string' ? file.file_id.trim() : '';
  if (!downloadUrl || !fileId) throw new ToolError('The image file is invalid.');
  return { downloadUrl, fileId };
}

async function processImage(bytes: Uint8Array, aspect: ImageAspect, fit: ImageFit) {
  try {
    return await prepareThumbnail(bytes, { aspect, fit });
  } catch {
    throw new ToolError('The image could not be processed.');
  }
}

/** Prepares a WebP image and returns it as a portable base64 payload. */
export async function prepareThumbnailTool(args: Args) {
  const aspect = imageAspect(args.aspect);
  const fit = imageFit(args.fit, 'cover');
  const prepared = await processImage(decodeImageBase64(args.image_base64), aspect, fit);
  return {
    status: 'prepared',
    contentType: prepared.contentType,
    width: prepared.width,
    height: prepared.height,
    aspect,
    fit,
    bytes: prepared.bytes.length,
    image_base64: prepared.bytes.toString('base64'),
    instructions:
      'Pass image_base64 from this result to upload_opportunity_thumbnail with the same aspect and fit, then pass the returned key to thumbnail or gallery[] in create_opportunity or update_opportunity.',
  };
}

/** Uploads a chat file, prepared image, or raw image and returns its storage key. */
export async function uploadThumbnailTool(args: Args) {
  const hasFile = args.image !== undefined && args.image !== null;
  const hasBase64 = args.image_base64 !== undefined && args.image_base64 !== null;
  if (hasFile === hasBase64) {
    throw new ToolError('Provide exactly one of image or image_base64.');
  }

  const aspect = imageAspect(args.aspect);
  const fit = hasFile ? imageFit(args.fit, 'contain') : imageFit(args.fit, 'cover');
  let bytes: Buffer;
  if (hasFile) {
    const file = chatImageFile(args.image);
    bytes = await downloadImage(file.downloadUrl);
  } else {
    bytes = decodeImageBase64(args.image_base64);
  }

  const prepared = await processImage(bytes, aspect, fit);
  const stored = await storeThumbnail(prepared);
  return {
    status: 'uploaded',
    key: stored.key,
    url: stored.url,
    contentType: stored.contentType,
    width: stored.width,
    height: stored.height,
    aspect,
    fit,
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
