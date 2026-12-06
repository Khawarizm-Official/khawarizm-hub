import type { Opportunity, PublicSiteData } from '@/shared/types/domain';

export function findOpportunity(data: PublicSiteData, id: string): Opportunity | null {
  return data.opportunities.find((opportunity) => opportunity.id === id) || null;
}
