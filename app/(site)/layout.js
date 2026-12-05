import Announcement from '@/components/Announcement';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import JsonLd from '@/components/JsonLd';
import { getPublicData } from '@/lib/data';
import site from '@/lib/site';

/* Organization + WebSite structured data on every public page. */
function siteSchema(links) {
  const sameAs = Object.values(links).filter((u) => u && u !== '#' && /^https?:\/\//.test(u));
  return [
    {
      '@context': 'https://schema.org',
      '@type': 'Organization',
      name: 'خوارزم',
      alternateName: 'Khawarizm Hub',
      url: site.url,
      logo: site.url + '/assets/img/logo.jpg',
      ...(sameAs.length ? { sameAs } : {}),
    },
    {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: 'مجتمع خوارزم',
      url: site.url,
      inLanguage: 'ar',
      potentialAction: {
        '@type': 'SearchAction',
        target: site.url + '/opportunities?q={search_term_string}',
        'query-input': 'required name=search_term_string',
      },
    },
  ];
}

export default async function SiteLayout({ children }) {
  const data = await getPublicData();
  const links = data.settings.links || {};
  return (
    <>
      {siteSchema(links).map((s, i) => (
        <JsonLd key={i} data={s} />
      ))}
      <a className="skip-link" href="#main">
        تخطي للمحتوى
      </a>
      <Announcement announcement={data.settings.announcement} />
      <Header links={links} />
      {children}
      <Footer links={links} />
    </>
  );
}
