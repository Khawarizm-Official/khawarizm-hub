import { useCallback, useEffect, useState } from 'react';
import { ALL, EMPTY_FILTERS, applyQueryFilters, type OpportunityFilters } from './filter-opportunities';

/**
 * Filter state that starts from the URL's query string (deep links) without making the page dynamic.
 * A category page passes its own preset + `lockType`, so a hand-edited `?type=` can never show
 * another category under the category URL.
 */
export function useQueryFilters(
  initial: OpportunityFilters = EMPTY_FILTERS,
  lockType = false,
  sync = false,
) {
  const [filters, setFilters] = useState<OpportunityFilters>(initial);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    // The query string only exists in the browser, so it is read after the first render.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setFilters((current) => {
      const fromUrl = applyQueryFilters(window.location.search, current);
      return lockType ? { ...fromUrl, type: initial.type } : fromUrl;
    });
    setHydrated(true);
    // The preset is fixed for the life of a page; re-running on identity changes would reset edits.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!sync || !hydrated) return;

    const timeout = window.setTimeout(() => {
      const params = new URLSearchParams(window.location.search);
      const setOrDelete = (key: string, value: string, empty: boolean) => {
        if (empty) params.delete(key);
        else params.set(key, value);
      };

      setOrDelete('status', filters.status, filters.status === ALL);
      setOrDelete('country', filters.country, filters.country === ALL);
      setOrDelete('q', filters.q, !filters.q);
      setOrDelete('new', '1', !filters.new);
      setOrDelete('free', '1', !filters.free);
      setOrDelete('week', '1', !filters.week);
      setOrDelete('sort', filters.sort, filters.sort === 'latest');
      // Category selection has its own URL and must never be written as a filter.
      params.delete('type');

      const query = params.toString();
      const nextUrl = `${window.location.pathname}${query ? `?${query}` : ''}${window.location.hash}`;
      window.history.replaceState(null, '', nextUrl);
    }, 300);

    return () => window.clearTimeout(timeout);
  }, [filters, hydrated, sync]);

  const resetFilters = useCallback(() => setFilters(initial), [initial]);
  return { filters, setFilters, resetFilters };
}
