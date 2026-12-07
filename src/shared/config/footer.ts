import type { LinkKey } from '@/shared/types/domain';

export interface FooterLinkItem {
  label: string;
  href: string;
  /** When set, the URL of this link setting replaces `href`. */
  linkKey?: LinkKey;
}

export interface FooterColumn {
  title: string;
  links: FooterLinkItem[];
}

export const footerColumns: FooterColumn[] = [
  {
    title: 'الفرص',
    links: [
      { label: 'منح', href: '/opportunities?type=grant' },
      { label: 'مسابقات', href: '/opportunities?type=competition' },
      { label: 'كورسات مجانية', href: '/opportunities?type=course' },
      { label: 'ورش', href: '/opportunities?type=workshop' },
      { label: 'تدريبات', href: '/opportunities?type=internship' },
      { label: 'وظائف', href: '/opportunities?type=job' },
    ],
  },
  {
    title: 'المجتمع',
    links: [
      { label: 'الجروبات', href: '/community#groups' },
      { label: 'اقترح تحسين', href: '/community#suggest' },
      { label: 'الكورسات (قريبًا)', href: '/courses' },
    ],
  },
  {
    title: 'خوارزم',
    links: [
      { label: 'الموقع الرسمي ↗', href: '#', linkKey: 'official' },
      { label: 'عن خوارزم وخدماتنا', href: '/about' },
      { label: 'تواصل معنا', href: '#', linkKey: 'email' },
    ],
  },
];
