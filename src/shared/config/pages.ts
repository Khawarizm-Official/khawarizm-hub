import type { IconName } from '@/shared/icons';

export type ChangeFrequency =
  'always' | 'hourly' | 'daily' | 'weekly' | 'monthly' | 'yearly' | 'never';

export interface SitePage {
  /** Public URL path, starting with `/`. */
  path: string;
  /** Present when the page appears in the header navigation. */
  nav?: { key: string; label: string; icon: IconName };
  /** Present when the page is listed in `sitemap.xml`. */
  sitemap?: { changeFrequency: ChangeFrequency; priority: number };
}

/** Every public page. Navigation and the sitemap are built from this list. */
export const sitePages = [
  { path: '/', sitemap: { changeFrequency: 'daily', priority: 1 } },
  {
    path: '/opportunities',
    nav: { key: 'opportunities', label: 'الفرص', icon: 'trophy' },
    sitemap: { changeFrequency: 'daily', priority: 0.8 },
  },
  {
    path: '/courses',
    nav: { key: 'courses', label: 'الكورسات', icon: 'book' },
    sitemap: { changeFrequency: 'weekly', priority: 0.8 },
  },
  {
    path: '/community',
    nav: { key: 'community', label: 'المجتمع', icon: 'users' },
    sitemap: { changeFrequency: 'weekly', priority: 0.8 },
  },
  {
    path: '/about',
    nav: { key: 'about', label: 'عن خوارزم', icon: 'globe' },
    sitemap: { changeFrequency: 'weekly', priority: 0.8 },
  },
] as const satisfies readonly SitePage[];
