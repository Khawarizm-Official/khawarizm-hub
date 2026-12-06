import { siteConfig } from '@/shared/config/site';
import type { LinkSettings } from '@/shared/types/domain';

export type JsonLdData = Record<string, unknown>;

const SCHEMA_CONTEXT = 'https://schema.org';

/** Organization + WebSite structured data that goes on every public page. */
export function buildSiteJsonLd(links: Partial<LinkSettings>): JsonLdData[] {
  const sameAs = Object.values(links).filter(
    (url) => url && url !== '#' && /^https?:\/\//.test(url),
  );
  return [
    {
      '@context': SCHEMA_CONTEXT,
      '@type': 'Organization',
      name: 'خوارزم',
      alternateName: 'Khawarizm Hub',
      url: siteConfig.url,
      logo: siteConfig.url + siteConfig.logo,
      ...(sameAs.length ? { sameAs } : {}),
    },
    {
      '@context': SCHEMA_CONTEXT,
      '@type': 'WebSite',
      name: 'مجتمع خوارزم',
      url: siteConfig.url,
      inLanguage: 'ar',
      potentialAction: {
        '@type': 'SearchAction',
        target: siteConfig.url + '/opportunities?q={search_term_string}',
        'query-input': 'required name=search_term_string',
      },
    },
  ];
}

/** The publisher/author object used by article and course structured data. */
export function buildOrganizationRef(): JsonLdData {
  return { '@type': 'Organization', name: 'خوارزم', url: siteConfig.url };
}

export function buildBreadcrumbJsonLd(trail: { name: string; url: string }[]): JsonLdData {
  return {
    '@context': SCHEMA_CONTEXT,
    '@type': 'BreadcrumbList',
    itemListElement: trail.map((crumb, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: crumb.name,
      item: crumb.url,
    })),
  };
}
