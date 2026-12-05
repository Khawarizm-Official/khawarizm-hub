import { permanentRedirect } from 'next/navigation';

export const metadata = { robots: { index: false, follow: true } };

export default async function OldOpportunityUrl({ searchParams }) {
  const sp = await searchParams;
  const id = sp && sp.id;
  permanentRedirect(id ? '/opportunities/' + encodeURIComponent(id) : '/opportunities');
}
