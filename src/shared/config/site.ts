/** Site-wide identity. Pages and the sitemap derive their absolute URLs from `url`. */
export const siteConfig = {
  url: 'https://khawarizmhub.vercel.app',
  name: 'مجتمع خوارزم',
  nameEn: 'Khawarizm Hub',
  logo: '/assets/img/logo.jpg',
} as const;

export const defaultTitle = 'كل منحة ومسابقة مجانية في مكان واحد | مجتمع خوارزم';

export const defaultDescription =
  'بنجمع لك المنح والمسابقات والفرص المجانية بتفاصيلها، ونقدم محتوى برمجة وكورسات بالعربي.';

/* Default social card (served by app/opengraph-image.tsx). Pages that define their own
   `openGraph` must include it explicitly, because nested metadata replaces the parent's. */
export const ogImage = {
  url: '/opengraph-image',
  width: 1200,
  height: 630,
  alt: 'مجتمع خوارزم — كل منحة ومسابقة مجانية في مكان واحد',
};
