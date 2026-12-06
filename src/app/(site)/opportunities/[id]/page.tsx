import {
  OpportunityDetailPage,
  buildOpportunityMetadata,
  listOpportunityParams,
} from '@/features/opportunities';

export const revalidate = 300;
export const dynamicParams = true;

export async function generateStaticParams() {
  return listOpportunityParams();
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  return buildOpportunityMetadata((await params).id);
}

export default OpportunityDetailPage;
