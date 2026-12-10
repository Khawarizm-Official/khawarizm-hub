import { opportunityCategoryPath } from '@/shared/config/categories';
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
      { label: 'منح', href: opportunityCategoryPath('grant') },
      { label: 'مسابقات', href: opportunityCategoryPath('competition') },
      { label: 'كورسات مجانية', href: opportunityCategoryPath('course') },
      { label: 'ورش', href: opportunityCategoryPath('workshop') },
      { label: 'تدريبات', href: opportunityCategoryPath('internship') },
      { label: 'وظائف', href: opportunityCategoryPath('job') },
      { label: 'تطوع', href: opportunityCategoryPath('volunteering') },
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
