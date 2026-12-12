'use client';

import Link from 'next/link';
import { useMemo, type CSSProperties } from 'react';
import { categoryColorVars } from '@/shared/config/category-colors';
import { labelsOf, taxonomy } from '@/shared/schema';
import type { Opportunity } from '@/shared/types/domain';
import { Icon } from '@/shared/ui/Icon';
import {
  ALL,
  EMPTY_FILTERS,
  filterOpportunities,
  type OpportunityFilters,
} from '../lib/filter-opportunities';
import { useQueryFilters } from '../lib/use-query-filters';
import { OpportunityCard } from './OpportunityCard';

type FilterKey = Exclude<keyof OpportunityFilters, 'q'>;

const FILTER_GROUPS: { key: FilterKey; label: string; options: Record<string, string> }[] = [
  { key: 'type', label: 'النوع', options: labelsOf(taxonomy.types) },
  { key: 'status', label: 'الحالة', options: taxonomy.statuses },
  { key: 'country', label: 'الدولة', options: taxonomy.countries },
];

interface OpportunityListProps {
  opportunities?: Opportunity[];
  /** Maximum number of cards (0 = all). */
  limit?: number;
  /** Show the search box and filter chips. */
  filters?: boolean;
  /** Preselects a category (used by `/opportunities/type/[type]` pages). */
  initialType?: string;
  /** Keeps the preselected category even if the URL has another `?type=`. */
  lockType?: boolean;
}

/** Grid of opportunity cards, optionally with search and filters. */
export function OpportunityList({
  opportunities = [],
  limit = 0,
  filters = false,
  initialType,
  lockType = false,
}: OpportunityListProps) {
  const initialFilters = useMemo<OpportunityFilters>(
    () => ({ ...EMPTY_FILTERS, type: initialType || ALL }),
    [initialType],
  );
  const { filters: state, setFilters, resetFilters } = useQueryFilters(initialFilters, lockType);
  // A category page keeps its own category: switching happens through the category links above.
  const groups = lockType ? FILTER_GROUPS.filter((group) => group.key !== 'type') : FILTER_GROUPS;
  const list = useMemo(
    () => filterOpportunities(opportunities, state, limit),
    [opportunities, state, limit],
  );

  return (
    <>
      {filters ? (
        <>
          <div className="filters__search">
            <label className="search sketch">
              <span className="visually-hidden">بحث</span>
              <Icon name="search" size={22} />
              <input
                type="search"
                placeholder="ابحث باسم الفرصة أو الجهة أو نوعها..."
                value={state.q}
                onChange={(event) => setFilters((s) => ({ ...s, q: event.target.value.trim() }))}
              />
            </label>
          </div>
          <div className="filters">
            {groups.map((group) => {
              const choices: [string, string][] = [[ALL, 'الكل'], ...Object.entries(group.options)];
              return (
                <div className="filters__row" key={group.key}>
                  <span className="filters__label">{group.label}</span>
                  <div className="choice">
                    {choices.map(([value, text]) => {
                      const id = `f-${group.key}-${value}`;
                      return (
                        <span key={value} style={{ display: 'contents' }}>
                          <input
                            type="radio"
                            name={group.key}
                            id={id}
                            value={value}
                            checked={state[group.key] === value}
                            onChange={() => setFilters((s) => ({ ...s, [group.key]: value }))}
                          />
                          <label
                            className={
                              'chip' +
                              (group.key === 'type' && value !== ALL ? ' category-filter' : '')
                            }
                            style={
                              group.key === 'type' && value !== ALL
                                ? (categoryColorVars(value as Parameters<typeof categoryColorVars>[0]) as CSSProperties)
                                : undefined
                            }
                            htmlFor={id}
                          >
                            {text}
                          </label>
                        </span>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </>
      ) : null}

      <div className="grid grid--3" aria-live="polite">
        {list.map((opportunity) => (
          <OpportunityCard key={opportunity.id} opportunity={opportunity} />
        ))}
      </div>

      {list.length === 0 ? (
        <div className="empty card sketch">
          <Icon name="search" size={54} stroke={1.8} />
          <h3 className="t-h3">مفيش فرص بالشكل ده دلوقتي</h3>
          <p className="muted">جرّب تغيّر الفلتر أو كلمة البحث.</p>
          <div className="cluster mt-2" style={{ justifyContent: 'center' }}>
            <button type="button" className="btn sketch" onClick={resetFilters}>
              امسح الفلاتر
            </button>
            <Link className="btn btn--light sketch" href="/opportunities">
              كل الفرص
            </Link>
          </div>
        </div>
      ) : null}
    </>
  );
}
