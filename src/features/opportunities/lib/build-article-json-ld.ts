import { opportunityCategoryPath } from '@/shared/config/categories';
import { siteConfig } from '@/shared/config/site';
import { taxonomy } from '@/shared/schema';
import { buildBreadcrumbJsonLd, buildOrganizationRef, type JsonLdData } from '@/shared/seo/json-ld';
import type { Opportunity } from '@/shared/types/domain';

const SCHEMA_CONTEXT = 'https://schema.org';

export function opportunityUrl(opportunity: Opportunity): string {
  return siteConfig.url + '/opportunities/' + encodeURIComponent(opportunity.id);
}

export function buildOpportunityBreadcrumb(opportunity: Opportunity): JsonLdData {
  const style = taxonomy.types[opportunity.type];
  return buildBreadcrumbJsonLd([
    { name: 'الرئيسية', url: siteConfig.url + '/' },
    { name: 'الفرص', url: siteConfig.url + '/opportunities' },
    ...(style
      ? [
          {
            name: style.label,
            url: siteConfig.url + opportunityCategoryPath(opportunity.type),
          },
        ]
      : []),
    { name: opportunity.title, url: opportunityUrl(opportunity) },
  ]);
}

/** A free course is described as a `Course`; everything else as an `Article`. */
export function buildOpportunityJsonLd(opportunity: Opportunity): JsonLdData {
  const url = opportunityUrl(opportunity);
  const organization = buildOrganizationRef();
  const description = opportunity.summary ? { description: opportunity.summary } : {};
  if (opportunity.type === 'course') {
    return {
      '@context': SCHEMA_CONTEXT,
      '@type': 'Course',
      name: opportunity.title,
      ...description,
      provider: organization,
      url,
      inLanguage: 'ar',
    };
  }
  return {
    '@context': SCHEMA_CONTEXT,
    '@type': 'Article',
    headline: opportunity.title,
    ...description,
    ...(opportunity.updatedAt ? { dateModified: opportunity.updatedAt } : {}),
    author: organization,
    publisher: organization,
    mainEntityOfPage: url,
    inLanguage: 'ar',
  };
}
