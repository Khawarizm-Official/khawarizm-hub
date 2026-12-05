import { getPublicData } from '@/lib/data';
import site from '@/lib/site';

export const revalidate = 3600;

export default async function sitemap() {
  const data = await getPublicData();
  const pages = ['', '/opportunities', '/courses', '/community', '/about'].map((p) => ({
    url: site.url + p,
    lastModified: new Date(),
    changeFrequency: p === '' || p === '/opportunities' ? 'daily' : 'weekly',
    priority: p === '' ? 1 : 0.8,
  }));
  const opportunities = data.opportunities.map((o) => {
    const d = o.updatedAt ? new Date(o.updatedAt) : null;
    return {
      url: site.url + '/opportunities/' + encodeURIComponent(o.id),
      ...(d && !isNaN(d.getTime()) ? { lastModified: d } : {}),
      changeFrequency: 'weekly',
      priority: 0.7,
    };
  });
  return [...pages, ...opportunities];
}
