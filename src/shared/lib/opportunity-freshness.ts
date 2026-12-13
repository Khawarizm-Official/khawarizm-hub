import type { Opportunity } from '@/shared/types/domain';

/** The timestamp used to decide whether an opportunity is new to this visitor. */
export function opportunityPublishedTimestamp(opportunity: Opportunity): number {
  const timestamp = Date.parse(opportunity.publishedAt || opportunity.createdAt || '');
  return Number.isFinite(timestamp) ? timestamp : 0;
}

/** Whether the opportunity was published after the visitor's previous visit. */
export function isNewOpportunity(opportunity: Opportunity, previousVisit: number): boolean {
  if (previousVisit <= 0) return false;
  return opportunityPublishedTimestamp(opportunity) > previousVisit;
}
