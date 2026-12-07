import { taxonomy } from '@/shared/schema';
import type { Opportunity } from '@/shared/types/domain';

export const ALL = 'all';

/** The list filters; `all` means "no filter" and `q` is a free-text search. */
export interface OpportunityFilters {
  type: string;
  status: string;
  country: string;
  q: string;
}

export const EMPTY_FILTERS: OpportunityFilters = { type: ALL, status: ALL, country: ALL, q: '' };

/** Applies the filters (and an optional maximum count) to a list of opportunities. */
export function filterOpportunities(
  opportunities: Opportunity[],
  filters: OpportunityFilters,
  limit = 0,
): Opportunity[] {
  const matches = opportunities.filter(
    (opportunity) =>
      (filters.type === ALL || opportunity.type === filters.type) &&
      (filters.status === ALL || opportunity.status === filters.status) &&
      (filters.country === ALL || opportunity.country === filters.country) &&
      (!filters.q || ((opportunity.title || '') + (opportunity.org || '')).indexOf(filters.q) > -1),
  );
  return limit ? matches.slice(0, limit) : matches;
}

/** Reads `?type=&status=&country=&q=` deep links; unknown values are ignored. */
export function applyQueryFilters(search: string, current: OpportunityFilters): OpportunityFilters {
  const params = new URLSearchParams(search);
  const next = { ...current };
  const type = params.get('type');
  const status = params.get('status');
  const country = params.get('country');
  const q = params.get('q');
  if (type && type in taxonomy.types) next.type = type;
  if (status && status in taxonomy.statuses) next.status = status;
  if (country && country in taxonomy.countries) next.country = country;
  if (q) next.q = q.trim();
  return next;
}
