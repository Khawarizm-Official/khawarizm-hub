/** Opportunity card images: 16:9, optional, stored as a storage key (never a raw URL). */

export type ImageAspect = '16:9' | '1:1';

export const THUMBNAIL_BUCKET = 'opportunity-thumbnails';
export const THUMBNAIL_MEDIA_PREFIX = '/api/media/opportunity-thumbnails';
export const THUMBNAIL_ASPECT = 16 / 9;
export const THUMBNAIL_WIDTH = 1200;
export const THUMBNAIL_HEIGHT = 675;
export const SQUARE_SIZE = 1080;
export const THUMBNAIL_MAX_INPUT_BYTES = 8 * 1024 * 1024;
export const THUMBNAIL_MAX_STORED_BYTES = 280 * 1024;
export const THUMBNAIL_ACCEPT = 'image/jpeg,image/png,image/webp,image/gif';
export const THUMBNAIL_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'] as const;

const KEY_PATTERN = /^[a-z0-9][a-z0-9/_-]{0,160}\.(webp|jpg|jpeg|png)$/;

/** True when a storage key was produced for a 1:1 image. */
export const isSquareKey = (key: string): boolean => /-sq\.(webp|jpg|jpeg|png)$/.test(key);

/** True for a storage object key we are willing to persist or serve. */
export function isThumbnailKey(value: string): boolean {
  return KEY_PATTERN.test(value) && !value.includes('..') && !value.startsWith('/');
}

/** Public site URL for a stored key (proxied so the browser never talks to Supabase). */
export function thumbnailPublicPath(key: string): string {
  return `${THUMBNAIL_MEDIA_PREFIX}/${key.split('/').map(encodeURIComponent).join('/')}`;
}

/** The response content type for a stored thumbnail. */
export function thumbnailContentType(key: string): string {
  if (key.endsWith('.webp')) return 'image/webp';
  if (key.endsWith('.png')) return 'image/png';
  return 'image/jpeg';
}

export function sniffImage(bytes: Uint8Array): 'jpeg' | 'png' | 'webp' | 'gif' | null {
  if (bytes.length < 12) return null;
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'jpeg';
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47)
    return 'png';
  if (bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46) return 'gif';
  const riff = String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]);
  const webp = String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]);
  if (riff === 'RIFF' && webp === 'WEBP') return 'webp';
  return null;
}

/** The MIME type matching the bytes, not the untrusted file name. */
export function mimeTypeForImage(bytes: Uint8Array): string | null {
  const kind = sniffImage(bytes);
  if (kind === 'jpeg') return 'image/jpeg';
  if (kind === 'png') return 'image/png';
  if (kind === 'webp') return 'image/webp';
  if (kind === 'gif') return 'image/gif';
  return null;
}

export function extensionFor(kind: 'jpeg' | 'png' | 'webp' | 'gif'): string {
  if (kind === 'jpeg') return 'jpg';
  if (kind === 'gif') return 'gif';
  return kind;
}
