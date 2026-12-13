'use client';

import Link from 'next/link';
import { useEffect, useRef, type CSSProperties } from 'react';
import { categoryColorVars } from '@/shared/config/category-colors';
import { opportunitiesPath, opportunityCategoryPath } from '@/shared/config/categories';
import { opportunityTypeKeys, taxonomy } from '@/shared/schema';

/** Links to every category listing; the current one is filled with its category colour. */
export function CategoryNav({ active }: { active?: string }) {
  const activeLink = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    if (!window.matchMedia('(max-width: 820px)').matches) return;
    activeLink.current?.scrollIntoView({ block: 'nearest', inline: 'center' });
  }, [active]);

  return (
    <nav className="choice category-nav" aria-label="تصنيفات الفرص">
      <Link
        className={'chip category-chip category-chip--all' + (active ? '' : ' is-active')}
        href={opportunitiesPath}
        aria-current={active ? undefined : 'page'}
      >
        <IconDot />
        الكل
      </Link>
      {opportunityTypeKeys.map((key) => {
        const style = taxonomy.types[key];
        const selected = active === key;
        return (
          <Link
            ref={selected ? activeLink : undefined}
            key={key}
            className={'chip category-chip' + (selected ? ' is-active' : '')}
            style={categoryColorVars(key) as CSSProperties}
            href={opportunityCategoryPath(key)}
            aria-current={selected ? 'page' : undefined}
          >
            <span className="category-chip__dot" />
            {style.label}
          </Link>
        );
      })}
    </nav>
  );
}

function IconDot() {
  return <span className="category-chip__dot category-chip__dot--all" />;
}
