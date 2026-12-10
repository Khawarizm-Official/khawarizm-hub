import Link from 'next/link';
import { opportunitiesPath, opportunityCategoryPath } from '@/shared/config/categories';
import { opportunityTypeKeys, taxonomy } from '@/shared/schema';

/** Links to every category listing; the current one is filled with its chip colour. */
export function CategoryNav({ active }: { active?: string }) {
  return (
    <nav className="choice" aria-label="تصنيفات الفرص">
      <Link
        className={'chip' + (active ? '' : ' bg-yellow')}
        href={opportunitiesPath}
        aria-current={active ? undefined : 'page'}
      >
        الكل
      </Link>
      {opportunityTypeKeys.map((key) => {
        const style = taxonomy.types[key];
        return (
          <Link
            key={key}
            className={'chip' + (active === key ? ' bg-' + style.bg : '')}
            href={opportunityCategoryPath(key)}
            aria-current={active === key ? 'page' : undefined}
          >
            {style.label}
          </Link>
        );
      })}
    </nav>
  );
}
