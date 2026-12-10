import { useCallback, useEffect, useState } from 'react';
import { EMPTY_FILTERS, applyQueryFilters, type OpportunityFilters } from './filter-opportunities';

/**
 * Filter state that starts from the URL's query string (deep links) without making the page dynamic.
 * A category page passes its own preset + `lockType`, so a hand-edited `?type=` can never show
 * another category under the category URL.
 */
export function useQueryFilters(initial: OpportunityFilters = EMPTY_FILTERS, lockType = false) {
  const [filters, setFilters] = useState<OpportunityFilters>(initial);

  useEffect(() => {
    // The query string only exists in the browser, so it is read after the first render.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setFilters((current) => {
      const fromUrl = applyQueryFilters(window.location.search, current);
      return lockType ? { ...fromUrl, type: initial.type } : fromUrl;
    });
    // The preset is fixed for the life of a page; re-running on identity changes would reset edits.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const resetFilters = useCallback(() => setFilters(initial), [initial]);
  return { filters, setFilters, resetFilters };
}
