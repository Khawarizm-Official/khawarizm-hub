import type { Metadata } from 'next';
import { permanentRedirect } from 'next/navigation';

export const metadata: Metadata = { robots: { index: false, follow: true } };

/** Old `opportunity.html?id=` links: permanently redirect to the clean URL. */
export default async function OldOpportunityUrl({
  searchParams,
}: {
  searchParams: Promise<{ id?: string }>;
}) {
  const query = await searchParams;
  const id = query && query.id;
  permanentRedirect(id ? '/opportunities/' + encodeURIComponent(id) : '/opportunities');
}
