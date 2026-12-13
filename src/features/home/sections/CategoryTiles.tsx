import Link from 'next/link';
import { arabicNumber } from '@/shared/lib/format';
import { opportunityTypeKeys, taxonomy } from '@/shared/schema';
import type { Opportunity } from '@/shared/types/domain';
import { Icon } from '@/shared/ui/Icon';

/** One tap from the home page to each category, with its real count of open opportunities. */
export function CategoryTiles({ opportunities }: { opportunities: Opportunity[] }) {
  return (
    <nav className="container section--tight" aria-label="أقسام الفرص">
      <ul className="cat-tiles">
        {opportunityTypeKeys.map((type) => {
          const style = taxonomy.types[type];
          const open = opportunities.filter(
            (item) => item.type === type && item.status === 'open',
          ).length;
          return (
            <li key={type}>
              <Link
                className={`cat-tile sketch fill-${style.bg} lift`}
                href={`/opportunities/type/${type}`}
              >
                <span className="icon-tile sketch">
                  <Icon name={style.icon} size={28} />
                </span>
                <b className="cat-tile__name">{style.label}</b>
                <span className="cat-tile__count">
                  {open > 0 ? `${arabicNumber(open)} مفتوحة` : 'تصفّح'}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
