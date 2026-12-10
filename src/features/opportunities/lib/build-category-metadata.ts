import type { Metadata } from 'next';
import { opportunityCategoryPath } from '@/shared/config/categories';
import { isOpportunityType, taxonomy } from '@/shared/schema';
import { createPageMetadata } from '@/shared/seo/create-metadata';
import { categoryCopy } from './categories';

/** `<head>` metadata of `/opportunities/type/[type]`; an unknown type is not indexed. */
export function buildCategoryMetadata(type: string): Metadata {
  if (!isOpportunityType(type)) {
    return { title: 'التصنيف مش موجود', robots: { index: false, follow: false } };
  }
  const style = taxonomy.types[type];
  const copy = categoryCopy[type];
  const keywords = [...new Set([style.label, style.labelEn, ...style.keywords, ...copy.keywords])];
  return createPageMetadata({
    title: copy.title,
    description: copy.description,
    path: opportunityCategoryPath(type),
    keywords,
  });
}
