'use client';

import Link from 'next/link';
import { useMemo } from 'react';
import { pluralAr, type ArabicPluralForms } from '@/shared/lib/format';
import { useVisitorState } from '@/shared/lib/visitor';
import { taxonomy } from '@/shared/schema';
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

type FilterKey = Exclude<keyof OpportunityFilters, 'q' | 'new'>;

const FILTER_GROUPS: { key: FilterKey; label: string; options: Record<string, string> }[] = [
  { key: 'status', label: 'الحالة', options: taxonomy.statuses },
  { key: 'country', label: 'الدولة', options: taxonomy.countries },
];

const RESULT_FORMS: ArabicPluralForms = {
  zero: 'مفيش فرص',
  one: 'فرصة واحدة',
  two: 'فرصتين',
  few: '{n} فرص',
  many: '{n} فرصة',
  other: '{n} فرصة',
};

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
  const {
    filters: state,
    setFilters,
    resetFilters,
  } = useQueryFilters(initialFilters, lockType, filters);
  const visitor = useVisitorState();
  // A category page keeps its own category: switching happens through the category links above.
  const groups = FILTER_GROUPS;
  const list = useMemo(
    () => filterOpportunities(opportunities, state, limit, visitor.prevVisit),
    [opportunities, state, limit, visitor.prevVisit],
  );
  const hasActiveFilters =
    state.status !== ALL ||
    state.country !== ALL ||
    !!state.q.trim() ||
    state.new ||
    (!lockType && state.type !== ALL);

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
                onChange={(event) => setFilters((s) => ({ ...s, q: event.target.value }))}
              />
            </label>
          </div>
          <div className="filters__new">
            <button
              type="button"
              className={'chip chip--sm' + (state.new ? ' bg-yellow' : '')}
              aria-pressed={state.new}
              onClick={() => setFilters((current) => ({ ...current, new: !current.new }))}
            >
              <Icon name={state.new ? 'close' : 'bell'} size={15} />
              الجديد من آخر زيارة
            </button>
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
                          <label className="chip" htmlFor={id}>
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

      {filters ? (
        <div className="results-bar">
          <p className="results__count" aria-live="polite">
            عدد الفرص: {pluralAr(list.length, RESULT_FORMS)}
          </p>
          {hasActiveFilters ? (
            <button type="button" className="results__clear" onClick={resetFilters}>
              امسح الفلاتر
            </button>
          ) : null}
        </div>
      ) : null}

      <div className="grid grid--3">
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
