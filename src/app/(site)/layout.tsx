import { BadgeUnlock, PulseBeacon } from '@/features/pulse';
import { SavedTray } from '@/features/saved';
import { getPublicData } from '@/server/content/public-data';
import { buildSiteJsonLd } from '@/shared/seo/json-ld';
import { JsonLd } from '@/shared/ui/JsonLd';
import { Toast } from '@/shared/ui/Toast.client';
import { Announcement } from '@/shared/ui/layout/Announcement';
import { Footer } from '@/shared/ui/layout/Footer';
import { Header } from '@/shared/ui/layout/Header.client';

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const data = await getPublicData();
  const links = data.settings.links;
  return (
    <>
      {buildSiteJsonLd(links).map((entry, index) => (
        <JsonLd key={index} data={entry} />
      ))}
      <a className="skip-link" href="#main">
        تخطي للمحتوى
      </a>
      <Announcement announcement={data.settings.announcement} />
      <Header links={links} extra={<SavedTray />} />
      <PulseBeacon />
      {children}
      <Footer links={links} />
      <Toast />
      <BadgeUnlock />
    </>
  );
}
