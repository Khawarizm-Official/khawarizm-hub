import { Cairo, Readex_Pro, Almarai, IBM_Plex_Mono } from 'next/font/google';
import localFont from 'next/font/local';
import SvgDefs from '@/components/SvgDefs';
import './styles/tokens.css';
import './styles/base.css';
import './styles/layout.css';
import './styles/components.css';
import './styles/pages.css';
import './styles/motion.css';
import './styles/responsive.css';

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
  src: './fonts/playpen-arabic-500.woff2',
  weight: '500',
  display: 'swap',
  preload: false,
});

const SITE_URL = 'https://khawarizmhub.vercel.app';

export const metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: 'كل منحة ومسابقة مجانية في مكان واحد | مجتمع خوارزم',
    template: '%s | مجتمع خوارزم',
  },
  description:
    'بنجمع لك المنح والمسابقات والفرص المجانية بتفاصيلها، ونقدم محتوى برمجة وكورسات بالعربي.',
  applicationName: 'مجتمع خوارزم',
  openGraph: {
    type: 'website',
    locale: 'ar_AR',
    siteName: 'مجتمع خوارزم',
    url: '/',
    title: 'كل منحة ومسابقة مجانية في مكان واحد | مجتمع خوارزم',
    description:
      'بنجمع لك المنح والمسابقات والفرص المجانية بتفاصيلها، ونقدم محتوى برمجة وكورسات بالعربي.',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'كل منحة ومسابقة مجانية في مكان واحد | مجتمع خوارزم',
    description:
      'بنجمع لك المنح والمسابقات والفرص المجانية بتفاصيلها، ونقدم محتوى برمجة وكورسات بالعربي.',
  },
  icons: { icon: '/assets/img/logo.jpg', apple: '/assets/img/logo.jpg' },
};

export const viewport = {
  themeColor: '#FBF6EA',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }) {
  return (
    <html
      lang="ar"
      dir="rtl"
      style={{
        '--font-display': cairo.style.fontFamily,
        '--font-ui': readex.style.fontFamily,
        '--font-body': almarai.style.fontFamily,
        '--font-hand': playpen.style.fontFamily,
        '--font-mono': plex.style.fontFamily,
      }}
    >
      <body>
        <SvgDefs />
        {children}
      </body>
    </html>
  );
}
