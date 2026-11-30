import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { buildSearchParams, parseFilters } from '@/utils/filters';

/**
 * Filters and the page number, stored in the URL.
 *
 *   const [filters, setFilters] = useUrlFilters(DEFAULTS);
 *   setFilters({ type: 'DEPOSIT' });   // changing a filter goes back to page 1
 *   setFilters({ page: 3 });           // changing the page keeps the filters
 *
 * `defaults` must be a constant defined outside the component.
 */
export function useUrlFilters(defaults) {
  const [searchParams, setSearchParams] = useSearchParams();

  const filters = useMemo(() => parseFilters(searchParams, defaults), [searchParams, defaults]);

  const setFilters = useCallback(
    (changes) => {
      setSearchParams(
        (previous) => {
          const next = { ...parseFilters(previous, defaults), ...changes };
          if (!('page' in changes)) next.page = 1;
          return buildSearchParams(next, defaults);
        },
        { replace: true }
      );
    },
    [defaults, setSearchParams]
  );

  const reset = useCallback(() => setSearchParams(new URLSearchParams(), { replace: true }), [setSearchParams]);

  return [filters, setFilters, reset];
}
