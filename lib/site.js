/* Single source of truth for site-wide content: links, navigation, social accounts, footer.
   Replace every '#' with a real URL. Settings saved in /admin override `links` at runtime. */
const site = {
  url: 'https://khawarizmhub.vercel.app',
  name: 'مجتمع خوارزم',
  nameEn: 'Khawarizm Hub',
  logo: '/assets/img/logo.jpg',
  links: {
    youtube: '#',
    official: '#',
    officialAbout: '#',
    officialServices: '#',
    whatsapp: '#',
    telegram: '#',
    facebook: '#',
    linkedin: '#',
    instagram: '#',
    tiktok: '#',
    x: '#',
    email: '#',
  },
  nav: [
    { href: '/opportunities', key: 'opportunities', label: 'الفرص', icon: 'trophy' },
    { href: '/courses', key: 'courses', label: 'الكورسات', icon: 'book' },
    { href: '/community', key: 'community', label: 'المجتمع', icon: 'users' },
    { href: '/about', key: 'about', label: 'عن خوارزم', icon: 'globe' },
  ],
  social: [
    ['youtube', 'يوتيوب', 'yt', 'pink'],
    ['whatsapp', 'واتساب', 'wa', 'green'],
    ['telegram', 'تيليجرام', 'tg', 'blue'],
    ['facebook', 'فيسبوك', 'fb', 'purple'],
    ['linkedin', 'لينكدإن', 'li', 'blue'],
    ['instagram', 'إنستجرام', 'ig', 'pink'],
    ['tiktok', 'تيك توك', 'tk', 'yellow'],
    ['x', 'إكس', 'x', 'white'],
    ['email', 'البريد', 'mail', 'yellow'],
  ],
  footer: [
    {
      title: 'الفرص',
      links: [
        ['منح', '/opportunities?type=grant'],
        ['مسابقات', '/opportunities?type=competition'],
        ['كورسات مجانية', '/opportunities?type=course'],
        ['ورش', '/opportunities?type=workshop'],
      ],
    },
    {
      title: 'المجتمع',
      links: [
        ['الجروبات', '/community#groups'],
        ['اقترح تحسين', '/community#suggest'],
        ['الكورسات (قريبًا)', '/courses'],
      ],
    },
    {
      title: 'خوارزم',
      links: [
        ['الموقع الرسمي ↗', '#', 'official'],
        ['عن خوارزم وخدماتنا', '/about'],
        ['تواصل معنا', '#', 'email'],
      ],
    },
  ],
};

/* Default social card (served by app/opengraph-image.js). Pages that define their own
   `openGraph` must include it explicitly, because nested metadata replaces the parent's. */
export const ogImage = {
  url: '/opengraph-image',
  width: 1200,
  height: 630,
  alt: 'مجتمع خوارزم — كل منحة ومسابقة مجانية في مكان واحد',
};

export default site;
export { site };
