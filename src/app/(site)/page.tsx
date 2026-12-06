import { HomePage } from '@/features/home';
import { createHomeMetadata } from '@/shared/seo/create-metadata';

export const revalidate = 300;
export const metadata = createHomeMetadata();

export default HomePage;
