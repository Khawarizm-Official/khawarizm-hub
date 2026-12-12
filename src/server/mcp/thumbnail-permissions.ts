import type { CollectionPermissions } from '@/server/ai/types';

/** Preparing an image is harmless, but it is only useful when the token may read or write. */
export function canPrepareThumbnail(access: CollectionPermissions): boolean {
  return access.read !== 'none' || access.create !== 'deny' || access.update !== 'deny';
}

/** A token may attach an uploaded key only when the target image field is writable. */
export function canUseOpportunityImageField(
  access: CollectionPermissions,
  field: 'thumbnail' | 'gallery',
): boolean {
  if (access.denyFields.includes(field)) return false;
  return access.create === 'allow' || access.update === 'allow';
}

/** Gallery attachment follows the same field-level permission rules as the cover. */
export function canUseOpportunityGallery(access: CollectionPermissions): boolean {
  return canUseOpportunityImageField(access, 'gallery');
}

/** The upload tool is useful only if at least one image destination is writable. */
export function canUploadOpportunityImage(access: CollectionPermissions): boolean {
  return (
    canUseOpportunityImageField(access, 'thumbnail') ||
    canUseOpportunityImageField(access, 'gallery')
  );
}

/** Uploads are immediate writes. Approval-only tokens must not store images outside the queue. */
export function canUploadThumbnail(access: CollectionPermissions): boolean {
  return canUploadOpportunityImage(access);
}
