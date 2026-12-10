import { opportunityTypeKeys } from '@/shared/schema';
import type { OpportunityType } from '@/shared/types/domain';

/* Per-category listing pages. One URL per category, generated from the taxonomy so a new
   category gets a page, a sitemap entry and footer links without touching this file. */

export const opportunitiesPath = '/opportunities';

/** Public URL of one category listing, e.g. `/opportunities/type/volunteering`. */
export function opportunityCategoryPath(type: OpportunityType): string {
  return `${opportunitiesPath}/type/${type}`;
}

export const opportunityCategoryPaths = opportunityTypeKeys.map((type) => ({
  type,
  path: opportunityCategoryPath(type),
}));
