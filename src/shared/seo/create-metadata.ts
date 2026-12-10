import type { Metadata } from 'next';
import { defaultDescription, defaultTitle, ogImage, siteConfig } from '@/shared/config/site';

interface PageMetadataInput {
  title: string;
  description: string;
  /** Canonical path, e.g. `/courses`. */
  path: string;
  /** Optional extra search terms (Arabic + English). */
  keywords?: string[];
}

/** `<head>` metadata of a regular public page (title template, canonical, Open Graph). */
export function createPageMetadata({
  title,
  description,
  path,
  keywords,
}: PageMetadataInput): Metadata {
  return {
    title,
    description,
    ...(keywords?.length ? { keywords } : {}),
    alternates: { canonical: path },
    openGraph: {
      title: `${title} | ${siteConfig.name}`,
      description,
      url: path,
      images: [ogImage],
    },
  };
}

/** `<head>` metadata of the home page, which uses the full site title instead of the template. */
export function createHomeMetadata(): Metadata {
  return {
    title: { absolute: defaultTitle },
    description: defaultDescription,
    alternates: { canonical: '/' },
    openGraph: {
      title: defaultTitle,
      description: defaultDescription,
      url: '/',
      images: [ogImage],
    },
  };
}
