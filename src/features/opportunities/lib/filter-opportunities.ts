import { isNewOpportunity } from '@/shared/lib/opportunity-freshness';
import { taxonomy } from '@/shared/schema';
import type { Opportunity } from '@/shared/types/domain';

export const ALL = 'all';

/** The list filters; `all` means "no filter" and `q` is a free-text search. */
export interface OpportunityFilters {
  type: string;
  status: string;
  country: string;
  q: string;
  /** `true` when the list should show only items published since the visitor's last visit. */
  new: boolean;
  /** Only opportunities that cost nothing. */
  free: boolean;
  /** Only confirmed deadlines within the next week. */
  week: boolean;
  /** `latest` keeps the published order; `deadline` puts the nearest closing date first. */
  sort: 'latest' | 'deadline';
}

export const EMPTY_FILTERS: OpportunityFilters = {
  type: ALL,
  status: ALL,
  country: ALL,
  q: '',
  new: false,
  free: false,
  week: false,
  sort: 'latest',
};

const closesSoon = (opportunity: Opportunity) =>
  opportunity.status !== 'ended' &&
  opportunity.daysLeft !== undefined &&
  opportunity.daysLeft >= 0 &&
  opportunity.daysLeft <= 7;

/** Sort key: days left for open items with a date, last for everything else. */
const urgency = (opportunity: Opportunity) =>
  opportunity.status !== 'ended' &&
  opportunity.daysLeft !== undefined &&
  opportunity.daysLeft >= 0
    ? opportunity.daysLeft
    : Number.MAX_SAFE_INTEGER;

/** Lowercase + Arabic normalization, so "أعمال تطوعية" and "اعمال تطوعيه" match. */
export function normalizeSearchText(value: string): string {
  return value
    .toLowerCase()
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[\u0640\u064b-\u0652]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function searchableText(opportunity: Opportunity): string {
  return [
    opportunity.title,
    opportunity.org,
    opportunity.summary,
    opportunity.notes,
    ...(opportunity.eligibility || []),
    ...(opportunity.benefits || []),
    ...(opportunity.steps || []),
  ].join(' ');
}

/**
 * A query matches the visible text of an opportunity OR one of its category's synonyms
 * (`volunteering`, `فرص تطوع`, ...). Category matching never changes an item's `type`.
 */
export function matchesSearch(opportunity: Opportunity, query: string): boolean {
  const needle = normalizeSearchText(query);
  if (!needle) return true;
  if (normalizeSearchText(searchableText(opportunity)).includes(needle)) return true;
  const style = taxonomy.types[opportunity.type];
  if (!style) return false;
  return normalizeSearchText([style.label, style.labelEn, ...style.keywords].join(' ')).includes(
    needle,
  );
}

/** Applies the filters (and an optional maximum count) to a list of opportunities. */
export function filterOpportunities(
  opportunities: Opportunity[],
  filters: OpportunityFilters,
  limit = 0,
  previousVisit = 0,
): Opportunity[] {
  const matches = opportunities.filter(
    (opportunity) =>
      (filters.type === ALL || opportunity.type === filters.type) &&
      (filters.status === ALL || opportunity.status === filters.status) &&
      (filters.country === ALL || opportunity.country === filters.country) &&
      (!filters.new || isNewOpportunity(opportunity, previousVisit)) &&
      (!filters.free || opportunity.funding === 'free') &&
      (!filters.week || closesSoon(opportunity)) &&
      matchesSearch(opportunity, filters.q),
  );
  if (filters.sort === 'deadline') matches.sort((a, b) => urgency(a) - urgency(b));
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
  const isNew = params.get('new') === '1';
  if (type && type in taxonomy.types) next.type = type;
  if (status && status in taxonomy.statuses) next.status = status;
  if (country && country in taxonomy.countries) next.country = country;
  if (q) next.q = q.trim();
  next.new = isNew;
  next.free = params.get('free') === '1';
  next.week = params.get('week') === '1';
  if (params.get('sort') === 'deadline') next.sort = 'deadline';
  return next;
}
