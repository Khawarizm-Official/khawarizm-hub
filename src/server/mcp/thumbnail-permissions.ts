import type { CollectionPermissions } from '@/server/ai/types';

/** Preparing an image is harmless, but it is only useful when the token may read or write. */
export function canPrepareThumbnail(access: CollectionPermissions): boolean {
  return access.read !== 'none' || access.create !== 'deny' || access.update !== 'deny';
}

/** Uploads are immediate writes. Approval-only tokens must not store images outside the queue. */
export function canUploadThumbnail(access: CollectionPermissions): boolean {
  return (
    (access.create === 'allow' || access.update === 'allow') &&
    !access.denyFields.includes('thumbnail')
  );
}
