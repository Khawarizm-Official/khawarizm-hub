import {
  OpportunityCategoryPage,
  buildCategoryMetadata,
  listCategoryParams,
} from '@/features/opportunities';

export const revalidate = 300;

export function generateStaticParams() {
  return listCategoryParams();
}

export async function generateMetadata({ params }: { params: Promise<{ type: string }> }) {
  return buildCategoryMetadata((await params).type);
}

export default OpportunityCategoryPage;
