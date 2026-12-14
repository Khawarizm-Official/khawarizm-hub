'use client';

import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, type ReactNode } from 'react';
import { navItems } from '@/shared/config/nav';
import { siteConfig } from '@/shared/config/site';
import { hasLink } from '@/shared/lib/format';
import type { LinkSettings } from '@/shared/types/domain';
import { Icon } from '../Icon';

interface HeaderProps {
  links?: Partial<LinkSettings>;
  /** Extra header control supplied by the app layout (the saved-items button). */
  extra?: ReactNode;
}

function isActivePath(pathname: string, href: string): boolean {
  return pathname === href || (href !== '/' && pathname.startsWith(href + '/'));
}

/** Site header: logo, main navigation, official-site button and the mobile burger menu. */
export function Header({ links = {}, extra }: HeaderProps) {
  const pathname = usePathname() || '/';
  const official = links.official || '';
  const menuToggle = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (menuToggle.current) menuToggle.current.checked = false;
  }, [pathname]);

  useEffect(() => {
    const closeMenu = () => {
      if (menuToggle.current) menuToggle.current.checked = false;
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeMenu();
    };
    const menu = document.querySelector('.mmenu');
    const onMenuClick = (event: Event) => {
      if ((event.target as Element).closest('a')) closeMenu();
    };
    menu?.addEventListener('click', onMenuClick);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      menu?.removeEventListener('click', onMenuClick);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  return (
    <header className="site-header">
      <input
        ref={menuToggle}
        type="checkbox"
        id="menu-toggle"
        className="menu-toggle"
        aria-label="فتح القائمة"
      />
      <div className="container site-header__bar">
        <Link className="brand" href="/">
          <Image
            className="brand__logo"
            src={siteConfig.logo}
            alt="خوارزم"
            width={50}
            height={50}
            priority
          />
          <span className="brand__name">{siteConfig.name}</span>
        </Link>
        <nav className="nav" aria-label="القائمة الرئيسية">
          {navItems.map((item) => (
            <Link
              key={item.key}
              href={item.href}
              aria-current={isActivePath(pathname, item.href) ? 'page' : undefined}
            >
              {item.label}
            </Link>
          ))}
        </nav>
        {hasLink(official) ? (
          <a className="btn btn--light btn--sm nav-cta sketch" href={official}>
            الموقع الرسمي ↗
          </a>
        ) : null}
        <div className="site-header__tools">
          {extra}
          <label className="burger sketch" htmlFor="menu-toggle">
            <Icon name="menu" size={26} />
            <span className="visually-hidden">القائمة</span>
          </label>
        </div>
      </div>
      <div className="rule" />
      <div className="mmenu container">
        {navItems.map((item) => (
          <Link className="mmenu__link sketch" key={item.key} href={item.href}>
            <Icon name={item.icon} size={24} />
            {item.label}
          </Link>
        ))}
        {hasLink(official) ? (
          <a className="btn btn--block sketch" href={official}>
            الموقع الرسمي ↗
          </a>
        ) : null}
      </div>
    </header>
  );
}
