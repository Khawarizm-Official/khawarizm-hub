import { useCallback, useEffect, useState } from 'react';
import { EMPTY_FILTERS, applyQueryFilters, type OpportunityFilters } from './filter-opportunities';

/** Filter state that starts from the URL's query string (deep links) without making the page dynamic. */
export function useQueryFilters() {
  const [filters, setFilters] = useState<OpportunityFilters>(EMPTY_FILTERS);

  useEffect(() => {
    // The query string only exists in the browser, so it is read after the first render.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setFilters((current) => applyQueryFilters(window.location.search, current));
  }, []);

  const resetFilters = useCallback(() => setFilters(EMPTY_FILTERS), []);
  return { filters, setFilters, resetFilters };
}
