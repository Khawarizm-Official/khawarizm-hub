'use client';

import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import Icon from './Icon';
import site from '@/lib/site';

export default function Header({ links = {} }) {
  const pathname = usePathname() || '/';
  const official = links.official || '#';
  const isActive = (href) => pathname === href || (href !== '/' && pathname.startsWith(href + '/'));

  return (
    <header className="site-header">
      <input type="checkbox" id="menu-toggle" className="menu-toggle" aria-label="فتح القائمة" />
      <div className="container site-header__bar">
        <Link className="brand" href="/">
          <Image
            className="brand__logo"
            src="/assets/img/logo.jpg"
            alt="خوارزم"
            width={50}
            height={50}
            priority
          />
          <span className="brand__name">{site.name}</span>
        </Link>
        <nav className="nav" aria-label="القائمة الرئيسية">
          {site.nav.map((n) => (
            <Link key={n.key} href={n.href} aria-current={isActive(n.href) ? 'page' : undefined}>
              {n.label}
            </Link>
          ))}
        </nav>
        <a className="btn btn--light btn--sm nav-cta sketch" href={official}>
          الموقع الرسمي ↗
        </a>
        <label className="burger sketch" htmlFor="menu-toggle">
          <Icon name="menu" size={26} />
          <span className="visually-hidden">القائمة</span>
        </label>
      </div>
      <div className="rule" />
      <div className="mmenu container">
        {site.nav.map((n) => (
          <Link className="mmenu__link sketch" key={n.key} href={n.href}>
            <Icon name={n.icon} size={24} />
            {n.label}
          </Link>
        ))}
        <a className="btn btn--block sketch" href={official}>
          الموقع الرسمي ↗
        </a>
      </div>
    </header>
  );
}
