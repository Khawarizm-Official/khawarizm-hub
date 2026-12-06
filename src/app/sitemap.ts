import type { MetadataRoute } from 'next';
import { getPublicData } from '@/server/content/public-data';
import { sitePages } from '@/shared/config/pages';
import { siteConfig } from '@/shared/config/site';

export const revalidate = 3600;

const OPPORTUNITY_PRIORITY = 0.7;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const data = await getPublicData();
  const pages: MetadataRoute.Sitemap = sitePages.flatMap((page) =>
    'sitemap' in page
      ? [
          {
            url: siteConfig.url + (page.path === '/' ? '' : page.path),
            lastModified: new Date(),
            changeFrequency: page.sitemap.changeFrequency,
            priority: page.sitemap.priority,
          },
        ]
      : [],
  );
  const opportunities: MetadataRoute.Sitemap = data.opportunities.map((opportunity) => {
    const updated = opportunity.updatedAt ? new Date(opportunity.updatedAt) : null;
    return {
      url: siteConfig.url + '/opportunities/' + encodeURIComponent(opportunity.id),
      ...(updated && !isNaN(updated.getTime()) ? { lastModified: updated } : {}),
      changeFrequency: 'weekly',
      priority: OPPORTUNITY_PRIORITY,
    };
  });
  return [...pages, ...opportunities];
}
