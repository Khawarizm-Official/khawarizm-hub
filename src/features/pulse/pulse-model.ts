import type { ArabicPluralForms } from '@/shared/lib/format';
import { isNewOpportunity } from '@/shared/lib/opportunity-freshness';
import type { Opportunity } from '@/shared/types/domain';
export const OPEN_OPPORTUNITY_FORMS: ArabicPluralForms = {
  zero: 'مفيش فرص مفتوحة',
  one: 'فرصة مفتوحة',
  two: 'فرص مفتوحتين',
  few: 'فرص مفتوحة',
  many: 'فرص مفتوحة',
  other: 'فرص مفتوحة',
};

/** Counts opportunities published after the visitor's previous visit. */
export function countNewOpportunities(
  opportunities: Array<Opportunity & { publishedAt?: string }>,
  previousVisit: number,
): number {
  if (previousVisit <= 0) return 0;
  return opportunities.filter((opportunity) =>
    isNewOpportunity(opportunity, previousVisit),
  ).length;
}
