import type { IconName } from '@/shared/icons';
import { sitePages, type SitePage } from './pages';

export interface NavItem {
  href: string;
  key: string;
  label: string;
  icon: IconName;
}

/** Header and mobile-menu entries, in the order of `sitePages`. */
export const navItems: NavItem[] = (sitePages as readonly SitePage[]).flatMap((page) =>
  page.nav ? [{ href: page.path, ...page.nav }] : [],
);
