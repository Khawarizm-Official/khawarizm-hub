import type { Metadata } from 'next';
import { getPublicData } from '@/server/content/public-data';
import { deadlineText } from '@/shared/lib/dates';
import { findOpportunity } from './find-opportunity';

const DESCRIPTION_MAX_LENGTH = 160;

/** `<head>` metadata of an opportunity page (a missing opportunity is not indexed). */
export async function buildOpportunityMetadata(id: string): Promise<Metadata> {
  const opportunity = findOpportunity(await getPublicData(), id);
  if (!opportunity) {
    return { title: 'الفرصة مش موجودة', robots: { index: false, follow: false } };
  }
  const description = (
    deadlineText(opportunity) + ' · ' + (opportunity.summary || opportunity.title || '')
  ).slice(0, DESCRIPTION_MAX_LENGTH);
  const url = `/opportunities/${encodeURIComponent(opportunity.id)}`;
  return {
    title: opportunity.title,
    description,
    alternates: { canonical: url },
    openGraph: { type: 'article', title: opportunity.title, description, url },
    twitter: { card: 'summary_large_image', title: opportunity.title, description },
  };
}

/** The ids that are pre-rendered at build time (none when only placeholder content is available). */
export async function listOpportunityParams(): Promise<{ id: string }[]> {
  const data = await getPublicData();
  if (!data.live) return [];
  return data.opportunities.map((opportunity) => ({ id: opportunity.id }));
}
