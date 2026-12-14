import { isSquareKey, isThumbnailKey } from '@/shared/lib/thumbnails';
import type { Opportunity } from '@/shared/types/domain';

/** Valid, de-duplicated gallery keys stored with an opportunity. */
export function opportunityGalleryImages(opportunity: Opportunity): string[] {
  const gallery = Array.isArray(opportunity.gallery) ? opportunity.gallery : [];
  return [...new Set(gallery.filter((key) => isThumbnailKey(key)))].slice(0, 6);
}

/** The cover image: the thumbnail, or the first wide gallery image as a useful fallback. */
export function opportunityHeroImage(opportunity: Opportunity): string {
  if (isThumbnailKey(opportunity.thumbnail)) return opportunity.thumbnail;
  return opportunityGalleryImages(opportunity).find((key) => !isSquareKey(key)) || '';
}

/** Gallery images that are not already shown as the cover. */
export function opportunityDetailImages(opportunity: Opportunity): string[] {
  const hero = opportunityHeroImage(opportunity);
  return opportunityGalleryImages(opportunity).filter((key) => key !== hero);
}
