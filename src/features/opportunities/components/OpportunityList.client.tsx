'use client';

import Link from 'next/link';
import { useMemo } from 'react';
import { pluralAr, type ArabicPluralForms } from '@/shared/lib/format';
import { useVisitorState } from '@/shared/lib/visitor';
import { taxonomy } from '@/shared/schema';
import type { Opportunity } from '@/shared/types/domain';
import type { IconName } from '@/shared/icons';
import { Icon } from '@/shared/ui/Icon';
import {
  ALL,
  EMPTY_FILTERS,
  filterOpportunities,
  type OpportunityFilters,
} from '../lib/filter-opportunities';
import { useQueryFilters } from '../lib/use-query-filters';
import { OpportunityCard } from './OpportunityCard';

const SELECTS: { key: 'status' | 'country'; label: string; all: string; options: Record<string, string> }[] = [
  { key: 'status', label: 'الحالة', all: 'كل الحالات', options: taxonomy.statuses },
  { key: 'country', label: 'الدولة', all: 'كل الدول', options: taxonomy.countries },
];

const TOGGLES: { key: 'free' | 'week' | 'new'; label: string; icon: IconName }[] = [
  { key: 'free', label: 'مجانية', icon: 'check' },
  { key: 'week', label: 'بتقفل خلال أسبوع', icon: 'clock' },
  { key: 'new', label: 'الجديد من آخر زيارة', icon: 'bell' },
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
  const list = useMemo(
    () => filterOpportunities(opportunities, state, limit, visitor.prevVisit),
    [opportunities, state, limit, visitor.prevVisit],
  );
  // What is narrowing the list right now, each removable on its own.
  const applied: { label: string; clear: Partial<OpportunityFilters> }[] = [];
  if (state.q.trim()) applied.push({ label: `«${state.q.trim()}»`, clear: { q: '' } });
  for (const select of SELECTS) {
    const value = state[select.key];
    if (value !== ALL)
      applied.push({ label: select.options[value] || value, clear: { [select.key]: ALL } });
  }
  for (const toggle of TOGGLES) {
    if (state[toggle.key]) applied.push({ label: toggle.label, clear: { [toggle.key]: false } });
  }
  const update = (patch: Partial<OpportunityFilters>) =>
    setFilters((current) => ({ ...current, ...patch }));

  return (
    <>
      {filters ? (
        <div className="finder card sketch" role="search">
          <label className="finder__search">
            <span className="visually-hidden">بحث</span>
            <Icon name="search" size={24} />
            <input
              type="search"
              placeholder="ابحث باسم الفرصة أو الجهة أو نوعها..."
              value={state.q}
              onChange={(event) => update({ q: event.target.value })}
            />
          </label>
          <div className="finder__row">
            <div className="finder__toggles" role="group" aria-label="فلاتر سريعة">
              {TOGGLES.map((toggle) => (
                <button
                  type="button"
                  key={toggle.key}
                  className="finder__toggle"
                  aria-pressed={state[toggle.key]}
                  onClick={() => update({ [toggle.key]: !state[toggle.key] })}
                >
                  <Icon name={toggle.icon} size={16} />
                  {toggle.label}
                </button>
              ))}
            </div>
            <div className="finder__selects">
              {SELECTS.map((select) => (
                <label key={select.key}>
                  <span>{select.label}</span>
                  <select
                    value={state[select.key]}
                    onChange={(event) => update({ [select.key]: event.target.value })}
                  >
                    <option value={ALL}>{select.all}</option>
                    {Object.entries(select.options).map(([value, text]) => (
                      <option key={value} value={value}>
                        {text}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
              <label>
                <span>الترتيب</span>
                <select
                  value={state.sort}
                  onChange={(event) =>
                    update({ sort: event.target.value as OpportunityFilters['sort'] })
                  }
                >
                  <option value="latest">الأحدث</option>
                  <option value="deadline">الأقرب قفلًا</option>
                </select>
              </label>
            </div>
          </div>
        </div>
      ) : null}

      {filters ? (
        <div className="results-bar">
          <p className="results__count" aria-live="polite">
            عدد الفرص: {pluralAr(list.length, RESULT_FORMS)}
          </p>
          {applied.map((entry) => (
            <button
              type="button"
              className="results__tag"
              key={entry.label}
              aria-label={'شيل فلتر ' + entry.label}
              onClick={() => update(entry.clear)}
            >
              {entry.label}
              <Icon name="close" size={13} />
            </button>
          ))}
          {applied.length > 1 ? (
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
          <p className="muted">
            جرّب تغيّر الفلتر أو كلمة البحث، ولو عارف فرصة ناقصة ابعتهالنا.
          </p>
          <div className="cluster mt-2" style={{ justifyContent: 'center' }}>
            <button type="button" className="btn sketch" onClick={resetFilters}>
              امسح الفلاتر
            </button>
            <Link className="btn btn--light sketch" href="/community#suggest">
              اقترح فرصة
            </Link>
          </div>
        </div>
      ) : null}
    </>
  );
}
