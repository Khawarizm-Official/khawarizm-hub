import type { Metadata, Viewport } from 'next';
import { Almarai, Cairo, IBM_Plex_Mono, Readex_Pro } from 'next/font/google';
import localFont from 'next/font/local';
import { Analytics } from '@vercel/analytics/next';
import { defaultDescription, defaultTitle, siteConfig } from '@/shared/config/site';
import { cssVars } from '@/shared/lib/css-vars';
import { SvgDefs } from '@/shared/ui/SvgDefs';
import '@/styles/index.css';

const cairo = Cairo({ subsets: ['arabic', 'latin'], weight: ['800'], display: 'swap' });
const readex = Readex_Pro({
  subsets: ['arabic', 'latin'],
  weight: ['500', '600', '700'],
  display: 'swap',
  preload: false,
});
const almarai = Almarai({
  subsets: ['arabic', 'latin'],
  weight: ['400', '700'],
  display: 'swap',
  preload: false,
});
const plex = IBM_Plex_Mono({
  subsets: ['latin'],
  weight: ['500'],
  display: 'swap',
  preload: false,
});
/* Playpen Sans Arabic is only used for short hand-written Arabic notes. The Google
   build is split into many unicode subsets, so a single Arabic subset keeps the
   decorative font from pulling ~190 KB of Latin/math glyphs into the page load. */
const playpen = localFont({
  src: '../assets/fonts/playpen-arabic-500.woff2',
  weight: '500',
  display: 'swap',
  preload: false,
});

export const metadata: Metadata = {
  metadataBase: new URL(siteConfig.url),
  title: { default: defaultTitle, template: '%s | مجتمع خوارزم' },
  description: defaultDescription,
  applicationName: 'مجتمع خوارزم',
  openGraph: {
    type: 'website',
    locale: 'ar_AR',
    siteName: 'مجتمع خوارزم',
    url: '/',
    title: defaultTitle,
    description: defaultDescription,
  },
  twitter: { card: 'summary_large_image', title: defaultTitle, description: defaultDescription },
  icons: { icon: siteConfig.logo, apple: siteConfig.logo },
};

export const viewport: Viewport = {
  themeColor: '#FBF6EA',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="ar"
      dir="rtl"
      style={cssVars({
        '--font-display': cairo.style.fontFamily,
        '--font-ui': readex.style.fontFamily,
        '--font-body': almarai.style.fontFamily,
        '--font-hand': playpen.style.fontFamily,
        '--font-mono': plex.style.fontFamily,
      })}
    >
      <body>
        <SvgDefs />
        {children}
        <Analytics />
      </body>
    </html>
  );
}
