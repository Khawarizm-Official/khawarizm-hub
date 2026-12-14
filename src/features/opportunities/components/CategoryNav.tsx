'use client';

import Link from 'next/link';
import { useEffect, useRef, type CSSProperties } from 'react';
import { categoryColorVars } from '@/shared/config/category-colors';
import { opportunitiesPath, opportunityCategoryPath } from '@/shared/config/categories';
import { arabicNumber } from '@/shared/lib/format';
import { opportunityTypeKeys, taxonomy } from '@/shared/schema';
import { CategoryArt } from '@/shared/ui/art/CategoryArt';
import { Icon } from '@/shared/ui/Icon';

/** Illustrated rail of every category; the current one stands up and takes its colour. */
export function CategoryNav({
  active,
  counts = {},
}: {
  active?: string;
  /** Open opportunities per category key. */
  counts?: Record<string, number>;
}) {
  const activeLink = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    if (!window.matchMedia('(max-width: 900px)').matches) return;
    activeLink.current?.scrollIntoView({ block: 'nearest', inline: 'center' });
  }, [active]);

  return (
    <nav className="cat-rail" aria-label="تصنيفات الفرص">
      <Link
        className="cat-rail__item"
        href={opportunitiesPath}
        aria-current={active ? undefined : 'page'}
      >
        <span className="cat-rail__all">
          <Icon name="globe" size={30} />
        </span>
        <b>الكل</b>
      </Link>
      {opportunityTypeKeys.map((key) => {
        const style = taxonomy.types[key];
        const selected = active === key;
        return (
          <Link
            ref={selected ? activeLink : undefined}
            key={key}
            className="cat-rail__item"
            style={categoryColorVars(key) as CSSProperties}
            href={opportunityCategoryPath(key)}
            aria-current={selected ? 'page' : undefined}
          >
            <CategoryArt type={key} accent={style.accent} />
            <b>{style.label}</b>
            {counts[key] ? (
              <small title="فرص مفتوحة">{arabicNumber(counts[key])}</small>
            ) : null}
          </Link>
        );
      })}
    </nav>
  );
}
