'use client';

import { isNewOpportunity } from '@/shared/lib/opportunity-freshness';
import { useVisitorState } from '@/shared/lib/visitor';
import type { Opportunity } from '@/shared/types/domain';

/** Marks opportunities published since this visitor's previous visit. */
export function NewBadge({ opportunity }: { opportunity: Opportunity }) {
  const visitor = useVisitorState();
  if (!isNewOpportunity(opportunity, visitor.prevVisit)) return null;
  return <span className="chip chip--sm bg-yellow opp-card__new">جديدة</span>;
}
