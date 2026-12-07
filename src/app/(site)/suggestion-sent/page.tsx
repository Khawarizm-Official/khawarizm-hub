import type { Metadata } from 'next';
import { SuggestionSentPage } from '@/features/suggestions';

export const metadata: Metadata = {
  title: 'وصلنا اقتراحك',
  description: 'تم استلام اقتراحك، شكرًا لمساعدتنا في تحسين مجتمع خوارزم.',
  robots: { index: false, follow: false },
  alternates: { canonical: '/suggestion-sent' },
};

export default SuggestionSentPage;
