import { opportunityTypeKeys } from '@/shared/schema';

/** The category slugs pre-rendered at build time (`/opportunities/type/[type]`). */
export function listCategoryParams(): { type: string }[] {
  return opportunityTypeKeys.map((type) => ({ type }));
}

export { OpportunityCard } from './components/OpportunityCard';
export { OpportunityList } from './components/OpportunityList.client';
export { buildOpportunityMetadata, listOpportunityParams } from './lib/build-metadata';
export { buildCategoryMetadata } from './lib/build-category-metadata';
export { OpportunityOgImage } from './og/OpportunityOgImage';
export { OpportunitiesPage } from './pages/OpportunitiesPage';
export { OpportunityCategoryPage } from './pages/OpportunityCategoryPage';
export { OpportunityDetailPage } from './pages/OpportunityDetailPage';
export { OpportunityNotFound } from './pages/OpportunityNotFound';
